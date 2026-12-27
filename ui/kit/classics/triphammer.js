// TRIPHAMMER's panel (ui/kit/classic-panel.js, ui/kit/scene.js; docs/CLONES.md): the water wheel of a forge. Its axle has eight cams,
// and a cam that stands out further lifts the hammer higher; one filed flat lets it miss. Beside it the eight bars it falls
// on, as high as they sound. What the hammer strikes is on the anvil: two oscillators and the noise.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, W = 1220, H = 676, IRON = '#3b3f45', FIRE = '#e8622c', PALE = '#e9e2d4', DARK = '#1b1d21', STEEL = '#aeb6bd', WATER = '#4d86a0', WOOD = '#7a5a3c', BOX = [22, 70, 824, 340];
const CX = 172, CY = 172, HUB = 74, REACH = 62, ang = i => (i - 0) / 8 * 2 * Math.PI, out = (r, a) => [CX + r * Math.sin(a), CY - r * Math.cos(a)], BX = i => 386 + 56 * i, MID = 216, bar = v => MID - 3 * v, used = V => 1 + Math.round(V.raw('cams'));
const NOTE = Array.from({ length: 49 }, (_, i) => (i > 24 ? '+' : '') + (i - 24) + ' semitones');
const scene = S.make({ box: BOX, eyes: ['cam', 'blow'],
  art: V => { const n = used(V); return `<rect width="${BOX[2]}" height="${BOX[3]}" fill="${DARK}"/><path d="M0,322H346V340H0z" fill="${WATER}"/>${Array.from({ length: 16 }, (_, i) => { const [a, b] = out(136, i / 16 * 2 * Math.PI), [c, d] = out(150, (i + 0.5) / 16 * 2 * Math.PI); return `<path d="M${f(a)},${f(b)}L${f(c)},${f(d)}" stroke="${WOOD}" stroke-width="7"/>`; }).join('')}<circle cx="${CX}" cy="${CY}" r="140" fill="none" stroke="${WOOD}" stroke-width="5"/><circle cx="${CX}" cy="${CY}" r="${HUB}" fill="${IRON}" stroke="${STEEL}" stroke-width="2"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const v = V.raw('force' + (i + 1)), a = ang(i), r = HUB + 4 + REACH * v, [x0, y0] = out(HUB, a - 0.26), [x1, y1] = out(r, a - 0.09), [x2, y2] = out(r, a + 0.09), [x3, y3] = out(HUB, a + 0.26), [tx, ty] = out(HUB - 16, a), on = i < n; return `<path d="M${f(x0)},${f(y0)}L${f(x1)},${f(y1)}L${f(x2)},${f(y2)}L${f(x3)},${f(y3)}z" fill="${on ? STEEL : '#50555c'}" stroke="${DARK}" stroke-width="1.6"/>${S.word(String(i + 1), tx, ty + 3, on ? PALE : '#777d85', 7)}`; }).join('')}
    <path d="M360,300H830V340H360z" fill="${IRON}"/><path d="M364,${MID}H826" stroke="#fff" stroke-opacity="0.16"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const y = bar(V.raw('pitch' + (i + 1))), on = i < n; return `<rect x="${BX(i) - 19}" y="${f(y)}" width="38" height="${f(306 - y)}" fill="${on ? '#8b4a2f' : '#3a3d42'}"/>${S.word(String(i + 1), BX(i), 324, on ? PALE : '#777d85', 6.4)}`; }).join('')}`; },
  live: (V, [cam, blow]) => { if (cam == null || blow == null || blow < 1e-3) return ''; const i = Math.round(cam), v = Math.sqrt(clamp(blow)), a = ang(i), [x, y] = out(HUB + 4 + REACH * V.raw('force' + (i + 1)), a), top = bar(V.raw('pitch' + (i + 1))), hy = top - 26 - 74 * (1 - v);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="20" fill="${FIRE}" opacity="${f(v)}"/><rect x="${BX(i) - 19}" y="${f(top)}" width="38" height="${f(306 - top)}" fill="${FIRE}" opacity="${f(v)}"/><path d="M${BX(i) - 24},${f(hy)}h48v26h-48z" fill="${STEEL}" stroke="${DARK}" stroke-width="2"/><path d="M${BX(i)},${f(hy)}V4" stroke="${WOOD}" stroke-width="9"/>`; },
  grips: [...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ id: 'cam' + i, say: 'Cam ' + (i + 1), y: 'force' + (i + 1), hit: 22, at: V => out(HUB + 4 + REACH * V.raw('force' + (i + 1)), ang(i)), art: () => `<circle r="9" fill="${FIRE}" stroke="${DARK}" stroke-width="2"/>`, to: (px, py) => ({ ['force' + (i + 1)]: ((px - CX) * Math.sin(ang(i)) - (py - CY) * Math.cos(ang(i)) - HUB - 4) / REACH }), press: V => ({ ['force' + (i + 1)]: V.raw('force' + (i + 1)) > 0.02 ? 0 : 0.8 }) })),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ id: 'bar' + i, say: 'Bar ' + (i + 1), y: 'pitch' + (i + 1), step: { ['pitch' + (i + 1)]: 1 }, words: { ['pitch' + (i + 1)]: NOTE }, hit: [26, 18], at: V => [BX(i), bar(V.raw('pitch' + (i + 1)))], art: V => `<rect x="-23" y="-9" width="46" height="18" rx="4" fill="${PALE}" stroke="${DARK}" stroke-width="2"/>${S.word((V.raw('pitch' + (i + 1)) > 0 ? '+' : '') + Math.round(V.raw('pitch' + (i + 1))), 0, 3, DARK, 6.6, { track: 0.04 })}`, to: (px, py) => ({ ['pitch' + (i + 1)]: ((MID - py) / 3 + 24) / 48 }) })),
    ] });
const one = S.knob(DARK, PALE), T10 = [[0, '0'], [1, '10']], PM = [[0, '-'], [0.5, '0'], [1, '+']], X = 872;
const rows = [
  ['LADDER', X, 126, [['cutoff', 'CUTOFF', { r: 28, w: 94 }], ['resonance', 'PEAK', { r: 22, nums: T10 }], ['noise_mod', 'SHAKEN'], ['keys', 'KEYS']], 82],
  ['ITS BLOW', X, 254, [['filter_decay', 'DECAY', { r: 20 }], ['filter_env', 'HOW FAR', { r: 20, nums: PM }], ['force_mod', 'BY FORCE', { r: 20 }]], 82],
  ['LOUDNESS', X, 376, [['decay', 'DECAY', { r: 22, w: 80 }], ['volume', 'VOLUME', { r: 22, w: 80, nums: T10 }]], 82],
  ['ONE', 22, 434, [['freq1', 'TUNE', { nums: PM }], ['vol1', 'LEVEL', { nums: T10 }], ['env1', 'PITCH BLOW', { nums: PM }]], 72],
  ['TWO', 318, 434, [['freq2', 'TUNE', { nums: PM }], ['vol2', 'LEVEL', { nums: T10 }], ['env2', 'PITCH BLOW', { nums: PM }], ['fm', 'BENT']], 70],
  ['BOTH', 676, 434, [['pitch_decay', 'DECAY'], ['noise', 'NOISE']], 76],
  ['WHEEL', X, 498, [['clock', 'BEAT', { names: ['1/4', '1/8', '1/12', '1/16', '1/32'] }], ['cams', 'CAMS', { names: ['1', '2', '3', '4', '5', '6', '7', '8'] }], ['tune', 'TUNE', { nums: PM }]], 82],
];
root.S88Classics.define('triphammer', { face: 'geo', w: W, h: H, ink: DARK, eyes: ['cam', 'blow'], tick: scene.tick,
  controls: [...S.groups(rows, one), ...[['wave1', 272, 488, 'SQUARE'], ['wave2', 616, 488, 'SQUARE'], ['lock', 838, 580, 'SYNC'], ['high', X + 290, 306, 'HIGH'], ['slowly', X + 200, 430, 'SLOWLY'], ['run', X + 290, 552, 'TURN']].map(([k, x, y, label]) => ({ k, x, y, as: 'paddle', cap: k === 'run' ? WATER : FIRE, label }))],
  body: (P, face) => P.plate(0, 0, W, H, STEEL, 'brushed', 6, 'cl-body') + P.plate(...BOX, DARK, 'satin', 4, 'cl-inset') + scene.still(face) + P.plate(22, 534, 770, 132, IRON, 'satin', 8, 'cl-inset'),
  print: P => P.word('TRIPHAMMER', 26, 46, { size: 17, track: 0.36, wide: 1.08, pen: 2.1, anchor: 'start' }) + S.titles(P, rows) + P.word('BANK', 944, 98, { size: 4.6 }) + [1, 2, 3, 4, 5, 6].map((n, i) => P.word(String(n), 988 + 34 * i, 98, { size: 4.6 })).join(''),
  wheels: [{ k: 'bend', x: 54, y: 598, back: true, name: 'pitch wheel', cap: PALE }], keys: { x: 92, y: 541, low: 36, high: 88, white: '#e9e2d4', black: '#e8622c' },
  programs: { x: X + 4, first: 988, by: 34, y: 68, per: 6, cap: DARK, list: 'triphammer triphammer-anvil triphammer-nails triphammer-boiler triphammer-gong triphammer-spark triphammer-mill triphammer-drip triphammer-rail triphammer-coal triphammer-ghost triphammer-chain'.split(' ') } });
})(typeof window !== 'undefined' ? window : globalThis);
