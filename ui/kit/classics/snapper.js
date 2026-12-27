// SNAPPER's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): two filters as two jaws. From the left the high-pass, from
// the right the low-pass, over ten octaves; what is left of the mouth between them is what is heard. A jaw is pulled along
// for its cutoff and up for its peak: its teeth grow, and at nine marks they sing. The line over the mouth is the two
// circuits' own answer, and the pale jaws are where the envelope and the slow oscillator have them now.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, SEA = '#24413f', BONE = '#efe4cb', RED = '#a83a32', DARK = '#142524', GUM = '#d4756a', PALE = 'rgba(240, 232, 212, 0.94)', OCT = Math.log2(800), N = 6;
/** where the unit says a filter is (0 to 1 of 9.97 octaves from 20 Hz), on the drawing's own scale */
const seenAt = v => v * 9.97 / OCT;
const K = q => (q < 0.9 ? 2 * Math.pow(Math.max(1e-6, q / 0.9), 0.55) : 2 + 3.2 * (q - 0.9));
/** what gets through at W octaves over a cutoff, in dB */
const den = (w, k) => Math.max(0.03, Math.hypot(1 - w * w, (2 - Math.min(1.97, k)) * w)), lowAt = (o, q) => 1 / den(2 ** o, K(q)), highAt = (o, q) => { const w = 2 ** o; return w * Math.hypot(1, w) / den(w, K(q)); };
/** L: how far in a jaw at its end still is, so that its handle is in the picture; T and B a jaw's top and foot, GROW its teeth, PULL how far a peak is */
const desk = { L: 88, T: 58, B: 266, GROW: 26, PULL: 110, CURVE: [30, 0.8, 5, 54], TICKS: [50, 100, 200, 500, 1000, 2000, 5000, 10000] }, phone = { L: 68, T: 96, B: 396, GROW: 14, PULL: 190, CURVE: [48, 1.2, 6, 90], TICKS: [50, 200, 1000, 5000] };
function scene(G) {
  const [, , w, h] = G.box, D = G.phone ? phone : desk, { L, T, B } = D, R = w - L, x = v => L + (R - L) * v, tooth = q => 9 + D.GROW * q, up = q => B - 34 - D.PULL * q;
  /** a jaw whose teeth end at PLACE: from the side WAY it comes from */
  const jaw = (place, q, way, look) => {
    const e = x(place), base = e - way * tooth(q), back = way > 0 ? -6 : w + 6, tall = (B - T - 24) / N, t = T + 12; let d = `M${f(back)},${T}L${f(base - way * 16)},${T}Q${f(base)},${T} ${f(base)},${t}`;
    for (let i = 0; i < N; ++i) d += `L${f(e)},${f(t + tall * (i + 0.5))}L${f(base)},${f(t + tall * (i + 1))}`;
    return `<path d="${d}Q${f(base)},${B} ${f(base - way * 16)},${B}L${f(back)},${B}z" ${look}/>`;
  };
  const curve = V => { const a = V('hp_cutoff'), l = V('lp_cutoff'), p = V.raw('hp_peak'), q = V.raw('lp_peak'), [mid, k, lo, hi] = D.CURVE; let d = ''; for (let i = 0; i <= 160; ++i) { const v = (w * i / 160 - L) / (R - L), y = 20 * Math.log10(highAt((v - a) * OCT, p) * lowAt((v - l) * OCT, q) + 1e-6); d += (i ? 'L' : 'M') + f(w * i / 160) + ',' + f(clamp(mid - y * k, lo, hi)); } return d; };
  const eye = (cx, on) => `<circle cx="${cx}" cy="${T + 22}" r="11" fill="#fffaf0" stroke="${DARK}" stroke-width="1.6"/><circle cx="${cx}" cy="${T + 22}" r="5" fill="${on ? '#ff5a3c' : DARK}"/>`;
  return S.make({ box: G.box, least: G.Z.finger / 2, eyes: ['hp_at', 'lp_at', 'env', 'lfo'],
    art: V => `<rect width="${w}" height="${h}" fill="${RED}"/><path d="${curve(V)}L${w},${D.CURVE[3]}H0z" fill="${GUM}" fill-opacity="0.3"/><path d="${curve(V)}" fill="none" stroke="#ffd5bd" stroke-width="2.4"/>`
      + D.TICKS.map(hz => { const p = x(Math.log(hz / 20) / Math.log(800)); return `<path d="M${f(p)},${T}V${B}" stroke="#000" stroke-opacity="0.18"/>${S.word(hz < 1000 ? String(hz) : hz / 1000 + 'K', p, h - 11, PALE, 9)}`; }).join('')
      + S.word('HIGH-PASS', 10, h - 11, PALE, 9, { anchor: 'start', track: 0.04 }) + S.word('LOW-PASS', w - 10, h - 11, PALE, 9, { anchor: 'end', track: 0.04 })
      + jaw(V('hp_cutoff'), V.raw('hp_peak'), 1, `fill="${BONE}"`) + jaw(V('lp_cutoff'), V.raw('lp_peak'), -1, `fill="${BONE}"`),
    live: (V, [a, l, e]) => (e == null ? '' : `<g opacity="${f(0.25 + 0.6 * clamp(e))}">${jaw(seenAt(a), V.raw('hp_peak'), 1, `fill="none" stroke="#ffd9a0" stroke-width="2.4"`)}${jaw(seenAt(l), V.raw('lp_peak'), -1, `fill="none" stroke="#ffd9a0" stroke-width="2.4"`)}</g>`)
      + eye(22, e > 0.02 && V.raw('hp_peak') > 0.9) + eye(w - 22, e > 0.02 && V.raw('lp_peak') > 0.9),
    apart: { of: ['hp', 'lp'], by: 46 },
    grips: [['hp', 1, 'High-pass jaw'], ['lp', -1, 'Low-pass jaw']].map(([k, way, say]) => ({ id: k, say, x: k + '_cutoff', y: k + '_peak', hit: [34, 34], at: V => [x(V(k + '_cutoff')) - way * (tooth(V.raw(k + '_peak')) + 24), up(V.raw(k + '_peak'))], art: () => S.bead('x', 17),
      to: (px, py) => { const q = clamp((B - 34 - py) / D.PULL); return { [k + '_peak']: q, [k + '_cutoff']: clamp((px + way * (tooth(q) + 24) - L) / (R - L)) }; } })) });
}
root.S88ClassicLay.define('snapper', { name: 'SNAPPER', face: 'geo', ink: PALE, knob: BONE, point: DARK, wheel: BONE, key: BONE, lit: '#ffb245', scene, eyes: ['hp_at', 'lp_at', 'env', 'lfo'],
  list: 'snapper snapper-growl snapper-shriek snapper-throat snapper-kick snapper-zip snapper-gull snapper-wire snapper-tin snapper-bellows snapper-glass snapper-storm'.split(' '),
  groups: {
    one: ['ONE', [['wave1', 'WAVE', { names: ['TRI', 'SAW', 'PULSE', 'NOISE'] }], ['foot1', 'FEET', { names: ['32', '16', '8', '4'] }], ['width', 'WIDTH'], ['vol1', 'LEVEL']]],
    two: ['TWO', [['wave2', 'WAVE', { names: ['SAW', 'SQUARE', 'NARROW', 'RING'] }], ['foot2', 'FEET', { names: ['16', '8', '4', '2'] }], ['freq2', 'TUNE'], ['vol2', 'LEVEL']]],
    more: ['ADDED', [['ring', 'RING'], ['external', 'EXT']]],
    mouth: ['MOUTH', [['drive', 'DRIVE'], ['keys', 'KEYS']]],
    env2: ['ENVELOPE 2', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['hold', 'HOLD']]],
    env1: ['ENVELOPE 1', [['wait', 'WAIT'], ['rise', 'RISE'], ['fall', 'FALL'], ['pitch_env', 'PITCH']]],
    slow: ['SLOW', [['rate', 'RATE'], ['shape', 'SHAPE'], ['pitch_lfo', 'PITCH']]],
    hp: ['HIGH-PASS BY', [['hp_env', 'ENVELOPE', { r: 19 }], ['hp_lfo', 'SLOW', { r: 19 }]]], lp: ['LOW-PASS BY', [['lp_env', 'ENVELOPE', { r: 19 }], ['lp_lfo', 'SLOW', { r: 19 }]]],
    play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 19 }], ['chip', 'LATER', { as: 'key' }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 636, draw: [20, 52, 850, 304], areas: [[894, 54, 266, 300, ['hp', 'lp', 'play']], [20, 372, 1140, 250, ['one two more mouth wheel', 'env2 env1 slow']]] },
  phone: { h: 430, order: ['hp lp env2 env1 slow one two more mouth play wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, SEA, 'satin', 4, 'cl-body') });
})(typeof window !== 'undefined' ? window : globalThis);
