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
  empty: S88L10n.t('ui-bassline-rule-empty-tip'), one: S88L10n.t('ui-bassline-rule-one-tip'), range: S88L10n.t('ui-bassline-rule-range-tip'), grid: S88L10n.t('ui-bassline-rule-grid-tip'),
  density: S88L10n.t('ui-bassline-rule-density-tip'), root: S88L10n.t('ui-bassline-rule-root-tip'), strong: S88L10n.t('ui-bassline-rule-strong-tip'), tones: S88L10n.t('ui-bassline-rule-tones-tip'),
  approach: S88L10n.t('ui-bassline-rule-approach-tip'), leap: S88L10n.t('ui-bassline-rule-leap-tip'), repeat: S88L10n.t('ui-bassline-rule-repeat-tip'), key: S88L10n.t('ui-bassline-rule-key-tip'),
  need: S88L10n.t('ui-bassline-rule-need-tip'), mono: S88L10n.t('ui-bassline-rule-mono-tip'), slide: S88L10n.t('ui-bassline-rule-slide-tip'),
});
const BASE = ['empty', 'one', 'range', 'grid', 'density', 'key'];
/** the phases' sets (check("bass:NAME")): the rules kept; the grid (notes on multiples of it); notes a bar (min, max);
 * which notes are allowed (root, fifth, chord tones, any); what must be used */
const RULESETS = /** @type {Record<string, { rules: string[], grid: number, min: number, max: number, allow?: string, need?: string[], about: string }>} */ ({
  roots: { rules: BASE.concat(['root', 'tones']), grid: 16, min: 1, max: 1, allow: 'root', about: S88L10n.t('ui-bassline-the-root-once-a-bar-held-about') },
  beat: { rules: BASE.concat(['root', 'tones']), grid: 4, min: 4, max: 4, allow: 'root', about: S88L10n.t('ui-bassline-the-root-on-every-beat-about') },
  fifth: { rules: BASE.concat(['root', 'tones', 'need', 'leap']), grid: 4, min: 4, max: 4, allow: 'fifth', need: ['fifth'], about: S88L10n.t('ui-bassline-root-and-fifth-about') },
  tones: { rules: BASE.concat(['root', 'tones', 'need', 'leap']), grid: 4, min: 3, max: 4, allow: 'chord', need: ['third'], about: S88L10n.t('ui-bassline-the-chord-s-own-tones-about') },
  octaves: { rules: BASE.concat(['root', 'tones', 'need', 'leap']), grid: 2, min: 8, max: 8, allow: 'root', need: ['octave'], about: S88L10n.t('ui-bassline-eighths-jumping-the-octave-about') },
  approach: { rules: BASE.concat(['root', 'strong', 'approach', 'leap']), grid: 4, min: 2, max: 4, about: S88L10n.t('ui-bassline-a-note-leading-into-each-change-about') },
  walking: { rules: BASE.concat(['root', 'strong', 'approach', 'leap', 'repeat']), grid: 4, min: 4, max: 4, about: S88L10n.t('ui-bassline-a-note-a-beat-walking-about') },
  syncopated: { rules: BASE.concat(['root', 'strong', 'leap', 'need']), grid: 1, min: 3, max: 9, need: ['offbeat', 'anticipation'], about: S88L10n.t('ui-bassline-off-the-beat-one-change-anticipated-about') },
  acid: { rules: BASE.concat(['root', 'leap', 'need', 'mono', 'slide']), grid: 1, min: 8, max: 16, need: ['slides', 'accents'], about: S88L10n.t('ui-bassline-sixteenths-slides-and-accents-on-a-about') },
  line: { rules: BASE.concat(['root', 'strong', 'leap']), grid: 1, min: 1, max: 16, about: S88L10n.t('ui-bassline-any-line-about') },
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
  for (const x of all) { const p = ns[ns.length - 1]; if (p && p.s === x.s) { mark(x.s, 'one', S88L10n.t('ui-bassline-two-notes-at-once-a-bass-reason'), x.n); continue; } ns.push(x); }
  const chordAt = (/** @type {number} */ t) => cs.find(c => t >= c.s && t < c.s + c.l) || null;
  const sounding = (/** @type {number} */ t) => { for (let i = ns.length - 1; i >= 0; --i) if (ns[i].s <= t) return ns[i].s + ns[i].l > t ? ns[i] : null; return null; };
  const role = (/** @type {BNote} */ x, /** @type {BChord | null} */ c) => { if (!c) return ''; const d = pc(x.n - c.root); if (d === 0) return '1'; if (!c.tones.includes(pc(x.n))) return ''; return d === 3 || d === 4 ? '3' : d === 6 || d === 7 || d === 8 ? '5' : d >= 9 ? '7' : String(d); };
  const bars = Math.max(1, Math.ceil(end / 16));

  // ---- each note by itself
  ns.forEach((x, i) => {
    const c = chordAt(x.s), r = role(x, c), nx = ns[i + 1];
    if (x.n < RANGE[0]) mark(x.s, 'range', S88L10n.t('ui-bassline-value-is-too-low-to-hear-reason', { value: String(nm(x.n)) }), x.n);
    else if (x.n > RANGE[1]) mark(x.s, 'range', S88L10n.t('ui-bassline-value-is-too-high-for-a-reason', { value: String(nm(x.n)) }), x.n);
    if (x.s % set.grid) mark(x.s, 'grid', S88L10n.t('ui-bassline-off-the-grid-this-phase-plays-reason', { value: String(({ 16: S88L10n.t('ui-bassline-a-note-a-bar-notice'), 8: S88L10n.t('ui-bassline-half-notes-notice'), 4: S88L10n.t('ui-bassline-a-note-a-beat-notice'), 2: S88L10n.t('ui-bassline-eighths-notice'), 1: S88L10n.t('ui-bassline-sixteenths-notice') })[set.grid]) }), x.n);
    const chrom = !pcs.includes(pc(x.n)), lead = nx && Math.abs(nx.n - x.n) === 1 && nx.s <= x.s + Math.max(4, x.l);
    if (chrom && !(c && c.tones.includes(pc(x.n))) && !lead) mark(x.s, 'key', S88L10n.t('ui-bassline-value-is-not-in-the-key-reason', { value: String(LETTERS[pc(x.n)]) }), x.n);
    if (set.allow === 'root' && c && r !== '1') mark(x.s, 'tones', S88L10n.t('ui-bassline-value-this-phase-plays-only-the-reason', { value: String(nm(x.n)), value2: String(LETTERS[c.root]) }), x.n);
    if (set.allow === 'fifth' && c && r !== '1' && r !== '5') mark(x.s, 'tones', S88L10n.t('ui-bassline-value-this-phase-plays-the-root-reason', { value: String(nm(x.n)), value2: String(LETTERS[c.root]), value22: String(LETTERS[pc(c.root + 7)]) }), x.n);
    if (set.allow === 'chord' && c && !r) mark(x.s, 'tones', S88L10n.t('ui-bassline-value-is-not-in-name-this-reason', { value: String(nm(x.n)), name: String(c.name) }), x.n);
    if (c && x.s % 8 === 0 && !r) mark(x.s, 'strong', S88L10n.t('ui-bassline-value-on-a-strong-beat-is-reason', { value: String(nm(x.n)), name: String(c.name) }), x.n);
    if (i > 0) { const d = Math.abs(x.n - ns[i - 1].n); if (d > 12) mark(x.s, 'leap', S88L10n.t('ui-bassline-a-leap-of-more-than-an-reason'), x.n); if (!d && x.s - ns[i - 1].s <= 4) mark(x.s, 'repeat', S88L10n.t('ui-bassline-the-same-note-again-a-walking-reason'), x.n); }
    verts.push({ at: x.s, num: r || (lead ? '>' : '-'), kind: r === '1' ? 'perfect' : r ? 'imperfect' : 'dissonant' });
  });
  // ---- notes a bar
  for (let b = 0; b < bars; ++b) { const k = ns.filter(x => x.s >= b * 16 && x.s < b * 16 + 16).length;
    if (k < set.min) mark(b * 16, 'density', S88L10n.t('ui-bassline-k-value-yes-note-no-notes-reason', { k: String(k), value: (k === 1) ? 'yes' : 'no', value2: String(set.min === set.max ? set.min : S88L10n.t('ui-bassline-at-least-min-notice', { min: String(set.min) })) }));
    else if (k > set.max) mark(b * 16, 'density', S88L10n.t('ui-bassline-k-notes-in-the-bar-this-reason', { k: String(k), value: String(set.min === set.max ? set.min : S88L10n.t('ui-bassline-at-most-max-notice', { max: String(set.max) })) })); }
  // ---- where the chord changes: its root (or struck just before, held over: anticipated), led into
  let anticipated = 0;
  cs.forEach((c, i) => {
    if (c.s >= end) return;
    const x = ns.find(y => y.s === c.s), h = sounding(c.s), early = !x && h && h.s < c.s && c.s - h.s <= 4 && pc(h.n) === c.root;
    if (early) ++anticipated;
    if (!(x && pc(x.n) === c.root) && !early) mark(c.s, 'root', x ? S88L10n.t('ui-bassline-value-where-name-begins-play-its-reason', { value: String(nm(x.n)), name: String(c.name), value2: String(LETTERS[c.root]) }) : S88L10n.t('ui-bassline-nothing-where-name-begins-play-its-reason', { name: String(c.name), value: String(LETTERS[c.root]) }), x ? x.n : undefined);
    if (i > 0 && on('approach') && !early) { const p = [...ns].reverse().find(y => y.s < c.s), t = x || h;
      if (p && t && c.root !== cs[i - 1].root) { const d = t.n - p.n, ok = Math.abs(d) === 1 || Math.abs(d) === 2 || d === -7 || d === 5;
        if (!ok) mark(p.s, 'approach', S88L10n.t('ui-bassline-value-does-not-lead-into-name-reason', { value: String(nm(p.n)), name: String(c.name) }), p.n); } }
  });
  // ---- what the phase asks for
  for (const w of set.need || []) {
    const has = (/** @type {(x: BNote, c: BChord) => boolean} */ f) => ns.some(x => { const c = chordAt(x.s); return !!c && f(x, c); });
    if (w === 'fifth' && !has((x, c) => role(x, c) === '5')) mark(0, 'need', S88L10n.t('ui-bassline-no-fifth-yet-play-the-fifth-reason'));
    if (w === 'third' && !has((x, c) => role(x, c) === '3')) mark(0, 'need', S88L10n.t('ui-bassline-no-third-yet-walk-up-the-reason'));
    if (w === 'octave' && ns.filter((x, i) => i > 0 && Math.abs(x.n - ns[i - 1].n) === 12).length < bars * 2) mark(0, 'need', S88L10n.t('ui-bassline-too-few-octave-jumps-low-high-reason'));
    if (w === 'offbeat' && ns.filter(x => x.s % 4).length < bars) mark(0, 'need', S88L10n.t('ui-bassline-too-few-notes-off-the-beat-reason'));
    if (w === 'anticipation' && !anticipated) mark(0, 'need', S88L10n.t('ui-bassline-no-change-anticipated-strike-the-next-reason'));
    if (w === 'slides' && ns.filter(x => x.g).length < 2) mark(0, 'need', S88L10n.t('ui-bassline-fewer-than-two-slides-slide-into-reason'));
    if (w === 'accents' && ns.filter(x => x.a).length < 2) mark(0, 'need', S88L10n.t('ui-bassline-fewer-than-two-accents-accent-a-reason'));
  }
  if (on('mono') && o.mono === false) mark(0, 'mono', S88L10n.t('ui-bassline-the-track-is-not-mono-a-reason'));
  ns.forEach((x, i) => { if (!x.g) return; const p = ns[i - 1]; if (!p || p.s + p.l < x.s) mark(x.s, 'slide', S88L10n.t('ui-bassline-a-slide-from-nothing-the-note-reason'), x.n); });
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
