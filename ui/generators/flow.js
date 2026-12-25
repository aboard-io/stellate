// @ts-nocheck
// STELLATE 88: flows, how a rapper's words fall. `flow: {...}` in a genre's script; the seed makes eight bars for a verse.
// The pitch stays near one note and moves by a step where a voice would lift or drop.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('../lib/l10n/' + 'index.js')).t; // (in two parts so that the type check of stellate.js does not follow it)
const { dice, pick, some, one, generator, cells, threes } = root.S88Generators || require('./core.js');
const ENDS = { four: 'On the fourth beat, with a breath', over: 'Into the next bar', early: 'On the third beat, then silence' };
const PLAIN = { notes: [8, 11], offbeat: 55, triplets: 5, breath: 35, lifts: 20, change: 60, ends: { four: 4, over: 1 }, phrases: { abab: 2, aabb: 2, abac: 2 } };
const STYLES = {
  'boom bap': { get about() { return msg('rap-style-boom-bap'); }, rhythms: [[0, 2, 3, 4, 6, 8, 10, 11, 12, 14], [0, 1, 3, 4, 6, 7, 9, 11, 12], [2, 3, 4, 6, 7, 8, 10, 12, 13]] },
  'old school': { get about() { return msg('rap-style-old-school'); }, notes: [7, 9], offbeat: 25, change: 35, rhythms: [[0, 2, 4, 6, 8, 10, 12], [0, 2, 4, 5, 6, 8, 10, 12], [0, 1, 2, 4, 6, 8, 10, 12]], phrases: 'aabb', breath: 45 },
  'laid back': { get about() { return msg('rap-style-laid-back'); }, notes: [5, 8], offbeat: 60, rhythms: [[2, 4, 6, 7, 10, 12], [1, 3, 6, 8, 11, 12, 14], [0, 3, 6, 7, 10, 12]], breath: 50, lifts: 30 },
  storyteller: { get about() { return msg('rap-style-storyteller'); }, notes: [10, 13], offbeat: 60, ends: { over: 3, four: 1 }, breath: 20, phrases: { abcd: 3, abac: 1 } },
  triplets: { get about() { return msg('rap-style-triplets'); }, notes: [7, 11], triplets: 75, rhythms: [[0, 4, 8, 12], [0, 2, 4, 8, 10, 12], [0, 3, 4, 8, 11, 12]], ends: { early: 2, four: 2 }, lifts: 25 },
  'half sung': { get about() { return msg('rap-style-half-sung'); }, notes: [5, 9], offbeat: 50, triplets: 20, lifts: 60, breath: 45, phrases: { abab: 3, aaab: 2 }, rhythms: [[0, 3, 6, 8, 11, 12], [0, 2, 3, 6, 8, 10, 12], [2, 3, 6, 8, 10, 11]] },
  shouted: { get about() { return msg('rap-style-shouted'); }, notes: [3, 6], offbeat: 25, change: 30, rhythms: [[0, 4, 8, 12], [0, 3, 4, 8, 12], [0, 2, 4, 8, 10, 12]], phrases: { aaab: 2, abab: 2 }, breath: 55, lifts: 10 },
  drill: { get about() { return msg('rap-style-drill'); }, notes: [7, 11], offbeat: 75, triplets: 15, rhythms: [[1, 2, 3, 6, 7, 10, 11, 14], [2, 3, 5, 6, 9, 10, 12, 13], [0, 3, 5, 6, 8, 11, 13, 14]], ends: { over: 2, four: 2 } },
  grime: { get about() { return msg('rap-style-grime'); }, notes: [9, 13], offbeat: 60, change: 40, rhythms: [[0, 2, 3, 4, 6, 7, 8, 10, 11, 12], [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 14]], phrases: { aaab: 3, aabb: 1 } },
  'double time': { get about() { return msg('rap-style-double-time'); }, notes: [13, 16], offbeat: 80, breath: 15, change: 40 },
  spoken: { get about() { return msg('rap-style-spoken'); }, notes: [4, 9], offbeat: 75, breath: 55, change: 90, lifts: 35, ends: { early: 1, over: 1, four: 1 }, phrases: 'abcd' },
};
/** c: {seed, nth, N, BT}: eight bars of {at, len, deg, o} */
function compose(m, c) {
  const T = Flow.params(m, c.N), name = c.seed + ' flow ' + (c.nth || 0), r = dice(name), word = pick(r, some(T.phrases, 'abab')), C = { offbeat: T.offbeat, full: r(), change: T.change }, place = { ...c, starts: [0] };
  const sets = [cells(T, C, place, 'flow ' + (c.nth || 0)), cells(T, C, { ...place, seed: c.seed + 'b' }, 'flow ' + (c.nth || 0))], beats = c.N / c.BT;
  return Array.from({ length: 8 }, (_, b) => { const end = pick(r, some(T.ends, 'four')); let l = sets[b >> 2][word[b % word.length]] || sets[0].a; l = threes(r, l, place, T.triplets).filter(s => s < c.N);
    const stopAt = end === 'four' ? (beats - 1) * c.BT : end === 'early' ? (beats - 2) * c.BT : c.N; l = l.filter(s => s <= stopAt); if (end !== 'over' && !l.includes(stopAt)) l.push(stopAt); if (b % 2 && r() * 100 < T.breath && l.length > 4) l = l.slice(1 + Math.floor(r() * 2));
    let d = 0; const out = []; l.sort((x, y) => x - y).forEach((s, i) => { const at = Math.round(s); if (at >= c.N || out.some(x => x.at === at)) return; if (r() * 100 < T.lifts) d = one(r, [-1, 0, 1, 2]); else if (r() < 0.4) d = 0; const x = { at, len: Math.max(1, Math.min(2, Math.round((l[i + 1] ?? c.N) - s))), deg: i === l.length - 1 && b % 4 === 3 ? -1 : d }, o = Math.round((s - at) * 100); if (o) x.o = o; out.push(x); }); return out; });
}
const FIELDS = {
  notes: ['pair', 'Syllables in a bar, [fewest, most]', [1, 24]], rhythms: ['cells', 'Rhythms it is known for, each the steps where syllables fall'], change: ['percent', 'How often a rhythm is changed a little'], offbeat: ['percent', 'How often a syllable falls between the beats'],
  triplets: ['percent', 'Beats said in three'], breath: ['percent', 'How often a line starts late'], lifts: ['percent', 'How often the voice goes up or down'], ends: ['words', 'Where a line stops', ENDS], phrases: ['phrases', 'Which bars return: "aabb", or several and how often'],
};
const Flow = generator('flow', { STYLES, FIELDS, PLAIN, compose, ENDS });
root.S88Flow = Flow;
if (typeof module !== 'undefined') module.exports = Flow;
})(typeof window !== 'undefined' ? window : globalThis);
