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
const NOTE_RANGE = /** @type {Record<string, [number, number, boolean]>} */ ({ l: [0.01, 256, false], v: [1, 127, true], p: [0, 100, true], c: [0, 5, true], r: [1, 8, true], o: [-100, 100, false], g: [0, 1, true], a: [0, 1, true], rv: [0, 127, true], f: [0, 60, true], j: [0, 15, true], vc: [1, 4, true], sp: [-2, 2, true], fi: [0, 5, true] });
const noteFields = (/** @type {Partial<Note>} */ n) => {
  /** @type {Record<string, any>} */ const o = {}; for (const [k, [lo, hi, whole]] of Object.entries(NOTE_RANGE)) { const x = /** @type {any} */ (n)[k];
  if (typeof x === 'number' && isFinite(x)) o[k] = Math.max(lo, Math.min(hi, whole ? Math.round(x) : x)); }
  const tup = /** @type {any} */ (n).tup;
  if (Array.isArray(tup) && tup.length >= 2 && tup.length <= 3 && tup.every((/** @type {any} */ x) => Number.isFinite(x))) o.tup = tup.map((/** @type {number} */ x) => Math.max(1, Math.min(16, Math.round(x))));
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
const writtenNote = (/** @type {Note} */ n) => {
  // The score stores whole steps and a signed offset in hundredths.
  if (Number.isInteger(n.s)) return newNote(n.s, n.n, noteFields(n));
  const step = Math.floor(n.s);
  return newNote(step, n.n, noteFields({ ...n, o: Math.round((n.s - step) * 100) + (n.o || 0) }));
};
const NOTES = (/** @type {any} */ l) => Array.isArray(l) && l.every((/** @type {any} */ n) => !!n && n.s >= 0 && n.s < 256 && n.n >= 0 && n.n <= 127);
/** why lists of notes cannot each be a new pattern of a track, or '' @param {Song} s @param {any} parts @param {number} t */
const partsIssue = (s, parts, t) => {
  if (!Array.isArray(parts) || !parts.length) return 'Give a list of parts, each with its notes as {s, n}';
  for (const q of parts) {
    const tr = s.tracks[q?.t ?? t];
    if (!tr || tr.mode === 4) return 'No such track, or it takes no notes';
    if (!NOTES(q.notes)) return 'Give each note as {s, n}';
    if (tr.patterns.length + parts.filter(x => (x?.t ?? t) === (q.t ?? t)).length > 64) return 'A track holds 64 patterns at most';
  }
  return '';
};
/** Lists of notes, each a new pattern of its track { t, name, notes, len, subs }, played by part K of the song. as: the notes are to sound as
 *  they are, so a track with nothing written does not follow the chords. chords: what the part's own chords are from here on
 *  @param {Song} s @param {number} k @param {any[]} parts @param {number} t @param {any[]} [chords] @returns {Op[]} */
/** the notes that are written on this track: drums are its pads, and a key past the last goes round to the first, as it is heard @param {Track} tr @returns {(n: Note) => Note} */
const onPads = tr => n => tr.mode === 3 && n.n >= M.padsOf(tr) ? { ...n, n: M.padOf(tr, n.n) } : n;
A.partNotes = (s, k, parts, t, chords) => {
  const scenes = O.clone(s.scenes), at = Math.max(0, scenes.findIndex(x => x.id === (s.sections[k] || s.sections[0]).scene)), ops = /** @type {Op[]} */ ([]), lists = /** @type {Map<number, any[]>} */ (new Map());
  for (const q of parts) {
    const on = q.t ?? t, tr = s.tracks[on], l = lists.get(on) || tr.patterns.slice();
    if (q.as && tr.mode < 3 && !tr.patterns.some(p => p.notes.length)) ops.push(O.set(['tracks', on, 'follow'], 'OFF'));
    const own = onPads(tr); l.push({ ...E.newPattern(String(q.name || 'PART').slice(0, 12), Math.max(16, Math.ceil((q.len || 64) / 16) * 16)), ...(q.subs ? { subs: O.clone(q.subs) } : {}), notes: q.notes.map(writtenNote).map(own) });
    lists.set(on, l); scenes[at].pats[on] = l.length - 1;
  }
  for (const [on, l] of lists) ops.push(O.set(['tracks', on, 'patterns'], l));
  const p = chords ? s.progs.findIndex(x => x.id === scenes[at].prog) : -1;
  if (chords && p >= 0) ops.push(O.set(['progs', p, 'chords'], O.clone(chords)), O.set(['progs', p, 'home'], { ...chords[0] }));
  return ops.concat(O.set(['scenes'], scenes));
};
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
const barsOf = (/** @type {CommandCtx} */ c) => Math.max(1, Math.ceil(c.pat.len / A.arrangeParts.stepsPerBar(c.tr.div)));
/** @type {CommandSpec} */ const keepBar = { id: 'pattern.keepBar', args: { bar: 'int' }, writes: ['tracks.*.patterns'], label: 'ONE BAR GOING ROUND', icon: 'noteRepeat', tip: 'Keep one bar of the pattern, counted from 0, and let it go round',
    when: (c, a) => barsOf(c) > 1 && a.bar >= 0 && a.bar < barsOf(c), whyNot: c => barsOf(c) > 1 ? 'This pattern has ' + barsOf(c) + ' bars. The first is 0' : 'This pattern is one bar long', gen: (c, r) => barsOf(c) > 1 ? { bar: rnd(r, barsOf(c)) } : null, needs: () => ['pattern.double', {}],
    run: (c, a) => {
      const len = A.arrangeParts.stepsPerBar(c.tr.div), from = a.bar * len, p = O.clone(c.pat);
      delete p.shaped;
      const notes = p.notes.filter(n => n.s >= from && n.s < from + len).map(n => ({ ...n, s: n.s - from, l: Math.min(NL(n), from + len - n.s) }));
      // (a curve is as long as the pattern, but for one that goes round in steps of its own)
      const lanes = p.lanes.map(l => { if (l.steps) return l; const { handles: _h, tail: _t, ...rest } = l; return { ...rest, vals: l.vals.slice(from, from + len) }; });
      Host.say(window.S88L10n.t('writing-bar-goes-round', { value: a.bar + 1 }));
      return A.selectAfterEdit(c, [O.set(['tracks', c.t, 'patterns', c.p], { ...p, len, notes, lanes, subs: [] })], []);
    } };
C.defs('notes', [keepBar]);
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
/** the same, of what a drum cannot have: a track with notes first */
const tuneNeeds = A.tuneNeeds = (/** @type {CommandCtx} */ c) => { if (!c.drum) return selNeeds(c); const t = c.s.tracks.findIndex(x => x.mode < 3 && x.patterns[x.cur ?? 0]?.notes.length); return t >= 0 ? /** @type {[string, object]} */ (['track.select', { t }]) : null; };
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
window.S88Doc.followers.push((why, applied, recorded) => {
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
    if (!replay && recorded[i]) { window.S88Doc.noted.add(recorded[i]); selections.set(recorded[i], entry); }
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
/** how long pattern.double makes it @param {CommandCtx} c @param {CommandArgs} a */
const longer = (c, a) => a.to ?? c.pat.len * 2;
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
const rhythmRow = (c, a) => c.drum ? clamp(a.pad != null ? a.pad | 0 : U.pad | 0, 0, M.padsOf(c.tr) - 1) : a.n != null ? clamp(a.n | 0, 0, 127) : c.pat.notes.length ? Math.min(...c.pat.notes.map(q => q.n)) : M.octave(c.s, c.tr)?.fromTwelve(48 + (c.s.key || 0)) ?? 48 + ((c.s.key || 0) % 12);
/** @param {CommandCtx} c @param {number} row @param {Pattern} [pat] */
const rowHits = (c, row, pat = c.pat) => { const n = c.drum ? E.padLength(pat, row) : pat.len; return [...new Set(pat.notes.filter(q => q.n === row && q.s < n).map(q => Math.round(q.s)))].sort((x, y) => x - y); };
/** a corner: a pattern's by its name, as its hits on the row; else as written @param {CommandCtx} c @param {number} row @param {unknown} spec */
const rhythmCorner = (c, row, spec) => { const w = typeof spec === 'string' ? /^PATTERN\s+(.+)$/i.exec(spec.trim()) : null; if (!w) return /** @type {string | number[] | null} */ (spec == null ? null : spec);
  const pt = c.tr.patterns.find(q => String(q.name).toUpperCase() === w[1].toUpperCase()); return pt ? rowHits(c, row, pt) : 'NO SUCH PATTERN'; };
/** @param {CommandCtx} c @param {CommandArgs} a @returns {RhythmCube} */
const rhythmCube = (c, a) => { const row = rhythmRow(c, a); return { n: rowLength(c, row), a: rhythmCorner(c, row, a.a || 'METRIC'), b: rhythmCorner(c, row, a.b || 'SYNC') }; };
/** what is wrong with a cube's corners ('' none) @param {CommandCtx} c @param {CommandArgs} a */
const rhythmProblem = (c, a) => { const q = rhythmCube(c, a); for (const k of /** @type {('a' | 'b')[]} */ (['a', 'b'])) { const v = q[k]; if (v != null && !RH.corner(v, q.n)) return 'A corner is METRIC, SYNC, EUCLID k (turn), or PATTERN and a pattern\'s name: not ' + v; } return ''; };
/** the row's hits replaced by those of a place: one undo @param {CommandCtx} c @param {CommandArgs} a @param {number[]} at */
const rhythmWrite = (c, a, at) => { const row = rhythmRow(c, a), q = rhythmCube(c, a), n = q.n, hits = RH.read(q, at);
  const old = c.pat.notes.map((x, i) => x.n === row && x.s < n ? i : -1).filter(i => i >= 0), d0 = O.applyAll(c.s, E.removeNotes(c.s, c.t, c.p, old));
  U.roll.sel = []; Host.say('DENSITY ' + hits.length + ' OF ' + n + ' · SYNC ' + Math.round(at[1]) + ' · TURN ' + RH.turnOf(at[2], n));
  return E.removeNotes(c.s, c.t, c.p, old).concat(E.addNotes(d0, c.t, c.p, hits.map(st => newNote(st, row, { v: 100 })))); };
A.rhythmRow = c => { const row = rhythmRow(c, {}); return { row, hits: rowHits(c, row), n: rowLength(c, row) }; };
A.rhythmPlace = (c, a) => { const row = rhythmRow(c, a), q = rhythmCube(c, a); return Object.assign(RH.nearest(rowHits(c, row), q), { n: q.n, row }); };
// ---- the rhythm cube's path (docs/HIG.md 13): the row's place changing bar by bar, each bar of the row its own place
// (read at a bar's length, METRIC to SYNC). A gesture of the point (REC) or a sweep (WANDER) is laid over the bars; a
// drum's pad shorter than two bars is made four bars long for it (the other pads keep theirs)
/** @param {CommandCtx} c */
const barOf = c => A.arrangeParts.stepsPerBar(c.tr.div);
/** why a row takes no path ('' it does) @param {CommandCtx} c @param {CommandArgs} a */
const rhythmPathProblem = (c, a) => rhythmProblem(c, a) || (!c.drum && Math.floor(c.pat.len / barOf(c)) < 2 ? 'A pattern of two bars or more: a place a bar' : '');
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
  if (!fits) return 'NO ROOM · DESELECT';
  return 'PASTE AT '+(at+1)+(fits<clip.notes.length ? ' · '+fits+'/'+clip.notes.length+' FIT' : '');
};
function pasteProblem(/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a = {}) {
  if (!U.roll.clip) return 'Copy some notes first';
  if (U.roll.clip.drum!==c.drum) return 'Drum hits paste into a drum track, notes into the others';
  const at=pasteStep(c, a?.at);
  if (!U.roll.clip.notes.some(note=>at+note.s<rowLength(c,note.n))) return 'No room after the selection. Deselect to paste at step 1.';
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
const SHAPE_TIPS = { STEP: 'A level per step', GLIDE: 'Slides into the next step', CURVE: 'Curves through the steps', RISE: 'Each step climbs to its level, then snaps', FALL: 'Each step hits its level and falls away' };
/** @type {Record<string, string>} */
const INT_TIPS = { STEP: 'How far the shape goes (STEP has none)', GLIDE: 'How much of the step the slide takes', CURVE: 'From straight to fully round', RISE: 'How deep each step starts', FALL: 'How far each step falls' };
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
  hint:['Hold','Slide','Round','Climb','Decay'][i],tip:SHAPE_TIPS[label]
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
    label:'BACK TO '+number,tip:'Return to '+origin.name+' in Arrange'};
  const reach=places.length===1 ? 'Only section '+number : 'In '+places.length+' sections';
  if (places.length===1) return {origin,back,reach};
  return {origin,back,reach,copy:{cmd:'cell.copyNotes',args:{k:origin.k,t},label:'COPY FOR SECTION '+number,icon:'dup',
    tip:'Make a copy for section '+number+'. Later edits leave the other sections alone.'}};
};
A.placeItems = (places,t,copy) => {
  const origin = copy ? -1 : A.patternFocus(places,t,A.patternIndex(t)).origin?.k ?? -1;
  const rows = places.map(({k,name,first,last})=>({
    label:(k === origin ? 'BACK TO ' : '')+(k+1)+'  '+name,
    hint:first===last?'BAR '+first:'BARS '+first+'–'+last,
    cmd:copy?'cell.copyNotes':'section.select',args:copy?{k,t}:{k,show:true},
    icon:copy?'dup':'pSong'
  }));
  const index = places.findIndex(place => place.k === origin);
  if (index > 0) rows.unshift(...rows.splice(index,1));
  return rows;
};
// ======================================================================= the page's commands
/** what a step of a MONO track may carry: name, label, icon, tip @type {[string, string, string, string][]} */
const STEP_MARKS = [['gate', 'GATE', 'steps', 'Play or rest the step'], ['tie', 'TIE', 'noteTie', 'Tie the step into the next one'], ['slide', 'SLIDE', 'noteSlide', 'Glide into this note from the one before'], ['accent', 'ACCENT', 'noteAccent', 'Play this step louder with a sharper attack']];
/** why a pad of the track in front cannot be played or written @param {CommandCtx} c @param {CommandArgs} a */
const padNo = (c, a) => !c.drum ? 'Choose a DRUMS track' : a.pad >= 0 && a.pad < M.padsOf(c.tr) ? '' : 'The kit has pads 0 to ' + (M.padsOf(c.tr) - 1);
/** @param {CommandCtx} c */
const stepNo = c => c.mono ? 'The pattern has steps 0 to ' + (c.pat.len - 1) : 'Choose a MONO track';
C.need('notes.sel', hasSel, 'notes selected');
C.need('patterns.room', c => c.tr.patterns.length < E.PATTERNS_MAX, 'room for another pattern on the track (64)');
C.need('patterns.more', c => c.tr.patterns.length > 1, 'more than one pattern on the track');
// Both roll pickers and the command browser use the same shapes.
const foldChoices=D.FOLDS.map((label,i)=>({label,tip:D.FOLD_TIP[i],icon:'noteRows'+['All','Scale','Harmony','Used'][i]}));
const drawChoices=M.CHORDS.map((label,i)=>({
  label,disabled:false,icon:'noteDraw'+['Single','Triad','Seventh','Sus','Open','Octave','Power'][i],
  hint:['One pitch','1  3  5','1  3  5  7','1  4  5','1  5  10','+12 semi','+7 semi'][i],
  tip:['Draw one note','Stack alternate scale notes above the root','Add a seventh above the triad',
    'Replace the third with a fourth','Lift the third an octave above its usual place',
    'Double the note an octave higher','Add a perfect fifth above the root'][i]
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
    const hint=roots.length===12?'All roots':roots.length?roots.map(n=>o ? o.name(n,false) : names[n%12]).join(' '):'No roots';
    if (!roots.length) return {...choice,hint,disabled:true,tip:'No complete shape fits this scale'};
    return {...choice,hint,tip:roots.length===12?'Start on any pitch':'Start on '+hint};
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
    if (choice?.disabled) return 'No fit. Choose another shape.';
    return M.scaleSteps(KS(M.song).scale)?.length===7 ? 'Choose a root in the scale.' : 'Try a root on '+choice.hint;
  }
  const name=window.S88Chords, root=pitches[0], own=keyed(M.song,M.song.tracks[U.track]), o=M.octave(own);
  const tones=pitches.map(p=>o ? Math.round(o.pitch(p)-o.pitch(root)) : p-root);
  const q=tones.length>1 && !(tones.length===2 && tones[1]===12) && name.kindOf(tones);
  const chord=q ? (o ? o.name(root,false) : name.rootNames(M.song)[root%12])+' '+name.qualityName(q) :
    pitches.length===2 && tones[1]===12 ? 'Octave' :
    pitches.length===1 ? 'Top of range' : A.readNotes(pitches.map(n=>({n,s:0,l:1})),/** @type {any} */ (own))[0];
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

/** what was quantised last, and the notes before it: the same again by another amount begins from those, so half way is half way from
 *  what was played @type {{ was: Note[], left: Note[], at: string } | null} */ let timed = null;
/** @param {CommandCtx} c @param {CommandArgs} a grid: steps; amount: how much of the way, 0 to 100 */
const quantise = (c, a) => {
  const grid = clamp(a.grid ?? 1, 0.125, 64), f = clamp(a.amount ?? 100, 0, 100) / 100, idxs = sel(c), at = [c.t, c.p, idxs.join()].join('/');
  const was = timed?.at === at && O.equal(timed.left, c.pat.notes) ? timed.was : c.pat.notes;
  const set = new Map(idxs.map(i => {
    const n = was[i], from = n.s + (n.o || 0) / 100, end = rowLength(c, n.n), near = Math.round(from / grid) * grid;
    // (what is nearest to the end goes round to the beginning: it is the first note, played early)
    const to = (from + (near - from) * f) % end, s = Math.floor(to + 1e-6), l = NL(n);
    return [i, { s, o: Math.round((to - s) * 100), l: f < 1 ? l : Math.max(1, Math.round(l)) }];
  }));
  const ops = E.setNotes(c.s, c.t, c.p, idxs, (_, i) => /** @type {Partial<Note>} */ (set.get(i)));
  timed = { at, was, left: O.applyAll(c.s, ops).tracks[c.t].patterns[c.p].notes };
  return ops;
};
// heardAt is opt-in, in song sixteenths. Run the same note tools on the rows the player
// sees, returning written ops to the document. Never round-trip the rest of the pattern.
// Same-track paste keeps the phrase in written keys. A different track receives the pitches heard at copy time.
const clips = new WeakMap();
const rowTools = new Set([
  'pattern.put', 'note.add', 'note.edit', 'note.split', 'note.join', 'note.chord', 'note.arp', 'notes.set', 'notes.shape', 'notes.transpose',
  'sel.paste', 'sel.move', 'sel.copyTo', 'sel.flip', 'sel.reverse', 'sel.quantize', 'sel.time', 'sel.split', 'sel.join',
  'sel.repeat', 'sel.arp', 'sel.chord', 'sel.strum', 'sel.slide',
]);
/** @param {CommandCtx} c @param {CommandArgs} a */
function projected(c, a) {
  if (!Number.isFinite(a.heardAt) || !window.S88Heard.follows(c.tr)) return c;
  const view = window.S88Heard.view(c.s, c.tr, a.heardAt), pat = view.pattern(c.pat);
  const tr = { ...c.tr, patterns: c.tr.patterns.slice() }, s = { ...c.s, tracks: c.s.tracks.slice() };
  tr.patterns[c.p] = pat; s.tracks[c.t] = tr;
  return { ...c, s, tr, pat, view };
}
/** @param {CommandCtx} c @param {any} view @param {Op[]} ops @param {boolean} quiet */
function writeRows(c, view, ops, quiet) {
  // Keep the op objects: selectAfterEdit uses their identity. A move can change the
  // written pitch even when there is only a step op. Read both fields before converting.
  /** @type {Map<number, Note & { pitch?: SetOp }>} */
  const moves = new Map(), notes = c.pat.notes;
  let missed = false;
  const key = (/** @type {Note} */ q) => {
    const w = view.write(q.s, q.n);
    if (Math.abs(w.off) >= 100) missed = true;
    return w.n;
  };
  for (const op of ops) {
    if (op.op === 'set' && op.path.length === 4 && op.path[2] === 'patterns') {
      op.value.notes = op.value.notes.map((/** @type {Note} */ q) => ({ ...q, n: key(q) }));
    }
    if (op.path[4] !== 'notes') continue;
    if (op.op === 'splice') op.items = op.items.map(q => ({ ...q, n: key(q) }));
    if (op.op !== 'set') continue;
    const i = +op.path[5], field = op.path[6];
    if (field !== 's' && field !== 'n') continue;
    const q = moves.get(i) || { ...view.read(notes[i]) };
    q[field] = op.value;
    if (field === 'n') q.pitch = op;
    moves.set(i, q);
  }
  for (const [i, q] of moves) {
    const n = view.heard(q.s, notes[i].n) === q.n ? notes[i].n : key(q);
    if (q.pitch) q.pitch.value = n;
    else if (notes[i].n !== n) ops.push(...E.setNote(c.s, c.t, c.p, i, { n }));
  }
  if (missed && !quiet) Host.say(/** @type {any} */ (window).S88L10n.t('notes-nearest'));
  return ops;
}
A.noteDefs = list => {
  for (const spec of list) {
    const { run, when } = spec;
    if (!run || !(rowTools.has(spec.id) || ['sel.nudge', 'sel.copy', 'sel.cut'].includes(spec.id))) continue;
    spec.args = { ...spec.args, heardAt: 'num?' };
    if (!rowTools.has(spec.id)) continue; // copy and cut keep written keys, nudge forwards to move
    if (when) spec.when = (c, a) => when(projected(c, a), a);
    spec.run = (c, a, o) => {
      if (spec.id === 'sel.paste' && U.roll.clip && clips.get(U.roll.clip)?.t === c.t) return run(c, a, o);
      const rows = projected(c, a), result = run(rows, a, o);
      return rows.view && Array.isArray(result) ? writeRows(c, rows.view, result, !!o?.trial) : result;
    };
  }
  C.defs('notes', list);
};
A.noteDefs([
  { id: 'roll.draw', args: {}, label: 'DRAW', short: 'DRAW', icon: 'pencil', keys: ['d'], shadows: ['keys.note'], on: () => U.roll.tool === 0, tip: 'Draw notes. Click a note to remove it', gen: () => ({}), run: () => { U.roll.tool = 0; } },
  { id: 'roll.select', args: {}, label: 'SELECT', short: 'SELECT', icon: 'noteSelect', keys: ['s'], shadows: ['keys.note'], on: () => U.roll.tool === 1, tip: 'Select notes to move or edit them', gen: () => ({}), run: () => { U.roll.tool = 1; } },
  // the other tools (0 draws, 1 selects, 2 makes a SUB): each a way to press on the notes, and what it does is a command below
  ...(/** @type {[string, number, string, string, string][]} */ ([['roll.brush', 3, 'BRUSH', 'noteHit', 'Paint notes along the grid'], ['roll.line', 8, 'LINE', 'noteSlide', 'Draw a run in one stroke. Over notes, they keep their rhythm and take the line'], ['roll.eraser', 4, 'ERASER', 'eraser', 'Drag over notes to remove them'], ['roll.scissors', 5, 'SCISSORS', 'noteSplit', 'Click inside a note to cut it there'],
    ['roll.glue', 6, 'GLUE', 'noteJoin', 'Click a note to join it to the next one at its pitch'], ['roll.loudness', 7, 'LOUDNESS', 'noteVelocity', 'Drag a note up or down to change its velocity']])).map(([id, v, label, icon, tip]) => /** @type {CommandSpec} */ ({ id, args: {}, label, short: label, icon, tip, on: () => U.roll.tool === v, gen: () => ({}), run: () => { U.roll.tool = v; } })),
  { id: 'roll.snap', whyNot: 'The grid is from 0 to 64 steps', args: { value: 'num', rhythm:'bool?' }, label: 'SNAP', icon: 'noteQuantise', tip: 'The grid that drawing and moving keep to, in steps. 0 is off', when: (c, a) => a.value >= 0 && a.value <= 64, gen: (c, r) => ({ value: [0, 1, 2, 4, 16][rnd(r, 5)] }), run: (c, a) => { U.roll.snap = a.value; U.roll.rhythm = !!a.rhythm; } },
  { id: 'pattern.key', whyNot: (c, a) => a.copy != null && !c.tr.patterns[a.copy] ? 'This track has no such pattern to copy' : 'A track holds 64 patterns', args: { i: 'int', copy: 'int?' }, icon: 'steps',
    label: () => /** @type {any} */ (window).S88L10n.t('drum-key-pattern'),
    tip: (c, a) => /** @type {any} */ (window).S88L10n.t(a.copy == null ? 'drum-key-pattern-tip' : 'drum-key-copy-tip'),
    writes: ['tracks.*.patterns', 'tracks.*.cur'],
    when: (c, a) => a.i >= 0 && a.i < E.PATTERNS_MAX && (a.copy == null || !!c.tr.patterns[a.copy]),
    gen: (c, r) => ({ i: rnd(r, c.tr.patterns.length) }),
    run: (c, a) => {
      const doc = window.S88Doc, mark = doc.mark(), patterns = c.tr.patterns.slice();
      const path = ['tracks', c.t, 'patterns'], ops = [];
      // Patterns form a dense list. Leave intervening keys silent and
      // preserve every existing index (including scene references).
      while (patterns.length <= a.i) {
        const p = E.newPattern(E.nextPatternName({ ...c.tr, patterns }), 16);
        ops.push(O.insert(path, patterns.length, p));
        patterns.push(p);
      }
      if (a.copy != null && a.copy !== a.i) {
        const copy = O.clone(patterns[a.copy]);
        delete copy.chalk;
        for (const n of copy.notes) delete n.ink;
        copy.name = patterns[a.i].name;
        ops.push(O.set([...path, a.i], copy));
      }
      const label = /** @type {any} */ (window).S88L10n.t(a.copy == null ? 'drum-key-pattern' : 'drum-key-copy');
      if (ops.length && !doc.dispatch(ops, { label })) return false;
      if (!ops.length && c.p === a.i && !A.playing()) return C.SAME;
      A.transport({ type: 'LAUNCH_PATTERN', t: c.t, p: a.i });
      if (ops.length) doc.gather(mark, label);
    } },
  { id: 'pattern.launch', whyNot: c => 'This track has patterns 1 to ' + c.tr.patterns.length, args: { i: 'int' }, label: 'PATTERN', noIcon: 'its label is the pattern', short: (c, a) => (c.tr.patterns[a.i] || {}).name, on: (c, a) => c.p === a.i, when: (c, a) => !!c.tr.patterns[a.i],
    tip: (c, a) => { const q = c.tr.patterns[a.i]; return q ? `Pattern ${q.name}, ${q.len} steps. ` + (A.playing() ? 'Plays from the next bar' : 'Click to edit it') : ''; }, gen: (c, r) => ({ i: rnd(r, c.tr.patterns.length) }),
    run: (c, a) => { A.transport({ type: 'LAUNCH_PATTERN', t: c.t, p: a.i }); } },
  // (the pattern that the engine has, and that playing is written into: the page sets it before it records. Nothing that a person undoes)
  { id: 'pattern.hand', place: 'tracks.$t.cur', args: { t: 'int', value: 'int' }, writes: ['tracks.*.cur'], label: 'PATTERN IN HAND', noIcon: 'for scripts', tip: 'Take a pattern of a track in hand: it is the one that is open, and that recording writes into', when: (c, a) => !!c.s.tracks[a.t]?.patterns[a.value], whyNot: (c, a) => c.s.tracks[a.t] ? 'The track has no such pattern' : 'There is no such track',
    gen: (c, r) => ({ t: c.t, value: rnd(r, c.tr.patterns.length) }), examples: [{ say: 'The second pattern of track 1', args: { t: 0, value: 1 } }], run: (c, a) => c.s.tracks[a.t].cur === a.value ? [] : [O.set(['tracks', a.t, 'cur'], a.value)] },
  { id: 'pattern.new', args: {}, whyNot: 'A track holds 64 patterns at most', label: 'NEW PATTERN', icon: 'plus', requires: ['patterns.room'], tip: 'A new empty pattern', gen: () => ({}), run: c => E.addPattern(c.s, c.t, E.nextPatternName(c.tr), c.pat.len) },
  { id: 'pattern.duplicate', args: {}, whyNot: 'A track holds 64 patterns at most', label: 'DUPLICATE PATTERN', icon: 'dup', requires: ['patterns.room'], tip: 'Duplicate this pattern', gen: () => ({}), run: c => E.duplicatePattern(c.s, c.t, c.p) },
  { id: 'pattern.remove', args: {}, whyNot: 'A track keeps at least one pattern', label: 'DELETE PATTERN', icon: 'trash', requires: ['patterns.more'], tip: 'Delete this pattern and its clips', gen: () => ({}), run: c => E.deletePattern(c.s, c.t, c.p) },
  { id: 'pattern.put', args: { pattern: 'obj' }, label: 'PUT A PATTERN IN', icon: 'dup', when: (c, a) => !!a.pattern && Array.isArray(a.pattern.notes), whyNot: 'Give it a pattern, with its notes', tip: 'A whole pattern (its notes, lanes and length) in the place of this one, which keeps its name', gen: c => ({ pattern: O.clone(c.pat) }), run: (c, a) => {
      const p={mangles:[],lanes:[],len:c.pat.len,...O.clone(a.pattern),name:c.pat.name};
      delete p.chalk;
      for (const n of p.notes) delete n.ink;
      return A.selectAfterEdit(c,[O.set(['tracks',c.t,'patterns',c.p],p)],[]);
     } },
  { id: 'pattern.clear', args: {}, label: 'INIT PATTERN', icon: 'init', tip: 'Clear every note and lane', gen: () => ({}), run: c => { Host.say('Cleared ' + c.pat.name); return A.selectAfterEdit(c,E.clearPattern(c.s,c.t,c.p),[]); } },
  { id: 'groove.save', outside: 'it keeps something on this computer', args: {}, label: 'SAVE AS GROOVE…', icon: 'save', tip: 'Keep this pattern as a groove preset', prompt: { title: 'SAVE GROOVE', text: 'A name for this groove:', value: c => c.pat.name }, gen: (c, r) => ({ value: 'G' + rnd(r, 99) }),
    run: (c, a) => L.saveUser('grooves', a.value, { name: a.value, mode: c.tr.mode, pattern: A.clone(c.pat) }).then(() => { Host.say('Saved groove ' + a.value); }) },
  // into THE LIBRARY (spec 50): this pattern, kept with the track's kind (a drum track's among the drum patterns, the
  // others among the themes), never under a factory pattern's name
  { id: 'library.keep', outside: 'it keeps something on this computer', args: {}, label: 'KEEP IN THE LIBRARY…', icon: 'save', tip: 'Keep this pattern in THE LIBRARY, with the factory\'s drum patterns and themes', prompt: { title: 'KEEP IN THE LIBRARY', text: 'A name for this pattern:', value: c => c.pat.name }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    when: c => c.tr.mode !== 4 && c.pat.notes.length > 0, whyNot: 'A pattern with notes, on a track that is not AUDIO',
    run: (c, a) => { const name = String(a.value || '').toUpperCase().trim().slice(0, 32);
      if (!name || A.patternLibrary().some(r => r.src !== 'USER' && r.name === name)) { Host.say(name ? name + ' is a factory pattern\'s name' : 'It needs a name'); return; }
      const mode = c.tr.mode === 3 ? 3 : c.tr.mode === 2 ? 1 : c.tr.mode;
      return L.saveUser('library', name, { name, mode, kind: mode === 3 ? 'DRUMS' : 'THEME', pattern: A.clone(c.pat) }).then(() => { Host.say('Kept ' + name + ' in the library'); }); } },
  { id: 'pattern.name', args: {}, label: 'PATTERN NAME', noIcon: 'text', tip: 'Rename the pattern', value: { path: c => ['tracks', c.t, 'patterns', c.p, 'name'] }, gen: (c, r) => ({ value: 'P' + rnd(r, 99) }) },
  { id: 'pattern.length', args: {}, label: 'STEPS', short: 'STEPS', noIcon: 'a number', tip: 'Pattern length in steps', value: { path: c => ['tracks', c.t, 'patterns', c.p, 'len'], also: (c, a, v) => E.setPatternLength(c.s, c.t, c.p, v).slice(1) }, gen: (c, r) => ({ value: 1 + rnd(r, 64) }) },
  { id: 'pattern.double', args: { to: 'int?' }, writes: ['tracks.*.patterns'], label: 'DOUBLE', short: 'DOUBLE', icon: 'noteRepeat', whyNot: (c, a) => a.to != null && a.to <= c.pat.len ? 'The pattern is as long as that already' : 'A pattern holds 256 steps at most',
    when: (c, a) => longer(c, a) <= 256 && longer(c, a) > c.pat.len, tip: 'Make the pattern twice as long, or as long as you say, with its notes going round again', gen: () => ({}),
    run: (c, a) => {
      // (each time round begins as many steps later: once, when it is twice as long)
      const was = c.pat.len, to = longer(c, a), ops = E.setPatternLength(c.s, c.t, c.p, to), d = O.applyAll(c.s, ops), turns = Array.from({ length: Math.ceil(to / was) - 1 }, (_, i) => (i + 1) * was);
      const l = /** @type {any} */ (c.pat).spans; // (the clips in it, again too)
      if (l) ops.push(O.set(['tracks', c.t, 'patterns', c.p, 'spans'], l.concat(turns.flatMap(by => l.map((/** @type {any} */ q) => ({ ...q, s: q.s + by })).filter((/** @type {any} */ q) => q.s < to)))));
      return ops.concat(E.addNotes(d, c.t, c.p, turns.flatMap(by => c.pat.notes.filter(n => n.s < was && n.s + by < to).map(n => /** @type {Note} */ (Object.assign({}, n, { s: n.s + by, id: 0, lines: [] }))))));
    } },
  // a track's feel (the engine's humanize and groove, Mangles.cpp humanizeNote): HUMAN drifts each note's time and
  // velocity a little, the same on every play; GROOVE plays the whole track late (+) or early (-), half a step at most
  { id: 'track.human', args: {}, label: 'HUMAN', short: 'HUMAN', noIcon: 'a number', tip: 'How loosely the track plays: each note a little off in time and level',
    value: { path: c => ['tracks', c.t, 'human'], min: 0, max: 100, def: 0 }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'track.decay', args: {}, label: 'LENGTH', short: 'LENGTH', noIcon: 'a number', tip: 'How long the sounds of the track ring: 50 as they are made, less for shorter, more for longer',
    value: { path: c => ['tracks', c.t, 'decay'], min: 0, max: 100, def: 50 }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'track.dynamics', args: {}, label: 'DYNAMICS', short: 'DYNAMICS', noIcon: 'a number', tip: 'How far apart its loud and soft notes are: 100 as written, 0 all alike, 200 twice as far',
    value: { path: c => ['tracks', c.t, 'dynamics'], min: 0, max: 200, def: 100 }, gen: (c, r) => ({ value: rnd(r, 201) }) },
  { id: 'track.groove', args: {}, label: 'LATE', short: 'LATE', noIcon: 'a number', tip: 'The track played late, up to half a step, or early below 0',
    value: { path: c => ['tracks', c.t, 'groove'], min: -100, max: 100, def: 0 }, gen: (c, r) => ({ value: rnd(r, 201) - 100 }) },
  { id: 'track.shuffle', args: {}, label: 'SHUFFLE', short: 'SHUFFLE', noIcon: 'a number', tip: "Every second sixteenth of this track late, on top of the song's swing. 100 is half a sixteenth",
    value: { path: c => ['tracks', c.t, 'shuffle'], min: 0, max: 100, def: 0 }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'track.div', args: {}, label: 'STEP', short: 'STEP', noIcon: 'a choice', tip: 'How long each step is', value: { path: c => ['tracks', c.t, 'div'], choices: () => D.DIVS }, gen: (c, r) => ({ value: rnd(r, 5) }) },
  { id: 'notes.abc', args: {}, label: 'COPY ABC', short: 'ABC', icon: 'dup', requires: ['!drum'], tip: 'Copy this pattern as standard ABC 2.2 music notation', gen: () => ({}),
    outside: 'it puts words on the clipboard', when: () => !!/** @type {any} */ (window).S88Abc, whyNot: 'Nothing here writes ABC',
    run: async c => {
      const Abc = /** @type {any} */ (window).S88Abc;
      const text = Abc.patternToAbc(c.pat, { bpm: c.s.bpm || 120, key: c.s.key || 0, minor: String(c.s.scale || '').toLowerCase().includes('min') || Number(c.s.scale) === 1 });
      if (!await Host.copy(text)) { Host.say('Nothing here can copy for you'); return false; }
      Host.say('Copied ABC 2.2 notation for ' + (c.pat.name || 'pattern'));
    } },
  { id: 'notes.svg', args: {}, label: 'SAVE SVG', short: 'SVG', icon: 'dup', requires: ['!drum'], tip: 'Save this pattern as a drawn score, an SVG file', gen: () => null,
    outside: 'it hands over a file', when: () => !!(/** @type {any} */ (window).S88ScoreEngrave || /** @type {any} */ (window).S88Abc), whyNot: 'Nothing here draws a score',
    run: c => {
      const Eng = /** @type {any} */ (window).S88ScoreEngrave;
      const Abc = /** @type {any} */ (window).S88Abc;
      let svg = '';
      if (Eng && Eng.renderPattern) {
        const res = Eng.renderPattern(c.s, c.t, c.p, { width: 900 });
        svg = res ? res.svg : '';
      } else if (Abc) {
        const text = Abc.patternToAbc(c.pat, { bpm: c.s.bpm || 120, key: c.s.key || 0, minor: String(c.s.scale || '').toLowerCase().includes('min') || Number(c.s.scale) === 1 });
        svg = Abc.svgFile(text, { width: 900 });
      }
      if (!svg) { Host.say('There are no notes to draw'); return false; }
      if (!A.give((c.pat.name || 'score').replace(/[^a-z0-9_-]/gi, '_') + '.svg', new TextEncoder().encode(svg), 'image/svg+xml')) return false;
      Host.say('Saved the score as SVG');
    } },
  { id: 'roll.fold', args: { value: 'int' }, label: 'FOLD', short: 'FOLD', icon: (c,a)=>foldChoices[a.value ?? foldMode()]?.icon || 'fold',
    tip:(c,a)=>D.FOLD_TIP[a.value ?? foldMode()], opts:()=>foldChoices, get:foldMode, gen: (c,r)=>({value:rnd(r,foldChoices.length)}),
    run:(c,a)=>{ if (!foldChoices[a.value]) return;
      U.roll.fold=a.value;
    } },
  { id: 'roll.under', args: { value: 'str' }, label: 'LANE UNDER THE NOTES', short: 'LANE', icon: 'noteVelocity', tip: 'What the lane under the notes shows, and a drag in it sets: v, velocity; p, chance; r, repeats',
    words: ['velocity lane', 'chance lane', 'probability', 'repeats'], whyNot: 'Give v, p or r', get: () => U.roll.under, when: (c, a) => ['v', 'p', 'r'].includes(a.value), gen: (c, r) => ({ value: 'vpr'[rnd(r, 3)] }),
    run: (c, a) => { U.roll.under = a.value; } },
  { id: 'roll.chord', args: { value: 'int', keep: 'bool?' }, label: 'DRAW CHORDS', short: 'DRAW', icon:(c,a)=>drawChoices[a.value ?? drawMode(c)]?.icon || 'chord',
    tip:(c,a)=>rollOptions(c)[a.value ?? drawMode(c)]?.tip || 'Draw single notes or chords', opts:rollOptions,
    get:drawMode, gen:(c,r)=>({value:c.mono?0:rnd(r,drawChoices.length)}),
    run:(c,a)=>{ if (drawChoices[a.value] && (!c.mono || !a.value)) { U.roll.chord=a.value; if (!a.keep) U.roll.tool=0; } } },
  { id: 'track.snap', place: 'tracks.@track.snap', toggles: true, args: {}, label: 'SNAP TO SCALE', icon: 'scale', on: c => !!c.tr.snap, tip: 'Keep drawn notes in the scale', gen: () => ({}), run: c => [O.set(['tracks', c.t, 'snap'], c.tr.snap ? 0 : 1)] },
  { id: 'notes.transpose', args: { d: 'int' }, writes: ['tracks.*.patterns'], whyNot: 'Drum hits do not transpose', label: 'TRANSPOSE', icon: (c, a) => a.d < 0 ? 'noteLower' : 'noteRaise', tip: (c, a) => 'Transpose ' + (hasSel(c) ? 'the selected notes' : 'every note') + (a.d < 0 ? ' down' : ' up') + ' a semitone', requires: ['!drum'], gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { const idx = hasSel(c) ? sel(c) : c.pat.notes.map((_, i) => i); if (!idx.length) Host.say('This pattern has no notes'); return E.setNotes(c.s, c.t, c.p, idx, nt => ({ n: clamp(nt.n + a.d, 0, 127) })); } },
  // (a note keeps what it is given: slide, accent, its words; WORDS writes the syllables onto the notes added as
  // words.set does, one an onset, so a sung line is one command)
  { id: 'note.add', args: { mono: 'bool?', notes: 'list', words: 'str|list?' }, label: 'DRAW A NOTE', icon: 'pencil', tip: 'Draw a note (or a chord)',
    when: (c, a) => Array.isArray(a.notes) && a.notes.length > 0 && a.notes.every(n => n.s >= 0 && n.s < 256 && n.n >= 0 && n.n <= (c.drum ? M.padsOf(c.tr) - 1 : 127)) && !(a.words != null && c.drum),
    whyNot: (c, a) => a.words != null && c.drum ? 'Drum hits sing no words' : !Array.isArray(a.notes) || !a.notes.length ? 'Give it a note: [0, "C4", 4], its step, its pitch and how many steps long' : c.drum ? `On drums a note is a pad, 0 to ${M.padsOf(c.tr) - 1}` : 'A note is on a step from 0 to 255, and from 0 to 127 high',
    spares: ['note.edit'], examples: [{ say: 'one note', args: { notes: [{ s: 0, n: 60, l: 4 }] } }],
    gen: (c, r) => { const s = rnd(r, c.pat.len), n = c.drum ? rnd(r, M.padsOf(c.tr)) : 36 + rnd(r, 48); return { notes: [{ s, n, l: 1 + rnd(r, 4) }], mono: c.mono }; },
    run: (c, a) => { const ops = a.mono ? E.removeNotes(c.s, c.t, c.p, c.pat.notes.map((q, i) => q.s === a.notes[0].s ? i : -1).filter(i => i >= 0)) : []; const d0 = ops.length ? O.applyAll(c.s, ops) : c.s;
      const add = E.addNotes(d0, c.t, c.p, a.notes.map(writtenNote)), syl = sylsOf(a.words);
      // (one note at a time: the note drawn takes the word of the one it is drawn over)
      const word = a.mono && c.pat.notes.find(q => q.s === a.notes[0].s && (q.w || q.ph)), first = /** @type {any} */ (add[0])?.items?.[0];
      if (word && first && !first.w && !first.ph) for (const k of /** @type {const} */ (['w', 'ph'])) if (word[k]) first[k] = word[k];
      if (!syl.length) return ops.concat(add);
      // (the onsets the syllables reach: a note past the last keeps its own word)
      const n0 = d0.tracks[c.t].patterns[c.p].notes.length, d1 = O.applyAll(d0, add), tr = d1.tracks[c.t], pat = tr.patterns[c.p];
      const idxs = A.W.onsets(pat, a.notes.map((/** @type {Note} */ _, /** @type {number} */ k) => n0 + k)).slice(0, syl.length).flat();
      return ops.concat(add, A.W.write(Object.assign({}, c, { s: d1, tr, pat }), idxs, syl)); } },
  { id: 'note.chord', args: { l: 'num?', n: 'int', s: 'int', shape: 'str?', v: 'int?' }, writes: ['tracks.*.patterns'], label: 'STAMP A CHORD', icon: 'chord', tip: 'A chord of the scale on this root: ' + M.CHORDS.slice(1).join(', '), when: (c, a) => !c.drum && a.s >= 0 && a.s < c.pat.len && M.CHORDS.includes(a.shape || 'TRIAD') && chordAt(c, a).length > 0,
    whyNot: (c, a) => c.drum ? 'Drums play no chords' : !M.CHORDS.includes(a.shape || 'TRIAD') ? 'shape is ' + M.CHORDS.join(', ') : 'No complete shape of the scale has this root', gen: (c, r) => ({ s: rnd(r, c.pat.len), n: 48 + KS(c.s).key, shape: M.CHORDS[1 + rnd(r, M.CHORDS.length - 1)], l: 1 + rnd(r, 4) }),
    run: (c, a) => addAndSelect(c, chordAt(c, a).map(n => newNote(a.s, n, noteFields({ l: a.l ?? 4, v: a.v ?? 96 })))) },
  { id: 'note.remove', whyNot: c => c.pat.notes.length ? 'The pattern has no such note' : 'The pattern is empty', args: { i: 'int' }, label: 'REMOVE A NOTE', icon: 'eraser', tip: 'Remove the note', when: (c, a) => !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length) } : null, run: (c, a) => { U.roll.sel = []; return E.removeNotes(c.s, c.t, c.p, [a.i]); } },
  { id: 'note.edit', whyNot: (c, a) => c.pat.notes[a.i] ? 'The note does not fit there' : 'The pattern has no such note', args: { i: 'int', l: 'num?', n: 'int?', o: 'num?', s: 'int?' }, label: 'MOVE A NOTE', icon: 'hand', tip: 'Move the note, or lengthen it. o is its place off the step, in hundredths', when: (c, a) => !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length), s: rnd(r, c.pat.len), l: 1 + rnd(r, 4) } : null,
    run: (c, a) => { return E.setNote(c.s, c.t, c.p, a.i, fieldsGiven(c, { s: a.s, n: a.n, o: a.o, l: a.l })); } },
  { id: 'notes.erase', whyNot: 'Choose notes of this pattern first', args: { idxs: 'list' }, writes: ['tracks.*.patterns'], label: 'ERASE NOTES', icon: 'eraser', tip: 'Remove these notes and keep the others selected', when: (c, a) => Array.isArray(a.idxs) && a.idxs.length > 0 && a.idxs.every((/** @type {number} */ i) => !!c.pat.notes[i]), gen: (c, r) => c.pat.notes.length ? { idxs: [rnd(r, c.pat.notes.length)] } : null,
    run: (c, a) => { const gone = [...new Set(/** @type {number[]} */ (a.idxs))]; return A.selectAfterEdit(c, E.removeNotes(c.s, c.t, c.p, gone), sel(c).filter(i => !gone.includes(i)).map(i => i - gone.filter(g => g < i).length)); } },
  { id: 'notes.set', args: { to: 'list' }, writes: ['tracks.*.patterns'], label: 'SET NOTES', icon: 'noteVelocity', tip: 'Set what is given of each note: [note, {v, p, l, o, s, n, r, rv, a, g, c, f}]', whyNot: 'Give each note as [its number, what to set]', when: (c, a) => Array.isArray(a.to) && a.to.length > 0 && a.to.every((/** @type {any} */ x) => Array.isArray(x) && !!c.pat.notes[x[0]] && !!x[1] && typeof x[1] === 'object'), gen: (c, r) => c.pat.notes.length ? { to: [[rnd(r, c.pat.notes.length), { v: 1 + rnd(r, 127), o: rnd(r, 41) - 20 }]] } : null,
    run: (c, a) => a.to.flatMap((/** @type {[number, any]} */ [i, x]) => E.setNote(c.s, c.t, c.p, i, fieldsGiven(c, x))) },
  { id: 'notes.shape', args: { line: 'list', idxs: 'list?' }, writes: ['tracks.*.patterns'], label: 'DRAW A NEW LINE', icon: 'pencil', tip: 'Notes keep their rhythm and take the pitches of a line, given as [step, pitch] points. Between two points it goes straight', whyNot: 'Give the line as [step, pitch] points, over notes that are there', words: ['contour', 'reshape', 'curve', 'melody shape', 'rhythm first'],
    when: (c, a) => !c.drum && Array.isArray(a.line) && a.line.length > 0 && a.line.every((/** @type {any} */ q) => Array.isArray(q) && q[0] >= 0 && q[1] >= 0 && q[1] <= 127) && shaped(c.pat.notes, a.line, (_, n) => ({ n }), a.idxs).length > 0, gen: (c, r) => c.pat.notes.length && !c.drum ? { line: [[0, 48 + rnd(r, 12)], [c.pat.len / 2, 60 + rnd(r, 12)], [c.pat.len, 48 + rnd(r, 12)]] } : null,
    run: (c, a) => { const from = c.s.sections.slice(0, U.arrange?.at || 0).reduce((v, q) => v + q.bars * 16, 0); return shaped(c.pat.notes, a.line, (s, n) => (c.view ? A.lock.row(c.s, c.t, c.view.step(Math.round(s)), n) : A.lock.put(c.s, c.t, from + s, n)), a.idxs).flatMap(([i, x]) => E.setNote(c.s, c.t, c.p, i, x)); } },
  { id: 'notes.put', args: { notes: 'list?', parts: 'list?', k: 'int?', chords: 'list?' }, writes: ['tracks.*.patterns', 'tracks.*.follow', 'scenes', 'progs'], label: 'WRITE THE NOTES', icon: 'pencil', tip: 'These notes in place of all the pattern has. Or parts, each { t, name, notes, len }: a new pattern of its track, which part k of the song plays from here on, with chords of its own if they are given', whyNot: (c, a) => a.parts ? partsIssue(c.s, a.parts, c.t) : 'Give each note as {s, n}', when: (c, a) => a.parts ? !partsIssue(c.s, a.parts, c.t) : NOTES(a.notes), gen: (c, r) => ({ notes: c.pat.notes.filter(() => r() < 0.8).map(n => Object.assign({}, n)) }),
    examples: [{ say: 'Three notes, and no others', args: { notes: [{ s: 0, n: 60, l: 4 }, { s: 4, n: 64, l: 4 }, { s: 8, n: 67, l: 8 }] } }, { say: 'A new pattern of track 2, in the first part', args: { k: 0, parts: [{ t: 1, name: 'BASS', len: 16, notes: [{ s: 0, n: 36, l: 8 }] }] } }],
    run: (c, a) => { if (a.parts) return A.partNotes(c.s, a.k ?? (U.arrange?.at || 0), a.parts, c.t, a.chords); const ns = a.notes.map(writtenNote).map(onPads(c.tr)); return O.equal(ns, c.pat.notes) ? [] : A.selectAfterEdit(c, [O.set(['tracks', c.t, 'patterns', c.p, 'notes'], ns)], []); } },
  { id: 'note.split', args: { i: 'int', at: 'num' }, writes: ['tracks.*.patterns'], label: 'CUT A NOTE', icon: 'noteSplit', tip: 'Cut the note in two at a step', whyNot: 'Cut inside a note, on a step', when: (c, a) => { const n = c.pat.notes[a.i], at = Math.round(a.at); return !c.drum && !!n && at > n.s && at < n.s + NL(n); }, gen: (c, r) => { const i = c.drum ? -1 : c.pat.notes.findIndex(n => NL(n) > 1); return i < 0 ? null : { i, at: c.pat.notes[i].s + 1 }; },
    run: (c, a) => { const n = c.pat.notes[a.i], at = Math.round(a.at); return E.setNote(c.s, c.t, c.p, a.i, { l: at - n.s }).concat(E.addNotes(c.s, c.t, c.p, [E.unsaid(/** @type {Note} */ (Object.assign({}, n, { s: at, l: n.s + NL(n) - at, id: 0, lines: [] })))])); } },
  { id: 'note.join', args: { i: 'int' }, writes: ['tracks.*.patterns'], label: 'JOIN TO THE NEXT', icon: 'noteJoin', tip: 'Join the note to the next one at its pitch', whyNot: 'No later note at this pitch to join', when: (c, a) => !c.drum && nextSame(c, a.i) >= 0, gen: c => { const i = c.drum ? -1 : c.pat.notes.findIndex((_, k) => nextSame(c, k) >= 0); return i < 0 ? null : { i }; },
    run: (c, a) => { const j = nextSame(c, a.i), n = c.pat.notes[a.i], q = c.pat.notes[j]; return A.selectAfterEdit(c, E.setNote(c.s, c.t, c.p, a.i, { l: Math.max(NL(n), q.s + NL(q) - n.s) }).concat(E.removeNotes(c.s, c.t, c.p, [j])), [a.i - (j < a.i ? 1 : 0)]); } },
  { id: 'sel.set', args: { add: 'bool?', idxs: 'list' }, label: 'SELECT NOTES', icon: 'noteSelect', tip: 'Select these notes', gen: (c, r) => ({ idxs: c.pat.notes.map((_, i) => i).filter(() => r() < 0.4), add: r() < 0.3 }),
    run: (c, a) => { setSel(c, (a.add ? sel(c) : []).concat(a.idxs || [])); } },
  { id: 'sel.toggle', whyNot: c => c.pat.notes.length ? 'The pattern has no such note' : 'The pattern is empty', args: { i: 'int' }, label: 'SELECT A NOTE', icon: 'noteSelect', tip: 'Add the note to the selection, or take it away', when: (c, a) => !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length) } : null,
    run: (c, a) => { const s0 = sel(c); setSel(c, s0.includes(a.i) ? s0.filter(i => i !== a.i) : s0.concat(a.i)); } },
  { id: 'sel.all', args: {}, label: 'SELECT ALL', icon: 'noteAll', keys: ['cmd+a'], tip: 'Select every note of the pattern', gen: () => ({}), run: c => { setSel(c, c.pat.notes.map((_, i) => i)); } },
  { id: 'sel.none', needs: selNeeds, args: {}, shadows: ['aud.stop'], whyNot: 'No notes are selected', label: 'SELECT NONE', icon: 'noteNone', keys: ['esc'], requires: ['notes.sel'], tip: 'Deselect the notes and keep them in the pattern', gen: () => ({}), run: () => { U.roll.sel = []; } },
  { id: 'sel.nudge', needs: selNeeds, args: { dn: 'int?', ds: 'num?', exact: 'bool?', wrap: 'bool?' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'NUDGE',
    icon: (c,a) => {
      if (!a.dn) return a.ds<0?'noteEarlier':'noteLater';
      if (c.drum) return a.dn<0?'left':'right';
      if (Math.abs(a.dn)===octaveOf(c)) return a.dn<0?'noteOctaveDown':'noteOctaveUp';
      return a.dn<0?'noteLower':'noteRaise';
    },
    keys: ['left', 'right', 'up', 'down', 'shift+left', 'shift+right', 'shift+up', 'shift+down'], requires: ['notes.sel'],
    keyArgs: (c, key) => { const big = /shift/.test(key), d = /left|down/.test(key) ? -1 : 1; return /left|right/.test(key) ? { ds: d * (big ? A.arrangeParts.stepsPerBar(c.tr.div) : 1) } : { dn: d * (big ? (c.drum ? 1 : octaveOf(c)) : 1) }; },
    tip: (c,a) => a.ds ? 'Move the selection '+Math.abs(a.ds)+(Math.abs(a.ds)===1?' step':' steps')+(a.ds<0?' earlier':' later')
      : !a.dn ? 'Nudge the selection' : c.drum ? 'Move hits to the '+(a.dn<0?'previous':'next')+' pad'
      : (a.dn<0?'Lower':'Raise')+' selected notes'+(Math.abs(a.dn)===octaveOf(c)?' by an octave':c.tr.snap?' in the scale':M.octave(c.s,c.tr)?' by a key of the tuning':' by a semitone'), gen: (c, r) => r() < 0.5 ? { ds: r() < 0.5 ? -1 : 1 } : { dn: r() < 0.5 ? -1 : 12 }, run: (c, a) => /** @type {RunnableCommand} */ (C.get('sel.move')).run(c, a) },
  { id: 'sel.move', needs: selNeeds, args: { dn: 'int', ds: 'num', exact: 'bool?', wrap: 'bool?' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'MOVE THE SELECTION',
    icon: (c,a) => a.ds && !a.dn ? a.ds<0?'noteEarlier':'noteLater' : 'hand', requires: ['notes.sel'],
    tip: (c,a) => !a.dn && Math.abs(a.ds)===A.arrangeParts.stepsPerBar(c.tr.div)/4
      ? 'Move the selection one beat '+(a.ds<0?'earlier':'later')+' ('+Math.abs(a.ds)+' steps)' : 'Move the selected notes. Part of a step leaves the grid; exact ignores the scale; wrap goes round the end', gen: (c, r) => ({ ds: rnd(r, 5) - 2, dn: rnd(r, 5) - 2 }),
    run: (c, a) => { const idx = sel(c), whole = Number.isInteger(a.ds || 0), at = (/** @type {Note} */ n) => whole ? n.s : noteAt(n), ns = idx.map(i => c.pat.notes[i]);
      const room = Math.min(...ns.map(n => rowLength(c, movedNote(c, n, { ...a, ds: 0 }).n) - (whole ? 1 : 0.01) - at(n))), ds = a.wrap ? a.ds || 0 : clamp(a.ds || 0, -Math.min(...ns.map(at)), Math.max(0, room)); // Hidden notes must not pull a pitch edit backwards.
      return E.setNotes(c.s, c.t, c.p, idx, nt => movedNote(c, nt, { ...a, ds })); } },
  { id: 'sel.copyTo', needs: selNeeds, args: { dn: 'int', ds: 'num', exact: 'bool?' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'COPY NOTES THERE', icon: 'noteCopy', requires: ['notes.sel'], tip: 'Copy the selected notes this many steps and rows away, and select the copies', gen: (c, r) => ({ ds: rnd(r, 5) - 2, dn: rnd(r, 5) - 2 }),
    run: (c, a) => addAndSelect(c, sel(c).map(i => c.pat.notes[i]).map(n => /** @type {Note} */ (Object.assign({}, n, movedNote(c, n, a), { id: 0, lines: [] }))).filter(n => n.s >= 0 && n.s < rowLength(c, n.n))) },
  { id: 'sel.stretch', needs: tuneNeeds, args: { dl: 'num' }, writes: ['tracks.*.patterns'], whyNot: c => c.drum ? 'Drum hits have no length' : 'Select some notes first', label: 'STRETCH NOTES', icon: 'noteLengthen', requires: ['notes.sel', '!drum'], tip: 'Lengthen the selected notes by part of a step, off the grid', gen: (c, r) => ({ dl: r() }),
    run: (c, a) => setSelNotes(c, nt => ({ l: Math.max(0.1, Math.round((NL(nt) + a.dl) * 100) / 100) })) },
  { id: 'sel.length', needs: tuneNeeds, args: { dl: 'int' }, writes: ['tracks.*.patterns'], whyNot: c => c.drum ? 'Drum hits have no length' : 'Select some notes first', label: (c,a) => a.dl<0?'SHORTEN NOTES':a.dl>0?'LENGTHEN NOTES':'CHANGE NOTE LENGTH',
    icon: (c,a) => a.dl<0?'noteShorten':'noteLengthen', requires: ['notes.sel', '!drum'], tip: (c,a) => (a.dl<0?'Shorten':a.dl>0?'Lengthen':'Change the length of')+' selected notes without moving their starts', gen: (c, r) => ({ dl: rnd(r, 5) - 2 }), run: (c, a) => setSelNotes(c, nt => ({ l: Math.max(1, nt.l + (a.dl || 0)) })) },
  { id: 'sel.velocity', needs: selNeeds, args: { v: 'int' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'VELOCITY OF THE SELECTION', icon: 'noteVelocity', requires: ['notes.sel'], tip: 'Velocity of the selected notes', gen: (c, r) => ({ v: 1 + rnd(r, 127) }), run: (c, a) => setSelNotes(c, () => ({ v: clamp(Math.round(a.v), 1, 127) })) },
  { id: 'sel.remove', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'DELETE NOTES', icon: 'trash', keys: ['backspace', 'delete'], requires: ['notes.sel'], tip: 'Remove the selected notes', gen: () => ({}), run: c => A.selectAfterEdit(c, E.removeNotes(c.s, c.t, c.p, sel(c)), []) },
  { id: 'sel.copy', needs: selNeeds, args: {}, whyNot: 'Select some notes first', label: 'COPY', icon: 'noteCopy', keys: ['cmd+c'], requires: ['notes.sel'], tip: 'Copy the selected notes', gen: () => ({}), run: (c, a) => { const ns = sel(c).map(i => c.pat.notes[i]), s0 = Math.min(...ns.map(n => n.s)); U.roll.clip = { notes: ns.map(n => Object.assign({}, n, { s: n.s - s0 })), span: Math.max(...ns.map(n => n.s + NL(n))) - s0, drum: c.drum }; if (a.heardAt != null) {
      const view = window.S88Heard.view(c.s, c.tr, a.heardAt);
      clips.set(U.roll.clip, { t: c.t, keys: ns.map(n => view.read(n).n) });
    }
    Host.say('Copied ' + ns.length + (ns.length===1?' note':' notes')); } },
  { id: 'sel.cut', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'CUT', icon: 'noteCut', keys: ['cmd+x'], requires: ['notes.sel'], tip: 'Copy the selected notes to the clipboard and remove them', gen: () => ({}), run: (c, a) => { /** @type {RunnableCommand} */ (C.get('sel.copy')).run(c, a); return /** @type {RunnableCommand} */ (C.get('sel.remove')).run(c, {}); } },
  { id: 'sel.paste', needs: c => U.roll.clip && U.roll.clip.drum === c.drum ? null : selNeeds(c) || (hasSel(c) ? ['sel.copy', {}] : null), args: { at: 'num?' }, whyNot: pasteProblem, label: 'PASTE', icon: 'notePaste', keys: ['cmd+v'], when: (c, a) => !pasteProblem(c, a), tip: (c, a) => pasteProblem(c, a) || a.at != null && 'Paste at step ' + (Math.floor(a.at) + 1) || A.pasteStatus(c).replace('PASTE AT ','Paste at step ').replace(' FIT',' fit'), gen: () => ({}),
    run: (c, a) => { const cl = U.roll.clip, at = pasteStep(c, a.at), source = a.heardAt != null && cl && clips.get(cl);
      const keys = source && source.t !== c.t ? source.keys : null;
      const notes = /** @type {NonNullable<typeof cl>} */ (cl).notes.map((n, i) => Object.assign({}, n, { s: at + n.s, n: keys?.[i] ?? n.n })).filter(n => n.s < rowLength(c,n.n)); return addAndSelect(c, notes); } },
  { id: 'sel.duplicate', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'DUPLICATE NOTES', icon: 'noteRepeat', keys: ['cmd+d'], requires: ['notes.sel'], tip: 'Duplicate the selection after itself, or a step later where there is no room', gen: () => ({}),
    run: c => { const ns = sel(c).map(i => c.pat.notes[i]), s0 = Math.min(...ns.map(n => n.s)), span = Math.ceil(Math.max(...ns.map(n => n.s + NL(n))) - s0); const by = (/** @type {number} */ d) => ns.map(n => /** @type {Note} */ (Object.assign({}, n, { s: n.s + d, id: 0, lines: [] }))).filter(n => n.s < rowLength(c,n.n)), after = by(span); return addAndSelect(c, after.length ? after : by(1)); } },
  { id: 'sel.flip', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'FLIP', icon: 'noteFlip', requires: ['notes.sel'], tip: c => c.drum ? 'Exchange high and low pad rows' : 'Turn high notes into low ones and low notes into high ones', gen: () => ({}),
    run: c => { const ns = sel(c).map(i => c.pat.notes[i]), lo0 = Math.min(...ns.map(n => n.n)), hi0 = Math.max(...ns.map(n => n.n)); return setSelNotes(c, nt => ({ n: c.drum ? clamp(hi0 + lo0 - nt.n, 0, M.padsOf(c.tr) - 1) : clamp(c.tr.snap ? M.snapToScale(hi0 + lo0 - nt.n, KS(c.s), c.tr) : hi0 + lo0 - nt.n, 0, 127) })); } },
  { id: 'sel.reverse', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'BACKWARDS', icon: 'noteReverse', requires: ['notes.sel'], tip: 'Reverse the order in time. Keep each pitch and duration.', gen: () => ({}),
    run: c => { const ns = sel(c).map(i => c.pat.notes[i]), s0 = Math.min(...ns.map(n => n.s)), e0 = Math.max(...ns.map(n => n.s + Math.max(1, Math.round(NL(n))))); return setSelNotes(c, nt => ({ s: clamp(s0 + e0 - nt.s - Math.max(1, Math.round(NL(nt))), 0, c.pat.len - 1) })); } },
  { id: 'sel.quantize', needs: selNeeds, args: { grid: 'num?', amount: 'int?' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'QUANTISE', icon: 'noteQuantise', requires: ['notes.sel'], tip: 'Move starts to the nearest place on the grid, all the way or part of it',
    gen: (c, r) => ({ grid: [1, 2, 4][rnd(r, 3)], amount: [50, 100][rnd(r, 2)] }), next: (c, a) => [{ command: 'sel.quantize', args: { ...a, amount: a.amount === 50 ? 100 : 50 }, why: a.amount === 50 ? 'All the way to the grid' : 'Half of the way, from how it was played' }], run: quantise },
  { id: 'sel.humanize', needs: selNeeds, args: { amount: 'int?', seed: 'int?' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'HUMANIZE NOTES', icon: 'hand', requires: ['notes.sel'], tip: 'Each note a little off in time and level, another way with another seed', gen: (c, r) => ({ seed: 1 + rnd(r, 999), amount: 5 + rnd(r, 40) }),
    run: (c, a) => { const R = prng(a.seed || 1), amt = clamp(a.amount ?? 28, 0, 50); return setSelNotes(c, nt => { const o = Math.round((R() * 2 - 1) * amt), v = Math.round((R() * 2 - 1) * amt / 2); return { o: nt.s ? o : Math.abs(o), v: clamp((nt.v ?? 100) + v, 1, 127) }; }); } },
  { id: 'sel.legato', needs: tuneNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: c => c.drum ? 'Drum hits have no length' : 'Select some notes first', label: 'LEGATO', icon: 'noteTie', requires: ['notes.sel', '!drum'], tip: 'Hold each selected note until the next one starts', gen: () => ({}),
    run: c => { const at = sel(c).map(i => c.pat.notes[i].s); return setSelNotes(c, nt => ({ l: Math.max(1, Math.min(c.pat.len, ...at.filter(s => s > nt.s)) - nt.s) })); } },
  { id: 'sel.time', needs: selNeeds, args: { by: 'num', from: 'int?' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: (c, a) => a.by < 1 ? 'TWICE AS FAST' : 'TWICE AS SLOW', icon: (c, a) => a.by < 1 ? 'noteShorten' : 'noteLengthen', requires: ['notes.sel'], when: (c, a) => hasSel(c) && a.by > 0 && a.by <= 8, tip: 'Bring the selected notes closer together (by 0.5) or further apart (by 2), from the first of them or from a step', gen: (c, r) => ({ by: r() < 0.5 ? 0.5 : 2 }),
    run: (c, a) => { const from = a.from ?? Math.min(...sel(c).map(i => c.pat.notes[i].s)); return setSelNotes(c, nt => { const end = rowLength(c, nt.n), s = clamp(Math.round(from + (nt.s - from) * a.by), 0, end - 1); return c.drum ? { s } : { s, l: clamp(Math.round(NL(nt) * a.by), 1, Math.max(1, end - s)) }; }); } },
  { id: 'sel.field', needs: selNeeds, args: { k: 'str', value: 'int' }, writes: ['tracks.*.patterns'], whyNot: 'Select some notes first', label: 'NOTE SETTING', noIcon: 'a field', when: (c, a) => hasSel(c) && ['v', 'p', 'c', 'r', 'g', 'a', 'rv', 'f', 'j'].includes(a.k), tip: (c, a) => /** @type {Record<string, string>} */ ({ v: 'Velocity', p: 'The chance it plays', c: 'When it plays: every pass, 1 in 2, or only in a fill', r: 'Repeat the note within its step', g: 'Glide into it from the note before', a: 'Accent it', rv: 'Release velocity: how fast the key comes up (RELEASE VEL)', j: 'How a bow or a breath joins it to the note before; 4 more plucks it, 8 more puts the mute on' })[a.k] || '',
    gen: (c, r) => { const k = ['v', 'p', 'c', 'r', 'g', 'a', 'rv', 'f', 'j'][rnd(r, 9)]; return { k, value: { v: 1 + rnd(r, 127), p: rnd(r, 101), c: rnd(r, 6), r: 1 + rnd(r, 8), g: rnd(r, 2), a: rnd(r, 2), rv: rnd(r, 128), f: rnd(r, 61), j: rnd(r, 16) }[k] }; },
    run: (c, a) => setSelNotes(c, () => ({ [a.k]: a.k === 'rv' ? clamp(Math.round(a.value), 0, 127) : a.k === 'f' ? clamp(a.value, 0, 60) : a.k === 'j' ? clamp(Math.round(a.value), 0, 15) : a.value })) },
  { id: 'rhythm.make', args: { a: 'str?', b: 'str?', n: 'int?', pad: 'int?', x: 'num', y: 'num?', z: 'num?' }, writes: ['tracks.*.patterns'], label: 'A BAR FROM THE RHYTHM CUBE', icon: 'steps',
    when: (c, a) => Number.isFinite(a.x) && !rhythmProblem(c, a), whyNot: rhythmProblem,
    tip: 'Write the row\'s hits from a place in the rhythm cube',
    gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => rhythmWrite(c, a, [clamp(a.x, 0, 127), clamp(a.y || 0, 0, 127), ((a.z || 0) % 128 + 128) % 128]) },
  { id: 'rhythm.path', args: { places: 'list?', sweep: 'bool?', n: 'int?', pad: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.sweep ? 'A DENSITY SWEEP' : 'THE ROW BAR BY BAR', short: (c, a) => a.sweep ? 'WANDER' : 'REC', icon: (c, a) => a.sweep ? 'loop' : 'rec',
    when: (c, a) => !rhythmPathProblem(c, a) && (!!a.sweep || (Array.isArray(a.places) && a.places.length >= 2)), whyNot: (c, a) => rhythmPathProblem(c, a) || 'Move the point first: what it did is the path',
    tip: (c, a) => a.sweep ? 'The row swept bar by bar from its density now to the other end, a place a bar' : 'The gesture laid over the row\'s bars: each bar the place the point was then',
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
      U.roll.sel = []; Host.say((a.sweep ? 'Swept: ' : 'Bar by bar: ') + at.map(p => RH.density(p[0], bar)).join(', ') + ' hits of ' + bar);
      return ops0.concat(rm, E.addNotes(d2, c.t, c.p, hits.map(st => newNote(st, row, { v: 100 })))); } },
  { id: 'rhythm.density', args: { a: 'str?', b: 'str?', d: 'int', n: 'int?', pad: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.d < 0 ? 'FEWER HITS' : 'MORE HITS', icon: (c, a) => a.d < 0 ? 'down' : 'up',
    when: (c, a) => !rhythmProblem(c, a) && (a.d < 0 ? rowHits(c, rhythmRow(c, a)).length > 0 : rowHits(c, rhythmRow(c, a)).length < rhythmCube(c, a).n),
    whyNot: (c, a) => rhythmProblem(c, a) || (a.d < 0 ? 'The row has no hits' : 'Every step of the row hits'),
    tip: (c, a) => 'A hit ' + (a.d < 0 ? 'fewer' : 'more') + ' in the row. The hits it has stay where they can',
    gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1, pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => { const pl = A.rhythmPlace(c, a), d = clamp(RH.density(pl.at[0], pl.n) + (a.d < 0 ? -1 : 1), 0, pl.n); return rhythmWrite(c, a, [d * 127 / pl.n, pl.at[1], pl.at[2]]); } },
  { id: 'rhythm.feel', args: { a: 'str', b: 'str?', f: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.b && a.b !== a.a && a.f ? 'FEEL ' + a.a + ' TO ' + a.b : 'FEEL ' + (a.a || ''), icon: 'hand',
    when: (c, a) => RH.FEELS.includes(a.a) && (a.b == null || RH.FEELS.includes(a.b)) && c.pat.notes.length > 0,
    whyNot: (c, a) => !RH.FEELS.includes(a.a) || (a.b != null && !RH.FEELS.includes(a.b)) ? 'A feel is one of ' + RH.FEELS.join(', ') : 'The pattern has no notes',
    tip: (c, a) => 'Timing and level from a feel' + (a.b && a.b !== a.a ? ', ' + (a.f || 0) + '% from ' + a.a + ' to ' + a.b : ', ' + (a.a || '')) + '. SWING plays on top',
    gen: (c, r) => ({ a: RH.FEELS[rnd(r, RH.FEELS.length)], b: RH.FEELS[rnd(r, RH.FEELS.length)], f: rnd(r, 101) }),
    run: (c, a) => { const by = /** @type {Record<number, ReturnType<S88RhythmApi['feel']>>} */ ({});
      return E.setNotes(c.s, c.t, c.p, c.pat.notes.map((_, i) => i), q => { const n = rowLength(c, q.n), k = by[n] || (by[n] = RH.feel(a.a, a.b || a.a, (a.f || 0) / 100, n)), f = RH.feelNote(k, Math.round(q.s), q.a); return { o: f.o, v: f.v }; }); } },
  { id: 'track.clock', args: {}, label: 'AT A SECTION', noIcon: 'a choice', tip: 'At a new section, RESET starts the patterns again. FREE keeps counting',
    value: { path: c => ['tracks', c.t, 'clock'], choices: () => ['RESET', 'FREE'], show: v => v === 'FREE' ? 1 : 0, unshow: i => i ? 'FREE' : 'RESET' }, gen: (c, r) => ({ value: rnd(r, 2) ? 'FREE' : 'RESET' }) },
  { id:'drum.length', whyNot: (c, a) => padNo(c, a) || 'A row has 0 to 256 steps', args:{pad:'int',value:'int'}, label:'DRUM STEPS', icon:'steps',
    when:(c,a)=>c.drum && a.pad>=0 && a.pad<M.padsOf(c.tr) && a.value>=0 && a.value<=256,
    tip:'Loop this drum in 1 to 256 steps. Zero follows the kit.',
    gen:(c,r)=>({pad: rnd(r, M.padsOf(c.tr)),value:rnd(r,257)}),
    run:(c,a)=>E.setPadLength(c.s,c.t,c.p,a.pad,a.value) },
  { id: 'drum.hit',
    whyNot: c => /** @type {any} */ (window).S88L10n.t(c.drum ? 'macro-hit-outside' : 'macro-kit'),
    args: { a: 'int?', f: 'int?', on: 'bool?', pad: 'int', s: 'int', v: 'int?' }, label: 'A HIT', icon: 'noteHit', when: (c, a) => c.drum && a.s >= 0 && a.s < E.padLength(c.pat,a.pad) && a.pad >= 0 && a.pad < M.padsOf(c.tr), tip: 'Add or remove a hit, or with on say which. a accents it, f flams it', gen: (c, r) => { const pad=rnd(r,M.padsOf(c.tr)); return {s:rnd(r,E.padLength(c.pat,pad)),pad}; },
    run: (c, a) => { const i = c.pat.notes.findIndex(n => n.n === a.pad && n.s === a.s), has = i >= 0, x = fieldsGiven(c, { a: a.a, f: a.f, v: a.v }); A.selectPad(a.pad); if (!(a.on ?? !has)) { U.roll.sel = []; return has ? E.removeNotes(c.s, c.t, c.p, [i]) : []; } return has ? E.setNote(c.s, c.t, c.p, i, x) : E.addNotes(c.s, c.t, c.p, [newNote(a.s, a.pad, { v: 100, ...x })]); } },
  { id: 'drum.fill', whyNot: (c, a) => padNo(c, a) || 'Choose how many steps apart, from 1', args: { pad: 'int', every: 'int', from: 'int?', v: 'int?' }, writes: ['tracks.*.patterns'], label: 'FILL THE ROW', icon: 'noteRepeat', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr) && a.every >= 1, tip: (c, a) => 'A hit every ' + (a.every || 1) + ' steps along the row, in place of what it had. With no v the beats are the loudest', gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)), every: [1, 2, 4, 8][rnd(r, 4)] }),
    run: (c, a) => { const hits = []; for (let s = a.from || 0; s < E.padLength(c.pat, a.pad); s += a.every) hits.push(newNote(s, a.pad, { v: a.v ? clamp(a.v, 1, 127) : a.every > 2 || s % 4 === 0 ? 110 : s % 2 === 0 ? 86 : 68 })); return rowWrite(c, a.pad, hits); } },
  { id: 'drum.euclid', args: { hits: 'int', pad: 'int', turn: 'int?' }, writes: ['tracks.*.patterns'], label: 'SPREAD EVENLY', icon: 'steps', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr) && a.hits >= 0 && a.hits <= E.padLength(c.pat, a.pad), whyNot: (c, a) => padNo(c, a) || 'The row has ' + E.padLength(c.pat, a.pad) + ' steps', tip: 'So many hits as even along the row as its steps allow (Euclid), in place of what it had', gen: (c, r) => { const pad = rnd(r, M.padsOf(c.tr)); return { pad, hits: 1 + rnd(r, Math.min(9, E.padLength(c.pat, pad))) }; },
    run: (c, a) => rowWrite(c, a.pad, RH.euclid(E.padLength(c.pat, a.pad), a.hits, a.turn || 0).map((/** @type {number} */ s) => newNote(s, a.pad, { v: s % 4 ? 92 : 114 }))) },
  { id: 'drum.clear', args: { pad: 'int' }, writes: ['tracks.*.patterns'], label: 'CLEAR THE ROW', icon: 'eraser', whyNot: 'No hits on this row', when: (c, a) => c.drum && c.pat.notes.some(n => n.n === a.pad), tip: 'Remove every hit on the row', gen: c => c.drum && c.pat.notes.length ? { pad: c.pat.notes[0].n } : null,
    run: (c, a) => A.selectAfterEdit(c, E.removeNotes(c.s, c.t, c.p, c.pat.notes.map((n, i) => n.n === a.pad ? i : -1).filter(i => i >= 0)), []) },
  { id: 'drum.shift', args: { pad: 'int', by: 'int' }, writes: ['tracks.*.patterns'], label: 'SHIFT THE ROW', icon: (c, a) => a.by < 0 ? 'noteEarlier' : 'noteLater', whyNot: 'No hits on this row', when: (c, a) => c.drum && c.pat.notes.some(n => n.n === a.pad), tip: 'Move every hit on the row along. The last comes round to the start', gen: (c, r) => c.drum && c.pat.notes.length ? { pad: c.pat.notes[0].n, by: r() < 0.5 ? -1 : 1 } : null,
    run: (c, a) => { const len = E.padLength(c.pat, a.pad); return E.setNotes(c.s, c.t, c.p, c.pat.notes.map((n, i) => n.n === a.pad && n.s < len ? i : -1).filter(i => i >= 0), n => ({ s: (((n.s + a.by) % len) + len) % len })); } },
  { id: 'drum.accent', whyNot: c => c.drum ? 'No hit there' : 'Choose a DRUMS track', needs: dNeeds, args: { pad: 'int', s: 'int' }, label: 'ACCENT A HIT', icon: 'noteAccent', when: (c, a) => c.drum && c.pat.notes.some(n => n.n === a.pad && n.s === a.s), tip: 'Make a drum hit louder, or as it was', gen: (c, r) => { const h = c.pat.notes[rnd(r, c.pat.notes.length)]; return h ? { s: h.s, pad: h.n } : null; },
    run: (c, a) => { const i = c.pat.notes.findIndex(n => n.n === a.pad && n.s === a.s); return E.setNote(c.s, c.t, c.p, i, { a: c.pat.notes[i].a ? 0 : 1 }); } },
  { id: 'drum.velocity', whyNot: c => c.drum ? 'There is no such hit' : 'Choose a DRUMS track', needs: dNeeds, args: { i: 'int', v: 'int' }, label: 'HIT VELOCITY', icon: 'noteVelocity', when: (c, a) => c.drum && !!c.pat.notes[a.i], tip: 'Set a hit\'s velocity (drag up or down)', gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length), v: 1 + rnd(r, 127) } : null, run: (c, a) => E.setNote(c.s, c.t, c.p, a.i, { v: clamp(Math.round(a.v), 1, 127) }) },
  { id: 'drum.accentStep', whyNot: c => c.drum ? 'No hit on this step' : 'Choose a DRUMS track', needs: dNeeds, args: { on: 'bool?', s: 'int' }, label: 'ACCENT A STEP', icon: 'noteAccentAll', when: (c, a) => c.drum && c.pat.notes.some(n => n.s === a.s && n.s<E.padLength(c.pat,n.n)), tip: 'Accent every hit on the step', gen: (c, r) => { const h = c.pat.notes[rnd(r, c.pat.notes.length)]; return h ? { s: h.s } : null; },
    run: (c, a) => { const on = c.pat.notes.map((n, i) => n.s === a.s && n.s<E.padLength(c.pat,n.n) ? i : -1).filter(i => i >= 0), v = a.on ?? !on.every(i => c.pat.notes[i].a) ? 1 : 0; return E.setNotes(c.s, c.t, c.p, on, () => ({ a: v })); } },
  { id: 'drum.pad', whyNot: padNo, args: { pad: 'int', tap: 'bool', vel: 'int?' }, label: 'A PAD', icon: (c,a)=>A.drumFace(c.tr,a?.pad).icon || 'mDRUMS', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr), tip: (c, a) => 'Play and select ' + (((c.tr.kit || [])[a.pad] || {}).name || 'a drum'), gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)), tap: true }),
    run: (c, a) => { A.selectPad(a.pad); if (a.on !== false) M.liveNoteOn(c.t, 36 + a.pad, a.vel ?? 110); if (a.tap || a.on === false) M.liveNoteOff(c.t, 36 + a.pad); } },
  { id: 'drum.sound', args: { pad: 'int' }, label: 'EDIT THE PAD', icon: 'pSound', requires: ['drum'], tip: 'Edit the pad\'s sound on the SOUND page', gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)) }), run: (c, a) => { A.selectPad(a.pad); Host.go('sound'); } },
  { id: 'step.pitch', whyNot: stepNo, args: { n: 'int', s: 'int' }, label: 'STEP NOTE', icon: 'piano', when: (c, a) => c.mono && a.s >= 0 && a.s < c.pat.len, tip: 'Set the step\'s note (drag up or down)', gen: (c, r) => ({ s: rnd(r, c.pat.len), n: 24 + rnd(r, 60) }),
    run: (c, a) => { const i = c.pat.notes.findIndex(q => q.s === a.s), n = clamp(a.n, 24, 84); if (i < 0) return E.addNotes(c.s, c.t, c.p, [newNote(a.s, n)]); return c.pat.notes[i].n === n ? [] : E.setNote(c.s, c.t, c.p, i, { n }); } },
  { id: 'step.velocity', args: { s: 'int', v: 'int' }, label: 'STEP VELOCITY', icon: 'noteVelocity', when: (c, a) => c.mono && c.pat.notes.some(q => q.s === a.s) && a.v >= 1 && a.v <= 127, whyNot: 'A MONO step with a note', tip: 'How hard the step\'s note is struck (a rack\'s VELOCITY reads it)', gen: (c, r) => { const q = c.pat.notes[rnd(r, c.pat.notes.length)]; return q ? { s: q.s, v: 1 + rnd(r, 127) } : null; },
    run: (c, a) => { const i = c.pat.notes.findIndex(q => q.s === a.s); return c.pat.notes[i].v === a.v ? [] : E.setNote(c.s, c.t, c.p, i, { v: a.v }); } },
  ...STEP_MARKS.map(/** @returns {CommandSpec} */ ([k, label, icon, tip]) => ({
    id: 'step.' + k, whyNot: stepNo, args: { s: 'int' }, label: 'STEP ' + label, icon, tip, when: (c, a) => c.mono && a.s >= 0 && a.s < c.pat.len, gen: (c, r) => ({ s: rnd(r, c.pat.len) }),
    run: (c, a) => {
      const i = c.pat.notes.findIndex(q => q.s === a.s), pv = c.pat.notes.filter(q => q.s < a.s).sort((x, y) => y.s - x.s)[0];
      if (k === 'gate') return i >= 0 ? E.removeNotes(c.s, c.t, c.p, [i]) : E.addNotes(c.s, c.t, c.p, [newNote(a.s, pv ? pv.n : 36 + KS(c.s).key)]);
      if (i < 0) return E.addNotes(c.s, c.t, c.p, [newNote(a.s, 36 + KS(c.s).key, k === 'tie' ? { l: 2 } : k === 'slide' ? { g: 1 } : { a: 1 })]);
      const nt = c.pat.notes[i];
      return E.setNote(c.s, c.t, c.p, i, k === 'tie' ? { l: NL(nt) > 1 ? 1 : 2 } : k === 'slide' ? { g: nt.g ? 0 : 1 } : { a: nt.a ? 0 : 1 });
    } })),
  { id: 'lane.add', args: { dst: 'str' },
    whyNot: (c, a) => laneDsts(c).includes(a.dst) ? 'A pattern holds 32 lanes at most' : 'A lane cannot move ' + (a.dst || 'nothing') + ' here',
    label: (c, a) => dstLabel(c, a.dst), icon: 'plus', when: (c, a) => laneDsts(c).includes(a.dst) && c.pat.lanes.length < 32, tip: (c, a) => 'A lane that moves ' + dstLabel(c, a.dst), gen: (c, r) => { const d = laneDsts(c); return { dst: d[rnd(r, d.length)] }; },
    run: (c, a) => { U.roll.lane = c.pat.lanes.length; return E.addLane(c.s, c.t, c.p, a.dst); } },
  { id: 'lane.draw', args: { dst: 'str', vals: 'list?', points: 'list?' }, label: 'DRAW A LANE', icon: 'pencil', when: (c, a) => !!(a.vals || a.points) && (c.pat.lanes.some(l => l.dst === a.dst) || c.pat.lanes.length < 32), whyNot: (c, a) => a.vals || a.points ? 'A pattern holds 32 lanes at most' : 'Give it the values, one for each step', tip: 'The whole of the lane that moves one thing, added if there is none: a value for each step, 0 to 127 (-1: none), or points with a glide from each to the next', gen: (c, r) => { const d = laneDsts(c); return { dst: d[rnd(r, d.length)], vals: Array.from({ length: c.pat.len }, () => rnd(r, 128)) }; },
    run: (c, a) => { const j = c.pat.lanes.findIndex(l => l.dst === a.dst), l = c.pat.lanes[j], v = (a.points || a.vals).map((/** @type {number} */ x) => clamp(Math.round(x), -1, 127));
      if (l && !a.points) return E.setLaneVals(c.s, c.t, c.p, j, v);
      const n = a.points ? E.sketchLane(l || { dst: a.dst }, v) : { dst: a.dst, shape: 'GLIDE', intensity: 100, on: 1, play: 'LOOP', vals: v }; return [l ? O.set(LP(c).concat(j), n) : O.insert(LP(c), c.pat.lanes.length, n)]; } },
  { id: 'lane.remove', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { j: 'int' }, label: 'REMOVE THE LANE', icon: 'trash', when: (c, a) => !!c.pat.lanes[a.j], tip: 'Remove this lane', gen: laneArgs, run: (c, a) => { U.roll.lane = -1; return [O.remove(LP(c), a.j)]; } },
  { id: 'lane.dst', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { dst: 'str', j: 'int' }, label: 'LANE MOVES', noIcon: 'a choice', when: (c, a) => !!c.pat.lanes[a.j], tip: 'What the lane moves', gen: (c, r) => { const x = laneArgs(c, r); if (!x) return null; const d = laneDsts(c); return Object.assign(x, { dst: d[rnd(r, d.length)] }); },
    run: (c, a) => c.pat.lanes[a.j].dst === a.dst ? [] : [O.set(LP(c).concat(a.j, 'dst'), a.dst)] },
  { id:'lane.length', whyNot: (c, a) => c.pat.lanes[a.j] ? 'A lane has up to 256 steps' : 'Add a lane first', args:{j:'int',value:'int'}, label:'LANE STEPS', noIcon:'a number',
    tip:'Loop this lane in 1 to 256 steps. Zero follows the pattern.',
    when:(c,a)=>!!c.pat.lanes[a.j] && Number.isInteger(a.value) && a.value>=0 && a.value<=256,
    get:(c,a)=>c.pat.lanes[a.j]?.steps||0, range:{min:0,max:256,step:1,def:0},
    gen:(c,r)=>c.pat.lanes.length?{j:rnd(r,c.pat.lanes.length),value:rnd(r,257)}:null,
    run:(c,a)=>E.setLaneLength(c.s,c.t,c.p,a.j,a.value) },
  { id: 'lane.play', whyNot: (c, a) => c.pat.lanes[a.j] ? 'A lane loops, plays once, or goes back and forth' : 'Add a lane first', args: { j: 'int', v: 'int' }, label: 'LANE PLAYS', icon: (c,a)=>['laneLoop','laneOnce','laneBounce'][a.v] || 'laneLoop', short: (c, a) => ['LOOP', 'ONCE', 'PING-PONG'][a.v], on: (c, a) => !!c.pat.lanes[a.j] && (c.pat.lanes[a.j].play || 'LOOP') === PLAY[a.v], when: (c, a) => !!c.pat.lanes[a.j] && Number.isInteger(a.v) && !!PLAY[a.v],
    tip: (c, a) => ['Return to the first step when this lane ends', 'Play once and hold the last value you drew', 'Read forward on one pass and backward on the next'][a.v], gen: (c, r) => { const x = laneArgs(c, r); return x ? Object.assign(x, { v: rnd(r, 3) }) : null; },
    run: (c, a) => c.pat.lanes[a.j].play === PLAY[a.v] ? [] : [O.set(LP(c).concat(a.j, 'play'), PLAY[a.v])] },
  { id: 'lane.shape', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { j: 'int' }, label: 'LANE SHAPE', icon: (c,a)=>A.laneShapeChoices.find(o=>o.label===(a.value || c.pat.lanes[a.j]?.shape))?.icon || 'laneStep', when: (c, a) => !!c.pat.lanes[a.j], tip: (c, a) => c.pat.lanes[a.j] ? (c.pat.lanes[a.j].shape || 'STEP') + ' (' + SHAPE_TIPS[c.pat.lanes[a.j].shape || 'STEP'].toLowerCase() + ')' : 'How the lane moves between its steps',
    value: { path: (c, a) => LP(c).concat(a.j, 'shape'), show: v => Math.max(0, SHAPES.indexOf(v || 'STEP')), unshow: i => SHAPES[i] || 'STEP', choices: () => SHAPES },
    gen: (c, r) => { const x = laneArgs(c, r); return x ? Object.assign(x, { value: SHAPES[rnd(r, SHAPES.length)] }) : null; } },
  { id: 'lane.intensity', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { j: 'int' }, label: 'LANE INTENSITY', short: 'INTENSITY', noIcon: 'a number', when: (c, a) => !!c.pat.lanes[a.j], tip: (c, a) => INT_TIPS[(c.pat.lanes[a.j] && c.pat.lanes[a.j].shape) || 'STEP'],
    value: { path: (c, a) => LP(c).concat(a.j, 'intensity') }, gen: (c, r) => { const x = laneArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; } },
  { id: 'lane.on', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { j: 'int' }, label: 'LANE ON', icon: 'power', on: (c, a) => !!c.pat.lanes[a.j] && c.pat.lanes[a.j].on !== 0, when: (c, a) => !!c.pat.lanes[a.j], tip: 'Turn the lane on or off', gen: laneArgs, run: (c, a) => [O.set(LP(c).concat(a.j, 'on'), c.pat.lanes[a.j].on === 0 ? 1 : 0)] },
  { id: 'lane.set', whyNot: (c, a) => ownLane(a.j) || c.pat.lanes[a.j] ? 'The lane has no such step' : 'Add a lane first', args: { j: 'int', s: 'int', v: 'int' }, label: 'DRAW A STEP', icon: 'pencil', when: (c, a) => a.s >= 0 && a.s < (ownLane(a.j)?rowLength(c,U.pad):c.pat.lanes[a.j]?.vals.length) && (ownLane(a.j) || !!c.pat.lanes[a.j]), tip: 'Draw the lane', gen: (c, r) => { const j = rnd(r, c.pat.lanes.length + 2) - 2; return { j, s: rnd(r, c.pat.len), v: rnd(r, 128) }; },
    run: (c, a) => { if (a.j < 0) return velAt(c, a.s, a.v, VK(a.j)); const v = clamp(Math.round(a.v), -1, 127); return c.pat.lanes[a.j].vals[a.s] === v ? [] : [O.set(LP(c).concat(a.j, 'vals', a.s), v)]; } },
  { id: 'lane.line', whyNot: (c, a) => ownLane(a.j) || c.pat.lanes[a.j] ? 'The lane has no such step' : 'Add a lane first', args: { j: 'int', s0: 'int', s1: 'int', v0: 'int', v1: 'int' }, label: 'A LINE', icon: 'ruler', when: (c, a) => (ownLane(a.j) || !!c.pat.lanes[a.j]) && a.s0 >= 0 && a.s1 < (ownLane(a.j)?rowLength(c,U.pad):c.pat.lanes[a.j]?.vals.length), tip: 'A straight line between two values', gen: (c, r) => { const j = rnd(r, c.pat.lanes.length + 2) - 2, s0 = rnd(r, c.pat.len), s1 = rnd(r, c.pat.len); return { j, s0: Math.min(s0, s1), s1: Math.max(s0, s1), v0: rnd(r, 128), v1: rnd(r, 128) }; },
    run: (c, a) => shape(c, a.j, (v, s) => s < a.s0 || s > a.s1 ? v : Math.round(a.v0 + (a.v1 - a.v0) * (a.s1 === a.s0 ? 0 : (s - a.s0) / (a.s1 - a.s0)))) },
  .../** @type {[string, string, string, string, (vals: number[], len: number) => number[]][]} */ ([['ramp', 'RAMP', 'ruler', 'A ramp from the lowest value to the highest', (vals, len) => vals.map((v, s) => Math.round(lohi(vals)[0] + (lohi(vals)[1] - lohi(vals)[0]) * s / Math.max(1, len - 1)))],
    ['smooth', 'SMOOTH', 'smooth', 'Smooth the lane', vals => vals.map((v, s) => v < 0 ? v : Math.round((at3(vals, s - 1, v) + 2 * v + at3(vals, s + 1, v)) / 4))],
    ['invert', 'INVERT', 'flip', 'Flip the lane: high becomes low', vals => vals.map(v => v < 0 ? v : 127 - v)],
    ['clear', 'CLEAR', 'init', 'Clear the lane', vals => vals.map(() => -1)]]).map(([k, label, icon, tip, fn]) => /** @type {CommandSpec} */ ({
    id: 'lane.' + k, whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { j: 'int' }, label, short: label, icon, tip, when: (c, a) => ownLane(a.j) || !!c.pat.lanes[a.j], gen: (c, r) => ({ j: rnd(r, c.pat.lanes.length + 2) - 2 }),
    run: (c, a) => a.j < 0 ? velShape(c, (v, s, vals) => fn(vals.map(x => x), vals.length)[s], k === 'clear', VK(a.j)) : E.setLaneVals(c.s, c.t, c.p, a.j, fn(c.pat.lanes[a.j].vals.slice(), c.pat.lanes[a.j].vals.length)) })),
  { id: 'lane.randomize', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { j: 'int', seed: 'int' }, label: 'RANDOMIZE', short: 'RANDOM', icon: 'random', when: (c, a) => ownLane(a.j) || !!c.pat.lanes[a.j], tip: 'Random values within the range drawn', gen: (c, r) => ({ j: rnd(r, c.pat.lanes.length + 2) - 2, seed: 1 + rnd(r, 999) }),
    run: (c, a) => { const R = prng(a.seed || 1); if (a.j < 0) return velShape(c, () => Math.round(40 + R() * 87), false, VK(a.j)); const vals = c.pat.lanes[a.j].vals, [lo, hi] = lohi(vals, [0, 127]); return E.setLaneVals(c.s, c.t, c.p, a.j, vals.map(() => Math.round(lo + R() * (hi - lo)))); } },
  { id: 'lane.humanize', whyNot: c => c.pat.lanes.length ? 'This pattern has lanes 1 to ' + c.pat.lanes.length : 'Add a lane first', args: { amount: 'int?', j: 'int', seed: 'int' }, label: 'HUMANIZE', short: 'HUMAN', icon: 'hand', when: (c, a) => ownLane(a.j) || !!c.pat.lanes[a.j], tip: 'Random drift around the values drawn', gen: (c, r) => ({ j: rnd(r, c.pat.lanes.length + 2) - 2, seed: 1 + rnd(r, 999), amount: 4 + rnd(r, 12) }),
    run: (c, a) => { const R = prng(a.seed || 1), amt = a.amount || 8; if (a.j < 0) return velShape(c, v => v + (R() * 2 - 1) * amt, false, VK(a.j)); return E.setLaneVals(c.s, c.t, c.p, a.j, c.pat.lanes[a.j].vals.map(v => v < 0 ? v : clamp(Math.round(v + (R() * 2 - 1) * amt), 0, 127))); } },
  { id: 'mangle.add', whyNot: (c, a) => !D.mangleDef(a.type) ? 'There is no mangle called ' + a.type : mlist(c, a).length >= mmax(a) ? 'The chain is full. Remove one first' : 'This one does not work here', args: { op: 'int?', type: 'str' }, label: (c, a) => a.type || 'A MANGLE', icon: 'pMangle', tip: (c, a) => (D.mangleDef(a.type) || {}).tip || '',
    when: (c, a) => !!D.mangleDef(a.type) && (!onOp(a) || opOk(c, a)) && mlist(c, a).length < mmax(a) && D.manglesFor(mmode(c, a)).some(d => d.type === a.type),
    gen: (c, r) => { const d = D.manglesFor(c.tr.mode); return d.length ? { type: d[rnd(r, d.length)].type } : null; },
    run: (c, a) => { const l = mlist(c, a); Host.say('Added ' + a.type + (onOp(a) ? ' to operator ' + 'ABCD'[a.op] : ' to ' + c.pat.name)); const m = D.newMangle(a.type, !onOp(a) && c.tr.mode === 3);
      return onOp(a) ? [Array.isArray(A.soundOp(c, a.op).mangles) ? O.insert(ML(c, a), l.length, m) : O.set(ML(c, a), [m])] : E.addMangle(c.s, c.t, c.p, m); } },
  { id: 'mangle.saveSet', outside: 'it keeps something on this computer', whyNot: 'This pattern has no mangles to keep. Add one first', needs: mNeeds(1), args: {}, label: 'SAVE MANGLE SET…', icon: 'save', when: (c, a) => A.mangleChain(c, a).length > 0, tip: 'Keep this chain of mangles as a set of your own',
    prompt: { title: 'SAVE MANGLE SET', text: 'A name for this set:', value: (c, a) => A.mangleChain(c, a).map(m => m.type).join(' ').slice(0, 14), max: 14 }, gen: (c, r) => ({ value: 'SET ' + rnd(r, 99) }),
    run: (c, a) => { const chain = A.mangleChain(c, a), mode = a.op != null ? 0 : c.tr.mode;
      return L.saveUser('mangles', a.value, { name: a.value, cat: 'USER', tracks: ({ 0: 'POLY', 1: 'MONO', 2: 'MONO', 3: 'DRUMS' })[mode] || 'ALL', mangles: A.clone(chain) }).then(() => { Host.say('Saved the mangle set ' + a.value); return null; }); } },
  { id: 'mangle.bypass', whyNot: (c, a) => mlist(c, a).length ? 'The chain has no such place' : 'The chain is empty. Add one first', needs: mNeeds(1), args: { i: 'int', op: 'int?' }, label: 'BYPASS A MANGLE', icon: 'power', when: (c, a) => !!mlist(c, a)[a.i], on: (c, a) => !!(mlist(c, a)[a.i] || {}).on, tip: (c, a) => (mlist(c, a)[a.i] || {}).on ? 'Bypass this mangle' : 'Turn this mangle on', gen: mArgs, run: (c, a) => [O.set(ML(c, a).concat(a.i, 'on'), mlist(c, a)[a.i].on ? 0 : 1)] },
  { id: 'mangle.left', whyNot: 'It is the first in the chain', args: { i: 'int', op: 'int?' }, label: 'EARLIER', icon: 'left', when: (c, a) => a.i > 0 && !!mlist(c, a)[a.i], tip: 'Earlier in the chain', gen: mArgs, run: (c, a) => { return onOp(a) ? [O.move(ML(c, a), a.i, 1, a.i - 1)] : E.moveMangle(c.s, c.t, c.p, a.i, a.i - 1); } },
  { id: 'mangle.right', whyNot: 'It is the last in the chain', needs: mNeeds(2), args: { i: 'int', op: 'int?' }, label: 'LATER', icon: 'right', when: (c, a) => a.i >= 0 && a.i < mlist(c, a).length - 1, tip: 'Later in the chain', gen: mArgs, run: (c, a) => { return onOp(a) ? [O.move(ML(c, a), a.i, 1, a.i + 1)] : E.moveMangle(c.s, c.t, c.p, a.i, a.i + 1); } },
  { id: 'mangle.remove', whyNot: (c, a) => mlist(c, a).length ? 'The chain has no such place' : 'The chain is empty. Add one first', needs: mNeeds(1), args: { i: 'int', op: 'int?' }, label: 'REMOVE A MANGLE', icon: 'trash', when: (c, a) => !!mlist(c, a)[a.i], tip: (c, a) => onOp(a) ? 'Remove this mangle' : 'Remove this mangle and its lanes', gen: mArgs, run: (c, a) => { return onOp(a) ? [O.remove(ML(c, a), a.i)] : E.removeMangle(c.s, c.t, c.p, a.i); } },
  { id: 'mangle.param', whyNot: (c, a) => mlist(c, a)[a.i] ? 'Choose a setting' : 'The chain is empty. Add one first', args: { i: 'int', k: 'str', op: 'int?', value: 'int|str' }, label: 'A MANGLE SETTING', noIcon: 'a field', when: (c, a) => !!mlist(c, a)[a.i] && !!a.k, tip: (c, a) => a.k ? 'Turn ' + String(a.k).toUpperCase() + ' of this mangle' : 'Turn one setting of a mangle',
    gen: (c, r) => { const x = mArgs(c, r); if (!x) return null; const d = D.mangleDef(c.pat.mangles[x.i].type); if (!d || !d.p.length) return null; const [k, , kind, lo, hi] = d.p[rnd(r, d.p.length)]; return Object.assign(x, { k, value: kind === 'n' ? lo + rnd(r, hi - lo + 1) : kind === 'o' ? rnd(r, D.optsOf(lo).length) : 'SONG' }); },
    run: (c, a) => { const m = mlist(c, a)[a.i], d = D.mangleDef(m.type), q = d && d.p.find(x => x[0] === a.k); let v = a.value; if (q && q[2] === 'n') v = clamp(Math.round(v), q[3], q[4]); if (q && q[2] === 'o') v = clamp(v | 0, 0, D.optsOf(q[3]).length - 1);
      return (m.p || {})[a.k] === v ? [] : [O.set(ML(c, a).concat(a.i, 'p'), Object.assign({}, m.p, { [a.k]: v }))]; } },
  { id: 'roll.zoom', args: { axis: 'str', d: 'int?', to: 'num?' }, label: 'ZOOM', icon: (c, a) => a.axis === 'y' ? (a.d < 0 ? 'rowShorten' : 'rowHeighten') : (a.d < 0 ? 'stepNarrow' : 'stepWiden'), when: (c, a) => a.to != null ? zoomAxes(a).length > 0 && a.to >= 0 : zoomAxes(a).some(k => Math.abs(zoomTo(c, a, k) - (zoomKept(c)[k] || A.rollFit[k])) > 0.01),
    whyNot: (c, a) => a.d > 0 ? 'Zoomed in all the way' : 'Zoomed out all the way', tip: (c, a) => a.to === 0 ? 'As large as fits' : a.axis === 'y' ? (a.d < 0 ? 'Shorter rows' : 'Taller rows') : (a.d < 0 ? 'Zoom out: more steps' : 'Zoom in: wider steps'), gen: (c, r) => ({ axis: ['x', 'y', 'both'][rnd(r, 3)], d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { for (const k of zoomAxes(a)) zoomKept(c)[k] = zoomTo(c, a, k); } },
  { id: 'sel.split', needs: tuneNeeds, args: {}, writes: ['tracks.*.patterns'], label: 'SPLIT', icon: 'noteSplit', requires: ['notes.sel', '!drum'], tip: 'Split each selected note in two', gen: () => ({}), run: c => { const idx = sel(c), n0 = c.pat.notes.length; return A.selectAfterEdit(c, E.splitNotes(c.s, c.t, c.p, idx, 2), idx.concat(idx.filter(i => NL(c.pat.notes[i]) >= 2).map((_, k) => n0 + k))); } },
  { id: 'sel.join', whyNot: c => c.drum ? 'Drum hits have no length to join. Choose a track with notes' : 'Select two or more notes of one pitch', needs: tuneNeeds, args: {}, label: 'JOIN', icon: 'noteJoin', when: c => sel(c).length > 1 && !c.drum, tip: 'Join touching notes of the same pitch', gen: () => ({}), run: c => { return A.selectAfterEdit(c,E.joinNotes(c.s,c.t,c.p,sel(c)),[]); } },
]);
// ======================================================================= SUBs (section 19): a box of notes that changes as the
// pattern loops. The SUB tool draws one; the strip under the grid is its chain of variants
const TYPES = window.S88SubTypes, LIFE = window.S88SubLife;
const subsOf = (/** @type {CommandCtx} */ c) => c.pat.subs || [];
const subK = (/** @type {CommandCtx} */ c) => { const n = subsOf(c).length; return n ? clamp(U.roll.sub | 0, 0, n - 1) : -1; };
const LETTER = (/** @type {number} */ v) => String.fromCharCode(65 + v);
const subName = (/** @type {number} */ k) => 'SUB ' + (k + 1);
const SUB_TIP = 'Box notes to make a SUB. Drag a SUB to move it, its edges to resize it';
// a free place for a SUB (the walk's way in): one step, one row, where no SUB is
const freeRect = (/** @type {CommandCtx} */ c) => { const rows = c.drum ? [0, 1, 2, 3, 4, 5, 6, 7] : [60, 62, 64, 67, 69, 48, 72]; for (let s = 0; s < c.pat.len; ++s) for (const n of rows) { const r = { s, len: 1, lo: n, hi: n }; if (E.subFits(c.pat, r)) return r; } return null; };
const needSub = (/** @type {CommandCtx} */ c) => subsOf(c).length ? null : (r => r ? ['sub.add', r] : null)(freeRect(c));
const subArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = subsOf(c).length; return n ? { k: rnd(r, n) } : null; };
const varArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const a = subArgs(c, r); return a && written(c, a.k) ? Object.assign(a, { v: rnd(r, subsOf(c)[a.k].vars.length) }) : null; };
/** a SUB with variants (not one that makes its own notes) */
const written = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => !!subsOf(c)[k] && !TYPES.of(subsOf(c)[k]).own;
const hasVar = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => written(c, a.k) && !!subsOf(c)[a.k].vars[a.v];
C.need('notes.variation', hasVar, 'a SUB and a variation of it on the pattern (k, v)');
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
  const hi = Math.min(u.hi, topOf(c)); // (a SUB may reach past the last pad)
  if (!c.drum || here.length >= u.len || u.lo > hi) return ops;
  return ops.concat(E.addNotes(ops.length ? O.applyAll(c.s, ops) : c.s, c.t, c.p, [newNote(u.s + rnd(R, u.len), u.lo + rnd(R, hi - u.lo + 1), { v: 92, p: 80 })]));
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
  { id: 'sub.add', whyNot: c => subsOf(c).length < E.SUB_MAX ? 'A SUB needs a step or more, clear of the other SUBs, inside the pattern' : 'The pattern has all ' + E.SUB_MAX + ' SUBs', args: { hi: 'int', len: 'int', lo: 'int', s: 'int' }, label: 'NEW SUB', icon: 'sub', when: (c, a) => a.len >= 1 && subsOf(c).length < E.SUB_MAX && E.subFits(c.pat, /** @type {SubRect} */ (a)), tip: 'Make a SUB of these steps and rows',
    gen: (c, r) => { const s = rnd(r, c.pat.len), len = 1 + rnd(r, Math.min(8, c.pat.len - s)), lo = c.drum ? rnd(r, M.padsOf(c.tr)) : 36 + rnd(r, 48), hi = c.drum ? clamp(lo + rnd(r, 3), 0, M.padsOf(c.tr) - 1) : lo + rnd(r, 12); return { s, len, lo, hi }; },
    run: (c, a) => { U.roll.sub = subsOf(c).length; U.roll.sel = []; Host.say(subName(U.roll.sub) + ' made. Its variant A is the notes in it'); return E.addSub(c.s, c.t, c.p, /** @type {SubRect} */ (a)); } },
  { id: 'sub.pick', whyNot: 'Draw a box in the pattern first', args: { k: 'int' }, label: 'A SUB', noIcon: 'its name', short: (c, a) => subName(a.k), on: (c, a) => subK(c) === a.k, when: (c, a) => !!subsOf(c)[a.k], needs: needSub,
    tip: (c, a) => { const u = subsOf(c)[a.k]; return u ? subName(a.k) + ', steps ' + (u.s + 1) + ' to ' + (u.s + u.len) + ', ' + u.vars.length + ' variant' + (u.vars.length > 1 ? 's' : '') + '. Click to show its chain' : ''; }, gen: subArgs, run: (c, a) => { if (subK(c) === a.k) return C.SAME; U.roll.sub = a.k; } },
  { id: 'sub.show', args: { k: 'int', v: 'int' }, writes: ['tracks.*.patterns'], label: 'A VARIANT', noIcon: 'its letter', short: (c, a) => LETTER(a.v), on: (c, a) => hasVar(c, a) && (subsOf(c)[a.k].sel || 0) === a.v, requires: ['notes.variation'], needs: needSub,
    tip: (c, a) => hasVar(c, a) ? 'Variant ' + LETTER(a.v) + ', plays ' + subsOf(c)[a.k].vars[a.v].rep + (subsOf(c)[a.k].vars[a.v].rep > 1 ? ' times' : ' time') + '. Click to edit it, drag to move it in the chain' : '', gen: varArgs,
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.showVariant(c.s, c.t, c.p, a.k, a.v); } },
  { id: 'sub.addVar', whyNot: (c, a) => written(c, a.k) ? 'A box holds ' + E.VAR_MAX + ' versions' : 'Choose a box whose notes are written by hand', args: { k: 'int' }, label: 'NEW VARIANT', icon: 'plus', when: (c, a) => written(c, a.k) && subsOf(c)[a.k].vars.length < E.VAR_MAX, needs: needSub, tip: 'Add an empty variant after this one', gen: subArgs,
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.addVariant(c.s, c.t, c.p, a.k, false); } },
  { id: 'sub.duplicateVar', whyNot: (c, a) => written(c, a.k) ? 'A box holds ' + E.VAR_MAX + ' versions' : 'Choose a box whose notes are written by hand', args: { k: 'int' }, label: 'DUPLICATE VARIANT', icon: 'dup', when: (c, a) => written(c, a.k) && subsOf(c)[a.k].vars.length < E.VAR_MAX, needs: needSub, tip: 'Duplicate this variant', gen: subArgs,
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.addVariant(c.s, c.t, c.p, a.k, true); } },
  { id: 'sub.removeVar', whyNot: (c, a) => hasVar(c, a) ? 'A box keeps one version at least' : 'The box has no such version', args: { k: 'int', v: 'int' }, label: 'DELETE VARIANT', icon: 'trash', when: (c, a) => hasVar(c, a) && subsOf(c)[a.k].vars.length > 1, tip: 'Delete this variant', gen: varArgs,
    needs: c => { const u = subsOf(c)[0]; return !u ? needSub(c) : u.vars.length < 2 ? ['sub.addVar', { k: 0 }] : null; },
    run: (c, a) => { U.roll.sel = []; return E.removeVariant(c.s, c.t, c.p, a.k, a.v); } },
  { id: 'sub.moveVar', whyNot: (c, a) => !hasVar(c, { k: a.k, v: a.v }) ? 'No such variation of a SUB here' : 'Choose another place among its ' + (subsOf(c)[a.k]?.vars.length ?? 0) + ' variations', args: { k: 'int', to: 'int', v: 'int' }, label: 'MOVE VARIANT', icon: 'hand', when: (c, a) => hasVar(c, { k: a.k, v: a.v }) && a.to >= 0 && a.to < subsOf(c)[a.k].vars.length && a.to !== a.v, tip: 'Move the variant in the chain',
    gen: (c, r) => { const a = varArgs(c, r); return a ? Object.assign(a, { to: rnd(r, subsOf(c)[a.k].vars.length) }) : null; },
    needs: c => { const u = subsOf(c)[0]; return !u ? needSub(c) : u.vars.length < 2 ? ['sub.addVar', { k: 0 }] : null; },
    run: (c, a) => E.moveVariant(c.s, c.t, c.p, a.k, a.v, a.to) },
  { id: 'sub.rep', args: { k: 'int', v: 'int' }, label: 'REPEATS', noIcon: 'a number', requires: ['notes.variation'], needs: needSub, tip: 'How many times this variant plays before the next one',
    value: { path: (c, a) => ['tracks', c.t, 'patterns', c.p, 'subs', a.k, 'vars', a.v, 'rep'] }, gen: (c, r) => { const a = varArgs(c, r); return a ? Object.assign(a, { value: 1 + rnd(r, 16) }) : null; } },
  { id: 'sub.type', args: { k: 'int', type: 'str' }, writes: ['tracks.*.patterns'], label: 'TYPE OF SUB', noIcon: 'its name', short: (c, a) => a.type, on: (c, a) => !!subsOf(c)[a.k] && E.subType(subsOf(c)[a.k]) === a.type, needs: needSub,
    when: (c, a) => !!subsOf(c)[a.k] && TYPES.ids.includes(a.type), whyNot: (c, a) => subsOf(c)[a.k] ? 'type is ' + TYPES.ids.join(', ') : 'No SUB ' + (a.k + 1) + ' here', tip: (c, a) => (TYPES.get(a.type) || { tip: 'What makes its notes' }).tip,
    gen: (c, r) => { const a = subArgs(c, r); return a && { ...a, type: TYPES.ids[rnd(r, TYPES.ids.length)] }; }, run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.setSubType(c.s, c.t, c.p, a.k, a.type); } },
  { id: 'sub.life', args: { k: 'int', rule: 'str?', shape: 'str?', cells: 'list?', seed: 'int?', fill: 'int?', wrap: 'int?', end: 'str?', every: 'int?', step: 'int?', keys: 'str?', most: 'int?', join: 'int?', v: 'int?', flat: 'int?', fresh: 'int?' }, writes: ['tracks.*.patterns'], label: 'LIFE', noIcon: 'its rule', needs: needSub,
    when: (c, a) => !!subsOf(c)[a.k] && (a.rule == null || !!LIFE.ruleOf(a.rule)) && (a.shape == null || LIFE.isShape(a.shape)) && (a.end == null || LIFE.ENDS.includes(a.end)) && (a.keys == null || LIFE.KEYS.includes(a.keys)),
    whyNot: (c, a) => !subsOf(c)[a.k] ? 'No SUB ' + (a.k + 1) + ' here' : a.rule != null && !LIFE.ruleOf(a.rule) ? 'No rule ' + a.rule + '. Give a name (CONWAY) or a rule (B3/S23, W30)' : a.end != null && !LIFE.ENDS.includes(a.end) ? 'end is ' + LIFE.ENDS.join(', ') : a.keys != null && !LIFE.KEYS.includes(a.keys) ? 'keys is ' + LIFE.KEYS.join(', ') : 'No shape ' + a.shape,
    tip: 'Notes made by cells that live by a rule: the rule, the first picture (cells, or a shape by name, or a seed) and how cells become notes',
    gen: (c, r) => { const a = subArgs(c, r), R = window.S88Automata.RULES; return a && { ...a, rule: R[rnd(r, R.length)].rule, seed: rnd(r, 1000), most: 1 + rnd(r, 6), end: LIFE.ENDS[rnd(r, 3)] }; },
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.setLife(c.s, c.t, c.p, a.k, LIFE.asked(c.s, c.drum, subsOf(c)[a.k], a, c.tr)); } },
  { id: 'sub.line', args: { k: 'int', from: 'list', to: 'list', when: 'str?', then: 'str?' }, writes: ['tracks.*.patterns'], label: 'LINE', noIcon: 'drawn between two notes', needs: needLines,
    when: (c, a) => !!inSub(c, a.k, a.from) && !!inSub(c, a.k, a.to) && oneOf(a.when, 'PLAYS,RESTS') && oneOf(a.then, 'PLAY,STOP'), whyNot: (c, a) => !oneOf(a.when, 'PLAYS,RESTS') ? 'when is PLAYS or RESTS' : !oneOf(a.then, 'PLAY,STOP') ? 'then is PLAY or STOP' : 'Give two notes of the SUB, each as [step, key]', tip: 'When the first note plays or rests, the second plays or stops', gen: (c, r) => { const x = two(c, r); return x && { ...x, when: r() < 0.5 ? 'PLAYS' : 'RESTS', then: r() < 0.5 ? 'PLAY' : 'STOP' }; },
    run: (c, a) => { U.roll.sub = a.k; return E.setLine(c.s, c.t, c.p, a.k, a.from, a.to, { when: a.when, then: a.then }); } },
  { id: 'sub.unline', args: { k: 'int', to: 'list?', from: 'list?' }, writes: ['tracks.*.patterns'], label: 'NO LINE', noIcon: 'a key on a note', needs: needLines, when: (c, a) => a.to ? !!inSub(c, a.k, a.to) : E.subLines(c.pat, a.k).length > 0, whyNot: (c, a) => a.to ? 'Give a note of the SUB, as [step, key]' : 'The SUB has no lines',
    tip: 'Take away the line between two notes, every line that ends on one, or with neither given all of them', gen: (c, r) => two(c, r), run: (c, a) => !a.to ? allLines(c, a.k) : a.from ? E.setLine(c.s, c.t, c.p, a.k, a.from, a.to, null) : E.clearLines(c.s, c.t, c.p, a.k, a.to) },
  { id: 'sub.group', args: { k: 'int', notes: 'list?', g: 'int?', how: 'str?', n: 'int?' }, writes: ['tracks.*.patterns'], label: 'GROUP', noIcon: 'its number', needs: needLines,
    when: (c, a) => !!subsOf(c)[a.k] && oneOf(a.how, 'RANDOM,IN TURN,SHUFFLE') && (a.g == null || (a.g >= 1 && a.g <= 8)) && (a.notes ? a.notes.length > 0 && a.notes.every((/** @type {NoteAt} */ x) => !!inSub(c, a.k, x)) && (a.g != null || E.freeGroup(c.pat, a.k) > 0) : E.subGroups(c.pat, a.k).some(x => x.g === a.g)),
    whyNot: (c, a) => !oneOf(a.how, 'RANDOM,IN TURN,SHUFFLE') ? 'how is RANDOM, IN TURN or SHUFFLE' : a.notes ? 'Give notes of the SUB, each as [step, key]. A SUB has up to 8 groups' : a.g == null ? 'Give notes or a group number' : 'No group ' + a.g + ' here', tip: 'Play so many of these notes a pass: at random, in turn, or shuffled',
    gen: (c, r) => { const x = two(c, r); return x && { k: x.k, notes: [x.from, x.to], how: ['RANDOM', 'IN TURN', 'SHUFFLE'][rnd(r, 3)], n: 1 }; },
    run: (c, a) => { U.roll.sub = a.k; return E.setGroup(c.s, c.t, c.p, a.k, a.g ?? E.freeGroup(c.pat, a.k), { how: a.how, n: a.n, notes: a.notes }); } },
  { id: 'sub.ungroup', args: { k: 'int', g: 'int' }, writes: ['tracks.*.patterns'], label: 'UNGROUP', noIcon: 'beside its number', when: (c, a) => E.subGroups(c.pat, a.k).some(x => x.g === a.g), whyNot: (c, a) => 'No group ' + a.g + ' here', tip: 'The notes of this group all play again',
    needs: c => { const u = subsOf(c)[0], l = u ? c.pat.notes.filter(n => E.subInside(u, n)) : []; return l.length ? ['sub.group', { k: 0, notes: [[l[0].s, l[0].n]] }] : needLines(c); },
    gen: (c, r) => { const all = subsOf(c).flatMap((_, k) => E.subGroups(c.pat, k).map(x => ({ k, g: x.g }))); return all.length ? all[rnd(r, all.length)] : null; }, run: (c, a) => E.ungroup(c.s, c.t, c.p, a.k, a.g) },
  { id: 'sub.dissolve', whyNot: 'Draw a box in the pattern first', args: { k: 'int', g: 'int?' }, label: (c,a) => subsOf(c)[a?.k] && !written(c, a.k) ? 'KEEP THE NOTES' : 'KEEP '+LETTER(subsOf(c)[a?.k]?.sel || 0)+' ONLY', icon: 'noteKeep', when: (c, a) => !!subsOf(c)[a.k], needs: needSub, tip: (c,a) => subsOf(c)[a?.k] && !written(c, a.k) ? 'Keep one picture of it (g, the first is 0) as ordinary notes. Remove the SUB' : 'Keep '+LETTER(subsOf(c)[a?.k]?.sel || 0)+' as ordinary notes. Remove the SUB and its other variations.', gen: subArgs,
    run: (c, a) => { U.roll.sub = Math.max(0, a.k - 1); Host.say(subName(a.k) + ' is plain notes again'); return E.dissolveSub(c.s, c.t, c.p, a.k, Math.max(0, a.g || 0) * (subsOf(c)[a.k].life?.every || 1)); } },
  { id: 'sub.resize', args: { hi: 'int', how: 'str?', k: 'int', len: 'int', lo: 'int', s: 'int' }, label: 'RESIZE SUB', icon: 'ruler', when: (c, a) => oneOf(a.how, 'crop,tile,stretch') && E.resizeSub(c.s, c.t, c.p, a.k, rectOf(a), topOf(c)).length > 0, needs: needSub, whyNot: (c, a) => oneOf(a.how, 'crop,tile,stretch') ? 'The SUB does not fit there' : 'how is crop, tile or stretch',
    tip: 'Change the steps and rows the SUB covers. how: crop leaves its notes, tile repeats them, stretch spreads them', gen: (c, r) => { const a = subArgs(c, r); if (!a) return null; const x = Object.assign(E.subRect(subsOf(c)[a.k]), a); x[/** @type {keyof SubRect} */ (['s', 'len', 'lo', 'hi'][rnd(r, 4)])] += r() < 0.5 ? -1 : 1; return x; },
    run: (c, a) => { U.roll.sub = a.k; const n = E.subDrops(c.pat, a.k, rectOf(a)); if (n) Host.say(dropText(n)); return a.how && a.how !== 'crop' ? E.refitSub(c.s, c.t, c.p, a.k, rectOf(a), topOf(c), a.how) : E.resizeSub(c.s, c.t, c.p, a.k, rectOf(a), topOf(c)); } },
  { id: 'sub.mutate', args: { k: 'int', seed: 'int?' }, writes: ['tracks.*.patterns'], label: 'MUTATE SUB', icon: 'dice', when: (c, a) => written(c, a.k), whyNot: 'A SUB whose notes are written', needs: needSub, tip: 'Change a few of the notes shown: some move to a near note of the scale, some play softer or louder', gen: (c, r) => { const a = subArgs(c, r); return a && { ...a, seed: 1 + rnd(r, 999) }; },
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; const R = prng(a.seed || 1); let ops = mutateSub(c, a.k, R); for (let i = 0; !ops.length && i < 8; i++) ops = mutateSub(c, a.k, R); return ops; } },
  { id: 'sub.move', whyNot: (c, a) => subsOf(c)[a.k] ? 'The SUB is there already, or does not fit there' : 'No such SUB in this pattern', args: { k: 'int', lo: 'int', s: 'int' }, label: 'MOVE SUB', icon: 'hand', when: (c, a) => E.moveSub(c.s, c.t, c.p, a.k, /** @type {{ s: number, lo: number }} */ (a), topOf(c)).length > 0, needs: needSub,
    tip: 'Move the SUB and its variants. The notes under it stay', gen: (c, r) => { const a = subArgs(c, r); if (!a) return null; const u = subsOf(c)[a.k], d = r() < 0.5 ? -1 : 1; return Object.assign(a, r() < 0.5 ? { s: u.s + d, lo: u.lo } : { s: u.s, lo: u.lo + d }); },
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
  if (subsOf(c).length >= E.SUB_MAX) { Host.say('A pattern holds ' + E.SUB_MAX + ' SUBs at most'); return false; }
  if (!E.subFits(c.pat, r)) { Host.say('SUBs cannot overlap'); return false; }
  return C.exec('sub.add', r);
}
/** @returns {MenuItem[]} */
function grooveItems() {
  const pk = A.presetPicker({ for: 'grooves' });
  const items = pk.items.map((it) => /** @type {MenuItem} */ ( ({ cmd: 'preset.load', args: { for: 'grooves', name: it.name }, hint: it.src === 'USER' ? 'USER' : '' })));
  if (!items.length) items.push({ label: 'NO GROOVES YET', disabled: true });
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
  const pk = A.presetPicker(Object.assign(/** @type {PresetContext} */ ({ for: 'mangles', all: true }), at.op != null ? { op: at.op } : {})), item = (/** @type {PresetItem} */ q) => /** @type {MenuItem} */ ({ cmd: 'preset.load', args: Object.assign({ for: 'mangles', name: q.name }, at.op != null ? { op: at.op } : {}), disabled: !q.fits, hint: q.fits ? (q.rec.mangles || []).length + '' : 'FOR ' + q.kind, icon: 'star' });
  /** @type {MenuItem[]} */
  const out = [];
  const mine = pk.items.filter(q => q.src === 'USER');
  if (mine.length) out.push({ sep: true, label: 'YOUR SETS' }, ...mine.map(item));
  [kind, 'ALL'].concat(['POLY', 'MONO', 'DRUMS'].filter(k => k !== kind)).forEach(k => {
    const list = pk.items.filter(q => q.src !== 'USER' && q.kind === k);
    if (list.length) out.push({ sep: true, label: k === 'ALL' ? 'FOR ANY TRACK' : 'FOR ' + k + ' TRACKS' }, ...list.map(item));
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
A.notesParts = { writtenNote, BLACK, audition, rnd, selKey, sel, SHAPES, shapedAt, heldVals, mangleDsts, dstLabel, laneName, onOp, ML, opOk, mlist, mmax, mmode, at0, ghostNotes, subsOf, subK, LETTER, subName, SUB_TIP, playingVar, topOf, GRIP, subWant, subGesture, grooveItems, boxStart, boxMove, selDrag, drawPitches, drawHint, rollProgression, chordRows, rowsOf };
})();
