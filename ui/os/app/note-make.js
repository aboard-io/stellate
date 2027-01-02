// STELLATE 88 core: WHAT CAN BE MADE OF NOTES that are there: repeated, played as an arpeggio, given a chord, strummed, slid
// from one to the next, louder or softer; and a run of the song's chord where there was nothing. All on what is chosen, all plain
// notes afterwards. The logic and the commands, no drawing: the note editor's menu asks for them (ui/daw-note-menu.js).
// How long a thing takes is in the pattern's own steps, so a quarter is a quarter of the bar of the track it is in.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, E = window.S88Edits, O = window.S88Ops;
const clamp = window.S88Host.clamp, H = window.S88Chords, sel = A.notesParts.sel;
const REACH = ['NOTE', 'BAR', 'PART'], SHAPES = ['LEVEL', 'RISING', 'FALLING'], WAYS = ['UP', 'DOWN', 'UP DOWN', 'PLAYED', 'RANDOM'];
/** how loud a note is, F of the way from the first chosen to the last, from LO to HI; MEAN is how loud they are now
 * @type {Record<string, { from: number, to: number, at: (f: number, lo: number, hi: number, mean: number) => number }>} */
const SHADES = {
  RISING: { from: 40, to: 120, at: (f, lo, hi) => lo + f * (hi - lo) }, FALLING: { from: 120, to: 40, at: (f, lo, hi) => lo + f * (hi - lo) },
  SWELL: { from: 40, to: 120, at: (f, lo, hi) => lo + Math.sin(f * Math.PI) * (hi - lo) }, EVEN: { from: 0, to: 0, at: (_f, _lo, _hi, mean) => mean },
};
const SHADED = Object.keys(SHADES);
const at = E.noteStart, NEAR = 0.25; // (notes that begin within so much of a step are a chord)
const len = (/** @type {Note} */ n) => n.l ?? 1, bar = (/** @type {CommandCtx} */ c) => A.arrangeParts.stepsPerBar(c.tr.div);
const rowLen = (/** @type {CommandCtx} */ c, /** @type {number} */ n) => c.drum ? E.padLength(c.pat, n) : c.pat.len;
const round2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
/** a place in steps as a note has it: a whole step, and hundredths beside it @param {number} x @param {number} end */
const placed = (x, end) => { const s = clamp(Math.round(x), 0, end - 1); return { s, o: clamp(Math.round((x - s) * 100), -100, 100) }; };
/** a note like N, somewhere else: not its number, nor its word @param {Note} n @param {object} o @returns {Note} */
const like = (n, o) => { const q = /** @type {any} */ ({ ...n, ...o, id: 0, lines: [] }); delete q.w; delete q.ph; delete q.cl; return q; };
/** where what begins at FROM ends: with the note, its bar or the part
 * @param {CommandCtx} c @param {number} from @param {number} end @param {string} [to] @param {number} [row] */
const reach = (c, from, end, to, row = 0) => {
  const all = rowLen(c, row), b = bar(c), next = Math.min(all, (Math.floor(from / b + 1e-6) + 1) * b);
  return to === 'PART' ? all : to === 'BAR' || c.drum ? next : Math.min(all, end);
};
/** @param {string | undefined} shape @param {number} v @param {number} f how far through, 0 to 1 */
const loud = (shape, v, f) => clamp(Math.round(shape === 'RISING' ? v * (0.35 + 0.65 * f) : shape === 'FALLING' ? v * (1 - 0.65 * f) : v), 1, 127);
/** what is chosen, in chords: the notes that begin together, each with its number @param {CommandCtx} c @returns {{ i: number, q: Note }[][]} */
const chords = c => {
  const l = sel(c).map(i => ({ i, q: c.pat.notes[i] })).sort((a, b) => at(a.q) - at(b.q) || a.q.n - b.q.n), out = /** @type {{ i: number, q: Note }[][]} */ ([]);
  for (const x of l) { const g = out[out.length - 1]; if (g && at(x.q) - at(g[0].q) < NEAR) g.push(x); else out.push([x]); }
  return out;
};
const random = (/** @type {number} */ seed) => { let x = (seed * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

// ---- the song's chord
/** the chord a pattern's step is written over: a sound that follows the chords is written over the first (docs: chords), any
 * other over the one that plays just then @param {CommandCtx} c @param {number} s */
const songChord = (c, s) => {
  if (c.view) return c.view.symbol(Math.round(s));
  const list = A.notesParts.rollProgression()?.chords || [];
  if (!list.length || (c.tr.follow || 'DEGREE') !== 'OFF') return list[0] || null;
  const m = c.s.meter || { num: 4, den: 4 }, beat = bar(c) / Math.max(1, m.num * 4 / m.den), all = list.reduce((t, x) => t + (x.beats || 4), 0);
  let b = (s / beat) % all;
  for (const x of list) { b -= x.beats || 4; if (b < -1e-6) return x; }
  return list[0];
};
const scaleOf = (/** @type {CommandCtx} */ c) => /** @type {{ key: number, scale: string }} */ ({ key: c.s.key || 0, scale: c.s.scale || 'MAJOR' });
/** the pitches of the chord at a step, from N up: the song's, if N is in it, else the scale's own on N, else the song's above N
 * @param {CommandCtx} c @param {number} s @param {number} n */
const pitchesAt = (c, s, n) => {
  const o = M.octave(c.s, c.tr), per = o ? o.per : 12, ch = songChord(c, s), at = (o || M.octave(c.s)) && ch ? window.S88Octave.chord(ch, c.s, c.tr) : null, p = o ? null : M.chordPcs(ch, c.s.key || 0, c.s.scale || 'MAJOR'), pcs = at ? [...new Set(at.tones.map((/** @type {number} */ x) => (at.root + x) % per))] : p ? [...new Set(p.tones.map((/** @type {number} */ x) => (p.root + x) % 12))] : [];
  const up = () => { const out = []; for (let q = n; q <= 127 && out.length < pcs.length; ++q) if (pcs.includes(q % per)) out.push(q); return out; };
  if (pcs.includes(n % per)) return up();
  const own = H.rollPitches(n, /** @type {any} */ (o ? { ...c.s, tuning: c.tr.tuning || c.s.tuning } : scaleOf(c)), 'TRIAD').filter((/** @type {number} */ q) => q >= 0 && q <= 127);
  return own.length > 1 ? own : pcs.length ? up() : [n];
};
/** for the menu: the chord that an arpeggio here would play, and its name */
A.noteChordAt = (s, n, c = C.ctx(), heardAt) => {
  if (heardAt != null && window.S88Heard.follows(c.tr)) c = { ...c, view: window.S88Heard.view(c.s, c.tr, heardAt) };
  const ch = songChord(c, s); return { notes: pitchesAt(c, s, n), name: ch ? H.name(ch, c.s) : '' }; };
/** the notes in the order they are played, over so many octaves @param {number[]} notes as they were given @param {string} way @param {number} octaves @param {number} seed @param {number} per keys to the octave */
const order = (notes, way, octaves, seed, per) => {
  const given = [...new Set(notes)], base = way === 'PLAYED' ? given : given.slice().sort((a, b) => a - b);
  const up = Array.from({ length: octaves }, (_, k) => base.map(n => n + per * k)).flat().filter(n => n <= 127);
  if (way === 'DOWN') return up.reverse();
  if (way === 'UP DOWN') return up.length > 2 ? up.concat(up.slice(1, -1).reverse()) : up;
  if (way !== 'RANDOM') return up;
  const R = random(seed || 1), out = /** @type {number[]} */ ([]);
  for (let k = 0; k < 64; ++k) { const free = up.length > 1 ? up.filter(n => n !== out[k - 1]) : up; out.push(free[Math.floor(R() * free.length)]); }
  return out;
};
/** a run of notes from FROM to END @param {CommandCtx} c @param {Note} n what they are like @param {number[]} notes @param {CommandArgs} a @param {number} from @param {number} end */
const run = (c, n, notes, a, from, end) => {
  const l = order(notes, a.way || 'UP', clamp(a.octaves || 1, 1, 4), a.seed || 1, M.perOctave(c.s, c.tr)), each = a.every, out = /** @type {Note[]} */ ([]);
  if (l.length) for (let k = 0; from + k * each < end - 0.02 && k < 512; ++k) { const x = from + k * each; out.push(like(n, { ...placed(x, c.pat.len), n: l[k % l.length], l: round2(Math.min(each, end - x)) })); }
  return out;
};

// ---- the commands
const some = (/** @type {CommandCtx} */ c) => sel(c).length > 0, every = (/** @type {any} */ x) => x > 0 && x <= 64;
const needs = (/** @type {CommandCtx} */ c) => some(c) || !c.pat.notes.length ? null : /** @type {[string, object]} */ (['sel.all', {}]);
const rnd = (/** @type {() => number} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)];
const EVERY = [4, 2, 1, 0.5, 4 / 3, 2 / 3], first = 'Select some notes first', ofNotes = (/** @type {CommandCtx} */ c) => c.drum ? 'Drums play no chords' : first;
/** ops, and what is chosen after them @param {CommandCtx} c @param {number[]} gone @param {Op[]} ops @param {Note[]} add */
const swap = (c, gone, ops, add) => {
  const d = ops.length ? O.applyAll(c.s, ops) : c.s, out = gone.length ? E.removeNotes(d, c.t, c.p, gone) : [], left = c.pat.notes.length - gone.length;
  const all = ops.concat(out), more = E.addNotes(all.length ? O.applyAll(c.s, all) : c.s, c.t, c.p, add);
  const kept = sel(c).filter(i => !gone.includes(i)).map(i => i - gone.filter(g => g < i).length);
  return A.selectAfterEdit(c, all.concat(more), kept.concat(add.map((_, k) => left + k)));
};
A.noteDefs([
  { id: 'sel.repeat', needs, args: { every: 'num', to: 'str?', shape: 'str?' }, writes: ['tracks.*.patterns'], label: 'REPEAT NOTES', icon: 'noteRepeat', requires: ['notes.sel'],
    when: (c, a) => some(c) && every(a.every) && (!a.to || REACH.includes(a.to)) && (!a.shape || SHAPES.includes(a.shape)), whyNot: c => some(c) ? 'every is in steps, to is NOTE, BAR or PART, shape is LEVEL, RISING or FALLING' : first,
    tip: 'Play each chosen note again and again, every so many steps, to its own end, the end of its bar or of the part', gen: (c, r) => ({ every: rnd(r, EVERY), to: rnd(r, REACH), shape: rnd(r, SHAPES) }),
    run: (c, a) => {
      const add = /** @type {Note[]} */ ([]), ops = sel(c).flatMap(i => {
        const n = c.pat.notes[i], from = at(n), end = reach(c, from, from + len(n), a.to, n.n), many = Math.max(1, Math.ceil((end - from - 0.02) / a.every));
        const l = (/** @type {number} */ k) => c.drum ? len(n) : round2(Math.min(a.every, end - from - k * a.every)), v = (/** @type {number} */ k) => loud(a.shape, n.v, many > 1 ? k / (many - 1) : 1);
        for (let k = 1; k < many; ++k) add.push(like(n, { ...placed(from + k * a.every, rowLen(c, n.n)), l: l(k), v: v(k) }));
        return many > 1 ? E.setNote(c.s, c.t, c.p, i, { l: l(0), v: v(0) }) : [];
      });
      return swap(c, [], ops, add);
    } },
  { id: 'sel.arp', needs: A.tuneNeeds, args: { every: 'num', octaves: 'int?', seed: 'int?', to: 'str?', way: 'str?' }, writes: ['tracks.*.patterns'], label: 'ARPEGGIO', icon: 'stairs', requires: ['notes.sel', '!drum'],
    when: (c, a) => some(c) && !c.drum && every(a.every) && (!a.way || WAYS.includes(a.way)) && (!a.to || REACH.includes(a.to)), whyNot: ofNotes,
    tip: 'Play the chosen chord one note at a time. One note alone takes the chord that the song has there', gen: (c, r) => c.drum ? null : { every: rnd(r, EVERY), way: rnd(r, WAYS), octaves: 1 + Math.floor(r() * 3), to: rnd(r, REACH), seed: 1 + Math.floor(r() * 99) },
    run: (c, a) => {
      const gs = chords(c), add = gs.flatMap((g, k) => {
        const from = at(g[0].q), next = gs[k + 1] ? at(gs[k + 1][0].q) : Infinity, end = Math.min(next, reach(c, from, Math.max(...g.map(x => at(x.q) + len(x.q))), a.to));
        const notes = g.length > 1 ? g.slice().sort((x, y) => a.way === 'PLAYED' ? x.i - y.i : 0).map(x => x.q.n) : pitchesAt(c, from, g[0].q.n);
        return run(c, g.reduce((x, y) => y.q.v > x.q.v ? y : x).q, notes, a, from, end);
      });
      return add.length ? swap(c, sel(c), [], add) : [];
    } },
  { id: 'note.arp', args: { every: 'num', n: 'int', octaves: 'int?', s: 'int', seed: 'int?', to: 'str?', v: 'int?', way: 'str?' }, writes: ['tracks.*.patterns'], label: 'AN ARPEGGIO HERE', icon: 'stairs',
    when: (c, a) => !c.drum && a.s >= 0 && a.s < c.pat.len && a.n >= 0 && a.n <= 127 && every(a.every) && (!a.way || WAYS.includes(a.way)), whyNot: 'Drums play no chords',
    tip: 'The chord that the song has at this step, one note at a time, from this pitch up', gen: (c, r) => c.drum ? null : { s: Math.floor(r() * c.pat.len), n: 48 + Math.floor(r() * 24), every: rnd(r, EVERY), way: rnd(r, WAYS) },
    run: (c, a) => {
      const add = run(c, M.note({ s: a.s, n: a.n, v: a.v ?? 96 }), pitchesAt(c, a.s, a.n), a, a.s, reach(c, a.s, a.s + bar(c), a.to || 'BAR'));
      return A.selectAfterEdit(c, E.addNotes(c.s, c.t, c.p, add), add.map((_, k) => c.pat.notes.length + k));
    } },
  { id: 'sel.chord', needs: A.tuneNeeds, args: { shape: 'str?' }, writes: ['tracks.*.patterns'], label: 'MAKE CHORDS', icon: 'chord', requires: ['notes.sel', '!drum'],
    when: (c, a) => some(c) && !c.drum && !c.mono && M.CHORDS.includes(a.shape || 'TRIAD'), whyNot: c => c.mono ? 'This sound plays one note at a time' : ofNotes(c),
    tip: 'Give each chosen note the chord that the scale has on it', gen: (c, r) => c.drum || c.mono ? null : { shape: rnd(r, M.CHORDS.slice(1)) },
    run: (c, a) => swap(c, [], [], sel(c).flatMap(i => { const n = c.pat.notes[i]; return H.rollPitches(n.n, scaleOf(c), a.shape || 'TRIAD').filter((/** @type {number} */ q) => q !== n.n && q >= 0 && q <= 127).map((/** @type {number} */ q) => like(n, { n: q })); })) },
  { id: 'sel.strum', needs: A.tuneNeeds, args: { by: 'int' }, writes: ['tracks.*.patterns'], label: (c, a) => a.by < 0 ? 'STRUM DOWN' : 'STRUM UP', icon: 'slide', requires: ['notes.sel', '!drum'],
    when: (c, a) => !c.drum && Math.abs(a.by) >= 1 && Math.abs(a.by) <= 100 && chords(c).some(g => g.length > 1), whyNot: c => c.drum ? 'Drums play no chords' : 'Select a chord first',
    tip: 'Each note of a chord a little after the one before: from the lowest, or, below 0, from the highest. In hundredths of a step', gen: (c, r) => ({ by: rnd(r, [8, 15, 30, -15]) }),
    run: (c, a) => chords(c).filter(g => g.length > 1).flatMap(g => {
      const from = Math.min(...g.map(x => at(x.q))), l = g.slice().sort((x, y) => (x.q.n - y.q.n) * Math.sign(a.by));
      return l.flatMap((x, k) => { const p = from + k * Math.abs(a.by) / 100, q = placed(p, c.pat.len); return E.setNote(c.s, c.t, c.p, x.i, { s: q.s, o: q.o, l: Math.max(0.1, round2(at(x.q) + len(x.q) - p)) }); });
    }) },
  { id: 'sel.louder', needs, args: { by: 'int' }, writes: ['tracks.*.patterns'], label: (c, a) => a.by < 0 ? 'SOFTER' : 'LOUDER', icon: 'noteVelocity', requires: ['notes.sel'],
    when: (c, a) => some(c) && !!a.by, whyNot: first, tip: 'Every chosen note louder or softer by as much', gen: (c, r) => ({ by: rnd(r, [10, -10]) }),
    run: (c, a) => E.setNotes(c.s, c.t, c.p, sel(c), n => ({ v: clamp(Math.round(n.v + a.by), 1, 127) })) },
  { id: 'sel.shade', needs, args: { shape: 'str', from: 'int?', to: 'int?' }, writes: ['tracks.*.patterns'], label: 'SHADE THE NOTES', icon: 'noteVelocity', requires: ['notes.sel'], words: ['louder', 'softer', 'even', 'loudness'],
    when: (c, a) => some(c) && Object.hasOwn(SHADES, a.shape), whyNot: c => some(c) ? 'The shape is ' + SHADED.join(', ') : first, tip: 'The chosen notes louder or softer from the first to the last: RISING, FALLING, SWELL (up and back) or EVEN. From and to say how loud',
    examples: [{ say: 'a crescendo', args: { shape: 'RISING' } }], gen: (_c, r) => ({ shape: rnd(r, SHADED) }),
    run: (c, a) => {
      const shade = SHADES[a.shape], list = sel(c).flatMap(i => c.pat.notes[i] ?? []), start = Math.min(...list.map(n => n.s)), long = Math.max(...list.map(n => n.s)) - start;
      if (!shade) return [];
      const mean = list.reduce((all, n) => all + (n.v ?? 100), 0) / list.length, lo = a.from ?? shade.from, hi = a.to ?? shade.to;
      return E.setNotes(c.s, c.t, c.p, sel(c), n => ({ v: clamp(Math.round(shade.at(long ? (n.s - start) / long : 0, lo, hi, mean)), 1, 127) }));
    } },
  { id: 'sel.slide', needs: A.tuneNeeds, args: {}, writes: ['tracks.*.patterns'], label: 'SLIDE TO THE NEXT', icon: 'slide', requires: ['notes.sel', '!drum'],
    when: c => !c.drum && slides(c).length > 0, whyNot: c => c.drum ? 'Drums do not slide' : 'There is no later note to slide to',
    on: c => { const l = slides(c); return l.length > 0 && l.every(([, k]) => !!c.pat.notes[k].g); }, tip: 'Hold each chosen note until the next one begins, and glide into it. Again, and it does not', gen: () => ({}),
    run: c => {
      const l = slides(c), off = l.every(([, k]) => !!c.pat.notes[k].g), d = l.flatMap(([, k]) => E.setNote(c.s, c.t, c.p, k, { g: off ? 0 : 1 }));
      return off ? d : l.flatMap(([i, k]) => { const n = c.pat.notes[i], to = round2(at(c.pat.notes[k]) - at(n)); return len(n) < to ? E.setNote(c.s, c.t, c.p, i, { l: to }) : []; }).concat(d);
    } },
]);
/** each chosen note, and the next one after it: the nearest in pitch where several begin together @param {CommandCtx} c @returns {[number, number][]} */
function slides(c) {
  const ns = c.pat.notes, seen = new Set();
  return sel(c).flatMap(i => {
    const later = ns.map((_, k) => k).filter(k => at(ns[k]) > at(ns[i]) + 0.02 && !seen.has(k)), t = Math.min(...later.map(k => at(ns[k])));
    const k = later.filter(q => at(ns[q]) - t < 0.02).sort((x, y) => Math.abs(ns[x].n - ns[i].n) - Math.abs(ns[y].n - ns[i].n))[0];
    if (k === undefined) return [];
    seen.add(k);
    return /** @type {[number, number][]} */ ([[i, k]]);
  });
}
/** what these commands take, for a menu @type {typeof A.noteMaking} */
A.noteMaking = { REACH, SHAPES, WAYS };

})();
