// PROOF (docs/UNRULY.md): an argument, a bar to a line. The first line is the axiom. Each line after it follows from one or two that stand above
// it, by a rule that is good reasoning and good music: conversely is backwards, by symmetry is upside down, by induction is its first step
// again and again. The last line is what was to be shown: the axiom, come home. Strike a line out and it is argued another way, and so
// is all that rests on it. What was nearly shown in one proof is the axiom of the next, so an argument need never end.
// The state: { axiom: [{ s, d, l }] a step of the bar, a step of the scale, a length, bold: how far a line may go from what it follows,
//   said: [{ line, why?, on?: [line, line], again? }] what a hand has settled, by the line's number from the first proof on }
// Film: { lines: [{ line, why, on: [lines], notes: [{ s, d, l }], t: where it begins, last, first }] }
(function (/** @type {any} */ root) {
'use strict';
const K = root.S88SeqKit || (typeof require !== 'undefined' ? require('./seq-kit.js') : null), msg = (/** @type {string} */ id, /** @type {any} */ o = undefined) => root.S88L10n.t(id, o), { hash, whole, clamp } = K;
const NOTES = 16, SAID = 64, LOW = -7, HIGH = 16;
// <spl proof> made by tools/content.mjs from ui/spl/rooms/proof.spl: change it there
const PRESETS = [
  { id: 'triangle', say: 'proof-p-triangle', make: () => ({ seed: 2, bold: 45, bars: 8, axiom: [{ s: 0, d: 0, l: 3 }, { s: 3, d: 4, l: 1 }, { s: 4, d: 2, l: 2 }, { s: 8, d: 7, l: 3 }, { s: 12, d: 4, l: 2 }] }) },
  { id: 'primes', say: 'proof-p-primes', make: () => ({ seed: 7, bold: 60, bars: 8, axiom: [{ s: 2, d: 4, l: 1 }, { s: 3, d: 5, l: 1 }, { s: 5, d: 7, l: 2 }, { s: 7, d: 4, l: 2 }, { s: 11, d: 2, l: 1 }, { s: 13, d: 0, l: 2 }] }) },
  { id: 'root', say: 'proof-p-root', make: () => ({ seed: 21, bold: 30, bars: 4, axiom: [{ s: 0, d: 0, l: 2 }, { s: 2, d: 0, l: 1 }, { s: 6, d: 3, l: 2 }, { s: 8, d: 0, l: 2 }, { s: 10, d: 0, l: 1 }, { s: 14, d: 6, l: 2 }] }) },
  { id: 'infinity', say: 'proof-p-infinity', make: () => ({ seed: 64, bold: 85, bars: 16, axiom: [{ s: 0, d: 7, l: 4 }, { s: 4, d: 6, l: 2 }, { s: 6, d: 4, l: 2 }, { s: 8, d: 2, l: 4 }, { s: 12, d: 4, l: 4 }] }) },
];
// </spl>
/** @typedef {{ s: number, d: number, l: number }} N */
const fit = (/** @type {N[]} */ l, /** @type {number} */ span) => { const seen = new Set(), out = l.map(q => ({ s: Math.round(q.s), d: q.d, l: Math.max(1, Math.round(q.l)) })).filter(q => q.s >= 0 && q.s < span).sort((a, b) => a.s - b.s).filter(q => !seen.has(q.s) && seen.add(q.s)); out.forEach((q, i) => { q.l = Math.min(q.l, (out[i + 1] ? out[i + 1].s : span) - q.s); }); if (!out.length) return out; let lo = Math.min(...out.map(q => q.d)), hi = Math.max(...out.map(q => q.d)), by = 0; while (hi + by > HIGH) by -= 7; while (lo + by < LOW) by += 7; return out.map(q => ({ ...q, d: q.d + by })); };
/** the rules: [name, how bold it is, two lines?, what it makes of A (and B)]. H: a chance of the line's own */
/** @type {[string, string, string, number, boolean, (a: N[], b: N[], span: number, h: (k: number) => number, beat: number) => N[]][]} */
const RULES = [
  ['converse', 'proof-converse', 'proof-converse-tip', 45, false, (a, _, span) => a.map(q => ({ ...q, s: span - q.s - q.l }))],
  ['symmetry', 'proof-symmetry', 'proof-symmetry-tip', 50, false, a => a.map(q => ({ ...q, d: 2 * a[0].d - q.d }))],
  ['fortiori', 'proof-fortiori', 'proof-fortiori-tip', 25, false, (a, _b, _s, h) => a.map(q => ({ ...q, d: q.d + 1 + Math.floor(h(1) * 3) }))],
  ['induction', 'proof-induction', 'proof-induction-tip', 60, false, (a, _, span, h, beat) => { const half = a.filter(q => q.s < span / 4), head = half.length ? half : [{ ...a[0], s: 0 }], step = h(1) < .6 ? 1 : -1, n = Math.max(2, Math.round(span / beat)), w = span / n; return Array.from({ length: n }, (_x, k) => head.filter(q => q.s < w).map(q => ({ s: k * w + q.s, d: q.d + step * k, l: Math.min(q.l, w - q.s) }))).flat(); }],
  ['cases', 'proof-cases', 'proof-cases-tip', 30, false, (a, _, span) => a.map(q => ({ ...q, s: q.s < span / 2 ? q.s + span / 2 : q.s - span / 2 }))],
  ['suffices', 'proof-suffices', 'proof-suffices-tip', 10, false, (a, _b, span, _h, beat) => { const on = a.filter(q => q.s % beat === 0), l = on.length > 1 ? on : a.filter((_q, i) => i % 2 === 0); return l.map((q, i) => ({ ...q, l: Math.min(2 * beat, (l[i + 1] ? l[i + 1].s : span) - q.s) })); }],
  ['detail', 'proof-detail', 'proof-detail-tip', 55, false, a => a.flatMap((q, i) => { const n = a[i + 1], gap = n ? n.d - q.d : 0; if (!n || n.s - q.s < 2) return [q]; const at = q.s + Math.floor((n.s - q.s) / 2); return [{ ...q, l: at - q.s }, { s: at, d: Math.abs(gap) > 1 ? q.d + Math.round(gap / 2) : q.d + (gap >= 0 ? 1 : -1), l: 1 }]; })],
  ['absurd', 'proof-absurd', 'proof-absurd-tip', 80, false, (a, _b, span, h) => a.map((q, i) => ({ ...q, s: (q.s + 2) % span, d: i === a.length - 1 ? q.d - 1 : q.d + (h(i + 2) < .3 ? 1 : 0) }))],
  ['both', 'proof-both', 'proof-both-tip', 35, true, (a, b, span) => [...a.filter(q => q.s < span / 2), ...b.filter(q => q.s >= span / 2)]],
  ['therefore', 'proof-therefore', 'proof-therefore-tip', 40, true, (a, b) => { const l = a.slice(); for (const q of b) if (!l.some(x => x.s === q.s)) l.push({ ...q, l: 1 }); return l; }],
];
const rule = (/** @type {string} */ id) => RULES.find(r => r[0] === id);
/** the axiom come home: its last note is the tonic, and lasts */
const shown = (/** @type {N[]} */ a, /** @type {number} */ span, /** @type {number} */ beat) => { const at = Math.min(span - beat, Math.max(...a.map(q => q.s))), l = a.filter(q => q.s < at), near = l.length ? l[l.length - 1].d : 0; return [...l, { s: at, d: 7 * Math.round(near / 7), l: span - at }]; };
/** @param {any} s @param {any} e @param {number} from @param {number} len */
function run(s, e, from, len) {
  const span = e.span, n = Math.round(len / span), first = Math.floor(from / n) * n; let axiom = fit(s.axiom, span), lines = /** @type {any[]} */ ([]);
  if (!axiom.length) return { notes: [], lane: new Array(len).fill(0), film: { lines: [{ line: 0, why: 'axiom', on: [], notes: [], t: 0 }] } };
  for (let base = 0; base <= first; base += n) {
    lines = [{ line: base, why: base ? 'corollary' : 'axiom', on: [], notes: axiom, deep: 0 }];
    for (let k = 1; k < n; ++k) {
      const line = base + k, said = s.said.find((/** @type {any} */ q) => q.line === line) || {}, again = said.again || 0, h = (/** @type {number} */ q) => hash(s.seed, line, again, q);
      if (k === n - 1) { lines.push({ line, why: 'shown', on: [base], notes: fit(shown(axiom, span, e.beat), span), deep: 0 }); break; }
      // (every fourth line looks back to the first: an argument that forgets what it is about is not one)
      const near = (/** @type {number} */ q) => (k % 4 === 0 && q === 11 ? 0 : Math.max(0, k - 1 - Math.floor(h(q) ** 2 * Math.min(k, 4)))), on = (/** @type {number} */ i, /** @type {number} */ q) => { const w = said.on && said.on[i]; return w != null && w >= base && w < line ? w - base : near(q); };
      // (half the rules are for even lines and half for odd, so that two in a row are seldom argued alike, and no line looks at the one above but to follow from it)
      const weigh = RULES.filter(r => !(r[4] && k < 2)).map(r => ({ r, w: Math.exp(-(((r[3] - s.bold) / 26) ** 2)) * (RULES.indexOf(r) % 2 === k % 2 ? 1 : .2) + .02 })); let pick = h(1) * weigh.reduce((a, q) => a + q.w, 0), r = weigh[0].r; for (const q of weigh) { pick -= q.w; r = q.r; if (pick <= 0) break; } if (said.why && rule(said.why)) r = /** @type {any} */ (rule(said.why));
      const a = on(0, 11); let b = on(1, 12); if (r[4] && b === a) b = a ? a - 1 : Math.min(1, k - 1); let made = fit(r[5](lines[a].notes, lines[b].notes, span, q => h(20 + q), e.beat), span); if (!made.length) made = lines[a].notes; if (made.length > NOTES) made = made.slice(0, NOTES);
      lines.push({ line, why: r[0], on: r[4] ? [base + a, base + b] : [base + a], notes: made, deep: 1 + Math.max(lines[a].deep, r[4] ? lines[b].deep : 0), own: !!(said.why || said.on || said.again) });
    }
    if (base < first) axiom = lines[Math.max(0, n - 2)].notes;
  }
  const skip = from - first, notes = [], lane = new Array(len).fill(0), deepest = Math.max(1, ...lines.map(q => q.deep));
  lines.forEach((q, k) => { q.t = (k - skip) * span; for (const x of q.notes) { const v = s.loud * (x.s === 0 ? 1.1 : x.s % e.beat === 0 ? 1 : .86) * (q.why === 'suffices' ? .85 : 1); notes.push({ s: q.t + x.s, n: K.key(e, x.d, s.low), l: x.l * .95, v }); if (q.why === 'shown' && x.l >= e.beat && !e.pads) notes.push({ s: q.t + x.s, n: K.key(e, x.d - 7, s.low), l: x.l * .95, v }); } for (let i = 0; i < span; ++i) if (q.t + i >= 0 && q.t + i < len) lane[q.t + i] = 127 * q.deep / deepest; });
  return { notes, lane, film: { lines, span } };
}
const line = (/** @type {any} */ s, /** @type {any} */ a) => { const n = Math.max(1, s.bars), i = a.line - 1; if (!Number.isInteger(i) || i < 0 || i > K.FAR + 16) return msg('proof-no-line', { n: a.line }); if (i % n === 0) return msg('proof-is-axiom'); if (i % n === n - 1) return msg('proof-is-shown'); return ''; };
const about = (/** @type {any} */ s, /** @type {number} */ i) => { let q = s.said.find((/** @type {any} */ x) => x.line === i); if (!q) { if (s.said.length >= SAID) s.said.shift(); q = { line: i }; s.said.push(q); } return q; };
K.define({
  id: 'proof', title: 'Proof', presets: PRESETS, run, RULES,
  own: [['bold', 'proof-bold', 'proof-bold-tip', 0, 100, 45]],
  read(/** @type {any} */ o, /** @type {any} */ s) {
    s.bars = Math.max(2, s.bars); const seen = new Set(); s.axiom = (Array.isArray(o.axiom) ? o.axiom : []).map((/** @type {any} */ q) => ({ s: whole(q && q.s, 0, 63, 0), d: whole(q && q.d, LOW, HIGH, 0), l: whole(q && q.l, 1, 64, 1) })).filter((/** @type {any} */ q) => !seen.has(q.s) && seen.add(q.s)).sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s).slice(0, NOTES); if (!s.axiom.length) s.axiom = [{ s: 0, d: 0, l: 2 }];
    s.said = (Array.isArray(o.said) ? o.said : []).slice(0, SAID).map((/** @type {any} */ q) => { const r = /** @type {any} */ ({ line: whole(q && q.line, 0, K.FAR + 16, 0) }); if (q && rule(q.why)) r.why = q.why; if (q && Array.isArray(q.on)) r.on = q.on.slice(0, 2).map((/** @type {any} */ x) => whole(x, 0, K.FAR + 16, 0)); if (q && q.again) r.again = whole(q.again, 0, 999, 0); return r; }); return s;
  },
  acts: {
    strike: (/** @type {any} */ s, /** @type {any} */ a) => { const no = line(s, a); if (no) return no; const n = s.bars, i = a.line - 1, says = () => JSON.stringify(run(s, K.PLAIN, i - i % n, n * 16).film.lines[i % n].notes), was = says(), q = about(s, i); let again = q.again || 0; delete q.why; delete q.on; for (let k = 0; k < 24; ++k) { q.again = ++again % 1000; if (says() !== was) break; } },
    because: (/** @type {any} */ s, /** @type {any} */ a) => { const no = line(s, a); if (no) return no; const r = rule(a.why); if (!r) return msg('proof-no-rule', { name: a.why }); about(s, a.line - 1).why = r[0]; },
    rest: (/** @type {any} */ s, /** @type {any} */ a) => { const no = line(s, a); if (no) return no; const n = s.bars, base = Math.floor((a.line - 1) / n) * n, l = [a.on, a.and].filter(q => q != null).map(q => q - 1); if (!l.length || l.some(q => !Number.isInteger(q) || q < base || q >= a.line - 1)) return msg('proof-no-ground', { n: a.line }); about(s, a.line - 1).on = l; },
    note: (/** @type {any} */ s, /** @type {any} */ a) => { const at = whole(a.step, 0, 63, 0), d = whole(a.value, LOW, HIGH, 0), i = s.axiom.findIndex((/** @type {any} */ q) => q.s === at); if (i >= 0 && s.axiom[i].d === d) { if (s.axiom.length < 2) return msg('proof-one-left'); s.axiom.splice(i, 1); return; } if (i >= 0) { s.axiom[i].d = d; return; } if (s.axiom.length >= NOTES) return msg('proof-many', { n: NOTES }); s.axiom.push({ s: at, d, l: 2 }); s.axiom.sort((/** @type {any} */ p, /** @type {any} */ q) => p.s - q.s); },
    axiom: (/** @type {any} */ s, /** @type {any} */ a) => { const l = Array.isArray(a.value) ? a.value.filter((/** @type {any} */ q) => Array.isArray(q) && q.length >= 2) : []; if (!l.length) return msg('proof-no-axiom'); s.axiom = l.slice(0, NOTES).map((/** @type {any} */ q) => ({ s: whole(q[0], 0, 63, 0), d: whole(q[1], LOW, HIGH, 0), l: whole(q[2], 1, 64, 1) })); s.said = []; },
    clean: (/** @type {any} */ s) => { if (!s.said.length) return msg('proof-clean'); s.said = []; },
  },
});
})(typeof window !== 'undefined' ? window : globalThis);
