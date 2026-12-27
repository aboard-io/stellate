// BASEMENT's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): one oscillator is a house, cut open. The noise is wind
// under the roof, the saw and the pulse live on the floors, and the sub is in the cellar, an octave down, or two flights
// down. A blind is pulled up to let a sound out, and a window is as bright as its sound is loud now.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, WALL = '#d9d2c3', BRICK = '#a5583c', INK = '#2b2620', NIGHT = '#3b3042', EARTH = '#4d3b2c', LIT = '#ffcf6b', BLIND = '#7c8a63', PALE = 'rgba(240, 232, 216, 0.94)', DOWN = ['1 DOWN', '2 DOWN', '2, THIN'];
/** X the house's walls, ROOF its foot, H a floor's height, DEEP how much lower two flights are; TURNS of the pulse across its window; GRIP: the two places a blind's handle is, by turns */
const desk = { X: [124, 446], ROOF: 42, H: 52, DEEP: 32, TURNS: 4, GRIP: [38, 92], KEY: 58 }, phone = { X: [84, 364], ROOF: 48, H: 84, DEEP: 54, TURNS: 3, GRIP: [38, 92], KEY: 42 };
function scene(G) {
  const [, , w, h] = G.box, D = G.phone ? phone : desk, [X0, X1] = D.X, H = D.H, GROUND = D.ROOF + 3 * H, WIN = [X0 + 14, X1 - 14], ww = WIN[1] - WIN[0], deep = V => (Math.round(V.raw('sub_shape')) ? D.DEEP : 0), pane = H - 14;
  const rooms = V => [['noise', D.ROOF], ['saw', D.ROOF + H], ['pulse', D.ROOF + 2 * H], ['sub', GROUND + 6 + deep(V)]].map(([k, y]) => [k, y + 7]), roomOf = (V, k) => rooms(V).find(q => q[0] === k)[1];
  /** turns of a wave across a window: a list of [phase, height], and how many turns fit */
  const waveOf = (pts, turns, y) => { let d = ''; for (let t = 0; t < turns; ++t) for (const [p, v] of pts) d += (d ? 'L' : 'M') + f(WIN[0] + ww * (t + p) / turns) + ',' + f(y + pane / 2 - v * pane * 0.38); return d; };
  const shapes = V => { const d = 0.5 - 0.45 * V.raw('width'), s = Math.round(V.raw('sub_shape')); return { noise: [Array.from({ length: 40 }, (_, i) => [i / 40, Math.sin(i * 12.9898 + i * i * 3.1) * 0.9]), 1], saw: [[[0, -1], [1, 1], [1, -1]], D.TURNS], pulse: [[[0, -1], [0, 1], [d, 1], [d, -1], [1, -1]], D.TURNS], sub: [s === 2 ? [[0, -1], [0, 1], [0.25, 1], [0.25, -1], [1, -1]] : [[0, -1], [0, 1], [0.5, 1], [0.5, -1], [1, -1]], s ? D.TURNS / 4 : D.TURNS / 2] }; };
  const drawWave = ([pts, turns], y) => waveOf(pts, Math.ceil(turns), y).replace(/[\d.]+,/g, x => f(WIN[0] + (parseFloat(x) - WIN[0]) * Math.ceil(turns) / turns) + ',');
  return S.make({ box: G.box, least: G.Z.finger / 2, eyes: ['env', 'lfo'],
    art: V => { const d = deep(V); return `<defs><clipPath id="bs-${G.phone ? 'p' : 'd'}"><rect x="${WIN[0]}" width="${ww}" height="${h}"/></clipPath></defs><rect width="${w}" height="${GROUND}" fill="${NIGHT}"/><rect y="${GROUND}" width="${w}" height="${h - GROUND}" fill="${EARTH}"/><path d="M0,${GROUND}H${w}" stroke="#6f8a4c" stroke-width="6"/>
      <path d="M${X0 - 14},${D.ROOF}L${(X0 + X1) / 2},6L${X1 + 14},${D.ROOF}z" fill="#211c18"/><rect x="${X0}" y="${D.ROOF}" width="${X1 - X0}" height="${3 * H}" fill="${BRICK}"/><rect x="${X0}" y="${GROUND}" width="${X1 - X0}" height="${H + 8 + d}" fill="#7a7468"/>${d ? `<path d="M${X0},${GROUND + d + 3}H${X1}" stroke="${INK}" stroke-width="3"/><path d="M${X0 + 20},${GROUND + 3}${`h16v${f(d / 5)}`.repeat(5)}" fill="none" stroke="${WALL}" stroke-width="2.4"/>` : ''}
      ${[1, 2].map(i => `<path d="M${X0},${D.ROOF + i * H}H${X1}" stroke="${INK}" stroke-width="3"/>`).join('')}${rooms(V).map(([, y]) => `<rect x="${WIN[0]}" y="${y}" width="${ww}" height="${pane}" fill="#141a24"/>`).join('')}`; },
    live: (V, [e]) => { const loud = e == null ? 0.45 : clamp(e); return rooms(V).map(([k, y]) => { const open = pane * V.raw(k); return `<rect x="${WIN[0]}" y="${f(y + pane - open)}" width="${ww}" height="${f(open)}" fill="${LIT}" opacity="${f(0.3 + 0.7 * loud)}"/>`; }).join(''); },
    over: V => { const sh = shapes(V); return `<g clip-path="url(#bs-${G.phone ? 'p' : 'd'})">` + rooms(V).map(([k, y]) => { const v = V.raw(k), shut = pane * (1 - v); return `<path d="${drawWave(sh[k], y)}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><rect x="${WIN[0]}" y="${y}" width="${ww}" height="${f(shut)}" fill="${BLIND}"/><path d="${Array.from({ length: Math.floor(shut / 7) }, (_, i) => `M${WIN[0]},${f(y + 6 + 7 * i)}H${WIN[1]}`).join('')}" stroke="#000" stroke-opacity="0.3"/>`; }).join('') + '</g>' + [['WIND', 'noise'], ['SAW', 'saw'], ['PULSE', 'pulse']].map(([t, k]) => S.word(t, X0 - 20, roomOf(V, k) + pane / 2 + 5, '#f4ead4', 9.4, { anchor: 'end' })).join(''); },
    // (two neighbours' handles stand in two places, or one drawn up would lie on the one let down over it)
    grips: [...[['noise', 'Noise', 0], ['saw', 'Saw', 1], ['pulse', 'Pulse', 0], ['sub', 'Sub', 1]].map(([k, say, i]) => ({ id: k, say, y: k, hit: [24, 22], at: V => [WIN[1] - D.GRIP[i] + 14, roomOf(V, k) + pane * (1 - V.raw(k))], art: () => S.tab(42, 20, 'v'), to: (px, py, V) => ({ [k]: 1 - (py - roomOf(V, k)) / pane }) })),
      // (with its blind shut nobody would hear it: the first pull opens it)
      { id: 'width', say: 'Pulse width', x: 'width', hit: [22, 22], always: V => (V.raw('pulse') > 0.02 ? {} : { pulse: 0.7 }), at: V => [WIN[0] + ww / D.TURNS * (0.5 - 0.45 * V.raw('width')), roomOf(V, 'pulse') + pane / 2], art: () => S.bead('h', 12), to: (px, py, V) => ({ width: (0.5 - (px - WIN[0]) / (ww / D.TURNS)) / 0.45 }) },
      { id: 'down', say: 'How far down the sub is', y: 'sub_shape', step: { sub_shape: 1 }, words: { sub_shape: ['an octave', 'two octaves', 'two octaves, narrow'] }, hit: [36, 22], at: () => [D.KEY, GROUND + 6 + H / 2 + 6], art: V => S.key(72, 36, S.word(DOWN[Math.round(V.raw('sub_shape'))], 0, 5, INK, 9.4, { track: 0.04 })), press: V => ({ sub_shape: ((Math.round(V.raw('sub_shape')) + 1) % 3) / 2 }) }] });
}
const CAPS = { note: '#d9d2c3', accent: '#e8553a', on: '#ffcf6b', off: '#5a544a', rest: '#6a645a' }, line = { low: 24, octaves: 4, caps: CAPS };
root.S88ClassicLay.define('basement', { name: 'BASEMENT', face: 'geo', ink: INK, laneInk: PALE, knob: INK, point: WALL, wheel: WALL, key: '#f2ecdf', lit: LIT, scene, eyes: ['env', 'lfo'],
  list: 'basement basement-stairs basement-damp basement-boiler basement-attic basement-lift basement-fuse basement-pipes basement-lodger basement-rain basement-stilts basement-party'.split(' '),
  groups: {
    filter: ['FILTER', [['cutoff', 'CUTOFF', { r: 18, R: 24 }], ['resonance', 'PEAK', { r: 18 }], ['env', 'ENVELOPE', { r: 18 }], ['lfo', 'SLOW'], ['keys', 'KEYS']]],
    out: ['OUT', [['volume', 'VOLUME', { r: 18 }]]],
    env: ['ENVELOPE', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['start', 'STARTS', { names: ['KEY', 'FIRST', 'SLOW'] }], ['amp_gate', 'GATE', { as: 'key' }]]],
    osc: ['OSCILLATOR', [['range', 'FEET', { names: ['16', '8', '4', '2'] }], ['width_by', 'WIDTH BY', { names: ['HAND', 'SLOW', 'ENV'] }], ['tune', 'TUNE'], ['glide', 'GLIDE'], ['external', 'EXT']]],
    slow: ['SLOW', [['rate', 'RATE'], ['lfo_wave', 'WAVE', { names: ['TRI', 'SQUARE', 'DICE', 'NOISE'] }], ['pitch_lfo', 'PITCH']]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 636, draw: [20, 50, 500, 300], areas: [[540, 50, 620, 300, ['filter out', 'env', 'osc slow']], [24, 374, 56, 130, ['wheel']]], bands: [[20, 360, 1140, 270, PALE]], line: { ...line, form: 'desk', x: 170, y: 366, col: 61, h: 94 } },
  phone: { h: 462, room: 566, line: G => ({ ...line, form: 'phone', x: 10, y: G.room + 10, col: 45, h: 112 }), order: ['filter', 'env', 'osc', 'slow', 'out wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, WALL, 'satin', 2, 'cl-body') + (G.phone ? P.plate(4, G.room, 372, 566, INK, 'satin', 5, 'cl-inset') : P.plate(20, 360, 1140, 270, INK, 'satin', 5, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
