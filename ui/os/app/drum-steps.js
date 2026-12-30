// WHAT A STEP OF A DRUM MACHINE HAS BESIDES ITS HIT (docs/CLONES.md, Drum machines): how likely it is, how often it is struck,
// a tune of its own; and a whole beat put in at once. All of it is the pattern's own: a chance is the note's p, a roll its r, a
// tune the lane that moves PAD n TUNE, so the note editor shows what a panel sets, and a panel what the editor does.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C } = /** @type {any} */ (window);
const msg = /** @type {any} */ (window).S88L10n.t, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const NONE = 64, WIDE = 24, TUNE = (/** @type {number} */ pad) => `PAD ${pad + 1} TUNE`, IS_TUNE = /^PAD \d+ TUNE$/; // (a lane is 0 to 127 for 24 semitones either way: 64 is nothing)
const toLane = (/** @type {number} */ semis) => clamp(Math.round(NONE + semis * 127 / 48 - (semis > 0 ? .4 : 0)), 0, 127), toSemis = (/** @type {number} */ v) => v < 0 ? 0 : Math.round((v - NONE) * 48 / 127);
/** the tune, in semitones, that a pad's step has in PAT @param {any} pat @param {number} pad @param {number} s */
const tuneOf = (pat, pad, s) => { const l = pat.lanes.find((/** @type {any} */ x) => x.dst === TUNE(pad) && x.on !== 0); return l && l.vals.length ? toSemis(l.vals[s % l.vals.length]) : 0; };
const lane = (/** @type {number} */ pad, /** @type {number[]} */ vals) => ({ dst: TUNE(pad), shape: 'STEP', intensity: 100, on: 1, play: 'LOOP', vals });
/** Read book hits exactly as drum.beat does, including per-hit tuning.
 * @param {any} a */
function material(a) {
  const tunes = new Map();
  const notes = a.hits.map((/** @type {any} */ [n, s, q]) => {
    const { t, ...rest } = q || {};
    if (t && n < 16) {
      if (!tunes.has(n)) tunes.set(n, Array(a.len).fill(NONE));
      tunes.get(n)[s] = toLane(clamp(t, -WIDE, WIDE));
    }
    return M.note({ s, n, l: 1, ...rest });
  }).sort((/** @type {any} */ x, /** @type {any} */ y) => x.s - y.s || x.n - y.n);
  return { notes, lanes: [...tunes].map(([pad, vals]) => lane(pad, vals)) };
}

/** The two large kits also play the small kit's book. Match by voice code,
 * never by pad position. Shuffle belongs to the track, so leave it alone.
 * @param {any} machine */
function starters(machine) {
  const book = /** @type {any} */ (window).S88DrumBeats;
  const own = book.of(machine.id);
  const list = own.length ? own : book.of('mayfly');
  const patterns = [];
  for (const beat of list) {
    if (Math.max(...beat.lines.map((/** @type {any} */ l) => l.row.length)) !== 16) continue;
    const lines = beat.lines.map((/** @type {any} */ l) =>
      machine.id === 'club' && l.short === 'CY' ? { ...l, short: 'CC' } : l);
    const data = book.read(machine, { ...beat, lines });
    patterns.push({ ...E.newPattern(beat.name, 16), ...material(data) });
    if (patterns.length === 8) break;
  }
  return patterns;
}
A.drumSteps = { tuneOf, toLane, toSemis, starters };

const at = (/** @type {any} */ c) => ['tracks', c.t, 'patterns', c.p], here = (/** @type {any} */ c, /** @type {any} */ a) => c.drum ? c.pat.notes.findIndex((/** @type {any} */ n) => n.n === a.pad && n.s === a.s) : -1;
const why = (/** @type {any} */ c) => msg(c.drum ? 'drum-step-none' : 'macro-kit'), some = (/** @type {any} */ c, /** @type {any} */ r) => { const n = c.drum && c.pat.notes.filter((/** @type {any} */ x) => x.n < 16); return n && n.length ? n[Math.floor(r() * n.length)] : null; };
const good = (/** @type {any} */ c, /** @type {any} */ a) => c.drum && a.len >= 1 && a.len <= 64 && Array.isArray(a.hits) && a.hits.length <= 1024 && a.hits.every((/** @type {any} */ h) => Array.isArray(h) && h[0] >= 0 && h[0] < M.padsOf(c.tr) && Number.isInteger(h[1]) && h[1] >= 0 && h[1] < a.len);
C.defs('drumSteps', [
  { id: 'drum.step', args: { pad: 'int', s: 'int', p: 'int?', r: 'int?' }, writes: ['tracks.*.patterns'], icon: 'dice', label: () => msg('drum-step'), tip: () => msg('drum-step-tip'), whyNot: why,
    when: (/** @type {any} */ c, /** @type {any} */ a) => here(c, a) >= 0, gen: (/** @type {any} */ c, /** @type {any} */ r) => { const n = some(c, r); return n ? { pad: n.n, s: n.s, ...(r() < .5 ? { p: 25 * (1 + Math.floor(r() * 4)) } : { r: 1 + Math.floor(r() * 4) }) } : null; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => E.setNote(c.s, c.t, c.p, here(c, a), { ...(a.p != null ? { p: clamp(a.p, 0, 100) } : {}), ...(a.r != null ? { r: clamp(a.r, 1, 8) } : {}) }) },
  { id: 'drum.tune', args: { pad: 'int', s: 'int', semis: 'int' }, writes: ['tracks.*.patterns'], icon: 'noteRaise', label: () => msg('drum-tune'), tip: () => msg('drum-tune-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => c.drum && a.pad >= 0 && a.pad < Math.min(16, M.padsOf(c.tr)) && a.s >= 0 && a.s < c.pat.len && (c.pat.lanes.length < 32 || c.pat.lanes.some((/** @type {any} */ l) => l.dst === TUNE(a.pad))), whyNot: (/** @type {any} */ c) => msg(c.drum ? 'drum-tune-full' : 'macro-kit'),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const n = some(c, r); return n && n.s < c.pat.len ? { pad: n.n, s: n.s, semis: Math.floor(r() * 25) - 12 } : null; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const j = c.pat.lanes.findIndex((/** @type {any} */ l) => l.dst === TUNE(a.pad)), v = toLane(clamp(a.semis, -WIDE, WIDE)), was = c.pat.lanes[j], vals = Array.from({ length: c.pat.len }, (_, s) => was && was.vals.length && was.vals[s % was.vals.length] >= 0 ? was.vals[s % was.vals.length] : NONE); vals[a.s] = v;
      if (!was) return v === NONE ? [] : [O.insert([...at(c), 'lanes'], c.pat.lanes.length, lane(a.pad, vals))];
      if (vals.every(x => x === NONE)) return [O.remove([...at(c), 'lanes'], j)]; // (nothing left in it)
      return [O.set([...at(c), 'lanes', j], { ...was, on: 1, vals })];
    } },
  { id: 'drum.beat', args: { hits: 'list', len: 'int', shuffle: 'int?' }, writes: ['tracks.*.patterns', 'tracks.*.shuffle'], icon: 'steps', label: () => msg('drum-beat'), tip: () => msg('drum-beat-tip'),
    when: good, whyNot: (/** @type {any} */ c) => msg(c.drum ? 'drum-beat-shape' : 'macro-kit'),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => c.drum ? { hits: [[0, 0, { a: 1 }], [1, 4, {}], [Math.floor(r() * M.padsOf(c.tr)), 6, { p: 50 }]], len: 16 } : null,
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      if (A.U && A.U.roll) A.U.roll.sel = []; const beat = material(a);
      const lanes = c.pat.lanes.filter((/** @type {any} */ l) => !IS_TUNE.test(l.dst)).concat(beat.lanes).slice(0, 32), ops = [O.set([...at(c), 'notes'], beat.notes)];
      if (lanes.length || c.pat.lanes.length) ops.push(O.set([...at(c), 'lanes'], lanes)); if (c.pat.len !== a.len) ops.push(O.set([...at(c), 'len'], a.len)); if (c.pat.padSteps?.some(Boolean)) ops.push(O.set([...at(c), 'padSteps'], []));
      if (a.shuffle != null && a.shuffle !== (c.tr.shuffle || 0)) ops.push(O.set(['tracks', c.t, 'shuffle'], clamp(a.shuffle, 0, 100))); return ops;
    } },
]);
})();
