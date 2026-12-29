// STELLATE 88: the drummer. A genre writes its groove (`drums: {...}`) and says who plays it (`beat: {...}`): the seed moves a
// kick, opens a hat, drops in quiet notes, turns the fourth bar round. The backbeat, and a kick on every beat, stay put.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {S88GeneratorsApi} */
const { dice, pick, some, one, generator } = root.S88Generators || require('./core.js');
/** @type {S88StylesApi} */
const { beat: STYLES } = root.S88Styles || require('./styles.js');
const CHORUS = { same: 'As in the verse', busier: 'More hats and kicks', simpler: 'Only the bones' };
/**
 * @typedef {{
 *   kicks: number;
 *   ghosts: number;
 *   hats: number;
 *   open: number;
 *   hands: number;
 *   turns: number;
 *   phrases: GenWeighted;
 *   chorus: GenWeighted;
 * }} BeatParams
 */
/** @type {BeatParams} */
const PLAIN = { kicks: 35, ghosts: 15, hats: 25, open: 20, hands: 30, turns: 35, phrases: { aaab: 3, abab: 2 }, chorus: { same: 3, busier: 1 } };

/** c: {seed, kind, N, BT, bars: the groove as written, a bar or more of {lane: steps}}: four bars of {lane: steps, soft: steps of quiet snares}
 * @param {Record<string, unknown> | null | undefined} m
 * @param {{ seed: string; kind: string; N: number; BT: number; bars: Array<Record<string, number[]>> }} c
 * @returns {Array<Record<string, number[]>>}
 */
function compose(m, c) {
  const T = /** @type {BeatParams} */ (/** @type {unknown} */ (Beat.params(m, c.N)));
  const word = pick(dice(c.seed + ' beat'), some(T.phrases, 'aaab')), chorus = pick(dice(c.seed + ' beat chorus'), some(T.chorus, 'same'));
  const half = Math.max(1, c.BT >> 1);
  /** @type {Record<string, Record<string, number[]>>} */
  const made = {};
  const all = Array.from({ length: c.N }, (_, i) => i);
  const r = dice(c.seed + ' beat hits');
  /** @param {number} p @returns {boolean} */
  const roll = p => r() * 100 < p;
  const written = c.bars.length > 1;
  /** @param {number} b @param {string} f @param {boolean} first @returns {Record<string, number[]>} */
  const from = (b, f, first) => {
    const src = c.bars[b % c.bars.length] ?? {};
    /** @type {Record<string, number[]>} */
    const o = {};
    for (const k of Object.keys(src)) { const sk = src[k]; if (sk) o[k] = sk.slice(); }
    const far = f === 'a' ? 1 : 1.4, K = o['K'] || [], floor = K.length >= c.N / c.BT && all.filter(s => s % c.BT === 0).every(s => K.includes(s));
    const S = new Set([...(o['S'] || []), ...(o['C'] || [])]);
    // the kick: one moved, one more, or one less. A kick on every beat keeps them
    if (K.length && roll(T.kicks * far)) {
      const open = all.filter(s => s && !K.includes(s) && !S.has(s) && (floor ? s % c.BT !== 0 && s > c.N / 2 : true));
      const loose = K.filter(s => s && !(floor && s % c.BT === 0)), x = r();
      if (loose.length && x < 0.45) { const s = one(r, loose), to = [s - 1, s + 1, s - half, s + half].filter(q => open.includes(q)); if (to.length) K.splice(K.indexOf(s), 1, one(r, to)); }
      else if (loose.length > 1 && x < 0.6) K.splice(K.indexOf(one(r, loose)), 1);
      else if (open.length) K.push(pick(r, open.map(s => /** @type {const} */ ([s, s % half === 0 ? 3 : K.includes(s + 1) || K.includes(s - 1) ? 2 : 1]))));
    }
    if (o['H']?.length && roll(T.hats * far)) {
      const x = r(), H = o['H'];
      if (x < 0.4) for (const s of all) { if (s % half && !H.includes(s) && r() < 0.35) H.push(s); }
      else if (x < 0.7 && H.length > 4) o['H'] = H.filter(s => s % c.BT === 0 || r() < 0.7);
      else for (const s of all) if (s % half === 0 && !H.includes(s) && r() < 0.6) H.push(s);
    }
    if (o['H']?.length && roll(T.open)) { const at = one(r, all.filter(s => s % c.BT === half || s === c.N - half)); o['O'] = [...new Set([...(r() < 0.5 ? o['O'] || [] : []), at])]; }
    for (const k of ['T', 'R', 'B']) {
      const l = o[k];
      if (l?.length && roll(T.hands * far)) {
        const loose = l.filter(s => s), free = all.filter(s => s && !l.includes(s));
        if (loose.length && r() < 0.5) { const s = one(r, loose), to = [s - 1, s + 1, s + half].filter(q => free.includes(q)); if (to.length) l.splice(l.indexOf(s), 1, one(r, to)); }
        else if (free.length) l.push(one(r, free));
      }
    }
    if (c.kind === 'chorus' && chorus === 'busier' && K.length && !floor) { const free = all.filter(s => s % half === 0 && s && !K.includes(s) && !S.has(s)); if (free.length) K.push(one(r, free)); }
    if (c.kind === 'chorus' && chorus === 'simpler' && !floor) o['K'] = K.filter(s => s % half === 0);
    if (!first && roll(T.turns)) {
      const at = c.N - 1 - Math.floor(r() * c.BT);
      if (K.length && r() < 0.5 && !S.has(at)) o['K'] = [...new Set([...(o['K'] || []), at])];
      else if (o['S']?.length) o['S'] = [...new Set([...o['S'], at])];
      else for (const k of ['T', 'R']) { const ok = o[k]; if (ok?.length) { o[k] = [...new Set([...ok, at])]; break; } }
    }
    const snare = o['S'];
    o['soft'] = snare?.length ? all.filter(s => s % c.BT && !snare.includes(s) && !(o['K'] || []).includes(s) && r() * 100 < T.ghosts * (s % 2 ? 0.4 : 0.15)) : [];
    for (const k of Object.keys(o)) o[k] = [...new Set(o[k])].sort((a, b) => a - b);
    return o;
  };
  return Array.from({ length: 4 }, (_, b) => {
    const ch = word[b % word.length] ?? 'a', f = ch === '-' ? 'a' : ch, key = f + (written ? b % c.bars.length : '');
    return made[key] ||= from(b, f, b < 3);
  });
}
/** @type {Record<string, GenFieldDef>} */
const FIELDS = {
  kicks: ['percent', 'How often a kick is moved, added or left out'], ghosts: ['percent', 'Quiet notes on the snare'], hats: ['percent', 'How often the hats change'], open: ['percent', 'How often a hat is opened'],
  hands: ['percent', 'How often a tom, rim or bell moves'], turns: ['percent', 'How often the fourth bar leads on'], phrases: ['phrases', 'Which bars return: "aaab", or several and how often'], chorus: ['words', 'What changes in the chorus', CHORUS],
};
const Beat = generator('beat', { STYLES, FIELDS, PLAIN: /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (PLAIN)), compose, CHORUS });
root.S88Beat = Beat;
if (typeof module !== 'undefined') module.exports = Beat;
})(typeof window !== 'undefined' ? window : globalThis);
