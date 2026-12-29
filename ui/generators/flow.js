// STELLATE 88: flows, how a rapper's words fall. `flow: {...}` in a genre's script; the seed makes eight bars for a verse.
// The pitch stays near one note and moves by a step where a voice would lift or drop.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {S88GeneratorsApi} */
const { dice, pick, some, one, generator, cells, threes } = root.S88Generators || require('./core.js');
/** @type {S88StylesApi} */
const { flow: STYLES } = root.S88Styles || require('./styles.js');
const ENDS = { four: 'On the fourth beat, with a breath', over: 'Into the next bar', early: 'On the third beat, then silence' };
/**
 * @typedef {{
 *   notes: [number, number];
 *   rhythms?: number[][];
 *   offbeat: number;
 *   triplets: number;
 *   breath: number;
 *   lifts: number;
 *   change: number;
 *   ends: GenWeighted;
 *   phrases: GenWeighted;
 * }} FlowParams
 */
/** @type {FlowParams} */
const PLAIN = { notes: [8, 11], offbeat: 55, triplets: 5, breath: 35, lifts: 20, change: 60, ends: { four: 4, over: 1 }, phrases: { abab: 2, aabb: 2, abac: 2 } };
/** c: {seed, nth, N, BT}: eight bars of {at, len, deg, o}
 * @param {Record<string, unknown> | null | undefined} m
 * @param {{ seed: string; nth?: number; N: number; BT: number }} c
 * @returns {GenBarNote[][]}
 */
function compose(m, c) {
  const T = /** @type {FlowParams} */ (/** @type {unknown} */ (Flow.params(m, c.N)));
  const name = c.seed + ' flow ' + (c.nth || 0), r = dice(name), word = pick(r, some(T.phrases, 'abab')), C = { offbeat: T.offbeat, full: r(), change: T.change }, place = { ...c, starts: [0] };
  const sets = [cells(T, C, place, 'flow ' + (c.nth || 0)), cells(T, C, { ...place, seed: c.seed + 'b' }, 'flow ' + (c.nth || 0))], beats = c.N / c.BT;
  return Array.from({ length: 8 }, (_, b) => {
    const end = pick(r, some(T.ends, 'four'));
    const set = sets[b >> 2] ?? sets[0];
    const fk = word[b % word.length] ?? 'a';
    let l = (set && set[fk]) || sets[0]?.a || [];
    l = threes(r, l, place, T.triplets).filter(s => s < c.N);
    const stopAt = end === 'four' ? (beats - 1) * c.BT : end === 'early' ? (beats - 2) * c.BT : c.N;
    l = l.filter(s => s <= stopAt);
    if (end !== 'over' && !l.includes(stopAt)) l.push(stopAt);
    if (b % 2 && r() * 100 < T.breath && l.length > 4) l = l.slice(1 + Math.floor(r() * 2));
    let d = 0;
    /** @type {GenBarNote[]} */
    const out = [];
    l.sort((x, y) => x - y).forEach((s, i) => {
      const at = Math.round(s); if (at >= c.N || out.some(x => x.at === at)) return;
      if (r() * 100 < T.lifts) d = one(r, [-1, 0, 1, 2]); else if (r() < 0.4) d = 0;
      /** @type {GenBarNote} */
      const x = { at, len: Math.max(1, Math.min(2, Math.round((l[i + 1] ?? c.N) - s))), deg: i === l.length - 1 && b % 4 === 3 ? -1 : d };
      const o = Math.round((s - at) * 100); if (o) x.o = o;
      out.push(x);
    });
    return out;
  });
}
/** @type {Record<string, GenFieldDef>} */
const FIELDS = {
  notes: ['pair', 'Syllables in a bar, [fewest, most]', [1, 24]], rhythms: ['cells', 'Rhythms it is known for, each the steps where syllables fall'], change: ['percent', 'How often a rhythm is changed a little'], offbeat: ['percent', 'How often a syllable falls between the beats'],
  triplets: ['percent', 'Beats said in three'], breath: ['percent', 'How often a line starts late'], lifts: ['percent', 'How often the voice goes up or down'], ends: ['words', 'Where a line stops', ENDS], phrases: ['phrases', 'Which bars return: "aabb", or several and how often'],
};
const Flow = generator('flow', { STYLES, FIELDS, PLAIN: /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (PLAIN)), compose, ENDS });
root.S88Flow = Flow;
if (typeof module !== 'undefined') module.exports = Flow;
})(typeof window !== 'undefined' ? window : globalThis);
