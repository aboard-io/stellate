// CRICKET's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): a cricket sings by drawing a scraper over a file of teeth. Here
// are five files, each with half as many teeth as the one over it, which is all a divider is; and two scrapers. A scraper
// is lifted from file to file for its octave and drawn along for how hard it presses. The battery is what it all runs on.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, LEAF = '#c9d3a6', BARK = '#33301f', NIGHT = '#1e2a22', RUST = '#e0713f', MOSS = '#5c7a3a', STRAW = '#e6d9a0', GLOW = '#d8ff7a', FEET = ['32', '16', '8', '4', '2'], MINE = [RUST, STRAW];
/** L to R the files, LOW the lowest and BY to the next; the battery's middle and half its width; ARM how far over its file a scraper's handle is */
const desk = { L: 66, R: 590, LOW: 346, BY: 66, CELL: 662, HALF: 34, ARM: 54 }, phone = { L: 46, R: 302, LOW: 424, BY: 85, CELL: 344, HALF: 26, ARM: 56 };
function scene(G) {
  const [, , w, h] = G.box, D = G.phone ? phone : desk, { L, R, CELL, HALF, ARM } = D, top = 46, foot = h - 44, tall = foot - top - 12, ROW = v => D.LOW - D.BY * v, ALONG = v => L + 26 + (R - L - 52) * v, level = v => foot - 6 - tall * (0.05 + 0.92 * v);
  const file = i => { const n = 4 * 2 ** i, y = ROW(i), one = (R - L) / n; let d = `M${L},${f(y + 15)}`; for (let k = 0; k < n; ++k) d += `L${f(L + one * k)},${f(y - 11)}L${f(L + one * (k + 1))},${f(y + 10)}`; return `<path d="${d}V${f(y + 15)}z" fill="${MOSS}" stroke="${BARK}" stroke-width="1.2"/>`; };
  return S.make({ box: G.box, least: G.Z.finger / 2, eyes: ['env1', 'env2', 'lfo'],
    art: () => `<rect width="${w}" height="${h}" fill="${NIGHT}"/>${[0, 1, 2, 3, 4].map(i => file(i) + S.word(FEET[i], L - 10, ROW(i) + 6, STRAW, 10, { anchor: 'end', track: 0.04 })).join('')}
      <rect x="${CELL - 14}" y="${top - 9}" width="28" height="9" rx="2" fill="#b9bfae"/><rect x="${CELL - HALF}" y="${top}" width="${2 * HALF}" height="${foot - top}" rx="6" fill="#11160f" stroke="#b9bfae" stroke-width="3"/>${S.word('BATTERY', CELL, h - 14, STRAW, 9, { track: 0.03 })}`,
    live: (V, [, e]) => { const b = V.raw('battery'), y = level(b), on = e == null ? 0 : clamp(e); return `<rect x="${CELL - HALF + 6}" y="${f(y)}" width="${2 * HALF - 12}" height="${f(foot - 6 - y)}" rx="3" fill="${b < 0.25 ? RUST : GLOW}" opacity="${f(0.5 + 0.5 * on)}"/>` + [['foot1', 'vol1'], ['foot2', 'vol2']].map(([p, v], i) => (on > 0.02 ? `<path d="M${L},${f(ROW(Math.round(V.raw(p))) + 15)}H${f(ALONG(V.raw(v)))}" stroke="${MINE[i]}" stroke-width="5" stroke-linecap="round" opacity="${f(on)}"/>` : '')).join(''); },
    // (the two lean away from each other, and one steps aside where they would still meet)
    apart: { of: ['s1', 's2'], by: 46 },
    grips: [...[1, 2].map(n => { const lean = n === 1 ? 23 : -23; return { id: 's' + n, say: 'Oscillator ' + n + ': its file, and how hard', x: 'vol' + n, y: 'foot' + n, step: { ['foot' + n]: 1 }, words: { ['foot' + n]: FEET.map(t => t + ' feet') }, hit: [22, 26], at: V => [ALONG(V.raw('vol' + n)) + lean, ROW(Math.round(V.raw('foot' + n))) - ARM],
      art: (V, by = 0) => { const foot = -lean - by; return `<path d="M0,0Q${f(foot * 0.9)},8 ${f(foot)},${ARM - 28}" fill="none" stroke="${MINE[n - 1]}" stroke-width="6" stroke-linecap="round"/><path d="M${f(foot)},${ARM - 9}l-10,-19q10,-8 20,0z" fill="${MINE[n - 1]}" stroke="${BARK}" stroke-width="1.6"/>${S.bead(n, 14)}`; }, to: (px, py) => ({ ['vol' + n]: clamp((px - lean - L - 26) / (R - L - 52)), ['foot' + n]: clamp((D.LOW - py - ARM) / D.BY / 4) }) }; }),
    { id: 'battery', say: 'Battery', y: 'battery', hit: [HALF, 22], at: V => [CELL, level(V.raw('battery'))], art: () => S.tab(2 * HALF + 4, 22, 'v'), to: (px, py) => ({ battery: ((foot - 6 - py) / tall - 0.05) / 0.92 }) }] });
}
const AGAIN = { as: 'key', cap: STRAW, lit: RUST };
root.S88ClassicLay.define('cricket', { name: 'CRICKET', face: 'geo', ink: BARK, knob: BARK, point: STRAW, wheel: STRAW, key: '#f1e9c4', lit: RUST, scene, eyes: ['env1', 'env2', 'lfo'],
  list: 'cricket cricket-rasp cricket-meadow cricket-march cricket-flat cricket-dusk cricket-bottle cricket-swarm cricket-reed cricket-static cricket-hop cricket-lullaby'.split(' '),
  groups: {
    filter: ['FILTER', [['cutoff', 'CUTOFF', { r: 24, R: 24 }], ['peak', 'PEAK', { r: 20, R: 24 }], ['env', 'ENVELOPE', { r: 18, R: 24 }], ['lfo', 'SLOW'], ['keys', 'KEYS']]],
    mode: ['', [['mode', '', { as: 'pick', words: ['LOW', 'BAND', 'HIGH', 'BOTH'], tips: ['What is under the cutoff', 'What is about it', 'What is over it', 'Low and high, and not the middle'], each: 78, lit: GLOW }]]],
    counters: ['COUNTERS', [['width', 'WIDTH 1'], ['freq2', 'TUNE 2'], ['noise', 'NOISE'], ['external', 'EXT']]],
    waves: ['', [['wave1', 'PULSE 1', AGAIN], ['wave2', 'PULSE 2', AGAIN]]],
    env1: ['ENVELOPE 1', [['attack1', 'ATTACK'], ['decay1', 'DECAY'], ['sustain1', 'SUSTAIN'], ['again1', 'AGAIN', AGAIN]]],
    env2: ['ENVELOPE 2', [['attack2', 'ATTACK'], ['decay2', 'DECAY'], ['sustain2', 'SUSTAIN'], ['release2', 'RELEASE'], ['again2', 'AGAIN', AGAIN]]],
    slow: ['SLOW', [['rate', 'RATE'], ['lfo_wave', 'WAVE', { names: ['SINE', 'SAW', 'RAMP', 'SQUARE', 'NOISE', 'DICE'] }], ['pitch_lfo', 'PITCH']]],
    play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 18 }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 740, 390], areas: [[782, 52, 378, 390, ['filter', 'mode', 'counters', 'waves']], [20, 456, 1140, 122, ['wheel env1 env2 slow play']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#e6d9a0', black: '#5c7a3a' } },
  phone: { h: 480, order: ['filter mode', 'counters waves', 'env1', 'env2', 'slow', 'play wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, LEAF, 'satin', 5, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, BARK, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
