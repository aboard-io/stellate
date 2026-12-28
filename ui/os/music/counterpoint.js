// STELLATE 88 system software: COUNTERPOINT, two lines heard as two (docs/STELLATE88.md 54, COURSES). Given a cantus
// firmus (the given tune, a note a unit) and a line written against it (notes with their times, as a pattern holds
// them), a species and the key, it says what the old teaching books would mark: where a dissonance falls and why it is
// out of place, perfect consonances reached the wrong way, parallels, the beginning and the cadence, the line's leaps,
// repeats and range, the suspensions of the fourth species. A mark is { at (the step), voice ('cp' the line, 'cf' the
// cantus, 'both'), rule, text, unit (the cantus note it falls on, from 1) }; the text is the house voice, upper case.
// The species: 1 note against note, 2 two against one, 3 four against one, 4 syncopation (struck halfway, held over:
// the suspensions), 5 florid (the four mixed). Durations are the written lengths, including the release of a tie.
// A rest cannot prepare a suspension. Pure: no song, no engine, no drawing.
// Defines window.S88Counterpoint.
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number }} CNote */
/** @typedef {{ at: number, voice: 'cp' | 'cf' | 'both', rule: string, text: string, unit: number }} CMark */
/** @typedef {{ at: number, iv: number, num: number, name: string, kind: string, held: boolean }} CVert */
const SPECIES = ['', 'FIRST SPECIES', 'SECOND SPECIES', 'THIRD SPECIES', 'FOURTH SPECIES', 'FIFTH SPECIES'];
const SIMPLE = ['A UNISON', 'A MINOR SECOND', 'A MAJOR SECOND', 'A MINOR THIRD', 'A MAJOR THIRD', 'A FOURTH', 'A TRITONE', 'A FIFTH', 'A MINOR SIXTH', 'A MAJOR SIXTH', 'A MINOR SEVENTH', 'A MAJOR SEVENTH'];
const NUM = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7];
const ORD = /** @type {Record<number, string>} */ ({ 9: 'NINTH', 10: 'TENTH', 11: 'ELEVENTH', 12: 'TWELFTH', 13: 'THIRTEENTH', 14: 'FOURTEENTH', 15: 'DOUBLE OCTAVE' });
/** the rules it knows, by name: what each is about (HELP and the course's cards) */
const RULES = /** @type {Record<string, string>} */ ({
  empty: S88L10n.t('ui-counterpoint-rule-empty-tip'), one: S88L10n.t('ui-counterpoint-rule-one-tip'), outside: S88L10n.t('ui-counterpoint-rule-outside-tip'), count: S88L10n.t('ui-counterpoint-rule-count-tip'), rhythm: S88L10n.t('ui-counterpoint-rule-rhythm-tip'),
  dissonance: S88L10n.t('ui-counterpoint-rule-dissonance-tip'), unison: S88L10n.t('ui-counterpoint-rule-unison-tip'), suspension: S88L10n.t('ui-counterpoint-rule-suspension-tip'), cross: S88L10n.t('ui-counterpoint-rule-cross-tip'),
  parallel: S88L10n.t('ui-counterpoint-rule-parallel-tip'), hidden: S88L10n.t('ui-counterpoint-rule-hidden-tip'), begin: S88L10n.t('ui-counterpoint-rule-begin-tip'),
  end: S88L10n.t('ui-counterpoint-rule-end-tip'), cadence: S88L10n.t('ui-counterpoint-rule-cadence-tip'), repeat: S88L10n.t('ui-counterpoint-rule-repeat-tip'), leap: S88L10n.t('ui-counterpoint-rule-leap-tip'), recover: S88L10n.t('ui-counterpoint-rule-recover-tip'),
  leaps: S88L10n.t('ui-counterpoint-rule-leaps-tip'), range: S88L10n.t('ui-counterpoint-rule-range-tip'), apart: S88L10n.t('ui-counterpoint-rule-apart-tip'), key: S88L10n.t('ui-counterpoint-rule-key-tip'),
});
/** the rule sets a course may name instead of a species: a species' rules, only some of them kept */
const RULESETS = /** @type {Record<string, { species: number, rules: string[], about: string }>} */ ({
  consonance: { species: 1, rules: ['empty', 'one', 'outside', 'count', 'rhythm', 'dissonance', 'cross'], about: S88L10n.t('ui-counterpoint-a-consonance-against-each-note-nothing-about') },
});
const pc = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const sgn = (/** @type {number} */ x) => x > 0 ? 1 : x < 0 ? -1 : 0;
/** an interval's number as figures write it: 1, 3, 5, 8, 10 (a tritone: 4) @param {number} iv */
const num = iv => { const a = Math.abs(iv); return NUM[a % 12] + 7 * Math.floor(a / 12); };
/** an interval in words: A FIFTH, A MAJOR SIXTH, AN OCTAVE, A TENTH @param {number} iv */
const name = iv => {
  const a = Math.abs(iv), n = num(a);
  if (a === 0) return 'A UNISON'; if (a === 12) return 'AN OCTAVE'; if (a === 24) return 'TWO OCTAVES'; if (a < 12) return SIMPLE[a];
  const q = [1, 3, 8, 10].includes(a % 12) ? 'MINOR ' : [2, 4, 9, 11].includes(a % 12) ? 'MAJOR ' : '';
  return ORD[n] ? (n === 11 && a % 12 === 6 ? 'AN AUGMENTED ' : n === 11 ? 'AN ' : 'A ') + q + ORD[n] : 'MORE THAN TWO OCTAVES';
};
/** perfect (unison, fifth, octave), imperfect (thirds, sixths) or dissonant (seconds, the fourth, the tritone, sevenths) @param {number} iv */
const kind = iv => { const c = pc(Math.abs(iv)); return c === 0 || c === 7 ? 'perfect' : c === 3 || c === 4 || c === 8 || c === 9 ? 'imperfect' : 'dissonant'; };
/** how two voices move from one pair of notes to the next @param {number} a1 @param {number} b1 @param {number} a2 @param {number} b2 */
const motion = (a1, b1, a2, b2) => { const da = sgn(a2 - a1), db = sgn(b2 - b1); if (!da && !db) return 'none'; if (!da || !db) return 'oblique'; if (da !== db) return 'contrary'; return num(b2 - a2) === num(b1 - a1) ? 'parallel' : 'similar'; };
const LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** the scale's pitch classes (S88Phrase's when it is there) @param {number} key @param {string} scale */
const scaleOf = (key, scale) => { const P = /** @type {any} */ (root).S88Phrase; if (P && P.scaleOf) return /** @type {number[]} */ (P.scaleOf(key, scale)); const st = [0, 2, 4, 5, 7, 9, 11]; return st.map(i => (key + i) % 12); };

/** a voice as a line: in time order, one attack per place with its written length
 * @param {CNote[]} ns */
const line = (ns) => {
  const v = (ns || []).filter(x => x && typeof x.n === 'number').map(x => ({ s: x.s, n: x.n, l: x.l ?? 1 })).sort((a, b) => a.s - b.s || a.n - b.n);
  /** @type {CNote[]} */ const out = []; let twice = -1;
  for (const x of v) { const p = out[out.length - 1]; if (p && p.s === x.s) { twice = x.s; continue; } out.push(x); }
  return { notes: out, twice };
};

/** what the old teaching books would mark in a line against a cantus
 * @param {{ cf: CNote[], cp: CNote[], species?: number | string, key?: number, scale?: string }} o
 * @returns {{ ok: boolean, marks: CMark[], verts: CVert[], above: boolean, species: number }} */
const check = o => {
  const set = typeof o.species === 'string' ? RULESETS[o.species] : null;
  if (set) { const r = check(Object.assign({}, o, { species: set.species })), marks = r.marks.filter(m => set.rules.includes(m.rule)); return Object.assign(r, { marks, ok: !marks.length }); }
  const sp = Math.max(1, Math.min(5, Math.round(Number(o.species) || 1))), key = pc(o.key || 0), scale = o.scale || 'MAJOR';
  const cf = line(o.cf).notes, end = cf.length ? cf[cf.length - 1].s + cf[cf.length - 1].l : 0;
  /** @type {CMark[]} */ const marks = []; /** @type {CVert[]} */ const verts = []; const seen = new Set();
  const unitAt = (/** @type {number} */ t) => cf.findIndex(c => t >= c.s && t < c.s + c.l);
  const mark = (/** @type {number} */ at, /** @type {CMark['voice']} */ voice, /** @type {string} */ rule, /** @type {string} */ text) => { const k = at + ':' + rule; if (seen.has(k)) return; seen.add(k); marks.push({ at, voice, rule, text, unit: unitAt(at) + 1 }); };
  const done = (/** @type {boolean} */ above) => ({ ok: !marks.length, marks: marks.sort((a, b) => a.at - b.at), verts, above, species: sp });
  if (cf.length < 2) { mark(0, 'cf', 'empty', S88L10n.t('ui-counterpoint-no-cantus-to-write-against-reason')); return done(true); }
  const lin = line((o.cp || []).filter(x => x.s >= cf[0].s && x.s < end)), cp = lin.notes;
  for (const x of o.cp || []) if (x.s < cf[0].s || x.s >= end) mark(x.s, 'cp', 'outside', S88L10n.t('ui-counterpoint-a-note-past-the-cantus-the-reason'));
  if (lin.twice >= 0) mark(lin.twice, 'cp', 'one', S88L10n.t('ui-counterpoint-two-notes-at-once-a-line-reason'));
  if (!cp.length) { mark(cf[0].s, 'cp', 'empty', S88L10n.t('ui-counterpoint-nothing-written-against-the-cantus-yet-reason')); return done(true); }
  const avg = (/** @type {CNote[]} */ v) => v.reduce((m, x) => m + x.n, 0) / v.length, above = avg(cp) >= avg(cf);
  const cfAt = (/** @type {number} */ t) => cf[Math.max(0, unitAt(t))];
  const cpAt = (/** @type {number} */ t) => cp.find(x => t >= x.s && t < x.s + x.l) || null;
  const ivOf = (/** @type {number} */ c, /** @type {number} */ p) => above ? p - c : c - p; // (the line's side positive)
  const last = cf.length - 1, n = cp.length;

  // ---- how many notes against each, and where they fall
  const want = /** @type {Record<number, number[]>} */ ({ 1: [0], 2: [0, 0.5], 3: [0, 0.25, 0.5, 0.75], 4: [0.5] });
  const starts = /** @type {number[]} */ ([]);
  const SAY = /** @type {Record<number, string>} */ ({ 1: 'ONE NOTE AGAINST EACH, STRUCK WITH IT', 2: 'TWO NOTES AGAINST EACH: ON ITS BEAT AND HALFWAY', 3: 'FOUR NOTES AGAINST EACH, EVENLY', 4: 'STRIKE HALFWAY THROUGH EACH NOTE AND HOLD OVER INTO THE NEXT' });
  cf.forEach((c, u) => {
    const rel = cp.filter(x => unitAt(x.s) === u).map(x => (x.s - c.s) / c.l), at = c.s;
    if (u === last) { starts.push(at); if (!rel.includes(0)) mark(at, 'cp', 'count', S88L10n.t('ui-counterpoint-the-last-note-comes-with-the-reason')); else if (rel.length > 1) mark(at, 'cp', 'count', S88L10n.t('ui-counterpoint-one-long-note-at-the-end-reason')); return; }
    if (sp === 5) { if (rel.some(r => Math.abs(r * 8 - Math.round(r * 8)) > 1e-6)) mark(at, 'cp', 'rhythm', S88L10n.t('ui-counterpoint-florid-lines-move-in-halves-quarters-reason')); if (!rel.length && !cpAt(at)) mark(at, 'cp', 'count', S88L10n.t('ui-counterpoint-nothing-against-this-note-of-the-reason')); return; }
    let w = want[sp]; if (u === 0 && sp > 1 && !rel.includes(0)) w = w.filter(r => r > 0); // (a rest first is allowed after the first species)
    starts.push(...w.map(r => at + r*c.l));
    const missing = w.find(r => !rel.some(x => Math.abs(x-r) < 1e-6));
    const extra = rel.find(r => !w.some(x => Math.abs(x-r) < 1e-6));
    if (missing != null || extra != null) {
      const step = at + (extra ?? missing ?? 0)*c.l;
      const hint = missing == null ? S88L10n.t('ui-counterpoint-extra-attack-tip') : extra == null ? S88L10n.t('ui-counterpoint-missing-attack-tip') : S88L10n.t('ui-counterpoint-check-the-start-tip');
      mark(step, 'cp', rel.length === w.length ? 'rhythm' : 'count', hint + SAY[sp]);
    }
  });

  // Check releases separately from attacks. Point at the note whose tail needs moving.
  cp.forEach((x, i) => {
    // A missing attack is not an invitation to sustain through the gap.
    // In the first four species the exercise supplies the release grid.
    const slot = starts.indexOf(x.s);
    if (sp !== 5 && slot < 0) return;
    const until = sp === 5 ? cp[i+1]?.s ?? end : starts[slot+1] ?? end;
    const length = until - x.s;
    if (x.l === length) return;
    const overlap = x.l > length;
    mark(x.s, 'cp', overlap && cp[i+1]?.s === until ? 'one' : 'rhythm',
      S88L10n.t('ui-counterpoint-value-yes-shorten-no-extend-this-reason', { value: (overlap) ? 'yes' : 'no', length: String(length), value2: (length === 1) ? 'yes' : 'no', value22: String(until === end ? ' TO FINISH WITH THE CANTUS' : sp === 4 && !overlap ? '. HOLD THROUGH THE CHANGE WITHOUT STRIKING AGAIN' : ' TO MEET THE NEXT NOTE') }));
  });
  if (sp === 5 && new Set(cp.filter(x => x.s < cf[last].s).map(x => x.l)).size < 2)
    mark(cp[0].s, 'cp', 'rhythm', S88L10n.t('ui-counterpoint-mix-at-least-two-note-lengths-reason'));

  // ---- what each note makes with the cantus where it is struck
  for (let i = 0; i < n; ++i) {
    const x = cp[i], c = cfAt(x.s), iv = ivOf(c.n, x.n), u = unitAt(x.s), rel = (x.s - c.s) / c.l, strong = rel === 0, k = kind(iv);
    verts.push({ at: x.s, iv, num: num(iv), name: name(iv), kind: k, held: false });
    if (iv < 0) mark(x.s, 'cp', 'cross', S88L10n.t('ui-counterpoint-the-lines-cross-keep-the-line-reason', { value: (above) ? 'yes' : 'no' }));
    if (Math.abs(iv) > 19) mark(x.s, 'both', 'apart', S88L10n.t('ui-counterpoint-more-than-a-twelfth-apart-keep-reason'));
    if (iv === 0 && i > 0 && i < n - 1 && (sp === 1 || strong)) mark(x.s, 'both', 'unison', S88L10n.t('ui-counterpoint-a-unison-in-the-middle-the-reason'));
    if (k !== 'dissonant') continue;
    const nm = name(iv);
    if (sp === 1) { mark(x.s, 'both', 'dissonance', S88L10n.t('ui-counterpoint-nm-a-dissonance-note-against-note-reason', { nm: String(nm) })); continue; }
    if (sp === 4) { mark(x.s, 'both', 'dissonance', S88L10n.t('ui-counterpoint-nm-where-the-note-is-struck-reason', { nm: String(nm) })); continue; }
    if (strong) { mark(x.s, 'both', 'dissonance', S88L10n.t('ui-counterpoint-nm-on-the-beat-the-cantus-reason', { nm: String(nm) })); continue; }
    const a = cp[i - 1], b = cp[i + 1], st = (/** @type {CNote} */ p, /** @type {CNote} */ q) => !!p && !!q && Math.abs(q.n - p.n) >= 1 && Math.abs(q.n - p.n) <= 2;
    const passing = st(a, x) && st(x, b) && sgn(x.n - a.n) === sgn(b.n - x.n);
    const neighbour = st(a, x) && st(x, b) && a.n === b.n;
    const c2 = cp[i + 2], cambiata = sp !== 2 && st(a, x) && x.n < a.n && !!b && (x.n - b.n === 3 || x.n - b.n === 4) && !!c2 && st(b, c2) && c2.n > b.n;
    if (!(passing || neighbour || cambiata) || u < 0) mark(x.s, 'both', 'dissonance', S88L10n.t('ui-counterpoint-nm-off-the-beat-it-may-reason', { nm: String(nm) }));
  }
  // ---- a note held over into the next note of the cantus: a suspension if it clashes there
  for (let u = 1; u < cf.length; ++u) {
    const t = cf[u].s, h = cpAt(t); if (!h || h.s >= t) continue;
    const iv = ivOf(cf[u].n, h.n), k = kind(iv); verts.push({ at: t, iv, num: num(iv), name: name(iv), kind: k, held: true });
    if (iv < 0) mark(t, 'cp', 'cross', S88L10n.t('ui-counterpoint-the-cantus-crosses-your-held-note-reason'));
    if (iv === 0 && u < last) mark(t, 'both', 'unison', S88L10n.t('ui-counterpoint-a-unison-in-the-middle-the-reason'));
    if (k !== 'dissonant') continue;
    const j = cp.indexOf(h), r = cp[j + 1], down = !!r && h.n - r.n >= 1 && h.n - r.n <= 2 && unitAt(r.s) === u;
    const rk = r ? kind(ivOf(cfAt(r.s).n, r.n)) : 'dissonant';
    if (!down) mark(t, 'both', 'suspension', S88L10n.t('ui-counterpoint-value-held-over-a-suspension-falls-reason', { value: String(name(iv)) }));
    else if (rk === 'dissonant') mark(r.s, 'both', 'suspension', S88L10n.t('ui-counterpoint-the-suspension-falls-to-another-clash-reason'));
    else if (above && pc(iv) <= 2 && r && ivOf(cfAt(r.s).n, r.n) === 0) mark(t, 'both', 'suspension', S88L10n.t('ui-counterpoint-a-second-falling-to-a-unison-reason'));
    else if (kind(ivOf(cfAt(h.s).n, h.n)) === 'dissonant') mark(t, 'both', 'suspension', S88L10n.t('ui-counterpoint-the-suspension-is-not-prepared-strike-reason'));
  }
  verts.sort((a, b) => a.at - b.at);

  // ---- how the voices move from one sound to the next
  const times = [...new Set(cf.map(c => c.s).concat(cp.map(x => x.s)))].filter(t => t < end && cpAt(t)).sort((a, b) => a - b);
  const PNAME = /** @type {Record<number, string>} */ ({ 0: 'OCTAVES', 7: 'FIFTHS' });
  const pname = (/** @type {number} */ iv) => iv === 0 ? 'UNISONS' : PNAME[pc(iv)];
  for (let i = 1; i < times.length; ++i) {
    const t0 = times[i - 1], t1 = times[i], a1 = cfAt(t0).n, b1 = /** @type {CNote} */ (cpAt(t0)).n, a2 = cfAt(t1).n, b2 = /** @type {CNote} */ (cpAt(t1)).n;
    const iv1 = ivOf(a1, b1), iv2 = ivOf(a2, b2), m = motion(a1, b1, a2, b2);
    if (kind(iv2) !== 'perfect' || m === 'oblique' || m === 'none') continue;
    if (kind(iv1) === 'perfect' && pc(iv1) === pc(iv2) && (iv1 === 0) === (iv2 === 0)) mark(t1, 'both', 'parallel', S88L10n.t('ui-counterpoint-parallel-value-value2-and-value22-again-reason', { value: String(pname(iv2)), value2: String(name(iv1)), value22: String(name(iv2)), value222: (m === 'contrary') ? 'yes' : 'no' }));
    else if (m === 'similar' && sp === 1) mark(t1, 'both', 'hidden', S88L10n.t('ui-counterpoint-into-value-by-similar-motion-a-reason', { value: String(name(iv2)), value2: (pc(iv2) === 7) ? 'yes' : 'no' }));
  }
  if (sp === 2) for (let u = 1; u < cf.length; ++u) { // (fifths beat after beat, the one note between not hiding them)
    const p = cpAt(cf[u - 1].s), q = cpAt(cf[u].s); if (!p || !q || p === q || p.s !== cf[u - 1].s || q.s !== cf[u].s) continue;
    const iv1 = ivOf(cf[u - 1].n, p.n), iv2 = ivOf(cf[u].n, q.n);
    if (kind(iv1) === 'perfect' && pc(iv1) === pc(iv2) && (iv1 === 0) === (iv2 === 0) && cf[u].n !== cf[u - 1].n && !seen.has(cf[u].s + ':parallel')) mark(cf[u].s, 'both', 'parallel', S88L10n.t('ui-counterpoint-value-on-beat-after-beat-the-reason', { value: String(pname(iv2)) }));
  }

  // ---- the beginning and the close
  const f = cp[0], fiv = ivOf(cfAt(f.s).n, f.n);
  if (above ? pc(fiv) !== 0 && pc(fiv) !== 7 : pc(fiv) !== 0) mark(f.s, 'both', 'begin', above ? S88L10n.t('ui-counterpoint-begin-on-a-perfect-consonance-a-reason') : S88L10n.t('ui-counterpoint-below-the-cantus-begin-on-the-reason'));
  const z = cp[n - 1], ziv = ivOf(cf[last].n, z.n);
  if (z.s === cf[last].s && pc(ziv) !== 0) mark(z.s, 'both', 'end', S88L10n.t('ui-counterpoint-end-on-the-unison-or-an-reason'));
  if (n >= 2 && z.s === cf[last].s && cp[n-2].s + cp[n-2].l === z.s) {
    const y = cp[n - 2], cpen = cf[last - 1].n, cfin = cf[last].n;
    const ok = (z.n - y.n === 1 && cpen - cfin >= 1 && cpen - cfin <= 2) || (cfin - cpen === 1 && y.n - z.n >= 1 && y.n - z.n <= 2);
    if (!ok) mark(y.s, 'cp', 'cadence', S88L10n.t('ui-counterpoint-the-cadence-come-home-by-step-reason'));
  }

  // ---- the line itself
  const pcs = scaleOf(key, scale), deg = (/** @type {number} */ m) => { let b = m, d = 0; while (!pcs.includes(pc(b)) && d < 2) { --b; ++d; } return Math.floor(b / 12) * 7 + pcs.indexOf(pc(b)); };
  let leapsInRow = 0;
  for (let i = 0; i < n; ++i) {
    const x = cp[i], p = pc(x.n);
    if (!pcs.includes(p) && p !== pc(key + 11) && !(p === pc(key + 9) && !pcs.includes(pc(key + 11)))) mark(x.s, 'cp', 'key', S88L10n.t('ui-counterpoint-p-is-not-in-the-key-reason', { p: String(LETTERS[p]) }));
    if (!i) continue;
    const a = cp[i - 1], d = x.n - a.n, ad = Math.abs(d);
    if (a.s + a.l < x.s) { leapsInRow = 0; continue; }
    if (!ad) { mark(x.s, 'cp', 'repeat', sp === 4 ? S88L10n.t('ui-counterpoint-the-same-note-struck-again-hold-reason') : S88L10n.t('ui-counterpoint-the-same-note-again-a-line-reason')); leapsInRow = 0; continue; }
    if (ad === 6) mark(x.s, 'cp', 'leap', S88L10n.t('ui-counterpoint-a-tritone-leap-out-of-the-reason'));
    else if (ad === 3 && pcs.length === 7 && Math.abs(deg(x.n) - deg(a.n)) === 1) mark(x.s, 'cp', 'leap', S88L10n.t('ui-counterpoint-an-augmented-second-out-of-the-reason'));
    else if (ad > 12) mark(x.s, 'cp', 'leap', S88L10n.t('ui-counterpoint-a-leap-wider-than-an-octave-reason'));
    else if (ad >= 9 && ad <= 11) mark(x.s, 'cp', 'leap', S88L10n.t('ui-counterpoint-a-leap-of-value-too-wide-reason', { value: String(name(ad)) }));
    else if (ad === 8 && d < 0) mark(x.s, 'cp', 'leap', S88L10n.t('ui-counterpoint-a-minor-sixth-down-a-sixth-reason'));
    leapsInRow = ad > 2 ? leapsInRow + 1 : 0;
    if (leapsInRow >= 3) mark(x.s, 'cp', 'leaps', S88L10n.t('ui-counterpoint-three-leaps-in-a-row-a-reason'));
    else if (leapsInRow === 2) { const b = cp[i - 2]; if (sgn(d) === sgn(a.n - b.n) && Math.abs(x.n - b.n) > 12) mark(x.s, 'cp', 'leaps', S88L10n.t('ui-counterpoint-two-leaps-one-way-past-an-reason')); }
    const nx = cp[i + 1];
    if (ad > 5 && nx && (sgn(nx.n - x.n) === sgn(d) || Math.abs(nx.n - x.n) > 2)) mark(nx.s, 'cp', 'recover', S88L10n.t('ui-counterpoint-after-a-leap-of-value-step-reason', { value: String(name(ad)) }));
  }
  const lo = Math.min(...cp.map(x => x.n)), hi = Math.max(...cp.map(x => x.n));
  if (hi - lo > 16) mark(cp.find(x => x.n === hi)?.s || 0, 'cp', 'range', S88L10n.t('ui-counterpoint-the-line-spans-value-keep-it-reason', { value: String(name(hi - lo)) }));
  return done(above);
};

// Count letters in the same sharp spelling that the course uses for pitches.
// C to C sharp is an augmented unison. Counting semitones alone gives a second.
/** @param {number} n */
const staffStep=n=>7*(Math.floor(n/12)-5)+'CDEFGAB'.indexOf(LETTERS[pc(n)][0]);
/** @param {number} a @param {number} b */
const written=(a,b)=>{
  const steps=Math.abs(staffStep(a)-staffStep(b)), n=steps+1, simple=steps%7;
  const distance=Math.abs(a-b);
  const delta=distance-(Math.floor(steps/7)*12+[0,2,4,5,7,9,11][simple]);
  const perfect=[0,3,4].includes(simple);
  const ordinal=['UNISON','SECOND','THIRD','FOURTH','FIFTH','SIXTH','SEVENTH','OCTAVE'][steps] || ORD[n];
  if (!ordinal) return {num:n,name:name(distance)};
  if (delta>0) return {num:n,name:'AN AUGMENTED '+ordinal};
  if (delta<(perfect?0:-1)) return {num:n,name:'A DIMINISHED '+ordinal};
  return {num:n,name:name(distance)};
};

/** the sounds two lines make, at each place either strikes: the interval (the line's side positive), its figure, its
 * name and kind, and how the voices moved into it (for a card, and the figures under the notes)
 * @param {CNote[]} cf @param {CNote[]} cp @param {boolean} [staff] @returns {(CVert & { motion: string })[]} */
const verticals = (cf, cp, staff=false) => {
  const a = line(cf).notes, end = a.length ? a[a.length - 1].s + a[a.length - 1].l : 0, b = line((cp || []).filter(x => x.s < end)).notes;
  if (!a.length || !b.length) return [];
  const at = (/** @type {CNote[]} */ v, /** @type {number} */ t) => v.find(x => t >= x.s && t < x.s + x.l), above = b.reduce((m, x) => m + x.n, 0) / b.length >= a.reduce((m, x) => m + x.n, 0) / a.length;
  /** @type {(CVert & { motion: string })[]} */ const out = []; let p = null;
  for (const t of [...new Set(a.map(x => x.s).concat(b.map(x => x.s)))].sort((x, y) => x - y)) {
    const c = at(a, t), d = at(b, t); if (!c || !d) continue;
    const iv = above ? d.n - c.n : c.n - d.n;
    out.push({ at: t, iv, ...(staff ? written(c.n,d.n) : {num:num(iv),name:name(iv)}), kind: kind(iv), held: d.s < t, motion: p ? motion(p[0], p[1], c.n, d.n) : '' }); p = [c.n, d.n];
  }
  return out;
};
// ============================================================ the nearest mend
/** a note's name with its octave, as the course's lines write it: C5, F#4 @param {number} n */
const noteName = n => LETTERS[pc(n)] + (Math.floor(n / 12) - 1);
/** how far a note moves, in words: A HALF STEP, A STEP, A THIRD, A FOURTH, A FIFTH @param {number} d (semitones) */
const howFar = d => { const a = Math.abs(d); return a === 1 ? 'A HALF STEP' : a === 2 ? 'A STEP' : a <= 4 ? 'A THIRD' : a === 5 ? 'A FOURTH' : a === 7 ? 'A FIFTH' : name(a); };
/** the rules a single note moved cannot mend (how many notes, where they fall: those are the rhythm's, not a pitch's) */
const UNMENDABLE = new Set(['empty', 'outside', 'one', 'count', 'rhythm']);
const mkey = (/** @type {CMark} */ m) => m.at + ':' + m.rule;
/** for each mark of a check, where it is cheap to find, the smallest change that clears it without making another:
 * one note of the line moved by a half step to a fifth, to a note of the key, the nearest notes to the mark tried
 * first. Returns a list as long as the marks: { i (the note's place in o.cp, as given), s, from, to, text } or null.
 * Pure: the same check run on each change tried (a few hundred at most).
 * @param {{ cf: CNote[], cp: CNote[], species?: number | string, key?: number, scale?: string }} o
 * @returns {({ mark: number, i: number, s: number, from: number, to: number, text: string } | null)[]} */
const mends = o => {
  const base = check(o), have = new Set(base.marks.map(mkey)), cp = o.cp || [];
  const pcs = scaleOf(pc(o.key || 0), o.scale || 'MAJOR'), lead = pc((o.key || 0) + 11), inKey = (/** @type {number} */ n) => pcs.includes(pc(n)) || pc(n) === lead;
  const cf = line(o.cf).notes, unitOf = (/** @type {number} */ t) => { const k = cf.findIndex(c => t >= c.s && t < c.s + c.l); return k < 0 ? cf.length - 1 : k; };
  const unitLen = cf.length ? cf[0].l : 8;
  /** @type {Map<string, { r: ReturnType<typeof check> }>} */ const tried = new Map();
  const run = (/** @type {number} */ i, /** @type {number} */ to) => { const k = i + ':' + to; let t = tried.get(k);
    if (!t) { const v = cp.map((x, j) => j === i ? Object.assign({}, x, { n: to }) : x); t = { r: check(Object.assign({}, o, { cp: v })) }; tried.set(k, t); } return t.r; };
  const DS = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 7, -7];
  return base.marks.map((m, mi) => {
    if (UNMENDABLE.has(m.rule) || m.voice === 'cf') return null;
    // the notes near the mark: the one it falls on, then those around it, a cantus note either side at most
    const near = cp.map((x, i) => ({ x, i })).filter(({ x }) => Math.abs(x.s - m.at) <= unitLen && unitOf(x.s) >= 0).sort((a, b) => Math.abs(a.x.s - m.at) - Math.abs(b.x.s - m.at) || b.x.s - a.x.s);
    /** @type {{ mark: number, i: number, s: number, from: number, to: number, text: string, cost: number } | null} */ let best = null;
    for (const { x, i } of near.slice(0, 4)) for (const d of DS) {
      const to = x.n + d; if (!inKey(to) || to < 0 || to > 127) continue;
      const cost = Math.abs(d) * 10 + Math.abs(x.s - m.at) / unitLen; if (best && cost >= best.cost) continue;
      const r = run(i, to); if (r.marks.some(q => mkey(q) === mkey(m) || !have.has(mkey(q)))) continue;
      best = { mark: mi, i, s: x.s, from: x.n, to, cost, text: noteName(x.n) + (d > 0 ? ' UP ' : ' DOWN ') + howFar(d) + ' TO ' + noteName(to) };
    }
    if (!best) return null;
    const { cost, ...out } = best; return out;
  });
};

/** a cantus as the old books would give one: in the key, beginning and ending on its keynote, the last reached by
 * step, mostly by step, no leap past a fifth but the octave, a leap stepped back from, no note twice in a row, within a
 * tenth, its highest note once. Returns { ok, faults: [sentence] } (the course's tests hold every cantus to it)
 * @param {CNote[]} cf @param {number} [key] @param {string} [scale] */
const cantus = (cf, key = 0, scale = 'MAJOR') => {
  const v = line(cf).notes, pcs = scaleOf(pc(key), scale), out = /** @type {string[]} */ ([]);
  if (v.length < 5) return { ok: false, faults: ['TOO SHORT: A CANTUS HAS FIVE NOTES OR MORE'] };
  const first = v[0].n, last = v[v.length - 1].n, pen = v[v.length - 2].n;
  if (pc(first) !== pc(key) || pc(last) !== pc(key)) out.push('IT BEGINS AND ENDS ON THE KEYNOTE');
  if (Math.abs(last - pen) < 1 || Math.abs(last - pen) > 2) out.push('IT COMES HOME BY STEP');
  v.forEach((x, i) => { if (!pcs.includes(pc(x.n))) out.push(noteName(x.n) + ' IS NOT IN THE KEY');
    if (!i) return; const d = x.n - v[i - 1].n, a = Math.abs(d);
    if (!a) out.push('A NOTE TWICE AT ' + (i + 1)); if (a > 7 && a !== 12) out.push('A LEAP PAST A FIFTH AT ' + (i + 1)); if (a === 6) out.push('A TRITONE AT ' + (i + 1));
    const nx = v[i + 1]; if (a > 4 && nx && (sgn(nx.n - x.n) === sgn(d) || Math.abs(nx.n - x.n) > 2)) out.push('A LEAP NOT STEPPED BACK FROM AT ' + (i + 1)); });
  const hi = Math.max(...v.map(x => x.n)), lo = Math.min(...v.map(x => x.n));
  if (hi - lo > 16) out.push('WIDER THAN A TENTH'); if (v.filter(x => x.n === hi).length > 1) out.push('ITS HIGHEST NOTE TWICE');
  return { ok: !out.length, faults: out };
};
// ============================================================ ghost-path lookahead & backtrack solver
/** Build species-valid durations for a partial or complete line over slots
 * @param {CNote[]} notes @param {CNote[]} cf @param {number} sp @param {number} grain */
const withLengths = (notes, cf, sp, grain) => {
  const sorted = notes.slice().sort((a, b) => a.s - b.s);
  const fin = cf[cf.length - 1].s, end = fin + cf[cf.length - 1].l;
  const cap = sp >= 4 ? cf[0].l : grain;
  const barEnd = (/** @type {number} */ t) => { const c = cf.find(q => t >= q.s && t < q.s + q.l); return c ? c.s + c.l : end; };
  return sorted.map((x, i) => ({
    s: x.s, n: x.n,
    l: x.s >= fin ? end - x.s : Math.min(sorted[i + 1] ? sorted[i + 1].s : sp === 5 ? barEnd(x.s) : end, end, x.s + cap) - x.s,
  }));
};

/** Lookahead feasibility solver for Fux tutoring: computes all locally legal pitches at the active frontier,
 * separates viable continuations from dead-end traps via bounded backtracking DFS, returns 2-3 bar ghost threads,
 * and locates the exact bar to backtrack to when the composer gets trapped.
 * @param {{ cf: CNote[], cp: CNote[], species?: number | string, key?: number, scale?: string, slots?: number[], rows?: number[], grain?: number }} o */
const paths = o => {
  const cf = line(o.cf).notes;
  if (cf.length < 2) return { at: -1, unit: 0, ghosts: [], deadEnd: false, backtrack: null, best: null };
  const set = typeof o.species === 'string' ? RULESETS[o.species] : null;
  const sp = set ? set.species : Math.max(1, Math.min(5, Math.round(Number(o.species) || 1)));
  const key = pc(o.key || 0), scale = o.scale || 'MAJOR', fin = cf[cf.length - 1].s;
  const grain = o.grain || ({ 1: 8, 2: 4, 3: 2, 4: 4, 5: 2 }[sp] || 8);
  const slots = (o.slots && o.slots.length) ? o.slots.slice()
    : cf.flatMap((c, u) => u === cf.length - 1 ? [c.s] : sp === 4 ? [c.s + c.l / 2] : Array.from({ length: Math.max(1, Math.round(c.l / grain)) }, (_, k) => c.s + k * grain));
  const pcs = scaleOf(key, scale), lead = pc(key + 11);
  const cpIn = line(o.cp).notes;
  const cfAt = (/** @type {number} */ s) => { const k = cf.findIndex(c => s >= c.s && s < c.s + c.l); return cf[Math.max(0, k)]; };
  const unitOf = (/** @type {number} */ s) => Math.max(1, cf.findIndex(c => s >= c.s && s < c.s + c.l) + 1);
  const baseRows = (o.rows && o.rows.length) ? o.rows.slice() : (() => {
    const lo = Math.min(...cf.map(c => c.n)), hi = Math.max(...cf.map(c => c.n)) + 19;
    /** @type {number[]} */ const rs = [];
    for (let n = hi; n >= lo; --n) if (pcs.includes(pc(n))) rs.push(n);
    return rs;
  })();

  /** Check whether a candidate line up to step `upTo` has zero active rule violations */
  const prefixOk = (/** @type {CNote[]} */ raw, /** @type {number} */ upTo) => {
    const cand = withLengths(raw, cf, sp, grain);
    const closed = cand.some(x => x.s === fin);
    const r = check({ cf, cp: cand, species: o.species || sp, key, scale });
    const bad = r.marks.filter(m => {
      if (m.rule === 'empty') return false;
      if (closed) return true;
      if (m.at > upTo) return false;
      if ((m.rule === 'count' || m.rule === 'rhythm') && !/EXTRA|SHORTEN|ONE LONG/.test(m.text)) return false;
      if (m.at === upTo && (/OFF THE BEAT/.test(m.text) || (sp === 4 && m.rule === 'suspension'))) return false;
      return true;
    });
    return bad.length === 0;
  };

  /** Candidate pitches at slot `s`, ordered by smooth vocal motion from previous note */
  const candsAt = (/** @type {CNote[]} */ prefix, /** @type {number} */ s) => {
    const c = cfAt(s), prev = prefix.length ? prefix[prefix.length - 1] : null;
    const isPen = slots.length >= 2 && s === slots[slots.length - 2];
    const pool = baseRows.slice();
    if (isPen) {
      for (let oct = 3; oct <= 6; ++oct) {
        const lt = oct * 12 + lead;
        if (lt >= c.n && lt <= c.n + 19 && !pool.includes(lt)) pool.push(lt);
      }
    }
    const prevC = prev ? cfAt(prev.s) : null;
    const cfDir = prevC ? sgn(c.n - prevC.n) : 0;
    return pool
      .filter(n => n >= c.n && n - c.n <= 19 && (!prev || Math.abs(n - prev.n) <= 12))
      .sort((a, b) => {
        if (!prev) return Math.abs((a - c.n) - 7) - Math.abs((b - c.n) - 7);
        const da = Math.abs(a - prev.n), db = Math.abs(b - prev.n);
        const ca = (cfDir && sgn(a - prev.n) === -cfDir ? -2 : 0) + (da <= 2 ? 0 : da);
        const cb = (cfDir && sgn(b - prev.n) === -cfDir ? -2 : 0) + (db <= 2 ? 0 : db);
        return ca - cb;
      });
  };

  /** Bounded DFS returning a legal continuation thread of length `depth` (or null if dead end)
   * @param {CNote[]} prefix @param {number} idx @param {number} depth @param {{ left: number }} budget
   * @returns {{ s: number, n: number }[] | null} */
  const solve = (prefix, idx, depth, budget) => {
    if (depth <= 0 || idx >= slots.length) return [];
    if (budget.left <= 0) return []; // budget exhausted: assume viable rather than false dead-end
    const s = slots[idx];
    const cs = candsAt(prefix, s);
    for (const n of cs) {
      if (budget.left <= 0) return [];
      budget.left--;
      const next = prefix.concat([{ s, n, l: grain }]);
      if (!prefixOk(next, s)) continue;
      const tail = solve(next, idx + 1, depth - 1, budget);
      if (tail !== null) return [{ s, n }].concat(tail);
    }
    return null;
  };

  // Find the active frontier: first unfilled slot (or last slot if all filled with an issue)
  const atIdx = slots.findIndex(s => !cpIn.some(x => x.s === s));
  if (atIdx < 0) {
    const rAll = check({ cf, cp: cpIn, species: o.species || sp, key, scale });
    if (rAll.ok) return { at: -1, unit: 0, ghosts: [], deadEnd: false, backtrack: null, best: null };
    // Full line has errors: find earliest error bar and compute valid escape alternatives there
    const firstMark = rAll.marks[0];
    const errIdx = Math.max(0, slots.findIndex(s => s >= firstMark.at));
    const prefix = cpIn.filter(x => x.s < slots[errIdx]);
    const rem = slots.length - errIdx, look = Math.min(rem - 1, rem <= 4 ? rem - 1 : 2);
    /** @type {{ s: number, n: number, iv: number, status: 'viable' | 'trap', thread: { s: number, n: number }[] }[]} */
    const ghosts = [];
    for (const n of candsAt(prefix, slots[errIdx])) {
      const next = prefix.concat([{ s: slots[errIdx], n, l: grain }]);
      if (!prefixOk(next, slots[errIdx])) continue;
      const tail = solve(next, errIdx + 1, look, { left: 160 });
      ghosts.push({ s: slots[errIdx], n, iv: num(n - cfAt(slots[errIdx]).n), status: tail ? 'viable' : 'trap', thread: tail || [] });
    }
    const viable = ghosts.filter(g => g.status === 'viable');
    const bt = viable.length ? null : findBacktrack(errIdx - 1);
    return { at: slots[errIdx], unit: unitOf(slots[errIdx]), ghosts, deadEnd: viable.length === 0, backtrack: bt, best: viable[0] || null };
  }

  /** Walk backward to find the nearest earlier slot where an alternate note escapes the dead end
   * @param {number} fromIdx */
  function findBacktrack(fromIdx) {
    for (let idx = Math.min(fromIdx, slots.length - 1); idx >= 0; --idx) {
      const s = slots[idx], cur = cpIn.find(x => x.s === s);
      const prefix = cpIn.filter(x => x.s < s);
      const rem = slots.length - idx, look = Math.min(rem - 1, rem <= 5 ? rem - 1 : 3);
      for (const n of candsAt(prefix, s)) {
        if (cur && n === cur.n) continue;
        const next = prefix.concat([{ s, n, l: grain }]);
        if (!prefixOk(next, s)) continue;
        const tail = solve(next, idx + 1, look, { left: 220 });
        if (tail !== null) {
          const u = unitOf(s);
          return {
            at: s, unit: u, alt: n, thread: [{ s, n }].concat(tail),
            text: S88L10n.t('ui-counterpoint-dead-end-ahead-backtrack-to-bar-notice', { u: String(u), value: String(noteName(n)) }),
          };
        }
      }
    }
    return null;
  }

  const s = slots[atIdx];
  const prefix = cpIn.filter(x => x.s < s);
  const prefixValid = !prefix.length || prefixOk(prefix, prefix[prefix.length - 1].s);
  const rem = slots.length - atIdx, look = Math.min(rem - 1, rem <= 4 ? rem - 1 : 2);
  /** @type {{ s: number, n: number, iv: number, status: 'viable' | 'trap', thread: { s: number, n: number }[] }[]} */
  const ghosts = [];
  if (prefixValid) {
    for (const n of candsAt(prefix, s)) {
      const next = prefix.concat([{ s, n, l: grain }]);
      if (!prefixOk(next, s)) continue;
      const tail = solve(next, atIdx + 1, look, { left: 160 });
      ghosts.push({ s, n, iv: num(n - cfAt(s).n), status: tail ? 'viable' : 'trap', thread: tail || [] });
    }
  }
  const viable = ghosts.filter(g => g.status === 'viable');
  const deadEnd = prefixValid && viable.length === 0;
  const backtrack = deadEnd ? findBacktrack(atIdx - 1) : null;
  return { at: s, unit: unitOf(s), ghosts, deadEnd, backtrack, best: viable[0] || null };
};

root.S88Counterpoint = /** @type {any} */ ({ SPECIES, RULES, RULESETS, check, verticals, staffStep, mends, cantus, paths, noteName, name, num, kind, motion });
})(typeof window !== 'undefined' ? window : globalThis);
