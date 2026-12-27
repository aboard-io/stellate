// PROMENADE's panel (ui/kit/classic-panel.js, classic-hands.js): sea-green enamel, and over it the front itself. The one in red is the voice as it is; the others
// play the same a little later, and stand as far behind as they are late, by the engine's own delay. They walk to and fro: whoever comes
// nearer is heard a little sharp, whoever goes away a little flat, as a bell on a passing train is, and that is all a chorus is. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands;
const W = 1180, H = 876, SEA = '#2f6a67', DEEP = '#143331', CREAM = '#f3ecd8', CORAL = '#e8795a', INK = 'rgba(246, 240, 222, 0.96)', AMBER = '#ffb245', R1 = 414, R2 = 608, TENS = [[0, '0'], [0.5, '5'], [1, '10']], MID = [[0, '-'], [0.5, '0'], [1, '+']];
const knob = (k, x, y, label, more) => ({ k, x, y, r: 18, model: 'knurl', cap: CREAM, point: DEEP, label, w: 70, nums: TENS, ...more }), sw = (k, x, y, label, more) => ({ k, x, y, as: 'press', cap: CREAM, lit: AMBER, label, ...more }), fade = (k, x, word) => ({ k, x, y: R2, as: 'fader', w: 32, h: 122, cap: CORAL, label: '', word }), free = { nums: undefined };
const controls = [
  { k: 'octave', x: 72, y: R1 - 26, r: 16, model: 'selector', label: 'OCTAVE', w: 66, nums: [[0, '16'], [0.5, '8'], [1, '4']] }, sw('saw', 134, R1 - 26, 'SAW', { glyph: 'M-6,4L5,-4V4' }), sw('pulse', 180, R1 - 26, 'PULSE', { glyph: 'M-7,4V-4H0V4H7V-4' }), knob('width', 72, R1 + 48, 'WIDTH'), knob('width_depth', 144, R1 + 48, 'BREATHES'), knob('width_rate', 214, R1 + 48, 'HOW FAST', free),
  knob('sub', 250, R1 - 26, 'SUB'), sw('sub_two', 308, R1 - 26, '2 DOWN'), knob('noise', 304, R1 + 48, 'NOISE'),
  { k: 'cutoff', x: 440, y: R1 + 4, r: 42, model: 'ribs', cap: CREAM, point: DEEP, label: 'CUTOFF', w: 150, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] }, knob('resonance', 556, R1 - 26, 'RESONANCE'), knob('env_amount', 556, R1 + 48, 'ENVELOPE', { nums: MID }), knob('follow', 632, R1 - 26, 'KEYS'), knob('touch', 632, R1 + 48, 'TOUCH'),
  knob('late', 740, R1 - 26, 'LATE', { cap: CORAL, ...free }), knob('stride', 822, R1 - 26, 'STRIDE', { cap: CORAL }), knob('pace', 904, R1 - 26, 'PACE', { cap: CORAL, ...free }), knob('fidget', 740, R1 + 48, 'FIDGET', { cap: CORAL }), knob('apart', 822, R1 + 48, 'APART', { cap: CORAL }), knob('company', 904, R1 + 48, 'COMPANY', { cap: CORAL }),
  knob('unwell', 1010, R1 - 26, 'UNWELL'), knob('glide', 1098, R1 - 26, 'GLIDE'), knob('tune', 1010, R1 + 48, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), sw('unison', 1098, R1 + 48, 'UNISON', { mono: true }),
  fade('attack', 74, 'A'), fade('decay', 120, 'D'), fade('sustain', 166, 'S'), fade('let_go', 212, 'R'), sw('gate', 290, R2 - 6, 'KEY ALONE'),
  knob('lfo', 420, R2 - 26, 'SPEED', free), knob('lfo_wait', 420, R2 + 48, 'WAIT'), knob('lfo_pitch', 516, R2 - 26, 'TO PITCH'), knob('lfo_filter', 612, R2 - 26, 'TO FILTER'), knob('lfo_loud', 564, R2 + 48, 'TO LOUDNESS'),
  knob('volume', 1054, R2 - 2, 'VOLUME', { r: 32, w: 110 }),
];
const PROGRAMS = 'promenade deckchairs pier crowd whistle organist gulls ices brass undertow penny fog railings bathing seasick lamps'.split(' ').map(n => (n === 'promenade' ? n : 'promenade-' + n));
const head = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.8, track: 0.3 }) + P.line(x0, y + 7, x1, y + 7);
// ---- the front, 1152 by 232: 26 px of it are a millisecond
const STAGE = [14, 84, 1152, 232], MS = 26, X0 = 124, FAR = 38, MIDY = 132, ROW = 26, RULE = 206, at = ms => X0 + MS * ms, across = (w, n) => (n < 2 ? (n === 1 ? 0.6 : 0) : 2 * w / (n - 1) - 1);
const someone = (more, cls = '') => `<g ${more}><path class="pr-leg" data-pr-leg/><path class="pr-leg" data-pr-leg/><path class="pr-one ${cls}" d="M-9,-14L-6,-42C-5,-47 5,-47 6,-42L9,-14Z"/><circle class="pr-one ${cls}" cy="-53" r="7"/><path class="pr-one ${cls}" d="M-11,-56H11V-58H6L5,-65H-5L-6,-58H-11Z"/></g>`;
const picture = () => `<path class="pr-rail" d="M0,92H1152M0,104H1152"/>${Array.from({ length: 24 }, (_, i) => `<path class="pr-rail" d="M${24 + 48 * i},90V116"/>`).join('')}${[134, 158, 184].map(y => `<path class="pr-board" d="M0,${y}H1152"/>`).join('')}
  <path class="pr-scale" d="M${at(0)},${RULE}H${at(FAR)}${Array.from({ length: 8 }, (_, i) => `M${at(5 * i)},${RULE - 5}v10`).join('')}"/>${[1, 2, 3, 4, 5, 6, 7].map(i => `<text x="${at(5 * i)}" y="${RULE + 20}">${5 * i}</text>`).join('')}<text x="${at(0)}" y="${RULE + 20}">0</text><text x="${at(2.5)}" y="${RULE + 20}" data-pr-says></text>
  ${someone(`transform="translate(${at(0)},${MIDY + 30}) scale(1.25)"`, 'is-first')}${[0, 1, 2].map(i => `<path class="pr-path" data-pr-path="${i}"/>`).join('')}${[0, 1, 2].map(i => `<g data-pr-walker="${i}">${someone('data-pr-body')}<text y="-72"></text></g>`).join('')}
  <path class="pr-scale" d="M44,${MIDY + 30}V${MIDY + 30 + ROW}"/>${CH().bead('data-pr-apart')}${CH().bead('data-pr-late', 8)}${CH().bead('data-pr-stride', 6)}`;
function alive(box, track, face) {
  const T = root.S88True, h = CH().of(box, track, face), pace = T.pace(box), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, q = s => box.querySelector(s), tenths = k => msg('panel-tenths', { n: Math.round(h.val[k] * 10) });
  const people = [0, 1, 2].map(i => { const g = q(`[data-pr-walker="${i}"]`), legs = [...g.querySelectorAll('[data-pr-leg]')]; return { i, g, legs, body: g.querySelector('[data-pr-body]'), text: g.querySelector('text'), path: q(`[data-pr-path="${i}"]`), ms: 0, was: null, cents: 0, said: '' }; }), late = q('[data-pr-late]'), stride = q('[data-pr-stride]'), apart = q('[data-pr-apart]');
  q('[data-pr-says]').textContent = msg('panel-behind'); q('.is-first').parentNode.querySelectorAll('[data-pr-leg]').forEach((l, i) => put(l, { d: `M0,-15L${i ? 4 : -4},0` }));
  const grips = [h.grip(late, { x: { k: 'late', per: 1 / MS, step: 0.05, key: 0.25 }, name: msg('panel-late'), says: () => msg('panel-ms', { n: h.val.late.toFixed(1) }), home: { late: 4.5 } }), h.grip(stride, { x: { k: 'stride', per: 1 / MS, step: 0.05, key: 0.1 }, name: msg('panel-stride'), says: () => msg('panel-ms', { n: h.val.stride.toFixed(1) }), home: { stride: 1.8 } }), h.grip(apart, { y: { k: 'apart', per: -1 / ROW, step: 0.01, key: -0.05 }, name: msg('panel-apart'), says: () => tenths('apart'), home: { apart: 0.9 } })];
  const rowOf = w => MIDY + 30 + across(w, Math.round(h.val.walkers)) * h.val.apart * ROW;
  function stand() {
    const n = Math.round(h.val.walkers), size = 0.75 + 0.5 * h.val.company, far = h.val.stride + h.val.fidget;
    for (const p of people) { const on = p.i < n, y = rowOf(p.i), a = Math.max(0.3, h.val.late - far), b = h.val.late + far; put(p.path, { d: `M${at(a)},${y}H${at(b) + 0.1}`, visibility: on ? 'visible' : 'hidden' }); put(p.g, { visibility: on ? 'visible' : 'hidden' }); put(p.body, { transform: `scale(${size})` }); put(p.text, { y: -72 * size }); if (p.was == null) p.ms = h.val.late + h.val.stride * Math.sin(p.i / Math.max(1, n) * 2 * Math.PI); }
    put(late, { transform: `translate(${at(h.val.late)},${RULE})` }); put(stride, { transform: `translate(${at(h.val.late + h.val.stride) + 26},${RULE})` }); put(apart, { transform: `translate(44,${MIDY + 30 + ROW * h.val.apart})` }); grips.forEach(g => g.tell()); draw();
  }
  function draw() { for (const p of people) { const step = Math.sin(at(p.ms) / 9) * 7; put(p.g, { transform: `translate(${at(p.ms).toFixed(1)},${rowOf(p.i).toFixed(1)})` }); put(p.legs[0], { d: `M0,-15L${step.toFixed(1)},0` }); put(p.legs[1], { d: `M0,-15L${(-step).toFixed(1)},0` }); const c = Math.round(p.cents), t = !c ? '' : msg(c > 0 ? 'panel-sharp' : 'panel-flat', { n: Math.abs(c) }); if (t !== p.said) { p.said = t; p.text.textContent = t; } } }
  stand();
  return () => {
    if (h.look()) stand(); if (!pace.due(root.performance.now())) return; const on = T.sounds(track), now = T.clock();
    if (!on) { if (people.some(p => p.cents)) { people.forEach(p => { p.cents = 0; }); draw(); } people.forEach(p => { if (p.was) p.was = null; }); return; }
    // (where each is, as the engine says; and from how fast that changes, how sharp it is heard)
    for (const p of people) { const v = face.seen && face.seen[p.i]; if (v == null || !(v > 0)) continue; const ms = Math.min(FAR, v * 38); if (p.was && now > p.was.at + 0.02) { const by = 1200 * Math.log2(Math.max(0.5, 1 - (ms - p.was.ms) / 1000 / (now - p.was.at))); p.cents += (by - p.cents) * Math.min(1, (now - p.was.at) * 6); p.was = { ms, at: now }; } else if (!p.was) p.was = { ms, at: now }; p.ms = ms; }
    draw();
  };
}
root.S88Classics.define('promenade', { face: 'geo', w: W, h: H, ink: INK, controls, tick: alive, eyes: ['walk1', 'walk2', 'walk3'],
  body: (P, face) => P.plate(0, 0, W, H, DEEP, 'satin', 2, 'cl-body') + P.plate(14, 14, W - 28, 62, DEEP, 'satin', 4, 'cl-inset') + P.plate(14, 326, W - 28, 372, SEA, 'satin', 5, 'cl-raised') + P.plate(14, 708, W - 28, 156, '#0e2523', 'satin', 7, 'cl-inset') + P.plate(176, 718, 986, 136, '#081413', 'satin', 3, 'cl-inset')
    + CH().stage('promenade', STAGE, picture()) + [0, 1, 2, 3].map(i => CH().pick(face, 'walkers', i, ['ALONE', 'ONE', 'TWO', 'THREE'][i], msg('panel-walkers', { n: i }), [700 + 114 * i, 96, 106, 36])).join(''),
  print: P => P.word('PROMENADE', 40, 53, { size: 17, track: 0.42, wide: 1.1, pen: 2, anchor: 'start' }) + head(P, 'OSCILLATOR', 34, 346, 346) + head(P, 'FILTER', 366, 676, 346) + head(P, 'THE PROMENADE', 696, 948, 346) + head(P, 'THE SIX', 968, 1146, 346) + head(P, 'ENVELOPE', 34, 346, 540) + head(P, 'LFO', 366, 676, 540) + head(P, 'OUT', 968, 1146, 540)
    + controls.filter(c => c.word).map(c => P.word(c.word, c.x, c.y + c.h / 2 + 11)).join('') + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 890 + 32 * i, 67, { size: 4.6 })).join('') + P.word('BANK', 862, 67, { size: 4.6 }) + P.word('PITCH', 58, 844) + P.word('WHEEL', 118, 844),
  programs: { x: 790, first: 890, by: 32, y: 50, cap: CREAM, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 58, y: 782, back: true, name: 'pitch wheel', cap: CREAM }, { k: 'wheel', x: 118, y: 782, name: 'modulation wheel', cap: CORAL }],
  keys: { x: 196, y: 727, low: 24, high: 96, white: '#f6f0de', black: '#143331' },
});
})(typeof window !== 'undefined' ? window : globalThis);
