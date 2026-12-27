// TRIPHAMMER's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): the water wheel of a forge. Its axle has eight cams,
// and a cam that stands out further lifts the hammer higher; one filed flat lets it miss. Beside it (on a phone under it) the
// eight bars it falls on, as high as they sound. What the hammer strikes is on the anvil: two oscillators and the noise.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, IRON = '#3b3f45', FIRE = '#e8622c', PALE = '#e9e2d4', DARK = '#1b1d21', STEEL = '#aeb6bd', WATER = '#4c6b5c', WOOD = '#8a6643', EIGHT = [0, 1, 2, 3, 4, 5, 6, 7], ang = i => i / 8 * 2 * Math.PI, used = V => 1 + Math.round(V.raw('cams'));
const NOTE = Array.from({ length: 49 }, (_, i) => (i > 24 ? '+' : '') + (i - 24) + ' semitones');
/** the wheel's middle, its HUB, how far a cam can stand out and the RIM; and the bars: their first and the next, their MIDdle note, px a semitone, and the anvil's top */
const desk = { CX: 176, CY: 186, HUB: 78, REACH: 64, RIM: 154, X: 388, BY: 55, MID: 214, SEMI: 5.2, FOOT: 346 }, phone = { CX: 190, CY: 132, HUB: 56, REACH: 42, RIM: 116, X: 32.5, BY: 45, MID: 382, SEMI: 2.6, FOOT: 474 };
function scene(G) {
  const [, , w, h] = G.box, D = G.phone ? phone : desk, { CX, CY, HUB, REACH, RIM, MID, SEMI, FOOT } = D, out = (r, a) => [CX + r * Math.sin(a), CY - r * Math.cos(a)], BX = i => D.X + D.BY * i, bar = v => MID - SEMI * v, half = D.BY / 2 - 5;
  const box = (i, y, more) => `<rect x="${f(BX(i) - half)}" y="${f(y)}" width="${f(2 * half)}" height="${f(FOOT - y)}" ${more}/>`, x0 = G.phone ? 0 : D.X - 36;
  return S.make({ box: G.box, least: G.Z.finger / 2, eyes: ['cam', 'blow'],
    art: V => { const n = used(V); return `<rect width="${w}" height="${h}" fill="${DARK}"/><path d="M0,${CY + RIM - 8}H${G.phone ? w : x0 - 14}V${G.phone ? CY + RIM + 14 : h}H0z" fill="${WATER}"/><path d="M0,${CY + RIM + 4}${'q10,-7 20,0t20,0'.repeat(Math.ceil((G.phone ? w : x0) / 40))}" fill="none" stroke="#b9cfbd" stroke-width="2"/>${Array.from({ length: 16 }, (_, i) => { const [a, b] = out(RIM - 4, i / 16 * 2 * Math.PI), [c, d] = out(RIM + 10, (i + 0.5) / 16 * 2 * Math.PI); return `<path d="M${f(a)},${f(b)}L${f(c)},${f(d)}" stroke="${WOOD}" stroke-width="7"/>`; }).join('')}<circle cx="${CX}" cy="${CY}" r="${RIM}" fill="none" stroke="${WOOD}" stroke-width="5"/><circle cx="${CX}" cy="${CY}" r="${HUB}" fill="${IRON}" stroke="${STEEL}" stroke-width="2"/>
      ${EIGHT.map(i => { const v = V.raw('force' + (i + 1)), a = ang(i), r = HUB + 4 + REACH * v, [ax, ay] = out(HUB, a - 0.26), [bx, by] = out(r, a - 0.09), [cx, cy] = out(r, a + 0.09), [dx, dy] = out(HUB, a + 0.26), [tx, ty] = out(HUB - 19, a), on = i < n; return `<path d="M${f(ax)},${f(ay)}L${f(bx)},${f(by)}L${f(cx)},${f(cy)}L${f(dx)},${f(dy)}z" fill="${on ? STEEL : '#50555c'}" stroke="${DARK}" stroke-width="1.6"/>${S.word(String(i + 1), tx, ty + 5, on ? PALE : '#9aa0a8', 10)}`; }).join('')}
      <path d="M${x0},${FOOT - 6}H${w}V${h}H${x0}z" fill="${IRON}"/><path d="M${x0},${MID}H${w}" stroke="#fff" stroke-opacity="0.22" stroke-width="1.6"/>${EIGHT.map(i => { const on = i < n; return box(i, bar(V.raw('pitch' + (i + 1))), `fill="${on ? '#a4552f' : '#3a3d42'}"`) + S.word(String(i + 1), BX(i), FOOT + 23, on ? PALE : '#9aa0a8', 10); }).join('')}`; },
    live: (V, [cam, blow]) => { if (cam == null || blow == null || blow < 1e-3) return ''; const i = Math.round(cam), v = Math.sqrt(clamp(blow)), [x, y] = out(HUB + 4 + REACH * V.raw('force' + (i + 1)), ang(i)), top = bar(V.raw('pitch' + (i + 1))), start = G.phone ? CY + RIM + 14 : 4, hy = top - 22 - Math.min(G.phone ? 46 : 74, top - 26 - start) * (1 - v); // (it falls from under the trough, however high the bar)
      return `<circle cx="${f(x)}" cy="${f(y)}" r="21" fill="${FIRE}" opacity="${f(v)}"/>${box(i, top, `fill="${FIRE}" opacity="${f(v)}"`)}<path d="M${f(BX(i))},${f(Math.max(start, hy))}V${start}" stroke="${WOOD}" stroke-width="9"/><path d="M${f(BX(i) - half - 3)},${f(hy)}h${f(2 * half + 6)}v20h${f(-2 * half - 6)}z" fill="${STEEL}" stroke="${DARK}" stroke-width="2"/>`; },
    grips: [...EIGHT.map(i => ({ id: 'cam' + i, say: 'Cam ' + (i + 1), y: 'force' + (i + 1), hit: 22, at: V => out(HUB + 4 + REACH * V.raw('force' + (i + 1)), ang(i)), art: () => `${S.bead('', 12)}<g transform="rotate(${45 * i})">${S.mark('v')}</g>`, to: (px, py) => ({ ['force' + (i + 1)]: ((px - CX) * Math.sin(ang(i)) - (py - CY) * Math.cos(ang(i)) - HUB - 4) / REACH }), press: V => ({ ['force' + (i + 1)]: V.raw('force' + (i + 1)) > 0.02 ? 0 : 0.8 }) })),
      ...EIGHT.map(i => ({ id: 'bar' + i, say: 'Bar ' + (i + 1), y: 'pitch' + (i + 1), step: { ['pitch' + (i + 1)]: 1 }, words: { ['pitch' + (i + 1)]: NOTE }, hit: [22, 22], at: V => [BX(i), bar(V.raw('pitch' + (i + 1)))], art: V => S.tab(D.BY - 3, 23, (V.raw('pitch' + (i + 1)) > 0 ? '+' : '') + Math.round(V.raw('pitch' + (i + 1)))), to: (px, py) => ({ ['pitch' + (i + 1)]: ((MID - py) / SEMI + 24) / 48 }) }))] });
}
const KEY = { as: 'key' };
root.S88ClassicLay.define('triphammer', { name: 'TRIPHAMMER', face: 'geo', ink: DARK, knob: DARK, point: PALE, wheel: PALE, key: '#f3efe6', lit: '#ff9a4d', scene, eyes: ['cam', 'blow'],
  list: 'triphammer triphammer-anvil triphammer-nails triphammer-boiler triphammer-gong triphammer-spark triphammer-mill triphammer-drip triphammer-rail triphammer-coal triphammer-ghost triphammer-chain'.split(' '),
  groups: {
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 20, R: 24 }], ['resonance', 'PEAK', { r: 18, R: 24 }], ['noise_mod', 'SHAKEN'], ['keys', 'KEYS']]],
    blow: ['ITS BLOW', [['filter_decay', 'DECAY'], ['filter_env', 'HOW FAR'], ['force_mod', 'BY FORCE'], ['high', 'HIGH', KEY]]],
    loud: ['LOUDNESS', [['decay', 'DECAY', { r: 18 }], ['slowly', 'SLOWLY', KEY], ['volume', 'VOLUME', { r: 18 }]]],
    one: ['ONE', [['freq1', 'TUNE'], ['vol1', 'LEVEL'], ['env1', 'PITCH BLOW'], ['wave1', 'SQUARE', KEY]]],
    two: ['TWO', [['freq2', 'TUNE'], ['vol2', 'LEVEL'], ['env2', 'PITCH BLOW'], ['fm', 'BENT'], ['wave2', 'SQUARE', KEY], ['lock', 'SYNC', KEY]]],
    both: ['BOTH', [['pitch_decay', 'DECAY'], ['noise', 'NOISE']]],
    turn: ['WHEEL', [['run', 'TURN', { as: 'key', lit: '#a9c77a' }], ['clock', 'BEAT', { names: ['1/4', '1/8', '1/12', '1/16', '1/32'] }], ['cams', 'CAMS', { names: ['1', '2', '3', '4', '5', '6', '7', '8'] }], ['tune', 'TUNE']]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 810, 390], areas: [[850, 52, 310, 390, ['turn', 'ladder', 'blow', 'loud']], [20, 456, 1140, 122, ['wheel one two both']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#e9e2d4', black: '#e8622c' } },
  phone: { h: 508, order: ['turn', 'ladder', 'blow', 'loud', 'one', 'two', 'both wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, STEEL, 'brushed', 6, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, IRON, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
