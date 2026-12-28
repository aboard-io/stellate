// STELLATE 88 system software: DRUM GROOVES, read from a drum track (docs/STELLATE88.md 54.23). Given the hits of a
// drum pattern (each on a pad: 0 KICK, 1 SNARE, 2 CLAP, 3 HAT, 4 OPEN, 5 TOM, 6 RIM, 7 BELL; with its velocity, accent,
// timing offset and repeats) and the song's swing, it says what a drum teacher would mark for each family of groove:
// the kick on every beat or on 1 and 3, the backbeat on 2 and 4 (or 3 alone, at half time), the hats on the eighths,
// the sixteenths or the offbeats, their loudness rising and falling, ghost notes on the snare, the swing, a roll, the
// clave on the rim, a broken kick, and a fill in the last bar with the groove held before it. A bar is 16 steps. A
// mark is { at, voice ('cp' the drums), rule, text, unit (the bar, from 1), n (the pad) }. Pure: no song, no engine, no
// drawing; course(ctx) reads a song's drum track and its swing for COURSES. Defines window.S88Drums.
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l?: number, v?: number, a?: number, o?: number, r?: number }} DHit */
/** @typedef {{ at: number, voice: 'cp' | 'cf' | 'both', rule: string, text: string, unit: number, n?: number }} DMark */
const PADS = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
const K = 0, S = 1, C = 2, H = 3, O = 4, T = 5, R = 6;
/** how loud a hit must be to count as a backbeat, how soft to be a ghost */
const LOUD = 70, GHOST = 50;
const RULES = /** @type {Record<string, string>} */ ({
  empty: S88L10n.t('ui-drums-rule-empty-tip'), kick4: S88L10n.t('ui-drums-rule-kick4-tip'), kick1: S88L10n.t('ui-drums-rule-kick1-tip'), kick3: S88L10n.t('ui-drums-rule-kick3-tip'), backbeat: S88L10n.t('ui-drums-rule-backbeat-tip'),
  half: S88L10n.t('ui-drums-rule-half-tip'), offhat: S88L10n.t('ui-drums-rule-offhat-tip'), hats8: S88L10n.t('ui-drums-rule-hats8-tip'), hats16: S88L10n.t('ui-drums-rule-hats16-tip'), contour: S88L10n.t('ui-drums-rule-contour-tip'),
  ghost: S88L10n.t('ui-drums-rule-ghost-tip'), swing: S88L10n.t('ui-drums-rule-swing-tip'), roll: S88L10n.t('ui-drums-rule-roll-tip'), clave: S88L10n.t('ui-drums-rule-clave-tip'), toms: S88L10n.t('ui-drums-rule-toms-tip'),
  broken: S88L10n.t('ui-drums-rule-broken-tip'), fill: S88L10n.t('ui-drums-rule-fill-tip'), held: S88L10n.t('ui-drums-rule-held-tip'),
});
/** the phases' sets (check("drums:NAME")): the rules kept, and the swing wanted (in per cent, 50 straight) */
const RULESETS = /** @type {Record<string, { rules: string[], swing?: number[], about: string }>} */ ({
  floor: { rules: ['empty', 'kick4', 'backbeat', 'offhat'], about: S88L10n.t('ui-drums-four-on-the-floor-a-kick-about') },
  backbeat: { rules: ['empty', 'kick1', 'kick3', 'backbeat', 'hats8'], about: S88L10n.t('ui-drums-the-backbeat-kick-on-1-and-about') },
  contour: { rules: ['empty', 'kick1', 'backbeat', 'hats16', 'contour'], about: S88L10n.t('ui-drums-sixteenth-hats-louder-on-the-beat-about') },
  ghost: { rules: ['empty', 'kick1', 'backbeat', 'hats8', 'ghost'], about: S88L10n.t('ui-drums-ghost-notes-between-the-backbeats-about') },
  swing: { rules: ['empty', 'kick1', 'backbeat', 'swing'], swing: [56, 72], about: S88L10n.t('ui-drums-the-offbeats-late-swing-about') },
  halftime: { rules: ['empty', 'kick1', 'half', 'hats8', 'roll'], about: S88L10n.t('ui-drums-half-time-the-snare-on-3-about') },
  clave: { rules: ['empty', 'clave', 'toms'], about: S88L10n.t('ui-drums-the-clave-on-the-rim-the-about') },
  broken: { rules: ['empty', 'kick1', 'backbeat', 'broken'], about: S88L10n.t('ui-drums-a-broken-beat-the-kick-off-about') },
  fill: { rules: ['empty', 'kick1', 'backbeat', 'fill', 'held'], about: S88L10n.t('ui-drums-a-groove-held-three-bars-a-about') },
});
const CLAVES = [[0, 6, 12, 20, 24], [4, 8, 16, 22, 28]]; // (3-2 and 2-3, over two bars)

/** what a drum teacher would mark in a pattern
 * @param {{ hits: DHit[], len?: number, swing?: number, swingDiv?: number, rules?: string }} o
 * @returns {{ ok: boolean, marks: DMark[], verts: { at: number, num: string, kind: string }[], swing: number }} */
const check = o => {
  const set = RULESETS[String(o.rules || '')] || null, want = set ? set.rules : Object.keys(RULES).filter(r => !['kick4', 'half', 'hats16', 'roll', 'clave', 'toms', 'broken', 'fill', 'held', 'swing', 'ghost', 'contour', 'offhat'].includes(r));
  const hits = (o.hits || []).filter(x => x && typeof x.n === 'number' && x.n >= 0 && x.n < 8).map(x => Object.assign({ v: 100, a: 0, o: 0, r: 1 }, x));
  const len = Math.max(16, o.len || Math.ceil((Math.max(0, ...hits.map(x => x.s)) + 1) / 16) * 16), bars = Math.ceil(len / 16);
  /** @type {DMark[]} */ const marks = []; const seen = new Set();
  const on = (/** @type {string} */ r) => want.includes(r);
  const mark = (/** @type {number} */ at, /** @type {string} */ rule, /** @type {string} */ text, /** @type {number | undefined} */ n = undefined) => {
    if (!on(rule)) return; const k = at + ':' + rule + ':' + text; if (seen.has(k)) return; seen.add(k);
    /** @type {DMark} */ const m = { at, voice: 'cp', rule, text, unit: Math.floor(at / 16) + 1 }; if (n != null) m.n = n; marks.push(m); };
  const vel = (/** @type {DHit} */ x) => x.a ? Math.max(120, x.v || 0) : x.v || 0;
  const at = (/** @type {number} */ s, /** @type {number[]} */ pads, /** @type {number} */ min = 0) => hits.some(x => x.s === s && pads.includes(x.n) && vel(x) >= min);
  const swingOf = () => {
    const div = o.swingDiv === 8 ? 8 : 16, sw = Math.max(50, Math.min(75, o.swing || 50)), late = (/** @type {number} */ s) => div === 16 ? s % 2 === 1 : s % 4 === 2;
    const moved = hits.filter(x => late(x.s)), byO = hits.filter(x => (x.s % 2 === 1 || x.s % 4 === 2) && (x.o || 0) > 0).map(x => 50 + (x.o || 0) / (x.s % 2 ? 2 : 4));
    return Math.max(moved.length ? sw : 50, byO.length ? byO.reduce((a, b) => a + b, 0) / byO.length : 50);
  };
  const swing = swingOf();
  const done = () => ({ ok: !marks.length, marks: marks.sort((a, b) => a.at - b.at), verts: /** @type {{ at: number, num: string, kind: string }[]} */ ([]), swing });
  if (!hits.length) { marks.push({ at: 0, voice: 'cp', rule: 'empty', text: 'NOTHING WRITTEN YET: A GROOVE ON THE DRUM TRACK', unit: 1 }); return done(); }
  const fillBar = on('fill') ? bars - 1 : -1, BEAT = ['1', '2', '3', '4'];
  for (let b = 0; b < bars; ++b) {
    const z = b * 16, last = b === fillBar;
    if (on('kick4') && !last) for (let k = 0; k < 4; ++k) if (!at(z + k * 4, [K])) mark(z + k * 4, 'kick4', S88L10n.t('ui-drums-no-kick-on-beat-k-four-reason', { k: String(BEAT[k]) }), K);
    if (!at(z, [K])) mark(z, 'kick1', S88L10n.t('ui-drums-no-kick-on-the-one-the-reason'), K);
    if (!last && !at(z + 8, [K]) && !at(z + 10, [K])) mark(z + 8, 'kick3', S88L10n.t('ui-drums-no-kick-on-beat-3-or-reason'), K);
    if (!last) for (const k of [1, 3]) if (!at(z + k * 4, [S, C], LOUD)) mark(z + k * 4, 'backbeat', S88L10n.t('ui-drums-no-backbeat-on-k-the-snare-reason', { k: String(BEAT[k]) }), S);
    if (!last) for (const k of [0, 2]) if (at(z + k * 4, [S, C], LOUD)) mark(z + k * 4, 'backbeat', S88L10n.t('ui-drums-a-loud-snare-on-k-the-reason', { k: String(BEAT[k]) }), S);
    if (!at(z + 8, [S, C], LOUD)) mark(z + 8, 'half', S88L10n.t('ui-drums-no-snare-on-3-at-half-reason'), S);
    for (const k of [1, 3]) if (at(z + k * 4, [S, C], LOUD)) mark(z + k * 4, 'half', S88L10n.t('ui-drums-a-snare-on-k-at-half-reason', { k: String(BEAT[k]) }), S);
    for (const k of [2, 6, 10, 14]) if (!at(z + k, [H, O])) mark(z + k, 'offhat', S88L10n.t('ui-drums-no-hat-on-the-offbeat-between-reason'), O);
    if (!last) { const n8 = [0, 2, 4, 6, 8, 10, 12, 14].filter(k => at(z + k, [H, O])).length; if (n8 < 7) mark(z, 'hats8', S88L10n.t('ui-drums-n8-of-the-8-eighths-have-reason', { n8: String(n8) }), H); }
    { const n16 = Array.from({ length: 16 }, (_, k) => k).filter(k => at(z + k, [H, O])).length; if (n16 < 14) mark(z, 'hats16', S88L10n.t('ui-drums-n16-of-the-16-sixteenths-have-reason', { n16: String(n16) }), H); }
  }
  // ---- the hats' loudness: on the beat louder than between
  if (on('contour')) { const hs = hits.filter(x => x.n === H || x.n === O), avg = (/** @type {DHit[]} */ xs) => xs.length ? xs.reduce((m, x) => m + vel(x), 0) / xs.length : 0;
    const onB = avg(hs.filter(x => x.s % 4 === 0)), off = avg(hs.filter(x => x.s % 4 !== 0));
    if (onB - off < 20) mark(0, 'contour', S88L10n.t('ui-drums-the-hats-all-one-loudness-louder-reason'), H); }
  // ---- ghost notes: soft snares, not on the backbeat
  if (on('ghost')) { const g = hits.filter(x => x.n === S && vel(x) <= GHOST && x.s % 8 !== 4); if (g.length < bars * 2) mark(0, 'ghost', S88L10n.t('ui-drums-length-ghost-notes-put-two-or-reason', { length: String(g.length), GHOST: String(GHOST) }), S);
    for (const x of hits) if (x.n === S && vel(x) > GHOST && vel(x) < LOUD && x.s % 8 !== 4) mark(x.s, 'ghost', S88L10n.t('ui-drums-a-snare-neither-loud-nor-a-reason', { GHOST: String(GHOST) }), S); }
  // ---- swing
  if (on('swing') && set && set.swing) { const [lo, hi] = set.swing;
    if (swing < lo) mark(0, 'swing', S88L10n.t('ui-drums-straight-value-swing-the-song-to-reason', { value: String(Math.round(swing)), lo: String(lo) }));
    else if (swing > hi) mark(0, 'swing', S88L10n.t('ui-drums-swung-too-hard-value-hi-or-reason', { value: String(Math.round(swing)), hi: String(hi) })); }
  if (on('roll') && !hits.some(x => (x.n === H || x.n === O || x.n === S) && (x.r || 1) >= 2)) mark(0, 'roll', S88L10n.t('ui-drums-no-roll-set-a-hat-s-reason'), H);
  // ---- the clave: three and two over two bars, on the rim
  if (on('clave')) for (let p = 0; p + 1 < bars; p += 2) {
    const got = hits.filter(x => x.n === R && x.s >= p * 16 && x.s < p * 16 + 32).map(x => x.s - p * 16).sort((a, b) => a - b).join();
    if (!CLAVES.some(c => c.join() === got)) mark(p * 16, 'clave', S88L10n.t('ui-drums-the-rim-is-not-the-clave-reason'), R); }
  if (on('toms') && hits.filter(x => x.n === T).length < bars * 2) mark(0, 'toms', S88L10n.t('ui-drums-the-toms-play-too-little-two-reason'), T);
  // ---- broken: the kick off the beat, not on all four
  if (on('broken')) { const offK = hits.filter(x => x.n === K && x.s % 4 !== 0).length;
    if (offK < bars) mark(0, 'broken', S88L10n.t('ui-drums-off-k-kicks-off-the-beat-reason', { offK: String(offK) }), K);
    for (let b = 0; b < bars; ++b) if ([0, 4, 8, 12].every(k => at(b * 16 + k, [K]))) mark(b * 16, 'broken', S88L10n.t('ui-drums-four-on-the-floor-a-broken-reason'), K); }
  // ---- the fill, and the groove held before it
  if (fillBar >= 0) { const z = fillBar * 16, run = hits.filter(x => (x.n === S || x.n === T) && x.s >= z + 8 && x.s < z + 16);
    if (run.length < 4) mark(z + 8, 'fill', S88L10n.t('ui-drums-no-fill-in-the-last-bar-reason'), T);
    const key = (/** @type {number} */ b) => hits.filter(x => x.s >= b * 16 && x.s < b * 16 + 16).map(x => (x.s - b * 16) + ':' + x.n).sort().join();
    for (let b = 1; b < fillBar; ++b) if (key(b) !== key(0)) mark(b * 16, 'held', S88L10n.t('ui-drums-the-groove-changes-before-the-fill-reason')); }
  return done();
};

/** COURSES (course.js's named checkers): the line's track as a drum pattern, the song's swing
 * @param {{ rules: string, cantus: number, line: number, song: any }} ctx */
const course = ctx => {
  const s = ctx.song || {}, tr = s.tracks && s.tracks[ctx.line], p = tr && tr.patterns ? tr.patterns[tr.cur || 0] : null;
  const r = check({ hits: p ? p.notes : [], len: p ? p.len || 64 : 64, swing: s.swing || 50, swingDiv: s.swingDiv || 16, rules: ctx.rules });
  r.marks = r.marks.map(m => Object.assign({}, m, { text: 'BAR ' + m.unit + ': ' + m.text, unit: 0 })); return r;
};
root.S88Drums = /** @type {any} */ ({ PADS, RULES, RULESETS, CLAVES, check, course });
})(typeof window !== 'undefined' ? window : globalThis);
