// CRICKET's panel (ui/kit/classic-panel.js, ui/kit/scene.js; docs/CLONES.md): a cricket sings by drawing a scraper over a file of teeth. Here
// are five files, each with half as many teeth as the one over it, which is all a divider is; and two scrapers. A scraper
// is lifted from file to file for its octave and drawn along for how hard it presses. The battery is what it all runs on.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, W = 1160, H = 690, LEAF = '#c9d3a6', BARK = '#33301f', NIGHT = '#1e2a22', RUST = '#b5502d', MOSS = '#5c7a3a', STRAW = '#e6d9a0', GLOW = '#d8ff7a', BOX = [22, 70, 700, 330];
const L = 78, R = 592, ROW = v => 270 - 52 * v, ALONG = v => L + 30 + (R - L - 60) * v, FEET = ["32'", "16'", "8'", "4'", "2'"]; // (v: which file, 0 the slowest)
const file = i => { const n = 4 * 2 ** i, y = ROW(i), w = (R - L) / n; let d = `M${L},${f(y + 15)}`; for (let k = 0; k < n; ++k) d += `L${f(L + w * k)},${f(y - 11)}L${f(L + w * (k + 1))},${f(y + 10)}`; return `<path d="${d}V${f(y + 15)}z" fill="${MOSS}" stroke="${BARK}" stroke-width="1.4"/>`; };
const scraper = (colour, t) => `<path d="M0,2L-9,-17Q0,-24 9,-17z" fill="${colour}" stroke="${BARK}" stroke-width="1.6"/><path d="M0,-19Q-3,-38 14,-46" fill="none" stroke="${colour}" stroke-width="5" stroke-linecap="round"/><circle cx="15" cy="-46" r="12" fill="${colour}" stroke="${BARK}" stroke-width="1.6"/>${S.word(t, 15, -43, colour === RUST ? '#fff' : BARK, 7)}`;
const wave = (V, k) => (Math.round(V.raw(k)) ? 'PULSE' : '16 STEPS');
const scene = S.make({ box: BOX, eyes: ['env1', 'env2', 'lfo'],
  art: V => `<rect width="${BOX[2]}" height="${BOX[3]}" fill="${NIGHT}"/>${[0, 1, 2, 3, 4].map(i => file(i) + S.word(FEET[i], 48, ROW(i) + 4, STRAW, 7.4)).join('')}
    <rect x="640" y="34" width="34" height="8" rx="2" fill="#b9bfae"/><rect x="624" y="42" width="66" height="240" rx="6" fill="#11160f" stroke="#b9bfae" stroke-width="3"/>${S.word('BATTERY', 657, 304, STRAW, 5.6)}`,
  live: (V, [, e]) => { const b = V.raw('battery'), h = 228 * (0.06 + 0.94 * b), on = e == null ? 0 : clamp(e); return `<rect x="630" y="${f(276 - h)}" width="54" height="${f(h)}" rx="3" fill="${b < 0.25 ? RUST : GLOW}" opacity="${f(0.5 + 0.5 * on)}"/>` + [['foot1', 'vol1', RUST], ['foot2', 'vol2', STRAW]].map(([p, v, c]) => (on > 0.02 ? `<path d="M${L},${f(ROW(Math.round(V.raw(p))) + 15)}H${f(ALONG(V.raw(v)))}" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity="${f(on)}"/>` : '')).join(''); },
  grips: [...[['1', RUST, 0], ['2', STRAW, 0]].map(([n, c]) => ({ id: 's' + n, say: 'Oscillator ' + n + ': its file, and how hard', x: 'vol' + n, y: 'foot' + n, also: [], step: { ['foot' + n]: 1 }, words: { ['foot' + n]: FEET }, hit: [26, 30], at: V => [ALONG(V.raw('vol' + n)), ROW(Math.round(V.raw('foot' + n))) - 12],
    art: () => scraper(c, n), to: (px, py) => ({ ['vol' + n]: clamp((px - L - 30) / (R - L - 60)), ['foot' + n]: clamp((270 - py - 12) / 52 / 4) }) })),
  { id: 'battery', say: 'Battery', y: 'battery', hit: [36, 20], at: V => [657, 276 - 228 * (0.06 + 0.94 * V.raw('battery'))], art: () => `<rect x="-36" y="-6" width="72" height="12" rx="6" fill="${STRAW}" stroke="${BARK}" stroke-width="1.6"/>`, to: (px, py) => ({ battery: ((276 - py) / 228 - 0.06) / 0.94 }) }] });
const one = S.knob(BARK, STRAW), T10 = [[0, '0'], [1, '10']], PM = [[0, '-'], [0.5, '0'], [1, '+']], X = 746;
const rows = [
  ['FILTER', X, 130, [['cutoff', 'CUTOFF', { r: 28, w: 96 }], ['peak', 'PEAK', { r: 22, nums: T10 }], ['env', 'ENVELOPE', { r: 18, nums: PM }], ['lfo', 'SLOW']], 96],
  ['COUNTERS', X, 326, [['width', 'WIDTH 1'], ['freq2', 'TUNE 2', { nums: PM }], ['noise', 'NOISE'], ['keys', 'KEYS'], ['external', 'EXT']], 69],
  ['ENVELOPE 1', 22, 424, [['attack1', 'ATTACK'], ['decay1', 'DECAY'], ['sustain1', 'SUSTAIN']]],
  ['ENVELOPE 2', 310, 424, [['attack2', 'ATTACK'], ['decay2', 'DECAY'], ['sustain2', 'SUSTAIN'], ['release2', 'RELEASE']]],
  ['SLOW', 668, 424, [['rate', 'RATE'], ['lfo_wave', 'WAVE', { names: ['SIN', 'SAW', 'RMP', 'SQR', 'NOI', 'DICE'], w: 78 }], ['pitch_lfo', 'PITCH']], 70],
  ['PLAY', 902, 424, [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 20 }]], 74],
];
root.S88Classics.define('cricket', { face: 'geo', w: W, h: H, ink: BARK, eyes: ['env1', 'env2', 'lfo'], tick: scene.tick,
  controls: [...S.groups(rows, one), { k: 'mode', x: X + 196, y: 268, as: 'chips', chips: ['LOW', 'BAND', 'HIGH', 'BOTH'], tips: ['What is under the cutoff', 'What is about it', 'What is over it', 'Low and high, and not the middle'], by: 94, cap: MOSS, lit: GLOW, key: STRAW, size: 5.6 },
    { k: 'wave1', x: 1128, y: 330, as: 'lamp', cap: RUST, label: '' }, { k: 'wave2', x: 1128, y: 378, as: 'lamp', cap: STRAW, label: '' }, { k: 'again1', x: 256, y: 480, as: 'paddle', cap: RUST, label: 'AGAIN' }, { k: 'again2', x: 614, y: 480, as: 'paddle', cap: RUST, label: 'AGAIN' }],
  body: (P, face) => P.plate(0, 0, W, H, LEAF, 'satin', 5, 'cl-body') + P.plate(...BOX, NIGHT, 'satin', 2, 'cl-inset') + scene.still(face) + P.plate(22, 540, W - 44, 132, BARK, 'satin', 8, 'cl-inset'),
  print: P => P.word('CRICKET', 26, 46, { size: 17, track: 0.36, wide: 1.08, pen: 2.1, anchor: 'start' }) + S.titles(P, rows) + P.word('PULSE 1', 1128, 349, { size: 4.2 }) + P.word('PULSE 2', 1128, 397, { size: 4.2 }) + P.word('BANK', 822, 98, { size: 4.6 }) + [1, 2, 3, 4, 5, 6].map((n, i) => P.word(String(n), 866 + 34 * i, 98, { size: 4.6 })).join(''),
  wheels: [{ k: 'bend', x: 54, y: 606, back: true, name: 'pitch wheel', cap: STRAW }], keys: { x: 92, y: 552, low: 24, high: 101, white: '#e6d9a0', black: '#5c7a3a' },
  programs: { x: X + 4, first: 866, by: 34, y: 68, per: 6, cap: STRAW, list: 'cricket cricket-rasp cricket-meadow cricket-march cricket-flat cricket-dusk cricket-bottle cricket-swarm cricket-reed cricket-static cricket-hop cricket-lullaby'.split(' ') } });
})(typeof window !== 'undefined' ? window : globalThis);
