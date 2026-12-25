// @ts-nocheck
// STELLATE 88: the drummer. A genre writes its groove (`drums: {...}`) and says who plays it (`beat: {...}`): the seed moves a
// kick, opens a hat, drops in quiet notes, turns the fourth bar round. The backbeat, and a kick on every beat, stay put.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('../lib/l10n/' + 'index.js')).t; // (in two parts so that the type check of stellate.js does not follow it)
const { dice, pick, some, one, generator } = root.S88Generators || require('./core.js');
const CHORUS = { same: 'As in the verse', busier: 'More hats and kicks', simpler: 'Only the bones' };
const PLAIN = { kicks: 35, ghosts: 15, hats: 25, open: 20, hands: 30, turns: 35, phrases: { aaab: 3, abab: 2 }, chorus: { same: 3, busier: 1 } };
const STYLES = {
  drummer: { get about() { return msg('beat-style-drummer'); } },
  machine: { get about() { return msg('beat-style-machine'); }, kicks: 12, ghosts: 0, hats: 45, open: 35, hands: 50, turns: 25, phrases: { aaaa: 2, aaab: 3 } },
  'broken machine': { get about() { return msg('beat-style-broken-machine'); }, kicks: 70, ghosts: 12, hats: 50, open: 30, hands: 50, turns: 45, phrases: { abab: 3, aaab: 2 } },
  electro: { get about() { return msg('beat-style-electro'); }, kicks: 60, ghosts: 0, hats: 45, open: 30, hands: 40, turns: 35, phrases: { abab: 3, aaab: 1 } },
  'hard and simple': { get about() { return msg('beat-style-hard-and-simple'); }, kicks: 15, ghosts: 0, hats: 15, open: 25, hands: 10, turns: 25, phrases: { aaaa: 1, aaab: 2 } },
  rock: { get about() { return msg('beat-style-rock'); }, kicks: 45, ghosts: 10, hats: 15, open: 30, hands: 20, turns: 40, chorus: { same: 2, busier: 2 } },
  metal: { get about() { return msg('beat-style-metal'); }, kicks: 60, ghosts: 0, hats: 15, open: 20, hands: 15, turns: 45, phrases: { abab: 2, aaab: 2 } },
  soul: { get about() { return msg('beat-style-soul'); }, kicks: 45, ghosts: 35, hats: 20, open: 25, hands: 25, turns: 40 },
  funk: { get about() { return msg('beat-style-funk'); }, kicks: 65, ghosts: 65, hats: 35, open: 45, hands: 30, turns: 45, phrases: { abab: 3, aaab: 2, abac: 1 } },
  'boom bap': { get about() { return msg('beat-style-boom-bap'); }, kicks: 75, ghosts: 30, hats: 20, open: 20, hands: 15, turns: 40, phrases: { abab: 3, aaab: 2 } },
  trap: { get about() { return msg('beat-style-trap'); }, kicks: 80, ghosts: 0, hats: 60, open: 30, hands: 35, turns: 45, phrases: { abab: 3, abac: 1 } },
  breaks: { get about() { return msg('beat-style-breaks'); }, kicks: 65, ghosts: 60, hats: 30, open: 30, hands: 20, turns: 60, phrases: { abac: 3, abab: 2 } },
  jazz: { get about() { return msg('beat-style-jazz'); }, kicks: 40, ghosts: 60, hats: 10, open: 5, hands: 30, turns: 45, phrases: { abac: 2, abcd: 3 } },
  brushes: { get about() { return msg('beat-style-brushes'); }, kicks: 20, ghosts: 20, hats: 10, open: 5, hands: 15, turns: 20 },
  latin: { get about() { return msg('beat-style-latin'); }, kicks: 25, ghosts: 10, hats: 15, open: 15, hands: 60, turns: 40, phrases: { abab: 3, aaab: 1 } },
  'hand drums': { get about() { return msg('beat-style-hand-drums'); }, kicks: 15, ghosts: 25, hats: 25, open: 10, hands: 55, turns: 45, phrases: { aaab: 2, abac: 2 } },
  reggae: { get about() { return msg('beat-style-reggae'); }, kicks: 15, ghosts: 20, hats: 40, open: 35, hands: 40, turns: 40 },
  dub: { get about() { return msg('beat-style-dub'); }, kicks: 15, ghosts: 15, hats: 45, open: 40, hands: 40, turns: 50, phrases: { aaab: 2, abac: 2 }, chorus: 'same' },
  march: { get about() { return msg('beat-style-march'); }, kicks: 5, ghosts: 25, hats: 0, open: 0, hands: 10, turns: 30, phrases: 'aaab', chorus: 'same' },
  dance: { get about() { return msg('beat-style-dance'); }, kicks: 10, ghosts: 15, hats: 15, open: 0, hands: 35, turns: 25, chorus: 'same' },
  cycle: { get about() { return msg('beat-style-cycle'); }, kicks: 0, ghosts: 0, hats: 10, open: 0, hands: 15, turns: 10, phrases: 'aaaa', chorus: 'same' },
  sparse: { get about() { return msg('beat-style-sparse'); }, kicks: 25, ghosts: 10, hats: 25, open: 10, hands: 35, turns: 30, phrases: { aaab: 1, abac: 2 }, chorus: 'same' },
};

/** c: {seed, kind, N, BT, bars: the groove as written, a bar or more of {lane: steps}}: four bars of {lane: steps, soft: steps of quiet snares} */
function compose(m, c) {
  const T = Beat.params(m, c.N), word = pick(dice(c.seed + ' beat'), some(T.phrases, 'aaab')), chorus = pick(dice(c.seed + ' beat chorus'), some(T.chorus, 'same')), half = Math.max(1, c.BT >> 1), made = {}, all = Array.from({ length: c.N }, (_, i) => i);
  const r = dice(c.seed + ' beat hits'), roll = p => r() * 100 < p, written = c.bars.length > 1;
  const from = (b, f, first) => { const src = c.bars[b % c.bars.length], o = {}; for (const k in src) o[k] = src[k].slice(); const far = f === 'a' ? 1 : 1.4, K = o.K || [], floor = K.length >= c.N / c.BT && all.filter(s => s % c.BT === 0).every(s => K.includes(s)), S = new Set([...(o.S || []), ...(o.C || [])]);
    // the kick: one moved, one more, or one less. A kick on every beat keeps them
    if (K.length && roll(T.kicks * far)) { const open = all.filter(s => s && !K.includes(s) && !S.has(s) && (floor ? s % c.BT !== 0 && s > c.N / 2 : true)), loose = K.filter(s => s && !(floor && s % c.BT === 0)), x = r(); if (loose.length && x < 0.45) { const s = one(r, loose), to = [s - 1, s + 1, s - half, s + half].filter(q => open.includes(q)); if (to.length) K.splice(K.indexOf(s), 1, one(r, to)); } else if (loose.length > 1 && x < 0.6) K.splice(K.indexOf(one(r, loose)), 1); else if (open.length) K.push(pick(r, open.map(s => [s, s % half === 0 ? 3 : K.includes(s + 1) || K.includes(s - 1) ? 2 : 1]))); }
    if (o.H?.length && roll(T.hats * far)) { const x = r(), H = o.H; if (x < 0.4) for (const s of all) { if (s % half && !H.includes(s) && r() < 0.35) H.push(s); } else if (x < 0.7 && H.length > 4) o.H = H.filter(s => s % c.BT === 0 || r() < 0.7); else for (const s of all) if (s % half === 0 && !H.includes(s) && r() < 0.6) H.push(s); }
    if (o.H?.length && roll(T.open)) { const at = one(r, all.filter(s => s % c.BT === half || s === c.N - half)); o.O = [...new Set([...(r() < 0.5 ? o.O || [] : []), at])]; }
    for (const k of ['T', 'R', 'B']) if (o[k]?.length && roll(T.hands * far)) { const l = o[k], loose = l.filter(s => s), free = all.filter(s => s && !l.includes(s)); if (loose.length && r() < 0.5) { const s = one(r, loose), to = [s - 1, s + 1, s + half].filter(q => free.includes(q)); if (to.length) l.splice(l.indexOf(s), 1, one(r, to)); } else if (free.length) l.push(one(r, free)); }
    if (c.kind === 'chorus' && chorus === 'busier' && K.length && !floor) { const free = all.filter(s => s % half === 0 && s && !K.includes(s) && !S.has(s)); if (free.length) K.push(one(r, free)); } if (c.kind === 'chorus' && chorus === 'simpler' && !floor) o.K = K.filter(s => s % half === 0);
    if (!first && roll(T.turns)) { const at = c.N - 1 - Math.floor(r() * c.BT); if (K.length && r() < 0.5 && !S.has(at)) o.K = [...new Set([...(o.K || []), at])]; else if (o.S?.length) o.S = [...new Set([...o.S, at])]; else for (const k of ['T', 'R']) if (o[k]?.length) { o[k] = [...new Set([...o[k], at])]; break; } }
    o.soft = o.S?.length ? all.filter(s => s % c.BT && !o.S.includes(s) && !(o.K || []).includes(s) && r() * 100 < T.ghosts * (s % 2 ? 0.4 : 0.15)) : []; for (const k in o) o[k] = [...new Set(o[k])].sort((a, b) => a - b); return o; };
  return Array.from({ length: 4 }, (_, b) => { const f = word[b % word.length] === '-' ? 'a' : word[b % word.length], key = f + (written ? b % c.bars.length : ''); return made[key] ||= from(b, f, b < 3); });
}
const FIELDS = {
  kicks: ['percent', 'How often a kick is moved, added or left out'], ghosts: ['percent', 'Quiet notes on the snare'], hats: ['percent', 'How often the hats change'], open: ['percent', 'How often a hat is opened'],
  hands: ['percent', 'How often a tom, rim or bell moves'], turns: ['percent', 'How often the fourth bar leads on'], phrases: ['phrases', 'Which bars return: "aaab", or several and how often'], chorus: ['words', 'What changes in the chorus', CHORUS],
};
const Beat = generator('beat', { STYLES, FIELDS, PLAIN, compose, CHORUS });
root.S88Beat = Beat;
if (typeof module !== 'undefined') module.exports = Beat;
})(typeof window !== 'undefined' ? window : globalThis);
