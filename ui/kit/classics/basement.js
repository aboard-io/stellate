// BASEMENT's panel (ui/kit/classic-panel.js, ui/kit/scene.js; docs/CLONES.md): one oscillator is a house, cut open. The noise is wind
// under the roof, the saw and the pulse live on the floors, and the sub is in the cellar, an octave down, or two flights
// down. A blind is pulled up to let a sound out, and a window is as bright as its sound is loud now.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, W = 1180, H = 800, WALL = '#d9d2c3', BRICK = '#a5583c', INK = '#2b2620', NIGHT = '#27354a', EARTH = '#4d3b2c', LIT = '#ffcf6b', BLIND = '#2f7f86', BOX = [22, 70, 560, 420], X0 = 150, X1 = 470;
const FLOORS = [['noise', 62, 58], ['saw', 126, 66], ['pulse', 198, 66]], CELLAR = 276, deep = V => (Math.round(V.raw('sub_shape')) ? 66 : 0), WIN = [X0 + 24, X1 - 58];
/** two turns of a wave across a window: a list of [phase, height], and how many turns fit */
const waveOf = (pts, turns, y, h) => { const w = WIN[1] - WIN[0]; let d = ''; for (let t = 0; t < turns; ++t) for (const [p, v] of pts) d += (d ? 'L' : 'M') + f(WIN[0] + w * (t + p) / turns) + ',' + f(y + h / 2 - v * h * 0.32); return d; };
const shapes = V => { const d = 0.5 - 0.45 * V.raw('width'), s = Math.round(V.raw('sub_shape')); return { noise: [Array.from({ length: 40 }, (_, i) => [i / 40, Math.sin(i * 12.9898 + i * i * 3.1) * 0.9]), 1], saw: [[[0, -1], [1, 1], [1, -1]], 8], pulse: [[[0, -1], [0, 1], [d, 1], [d, -1], [1, -1]], 8], sub: [s === 2 ? [[0, -1], [0, 1], [0.25, 1], [0.25, -1], [1, -1]] : [[0, -1], [0, 1], [0.5, 1], [0.5, -1], [1, -1]], s ? 2 : 4] }; };
const rooms = V => [...FLOORS, ['sub', CELLAR + 14 + deep(V), 66]];
/** the rooms, each as bright as LOUD says */
const windows = (V, loud) => rooms(V).map(([k, y, h]) => { const v = V.raw(k), open = (h - 18) * v; return `<rect x="${WIN[0]}" y="${f(y + 9 + (h - 18) - open)}" width="${WIN[1] - WIN[0]}" height="${f(open)}" fill="${LIT}" opacity="${f(0.16 + 0.84 * loud)}"/>`; }).join('');
const scene = S.make({ box: BOX, eyes: ['env', 'lfo'],
  art: V => { const d = deep(V), sh = shapes(V); return `<rect width="${BOX[2]}" height="${CELLAR}" fill="${NIGHT}"/><rect y="${CELLAR}" width="${BOX[2]}" height="${BOX[3] - CELLAR}" fill="${EARTH}"/><path d="M0,${CELLAR}H${BOX[2]}" stroke="#6f8a4c" stroke-width="6"/>
    <path d="M${X0 - 20},62L${(X0 + X1) / 2},8L${X1 + 20},62z" fill="${INK}"/><rect x="${X0}" y="62" width="${X1 - X0}" height="${CELLAR - 62}" fill="${BRICK}"/><rect x="${X0}" y="${CELLAR}" width="${X1 - X0}" height="${90 + d}" fill="#7a7468"/>${d ? `<path d="M${X0},${CELLAR + d + 8}H${X1}" stroke="${INK}" stroke-width="3"/><path d="M${X0 + 30},${CELLAR + 4}${Array.from({ length: 7 }, () => 'h12v9').join('')}" fill="none" stroke="${WALL}" stroke-width="2.4"/>` : ''}
    ${[124, 196].map(y => `<path d="M${X0},${y}H${X1}" stroke="${INK}" stroke-width="3"/>`).join('')}${rooms(V).map(([k, y, h]) => `<rect x="${WIN[0]}" y="${y + 9}" width="${WIN[1] - WIN[0]}" height="${h - 18}" fill="#141a24"/>`).join('')}`; },
  live: (V, [e]) => windows(V, e == null ? 0.45 : clamp(e)),
  over: V => { const sh = shapes(V); return rooms(V).map(([k, y, h]) => { const v = V.raw(k), shut = (h - 18) * (1 - v); return `<path d="${waveOf(...sh[k], y, h)}" fill="none" stroke="${v > 0.02 ? INK : '#7c8798'}" stroke-width="2.2" stroke-linejoin="round" clip-path="none"/><rect x="${WIN[0]}" y="${y + 9}" width="${WIN[1] - WIN[0]}" height="${f(shut)}" fill="${BLIND}" fill-opacity="0.86"/><path d="${Array.from({ length: Math.floor(shut / 7) }, (_, i) => `M${WIN[0]},${f(y + 15 + 7 * i)}H${WIN[1]}`).join('')}" stroke="#000" stroke-opacity="0.25"/>`; }).join('')
    + [['WIND', 96], ['SAW', 164], ['PULSE', 236], [Math.round(V.raw('sub_shape')) ? '2 DOWN' : '1 DOWN', CELLAR + 52 + deep(V)]].map(([t, y]) => S.word(t, 74, y, '#f4ead4', 7)).join(''); },
  grips: [...['noise', 'saw', 'pulse', 'sub'].map(k => ({ id: k, say: { noise: 'Noise', saw: 'Saw', pulse: 'Pulse', sub: 'Sub' }[k], y: k, hit: [24, 16], at: V => { const [, y, h] = rooms(V).find(q => q[0] === k); return [X1 - 32, y + 9 + (h - 18) * (1 - V.raw(k))]; },
    art: () => `<rect x="-17" y="-8" width="34" height="16" rx="8" fill="${WALL}" stroke="${INK}" stroke-width="2"/><path d="M-8,0H8" stroke="${INK}" stroke-width="2"/>`, to: (px, py, V) => { const [, y, h] = rooms(V).find(q => q[0] === k); return { [k]: 1 - (py - y - 9) / (h - 18) }; } })),
  { id: 'width', say: 'Pulse width', x: 'width', hit: [20, 26], at: V => [WIN[0] + (WIN[1] - WIN[0]) / 8 * (0.5 - 0.45 * V.raw('width')), 231], art: () => `<path d="M0,-20V20" stroke="#e8553a" stroke-width="4" stroke-linecap="round"/><circle r="6" fill="#e8553a" stroke="${INK}"/>`, to: px => ({ width: (0.5 - (px - WIN[0]) / ((WIN[1] - WIN[0]) / 8)) / 0.45 }) },
  { id: 'down', say: 'How far down the sub is', y: 'sub_shape', step: { sub_shape: 1 }, words: { sub_shape: ['an octave', 'two octaves', 'two octaves, narrow'] }, hit: [30, 24], at: V => [X1 + 44, CELLAR + 46 + deep(V)], art: V => `<rect x="-26" y="-16" width="52" height="32" rx="4" fill="${WALL}" stroke="${INK}" stroke-width="2"/><path d="${Math.round(V.raw('sub_shape')) === 2 ? 'M-16,8V-7H-8V8H16' : 'M-16,8V-7H0V8H16V-7'}" fill="none" stroke="${INK}" stroke-width="2.4"/>`, to: (px, py) => ({ sub_shape: clamp((py - CELLAR - 30) / 90) }), press: V => ({ sub_shape: ((Math.round(V.raw('sub_shape')) + 1) % 3) / 2 }) }] });
const one = S.knob(INK, WALL), T10 = [[0, '0'], [1, '10']], X = 606;
const rows = [
  ['FILTER', X, 126, [['cutoff', 'CUTOFF', { r: 30, w: 96 }], ['resonance', 'PEAK', { r: 22, nums: T10 }], ['env', 'ENVELOPE', { r: 22 }], ['lfo', 'SLOW', { r: 18 }], ['keys', 'KEYS', { r: 18 }]], 108],
  ['ENVELOPE', X, 256, [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['start', 'STARTS', { names: ['KEY', '1ST', 'SLOW'] }]], 74],
  ['OSCILLATOR', X, 376, [['range', 'FEET', { names: ['16', '8', '4', '2'] }], ['width_by', 'WIDTH BY', { names: ['HAND', 'SLOW', 'ENV'] }], ['tune', 'TUNE'], ['glide', 'GLIDE']], 74],
  ['SLOW', X + 316, 376, [['rate', 'RATE'], ['lfo_wave', 'WAVE', { names: ['TRI', 'SQR', 'DICE', 'NOI'] }], ['pitch_lfo', 'PITCH']], 76],
];
root.S88Classics.define('basement', { face: 'geo', w: W, h: H, ink: INK, laneInk: 'rgba(240, 232, 216, 0.92)', eyes: ['env', 'lfo'], tick: scene.tick, bands: [[22, 506, 1136, 280, 'rgba(240, 232, 216, 0.92)']],
  controls: [...S.groups(rows, one), { k: 'amp_gate', x: 1106, y: 296, as: 'paddle', cap: BLIND, label: 'GATE' }, one('volume', 52, 560, 'VOLUME', { r: 20, cap: WALL, point: INK }), one('external', 52, 636, 'EXT', { cap: WALL, point: INK })],
  body: (P, face) => P.plate(0, 0, W, H, WALL, 'satin', 2, 'cl-body') + P.plate(...BOX, NIGHT, 'satin', 3, 'cl-inset') + P.plate(22, 506, 1136, 280, INK, 'satin', 5, 'cl-inset') + scene.still(face),
  print: P => P.word('BASEMENT', 26, 46, { size: 17, track: 0.36, wide: 1.08, pen: 2.1, anchor: 'start' }) + S.titles(P, rows) + P.word('BANK', 682, 88, { size: 4.6 }) + [1, 2, 3, 4, 5, 6].map((n, i) => P.word(String(n), 750 + 34 * i, 88, { size: 4.6 })).join(''),
  wheels: [{ k: 'bend', x: 52, y: 722, back: true, name: 'pitch wheel', cap: WALL }],
  programs: { x: X + 4, first: 750, by: 34, y: 60, per: 6, cap: WALL, list: 'basement basement-stairs basement-damp basement-boiler basement-attic basement-lift basement-fuse basement-pipes basement-lodger basement-rain basement-stilts basement-party'.split(' ') },
  line: { x: 156, y: 520, low: 24, octaves: 4, col: 61, h: 126, caps: { note: '#d9d2c3', accent: '#e8553a', on: '#ffcf6b', off: '#5a544a', rest: '#6a645a' } } });
})(typeof window !== 'undefined' ? window : globalThis);
