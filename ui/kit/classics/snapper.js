// SNAPPER's panel (ui/kit/classic-panel.js, ui/kit/scene.js; docs/CLONES.md): two filters as two jaws. From the left the high-pass, from
// the right the low-pass, over ten octaves; what is left of the mouth between them is what is heard. A jaw is pulled along
// for its cutoff and up for its peak: its teeth grow, and at nine marks they sing. The line over the mouth is the two
// circuits' own answer, and the pale jaws are where the envelope and the slow oscillator have them now.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, W = 1200, H = 664, SEA = '#24413f', BONE = '#efe4cb', RED = '#a83a32', DARK = '#142524', GUM = '#d4756a', PALE = 'rgba(240, 232, 212, 0.94)', BOX = [22, 70, 812, 330];
const L = 40, R = BOX[2] - 40, TOP = 96, LOW = 250, OCT = Math.log2(800), x = v => L + (R - L) * v, up = v => LOW + 38 - 76 * v; // (v: a place from 20 Hz to 16 kHz)
const K = q => (q < 0.9 ? 2 * Math.pow(Math.max(1e-6, q / 0.9), 0.55) : 2 + 3.2 * (q - 0.9));
/** what gets through at W octaves over a cutoff, in dB */
const den = (w, k) => Math.max(0.03, Math.hypot(1 - w * w, (2 - Math.min(1.97, k)) * w)), lowAt = (o, q) => 1 / den(2 ** o, K(q)), highAt = (o, q) => { const w = 2 ** o; return w * Math.hypot(1, w) / den(w, K(q)); };
const N = 6, tooth = q => 9 + 26 * q;
/** a jaw whose teeth end at PLACE: from the side WAY it comes from */
function jaw(place, q, way, look) {
  const e = x(place), base = e - way * tooth(q), back = way > 0 ? -6 : BOX[2] + 6, h = (LOW - TOP + 60) / N, t = TOP - 30; let d = `M${f(back)},${t - 12}L${f(base - way * 16)},${t - 12}Q${f(base)},${t - 12} ${f(base)},${t}`;
  for (let i = 0; i < N; ++i) d += `L${f(e)},${f(t + h * (i + 0.5))}L${f(base)},${f(t + h * (i + 1))}`;
  return `<path d="${d}Q${f(base)},${f(t + h * N + 12)} ${f(base - way * 16)},${f(t + h * N + 12)}L${f(back)},${f(t + h * N + 12)}z" ${look}/>`;
}
function curve(V) {
  const h = V('hp_cutoff'), l = V('lp_cutoff'), a = V.raw('hp_peak'), b = V.raw('lp_peak'); let d = '';
  for (let i = 0; i <= 160; ++i) { const v = i / 160, y = 20 * Math.log10(highAt((v - h) * OCT, a) * lowAt((v - l) * OCT, b) + 1e-6); d += (i ? 'L' : 'M') + f(x(v)) + ',' + f(clamp(44 - y * 1.15, 4, 92)); } return d;
}
const TICKS = [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1K'], [2000, '2K'], [5000, '5K'], [10000, '10K']];
const eye = (cx, cy, on) => `<circle cx="${cx}" cy="${cy}" r="11" fill="${BONE}"/><circle cx="${cx}" cy="${cy}" r="5" fill="${on ? '#ff5a3c' : DARK}"/>`;
const scene = S.make({ box: BOX, eyes: ['hp_at', 'lp_at', 'env', 'lfo'],
  art: V => `<rect x="0" y="58" width="${BOX[2]}" height="${LOW - TOP + 92}" fill="${RED}"/><path d="${curve(V)}L${R},96H${L}z" fill="${GUM}" fill-opacity="0.28"/><path d="${curve(V)}" fill="none" stroke="${GUM}" stroke-width="2.4"/>`
    + TICKS.map(([hz, t]) => { const p = x(Math.log(hz / 20) / Math.log(800)); return `<path d="M${f(p)},62V${LOW + 36}" stroke="#000" stroke-opacity="0.18"/>${S.word(t, p, BOX[3] - 12, PALE, 6)}`; }).join('')
    + jaw(V('hp_cutoff'), V.raw('hp_peak'), 1, `fill="${BONE}"`) + jaw(V('lp_cutoff'), V.raw('lp_peak'), -1, `fill="${BONE}"`),
  over: V => '' + [['hp', 1, 'HIGH-PASS'], ['lp', -1, 'LOW-PASS']].map(([k, way, t]) => { const e = x(V(k + '_cutoff')) - way * (tooth(V.raw(k + '_peak')) + 34), room = way > 0 ? e > 70 : e < BOX[2] - 70; return room ? S.word(t, e - way * 26, TOP - 22, DARK, 5.6) : ''; }).join(''),
  live: (V, [h, l, e]) => (e == null ? '' : `<g opacity="${f(0.25 + 0.6 * clamp(e))}">${jaw(h, V.raw('hp_peak'), 1, `fill="none" stroke="#ffd9a0" stroke-width="2.4"`)}${jaw(l, V.raw('lp_peak'), -1, `fill="none" stroke="#ffd9a0" stroke-width="2.4"`)}</g>`)
    + eye(20, 74, e > 0.02 && V.raw('hp_peak') > 0.9) + eye(BOX[2] - 20, 74, e > 0.02 && V.raw('lp_peak') > 0.9),
  grips: [['hp', 1, 'High-pass jaw'], ['lp', -1, 'Low-pass jaw']].map(([k, way, say]) => ({ id: k, say, x: k + '_cutoff', y: k + '_peak', hit: [34, 34], at: V => [x(V(k + '_cutoff')) - way * (tooth(V.raw(k + '_peak')) + 30), up(V.raw(k + '_peak'))],
    art: () => `<circle r="17" fill="${RED}" stroke="${DARK}" stroke-width="2"/><path d="M-7,0H7M-4,-4L-8,0L-4,4M4,-4L8,0L4,4M0,-12V-6M0,12V6" fill="none" stroke="${BONE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    to: (px, py) => { const q = clamp((LOW + 38 - py) / 76); return { [k + '_peak']: q, [k + '_cutoff']: clamp((px + way * (tooth(q) + 30) - L) / (R - L)) }; } })) });
const one = S.knob(BONE, DARK), PM = [[0, '-'], [0.5, '0'], [1, '+']], T10 = [[0, '0'], [1, '10']];
const rows = [
  ['ONE', 22, 424, [['wave1', 'WAVE', { names: ['TRI', 'SAW', 'PUL', 'NOI'] }], ['foot1', 'FEET', { names: ['32', '16', '8', '4'] }], ['width', 'WIDTH'], ['vol1', 'LEVEL', { nums: T10 }]]],
  ['TWO', 300, 424, [['wave2', 'WAVE', { names: ['SAW', 'SQR', 'NAR', 'RNG'] }], ['foot2', 'FEET', { names: ['16', '8', '4', '2'] }], ['freq2', 'TUNE', { nums: PM }], ['vol2', 'LEVEL', { nums: T10 }]]],
  ['MOUTH', 578, 424, [['ring', 'RING'], ['drive', 'DRIVE', { nums: T10 }], ['external', 'EXT'], ['keys', 'KEYS']]],
  ['ENVELOPE 2', 22, 542, [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['hold', 'HOLD']]],
  ['ENVELOPE 1', 366, 542, [['wait', 'WAIT'], ['rise', 'RISE'], ['fall', 'FALL'], ['pitch_env', 'PITCH', { nums: PM }]]],
  ['SLOW', 644, 542, [['rate', 'RATE'], ['shape', 'SHAPE'], ['pitch_lfo', 'PITCH']]],
  ['WHAT MOVES THE HIGH-PASS', 862, 176, [['hp_env', 'ENVELOPE', { nums: PM, r: 20 }], ['hp_lfo', 'SLOW', { r: 20 }]], 100],
  ['WHAT MOVES THE LOW-PASS', 862, 300, [['lp_env', 'ENVELOPE', { nums: PM, r: 20 }], ['lp_lfo', 'SLOW', { r: 20 }]], 100],
  ['PLAY', 862, 424, [['tune', 'TUNE', { nums: PM }], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 21, nums: T10 }]], 70],
];
root.S88Classics.define('snapper', { face: 'geo', w: W, h: H, ink: PALE, eyes: ['hp_at', 'lp_at', 'env', 'lfo'], tick: scene.tick,
  controls: [...S.groups(rows, one), { k: 'chip', x: 1128, y: 478, as: 'paddle', cap: RED, label: 'LATER' }],
  body: (P, face) => P.plate(0, 0, W, H, SEA, 'satin', 4, 'cl-body') + P.plate(...BOX, RED, 'satin', 7, 'cl-inset') + scene.still(face),
  print: P => P.word('SNAPPER', 26, 46, { size: 17, track: 0.36, wide: 1.08, pen: 2.1, anchor: 'start' }) + S.titles(P, rows) + P.word('BANK', 934, 66, { size: 4.6 }) + [1, 2, 3, 4, 5, 6].map((n, i) => P.word(String(n), 978 + 34 * i, 66, { size: 4.6 })).join(''),
  wheels: [{ k: 'bend', x: 900, y: 594, back: true, name: 'pitch wheel', cap: BONE }],
  programs: { x: 862, first: 978, by: 34, y: 96, per: 6, cap: BONE, list: 'snapper snapper-growl snapper-shriek snapper-throat snapper-kick snapper-zip snapper-gull snapper-wire snapper-tin snapper-bellows snapper-glass snapper-storm'.split(' ') } });
})(typeof window !== 'undefined' ? window : globalThis);
