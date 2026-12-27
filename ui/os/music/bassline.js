// STELLATE 88 system software: BASS LINES, read against the chords (docs/STELLATE88.md 54.22). Given the song's chords
// (each a span of steps, its root and its tones) and a bass line (notes as a pattern holds them: with their velocity,
// accent and slide), it says what a bass player's teacher would mark: a chord change without its root, a weak note on a
// strong beat, the note before a change not leading into it, a leap past an octave, the line too high or too low, too
// busy or too sparse for the phase, notes off the grid the phase plays on, and for the acid line a track not MONO, a
// slide with nothing to glide from, too few slides and accents. A bar is 16 steps, a beat 4; beats 1 and 3 are strong.
// A mark is { at, voice ('cp' the bass), rule, text, unit (the bar, from 1), n }; the text is the house voice. Pure:
// no song, no engine, no drawing; course(ctx) reads a song's chord track (or its chord sequence) and bass track for
// COURSES. Defines window.S88Bass.
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number, v?: number, a?: number, g?: number }} BNote */
/** @typedef {{ s: number, l: number, root: number, tones: number[], name: string }} BChord */
/** @typedef {{ at: number, voice: 'cp' | 'cf' | 'both', rule: string, text: string, unit: number, n?: number }} BMark */
const LETTERS = ['C', 'C#', 'D', 'EB', 'E', 'F', 'F#', 'G', 'AB', 'A', 'BB', 'B'];
/** a bass line's range: E1 to C4 */
const RANGE = [28, 60];
const RULES = /** @type {Record<string, string>} */ ({
  empty: 'nothing written yet', one: 'one note at a time', range: 'low enough for a bass, high enough to hear', grid: 'the notes on the phase\'s grid',
  density: 'as many notes a bar as the phase plays', root: 'the root where the chord changes', strong: 'chord tones on beats 1 and 3', tones: 'the notes the phase allows',
  approach: 'the note before a change leads into it', leap: 'no leap past an octave', repeat: 'a walking line moves', key: 'the notes of the key, or a half step into the next',
  need: 'what the phase asks to be used', mono: 'the acid line on a MONO track', slide: 'a slide glides from the note before it',
});
const BASE = ['empty', 'one', 'range', 'grid', 'density', 'key'];
/** the phases' sets (check("bass:NAME")): the rules kept; the grid (notes on multiples of it); notes a bar (min, max);
 * which notes are allowed (root, fifth, chord tones, any); what must be used */
const RULESETS = /** @type {Record<string, { rules: string[], grid: number, min: number, max: number, allow?: string, need?: string[], about: string }>} */ ({
  roots: { rules: BASE.concat(['root', 'tones']), grid: 16, min: 1, max: 1, allow: 'root', about: 'the root, once a bar, held' },
  beat: { rules: BASE.concat(['root', 'tones']), grid: 4, min: 4, max: 4, allow: 'root', about: 'the root on every beat' },
  fifth: { rules: BASE.concat(['root', 'tones', 'need', 'leap']), grid: 4, min: 4, max: 4, allow: 'fifth', need: ['fifth'], about: 'root and fifth' },
  tones: { rules: BASE.concat(['root', 'tones', 'need', 'leap']), grid: 4, min: 3, max: 4, allow: 'chord', need: ['third'], about: 'the chord\'s own tones' },
  octaves: { rules: BASE.concat(['root', 'tones', 'need', 'leap']), grid: 2, min: 8, max: 8, allow: 'root', need: ['octave'], about: 'eighths, jumping the octave' },
  approach: { rules: BASE.concat(['root', 'strong', 'approach', 'leap']), grid: 4, min: 2, max: 4, about: 'a note leading into each change' },
  walking: { rules: BASE.concat(['root', 'strong', 'approach', 'leap', 'repeat']), grid: 4, min: 4, max: 4, about: 'a note a beat, walking' },
  syncopated: { rules: BASE.concat(['root', 'strong', 'leap', 'need']), grid: 1, min: 3, max: 9, need: ['offbeat', 'anticipation'], about: 'off the beat, one change anticipated' },
  acid: { rules: BASE.concat(['root', 'leap', 'need', 'mono', 'slide']), grid: 1, min: 8, max: 16, need: ['slides', 'accents'], about: 'sixteenths, slides and accents, on a MONO track' },
  line: { rules: BASE.concat(['root', 'strong', 'leap']), grid: 1, min: 1, max: 16, about: 'any line' },
});
const pc = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const nm = (/** @type {number} */ n) => LETTERS[pc(n)] + (Math.floor(n / 12) - 1);
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const scaleOf = (/** @type {number} */ key, /** @type {string} */ scale) => {
  const P = /** @type {any} */ (root).S88Phrase; if (P && P.scaleOf) return /** @type {number[]} */ (P.scaleOf(key, scale));
  return (/MINOR|AEOLIAN/.test(String(scale).toUpperCase()) ? MINOR : MAJOR).map(i => pc(key + i));
};

/** chords from notes struck together (a chord track): each from where it is struck to the next; its root as
 * S88Harmony reads it (the lowest note without it) @param {BNote[]} ns @param {number} [end] @param {number} [key] @returns {BChord[]} */
const fromNotes = (ns, end = 0, key = 0) => {
  const by = new Map(); for (const x of ns || []) { if (!by.has(x.s)) by.set(x.s, []); by.get(x.s).push(x); }
  const ts = [...by.keys()].sort((a, b) => a - b), HA = /** @type {any} */ (root).S88Harmony;
  return ts.map((t, i) => { const g = /** @type {BNote[]} */ (by.get(t)), ps = g.map(x => x.n), id = HA && HA.identify ? HA.identify(ps, key, 'MAJOR') : null;
    const rt = id ? id.root : pc(Math.min(...ps)), last = Math.max(...g.map(x => x.s + (x.l || 1)));
    return { s: t, l: (i + 1 < ts.length ? ts[i + 1] : Math.max(end, last)) - t, root: rt, tones: [...new Set(ps.map(pc))], name: LETTERS[rt] + (id && /^(MIN|M7|DIM|M7B5)$/.test(id.q) ? 'M' : '') }; });
};
/** chords from a song's chord sequence (S88Chords), laid end to end from step 0 and again until END
 * @param {any[]} seq @param {{ key?: number, scale?: string }} s @param {number} end @returns {BChord[]} */
const fromSequence = (seq, s, end) => {
  const H = /** @type {any} */ (root).S88Chords; if (!H || !seq || !seq.length) return [];
  /** @type {BChord[]} */ const out = []; let at = 0, k = 0;
  while (at < Math.max(end, 1) && k < 512) { const ch = seq[k % seq.length], l = Math.max(1, (ch.beats || 4) * 4), r = H.rootPc(ch, s);
    out.push({ s: at, l, root: r, tones: H.intervals(ch.q).map((/** @type {number} */ i) => pc(r + i)), name: H.name(ch, s) }); at += l; ++k; }
  return out;
};

/** what a bass teacher would mark in a line against the chords
 * @param {{ chords: BChord[], bass: BNote[], key?: number, scale?: string, rules?: string, mono?: boolean, len?: number }} o
 * @returns {{ ok: boolean, marks: BMark[], verts: { at: number, num: string, kind: string }[] }} */
const check = o => {
  const set = RULESETS[String(o.rules || '')] || RULESETS.line, want = set.rules, key = pc(o.key || 0), scale = o.scale || 'MAJOR';
  const cs = (o.chords || []).slice().sort((a, b) => a.s - b.s), pcs = scaleOf(key, scale);
  /** @type {BMark[]} */ const marks = []; const seen = new Set();
  const on = (/** @type {string} */ r) => want.includes(r);
  const mark = (/** @type {number} */ at, /** @type {string} */ rule, /** @type {string} */ text, /** @type {number | undefined} */ n = undefined) => {
    if (!on(rule)) return; const k = at + ':' + rule + ':' + text; if (seen.has(k)) return; seen.add(k);
    /** @type {BMark} */ const m = { at, voice: 'cp', rule, text, unit: Math.floor(at / 16) + 1 }; if (n != null) m.n = n; marks.push(m); };
  const all = (o.bass || []).filter(x => x && typeof x.n === 'number').map(x => Object.assign({}, x, { l: x.l || 1 })).sort((a, b) => a.s - b.s || a.n - b.n);
  /** @type {{ at: number, num: string, kind: string }[]} */ const verts = [];
  const done = () => ({ ok: !marks.length, marks: marks.sort((a, b) => a.at - b.at), verts });
  if (!cs.length) { marks.push({ at: 0, voice: 'cf', rule: 'empty', text: 'NO CHORDS TO PLAY UNDER', unit: 1 }); return done(); }
  const end = Math.max(o.len || 0, cs[cs.length - 1].s + cs[cs.length - 1].l);
  if (!all.length) { marks.push({ at: 0, voice: 'cp', rule: 'empty', text: 'NOTHING WRITTEN YET: A BASS LINE UNDER THE CHORDS', unit: 1 }); return done(); }
  /** @type {BNote[]} */ const ns = [];
  for (const x of all) { const p = ns[ns.length - 1]; if (p && p.s === x.s) { mark(x.s, 'one', 'TWO NOTES AT ONCE: A BASS LINE PLAYS ONE AT A TIME', x.n); continue; } ns.push(x); }
  const chordAt = (/** @type {number} */ t) => cs.find(c => t >= c.s && t < c.s + c.l) || null;
  const sounding = (/** @type {number} */ t) => { for (let i = ns.length - 1; i >= 0; --i) if (ns[i].s <= t) return ns[i].s + ns[i].l > t ? ns[i] : null; return null; };
  const role = (/** @type {BNote} */ x, /** @type {BChord | null} */ c) => { if (!c) return ''; const d = pc(x.n - c.root); if (d === 0) return '1'; if (!c.tones.includes(pc(x.n))) return ''; return d === 3 || d === 4 ? '3' : d === 6 || d === 7 || d === 8 ? '5' : d >= 9 ? '7' : String(d); };
  const bars = Math.max(1, Math.ceil(end / 16));

  // ---- each note by itself
  ns.forEach((x, i) => {
    const c = chordAt(x.s), r = role(x, c), nx = ns[i + 1];
    if (x.n < RANGE[0]) mark(x.s, 'range', nm(x.n) + ' IS TOO LOW TO HEAR AS A NOTE: KEEP THE BASS ABOVE E1', x.n);
    else if (x.n > RANGE[1]) mark(x.s, 'range', nm(x.n) + ' IS TOO HIGH FOR A BASS LINE: KEEP IT BELOW C4', x.n);
    if (x.s % set.grid) mark(x.s, 'grid', 'OFF THE GRID: THIS PHASE PLAYS ' + ({ 16: 'A NOTE A BAR', 8: 'HALF NOTES', 4: 'A NOTE A BEAT', 2: 'EIGHTHS', 1: 'SIXTEENTHS' })[set.grid], x.n);
    const chrom = !pcs.includes(pc(x.n)), lead = nx && Math.abs(nx.n - x.n) === 1 && nx.s <= x.s + Math.max(4, x.l);
    if (chrom && !(c && c.tones.includes(pc(x.n))) && !lead) mark(x.s, 'key', LETTERS[pc(x.n)] + ' IS NOT IN THE KEY: A NOTE OUTSIDE IT ONLY A HALF STEP INTO THE NEXT', x.n);
    if (set.allow === 'root' && c && r !== '1') mark(x.s, 'tones', nm(x.n) + ': THIS PHASE PLAYS ONLY THE ROOT (' + LETTERS[c.root] + ')', x.n);
    if (set.allow === 'fifth' && c && r !== '1' && r !== '5') mark(x.s, 'tones', nm(x.n) + ': THIS PHASE PLAYS THE ROOT (' + LETTERS[c.root] + ') AND THE FIFTH (' + LETTERS[pc(c.root + 7)] + ')', x.n);
    if (set.allow === 'chord' && c && !r) mark(x.s, 'tones', nm(x.n) + ' IS NOT IN ' + c.name + ': THIS PHASE PLAYS THE CHORD\'S OWN TONES', x.n);
    if (c && x.s % 8 === 0 && !r) mark(x.s, 'strong', nm(x.n) + ' ON A STRONG BEAT IS NOT IN ' + c.name + ': BEATS 1 AND 3 WANT A CHORD TONE', x.n);
    if (i > 0) { const d = Math.abs(x.n - ns[i - 1].n); if (d > 12) mark(x.s, 'leap', 'A LEAP OF MORE THAN AN OCTAVE: THE LINE FALLS APART', x.n); if (!d && x.s - ns[i - 1].s <= 4) mark(x.s, 'repeat', 'THE SAME NOTE AGAIN: A WALKING LINE MOVES EVERY BEAT', x.n); }
    verts.push({ at: x.s, num: r || (lead ? '>' : '-'), kind: r === '1' ? 'perfect' : r ? 'imperfect' : 'dissonant' });
  });
  // ---- notes a bar
  for (let b = 0; b < bars; ++b) { const k = ns.filter(x => x.s >= b * 16 && x.s < b * 16 + 16).length;
    if (k < set.min) mark(b * 16, 'density', k + (k === 1 ? ' NOTE' : ' NOTES') + ' IN THE BAR: THIS PHASE PLAYS ' + (set.min === set.max ? set.min : 'AT LEAST ' + set.min) + ' A BAR');
    else if (k > set.max) mark(b * 16, 'density', k + ' NOTES IN THE BAR: THIS PHASE PLAYS ' + (set.min === set.max ? set.min : 'AT MOST ' + set.max) + ' A BAR'); }
  // ---- where the chord changes: its root (or struck just before, held over: anticipated), led into
  let anticipated = 0;
  cs.forEach((c, i) => {
    if (c.s >= end) return;
    const x = ns.find(y => y.s === c.s), h = sounding(c.s), early = !x && h && h.s < c.s && c.s - h.s <= 4 && pc(h.n) === c.root;
    if (early) ++anticipated;
    if (!(x && pc(x.n) === c.root) && !early) mark(c.s, 'root', x ? nm(x.n) + ' WHERE ' + c.name + ' BEGINS: PLAY ITS ROOT (' + LETTERS[c.root] + ') THERE' : 'NOTHING WHERE ' + c.name + ' BEGINS: PLAY ITS ROOT (' + LETTERS[c.root] + ')', x ? x.n : undefined);
    if (i > 0 && on('approach') && !early) { const p = [...ns].reverse().find(y => y.s < c.s), t = x || h;
      if (p && t && c.root !== cs[i - 1].root) { const d = t.n - p.n, ok = Math.abs(d) === 1 || Math.abs(d) === 2 || d === -7 || d === 5;
        if (!ok) mark(p.s, 'approach', nm(p.n) + ' DOES NOT LEAD INTO ' + c.name + ': THE NOTE BEFORE A CHANGE A STEP FROM ITS ROOT, OR A FIFTH ABOVE IT', p.n); } }
  });
  // ---- what the phase asks for
  for (const w of set.need || []) {
    const has = (/** @type {(x: BNote, c: BChord) => boolean} */ f) => ns.some(x => { const c = chordAt(x.s); return !!c && f(x, c); });
    if (w === 'fifth' && !has((x, c) => role(x, c) === '5')) mark(0, 'need', 'NO FIFTH YET: PLAY THE FIFTH OF A CHORD ON BEAT 2, 3 OR 4');
    if (w === 'third' && !has((x, c) => role(x, c) === '3')) mark(0, 'need', 'NO THIRD YET: WALK UP THE CHORD, ROOT, THIRD, FIFTH');
    if (w === 'octave' && ns.filter((x, i) => i > 0 && Math.abs(x.n - ns[i - 1].n) === 12).length < bars * 2) mark(0, 'need', 'TOO FEW OCTAVE JUMPS: LOW, HIGH, LOW, HIGH, AN EIGHTH EACH');
    if (w === 'offbeat' && ns.filter(x => x.s % 4).length < bars) mark(0, 'need', 'TOO FEW NOTES OFF THE BEAT: PUT ONE A BAR ON A SIXTEENTH BETWEEN THE BEATS');
    if (w === 'anticipation' && !anticipated) mark(0, 'need', 'NO CHANGE ANTICIPATED: STRIKE THE NEXT ROOT A SIXTEENTH OR AN EIGHTH EARLY AND HOLD IT OVER THE BAR LINE');
    if (w === 'slides' && ns.filter(x => x.g).length < 2) mark(0, 'need', 'FEWER THAN TWO SLIDES: SLIDE INTO A NOTE (step.slide) SO THE PITCH GLIDES');
    if (w === 'accents' && ns.filter(x => x.a).length < 2) mark(0, 'need', 'FEWER THAN TWO ACCENTS: ACCENT A NOTE OR TWO (step.accent) SO THE LINE TALKS');
  }
  if (on('mono') && o.mono === false) mark(0, 'mono', 'THE TRACK IS NOT MONO: A SLIDE GLIDES ONLY WHERE ONE NOTE FOLLOWS ANOTHER (track.mode mode=1)');
  ns.forEach((x, i) => { if (!x.g) return; const p = ns[i - 1]; if (!p || p.s + p.l < x.s) mark(x.s, 'slide', 'A SLIDE FROM NOTHING: THE NOTE BEFORE IT MUST LAST UP TO IT (TIE IT), OR THERE IS NO PITCH TO GLIDE FROM', x.n); });
  return done();
};

/** COURSES (course.js's named checkers): the chords from the cantus track's notes (or the song's first chord sequence
 * when it has none), the bass from the line's track @param {{ rules: string, cantus: number, line: number, song: any }} ctx */
const course = ctx => {
  const s = ctx.song || {}, pat = (/** @type {number} */ t) => { const tr = s.tracks && s.tracks[t]; return tr && tr.patterns ? tr.patterns[tr.cur || 0] : null; };
  const cp = pat(ctx.line), cf = pat(ctx.cantus), len = cp ? cp.len || 64 : 64, cn = cf ? cf.notes : [];
  const chords = cn.length ? fromNotes(cn, len, s.key || 0) : fromSequence(s.progs && s.progs[0] ? s.progs[0].chords : [], s, len);
  const tr = s.tracks && s.tracks[ctx.line];
  const r = check({ chords, bass: cp ? cp.notes : [], key: s.key || 0, scale: s.scale || 'MAJOR', rules: ctx.rules, mono: tr ? tr.mode === 1 : true, len });
  r.marks = r.marks.map(m => Object.assign({}, m, { text: 'BAR ' + m.unit + ': ' + m.text, unit: 0 })); return r;
};
root.S88Bass = /** @type {any} */ ({ RANGE, RULES, RULESETS, fromNotes, fromSequence, check, course });
})(typeof window !== 'undefined' ? window : globalThis);
