// TANDEM's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): two riders on one machine. The one behind takes the lowest
// key held and the one before the highest, and their saddles are how far each sits over it. The chain goes over one of
// three rings, which are three filters; and the road is that filter: flat, a hump, and a cliff, with a post let down where its
// edge is. Over each rider is the note they have now, and a strap ties the second to the first when they are in SYNC. The broken line is the road as the envelope has it now.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, CREAM = '#ece4d2', RED = '#c8402f', SKY = '#f3dcae', INK = '#1f2a33', GRASS = '#7f9a5c', ROAD = '#5b5650', GOLD = '#e2a43a', PLUM = '#7d3f58';
const OCT = Math.log2(1000), REAR = [150, 190], FRONT = [350, 190], WHEEL = 45, CRANK = [250, 194], RINGS = [[12, 'TWO STAGES'], [17, 'LADDER'], [22, 'FOUR STAGES']];
/** where the bicycle's drawing is moved to, the road when it is flat, the FOOT of the post and how far a peak is PULLed from there, and the rings' keys */
const desk = { L: 40, AT: [26, 14], FLAT: 250, FOOT: 342, PULL: 72, RX: i => 526 + 104 * i, RY: 50, RW: 98, TICKS: [50, 200, 1000, 5000] }, phone = { L: 26, AT: [-58, 88], FLAT: 326, FOOT: 424, PULL: 72, RX: i => 66 + 124 * i, RY: 46, RW: 118, TICKS: [50, 200, 1000, 5000] };
/** the road at O octaves over the cutoff, dB: two stages in a ring, or four in a row with what comes back round them */
const gain = (o, q, version) => { const w = 2 ** o; if (!version) return -20 * Math.log10(Math.max(0.05, Math.hypot(1 - w * w, (0.05 + 1.6 * (1 - q) ** 2) * w))); const k = Math.min(3.8, 4.6 * q); let re = 1, im = 0; for (let i = 0; i < 4; ++i) [re, im] = [re - im * w, im + re * w]; return -20 * Math.log10(Math.max(0.05, Math.hypot(re + k, im)) / 1); };
/** the note at P, as the unit says a key's pitch: 0 to 1 of seven octaves from 32 Hz */
const noteOf = p => root.S88.noteName(Math.round(69 + 12 * (p * 7 + 5 - Math.log2(440))));
const seat = (V, k) => 122 - 34 * (V.raw(k) / 24), ring = (r, colour) => `<circle r="${r}" fill="none" stroke="${colour}" stroke-width="4"/><circle r="${r + 3}" fill="none" stroke="${colour}" stroke-width="3" stroke-dasharray="3 3.4"/><path d="M${-r},0H${r}M0,${-r}V${r}" stroke="${colour}" stroke-width="2"/>`;
const spokes = (c, turn, on) => `<g transform="translate(${c}) rotate(${f(turn * 360 % 360)})" stroke="${on ? '#fff' : INK}" stroke-width="${on ? 2.4 : 1.4}">${[0, 45, 90, 135].map(a => `<path d="M${-WHEEL + 4},0H${WHEEL - 4}" transform="rotate(${a})"/>`).join('')}</g>`;
const rider = (px, py, hand, foot, colour) => `<path d="M${px},${f(py)}L${px + 24},${f(py - 34)}M${px + 24},${f(py - 32)}L${hand}M${px},${f(py)}L${px + 26},${f((py + foot[1]) / 2 - 4)}L${foot}" fill="none" stroke="${colour}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${px + 31}" cy="${f(py - 50)}" r="12" fill="#c98f63" stroke="${INK}" stroke-width="2"/><path d="M${px + 18},${f(py - 53)}a13,13 0 0 1 26,0z" fill="${colour}" stroke="${INK}" stroke-width="2"/>`;
function scene(G) {
  const [, , w, h] = G.box, D = G.phone ? phone : desk, { L, FLAT, PULL } = D, R = w - L, [ax, ay] = D.AT, x = v => L + (R - L) * v, spin = { a: 0, b: 0, at: 0 }, moved = t => `<g transform="translate(${ax},${ay})">${t}</g>`;
  const height = (V, v, c = V('cutoff')) => clamp(FLAT - 1.7 * gain((v - c) * OCT, V.raw('resonance'), Math.round(V.raw('version'))), FLAT - 118, h);
  const road = (V, c) => { let d = `M0,${f(height(V, -L / (R - L), c))}`; for (let i = 0; i <= 180; ++i) d += 'L' + f(x(i / 180)) + ',' + f(height(V, i / 180, c)); return d + `H${w}`; }, post = V => D.FOOT - PULL * V.raw('resonance');
  return S.make({ box: G.box, least: G.Z.finger / 2, eyes: ['low', 'high', 'env', 'at'],
    art: V => { const v = Math.round(V.raw('version')), a = seat(V, 'freq1'), b = seat(V, 'freq2'), r = RINGS[v][0], edge = x(V('cutoff')); return `<rect width="${w}" height="${h}" fill="${SKY}"/><path d="M0,${FLAT + 2}Q${f(w * .15)},${FLAT - 46} ${f(w * .31)},${FLAT - 4}T${f(w * .69)},${FLAT - 14}T${w},${FLAT - 30}V${h}H0z" fill="${GRASS}" opacity="0.6"/><path d="${road(V)}V${h}H0z" fill="${ROAD}"/><path d="${road(V)}" fill="none" stroke="${CREAM}" stroke-width="3"/>
      ${moved(`${[REAR, FRONT].map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${WHEEL}" fill="none" stroke="${INK}" stroke-width="5"/>`).join('')}<path d="M${REAR}L${CRANK}L${REAR[0] + 34},${f(a + 8)}M${REAR}L${REAR[0] + 30},138L306,132L${CRANK}M306,132L${FRONT}M306,132V104L330,100M${REAR[0] + 34},${f(a + 8)}V138M256,${f(b + 8)}L252,150" fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M${REAR[0]},182L${CRANK[0]},${CRANK[1] - r}M${REAR[0]},198L${CRANK[0]},${CRANK[1] + r}" stroke="${INK}" stroke-width="2.4" stroke-dasharray="4 2"/><g transform="translate(${CRANK})">${ring(r, GOLD)}</g>${rider(REAR[0] + 34, a - 6, '232,118', [236, 206], INK)}${rider(256, b - 6, '330,100', [268, 186], PLUM)}${V.raw('lock') >= 0.5 ? `<path d="M${REAR[0] + 42},${f(a - 22)}Q${f((REAR[0] + 298) / 2)},${f((a + b) / 2 + 6)} 264,${f(b - 22)}" fill="none" stroke="${GOLD}" stroke-width="5" stroke-linecap="round"/>` : ''}`)}
      <path d="M${f(edge)},${f(post(V))}V${f(height(V, V('cutoff')) + 2)}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><rect y="${h - 27}" width="${w}" height="27" fill="#35312d"/>${D.TICKS.map(hz => S.word(hz < 1000 ? String(hz) : hz / 1000 + 'K', x(Math.log(hz / 16) / Math.log(1000)), h - 9, CREAM, 9)).join('')}`; },
    live: (V, [lo, hi, e, at], t) => { const on = e != null && e > 0.02, dt = Math.min(0.1, t - spin.at); spin.at = t; if (on) { spin.a += dt * 0.25 * 2 ** (lo * 4); spin.b += dt * 0.25 * 2 ** (hi * 4); } return moved(spokes(REAR, spin.a, on) + spokes(FRONT, spin.b, on) + (on ? [[lo, REAR[0] + 65, 'freq1'], [hi, 287, 'freq2']].map(([p, tx, k]) => S.word(noteOf(p), tx, seat(V, k) - 78, INK, 10, { track: 0.04 })).join('') : '')) + (on ? `<path d="${road(V, clamp((at * 11 - 0.5) / OCT))}" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="7 6"/>` : ''); },
    grips: [...[['freq1', 'Oscillator 1, on the lowest key', REAR[0] + 34], ['freq2', 'Oscillator 2, on the highest key', 256]].map(([k, say, px]) => ({ id: k, say, y: k, step: { [k]: 0.01 }, hit: [28, 22], at: V => [px + ax, seat(V, k) + ay], art: () => S.tab(50, 22, 'v'), to: (qx, qy) => { const py = qy - ay; return { [k]: clamp((Math.abs(122 - py) < 2.2 ? 0.5 : (156 - py) / 68)) }; } })),
      { id: 'road', say: 'Cutoff, and the peak', x: 'cutoff', y: 'resonance', hit: [26, 26], at: V => [x(V('cutoff')), post(V)], art: () => S.bead('x', 16), to: (px, py) => ({ cutoff: clamp((px - L) / (R - L)), resonance: clamp((D.FOOT - py) / PULL) }) },
      ...RINGS.map(([r, t], i) => ({ id: 'ring' + i, say: 'The filter: ' + t.toLowerCase(), hit: [D.RW / 2, 38], at: () => [D.RX(i), D.RY], art: V => S.key(D.RW, 76, `<g transform="translate(0,-10)">${ring(r, Math.round(V.raw('version')) === i ? RED : INK)}</g>${S.word(t, 0, 30, INK, 8.8, { track: 0.03 })}`, Math.round(V.raw('version')) === i ? '#ffd27a' : ''), press: () => ({ version: i / 2 }) }))] });
}
const KEY = { as: 'key' };
root.S88ClassicLay.define('tandem', { name: 'TANDEM', face: 'geo', ink: INK, knob: INK, point: CREAM, wheel: CREAM, key: '#fbf6ea', lit: '#f0a63a', scene, eyes: ['low', 'high', 'env', 'at'],
  list: 'tandem tandem-uphill tandem-tunnel tandem-bells tandem-freewheel tandem-puncture tandem-sprint tandem-lamp tandem-cobbles tandem-duet tandem-picnic tandem-downhill'.split(' '),
  groups: {
    mixer: ['MIXER', [['vol1', 'ONE', { r: 18 }], ['vol2', 'TWO', { r: 18 }], ['third', 'THIRD', { r: 18 }], ['volume', 'VOLUME', { r: 18 }]]],
    waves: ['', [['wave1', 'PULSE 1', KEY], ['wave2', 'PULSE 2', KEY], ['third_is', 'NOISE', KEY], ['lock', 'SYNC', KEY], ['two_keys', 'TWO KEYS', KEY]]],
    filter: ['FILTER', [['env', 'ENVELOPE'], ['lfo', 'SLOW'], ['steps', 'THROWS'], ['keys', 'KEYS'], ['low_cut', 'LOW CUT']]],
    env: ['ENVELOPE 1', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]],
    plain: ['ENVELOPE 2', [['swell', 'ATTACK'], ['fade', 'RELEASE'], ['loud_by', 'LOUDNESS BY', { as: 'pick', words: ['1', '2'], tips: ['Envelope 1 is the loudness', 'Envelope 2 is the loudness'] }]]],
    osc: ['OSCILLATORS', [['width', 'WIDTH'], ['width_lfo', 'SLOW'], ['pitch_lfo', 'VIBRATO'], ['pitch_steps', 'THROWS'], ['sync_env', 'SWEEP']]],
    slow: ['SLOW', [['rate', 'RATE'], ['lag', 'LAG']]], play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE']]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 790, 390], areas: [[830, 52, 330, 390, ['mixer', 'waves', 'filter', 'slow play']], [20, 456, 1140, 122, ['wheel env plain osc']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#ece4d2', black: '#c8402f' } },
  phone: { h: 470, order: ['mixer', 'waves', 'filter', 'env plain', 'osc', 'slow play wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, CREAM, 'satin', 6, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, INK, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
