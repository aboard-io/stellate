// PROMENADE's panel (ui/kit/classic-lay.js, classic-hands.js): sea-green enamel, and over it the front itself. The one in red is the voice as it is; the others
// play the same a little later, and stand as far behind as they are late, by the engine's own delay. They walk to and fro: whoever comes
// nearer is heard a little sharp, whoever goes away a little flat, as a bell on a passing train is, and that is all a chorus is. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, SEA = '#2f6a67', DEEP = '#143331', CREAM = '#f3ecd8', CORAL = '#e8795a', INK = 'rgba(246, 240, 222, 0.96)', AMBER = '#ffb245', KEY = { as: 'key' }, C = { cap: CORAL }, FAR = 38;
const PROGRAMS = 'promenade deckchairs pier crowd whistle organist gulls ices brass undertow penny fog railings bathing seasick lamps'.split(' ').map(n => (n === 'promenade' ? n : 'promenade-' + n));
/** AT: where somebody so many ms late stands, and MS back. On a phone the first few are as far apart as at a desk, and those far behind closer. LINE where the first stands; each of the others has a way of their own beside it, BASE from the next
 *  even in the middle and ROW more when they are APART. SIZE how tall, RAIL the railing, RULE the ms, NUM its figures, WAY the reach of their walk */
const desk = { X: 124, LINE: 128, BASE: 20, ROW: 20, SIZE: 0.6, RAIL: 50, RULE: 186, NUM: 20, WAY: 224, APART: 44, TICKS: [0, 5, 10, 15, 20, 25, 30, 35], at: ms => 124 + 25.8 * ms, ms: x => (x - 124) / 25.8 };
const phone = { X: 66, LINE: 200, BASE: 30, ROW: 40, SIZE: 0.85, RAIL: 100, RULE: 304, NUM: 25, WAY: 356, APART: 24, TICKS: [0, 1, 5, 10, 20, 35], at: ms => 66 + 46.5 * Math.sqrt(Math.max(0, ms)), ms: x => (Math.max(0, x - 66) / 46.5) ** 2 };
const across = (w, n) => (n < 2 ? (n === 1 ? 0.6 : 0) : 2 * w / (n - 1) - 1);
const someone = (more, cls = '') => `<g ${more}><path class="pr-leg" data-pr-leg/><path class="pr-leg" data-pr-leg/><path class="pr-one ${cls}" d="M-9,-14L-6,-42C-5,-47 5,-47 6,-42L9,-14Z"/><circle class="pr-one ${cls}" cy="-53" r="7"/><path class="pr-one ${cls}" d="M-11,-56H11V-58H6L5,-65H-5L-6,-58H-11Z"/></g>`;
const picture = (D, w, h) => `<rect width="${w}" height="${h}" fill="#f4e6c6"/><rect y="${D.RAIL - 14}" width="${w}" height="${h}" fill="#8fb39b"/><rect y="${D.RAIL + 8}" width="${w}" height="${h}" fill="#d9b98b"/><path class="pr-rail" d="M0,${D.RAIL}H${w}M0,${D.RAIL + 12}H${w}"/>${Array.from({ length: Math.ceil(w / 48) }, (_, i) => `<path class="pr-rail" d="M${24 + 48 * i},${D.RAIL - 2}V${D.RAIL + 24}"/>`).join('')}${[0, 26, 52].map(y => `<path class="pr-board" d="M0,${D.RAIL + 42 + y}H${w}"/>`).join('')}
  <path class="pr-scale" d="M${D.at(0)},${D.RULE}H${D.at(FAR)}${D.TICKS.map(t => `M${D.at(t).toFixed(1)},${D.RULE - 5}v10`).join('')}"/>${D.TICKS.map(t => `<text x="${D.at(t).toFixed(1)}" y="${D.RULE + D.NUM}">${t}</text>`).join('')}<text data-pr-says ${D === desk ? `x="${D.at(2.5)}" y="${D.RULE + D.NUM}"` : `x="${w - 12}" y="${D.RULE - 14}" style="text-anchor:end"`}></text>
  ${someone(`transform="translate(${D.at(0)},${D.LINE}) scale(${1.25 * D.SIZE})"`, 'is-first')}${[0, 1, 2].map(i => `<path class="pr-path" data-pr-path="${i}"/>`).join('')}${[0, 1, 2].map(i => `<g data-pr-walker="${i}">${someone('data-pr-body')}<text y="-72"></text></g>`).join('')}
  <path class="pr-scale" d="M${D.APART},${D.LINE + D.BASE}v${D.ROW}"/><text x="${D.APART}" y="${D.LINE + D.BASE + D.ROW + 26}">${msg('panel-apart-word')}</text><path class="pr-reach" data-pr-reach/>${CH().bead('data-pr-apart', 11, 'v')}${CH().bead('data-pr-late', 13, 'h')}${CH().bead('data-pr-stride', 11, 'h')}`;
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, { at, LINE, ROW, RULE } = D, T = root.S88True, h = CH().of(box, track, face, hand), pace = T.pace(box), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, q = s => box.querySelector(s), tenths = k => msg('panel-tenths', { n: Math.round(h.val[k] * 10) });
  const people = [0, 1, 2].map(i => { const g = q(`[data-pr-walker="${i}"]`), legs = [...g.querySelectorAll('[data-pr-leg]')]; return { i, g, legs, body: g.querySelector('[data-pr-body]'), text: g.querySelector('text'), path: q(`[data-pr-path="${i}"]`), ms: 0, was: null, cents: 0, said: '' }; }), late = q('[data-pr-late]'), stride = q('[data-pr-stride]'), apart = q('[data-pr-apart]'), reach = q('[data-pr-reach]');
  q('[data-pr-says]').textContent = msg('panel-behind'); q('.is-first').parentNode.querySelectorAll('[data-pr-leg]').forEach((l, i) => put(l, { d: `M0,-15L${i ? 4 : -4},0` }));
  const grips = [h.grip(late, { x: { k: 'late', place: at, back: D.ms, step: 0.05, key: 0.25 }, name: msg('panel-late'), says: () => msg('panel-ms', { n: h.val.late.toFixed(1) }), home: { late: 4.5 } }),
    h.grip(stride, { x: { k: 'stride', place: v => at(Math.min(FAR, h.val.late + v)), back: x => D.ms(x) - h.val.late, step: 0.05, key: 0.1 }, name: msg('panel-stride'), says: () => msg('panel-ms', { n: h.val.stride.toFixed(1) }), home: { stride: 1.8 } }),
    h.grip(apart, { y: { k: 'apart', per: -1 / ROW, step: 0.01, key: -0.05 }, name: msg('panel-apart'), says: () => tenths('apart'), home: { apart: 0.9 } })];
  const rowOf = w => LINE + across(w, Math.round(h.val.walkers)) * (D.BASE + h.val.apart * ROW);
  function stand() {
    const n = Math.round(h.val.walkers), size = D.SIZE * (0.75 + 0.5 * h.val.company), far = h.val.stride + h.val.fidget;
    for (const p of people) { const on = p.i < n, y = rowOf(p.i), a = Math.max(0.3, h.val.late - far), b = Math.min(FAR, h.val.late + far); put(p.path, { d: `M${at(a)},${y}H${at(b) + 0.1}`, visibility: on ? 'visible' : 'hidden' }); put(p.g, { visibility: on ? 'visible' : 'hidden' }); put(p.body, { transform: `scale(${size})` }); put(p.text, { y: -72 * size }); if (p.was == null) p.ms = h.val.late + h.val.stride * Math.sin(p.i / Math.max(1, n) * 2 * Math.PI); }
    const end = at(Math.min(FAR, h.val.late + h.val.stride)); put(late, { transform: `translate(${at(h.val.late)},${RULE})` }); put(stride, { transform: `translate(${end},${D.WAY})` }); put(reach, { d: `M${at(Math.max(0, h.val.late - h.val.stride))},${D.WAY}H${end}M${at(h.val.late)},${RULE}V${D.WAY}` }); put(apart, { transform: `translate(${D.APART},${LINE + D.BASE + ROW * h.val.apart})` }); grips.forEach(g => g.tell()); draw();
  }
  function draw() { for (const p of people) { const x = at(p.ms), step = Math.sin(x / 9) * 7; put(p.g, { transform: `translate(${x.toFixed(1)},${rowOf(p.i).toFixed(1)})` }); put(p.legs[0], { d: `M0,-15L${step.toFixed(1)},0` }); put(p.legs[1], { d: `M0,-15L${(-step).toFixed(1)},0` }); const c = Math.round(p.cents), t = !c ? '' : msg(c > 0 ? 'panel-sharp' : 'panel-flat', { n: Math.abs(c) }); if (t !== p.said) { p.said = t; p.text.textContent = t; } if (t) put(p.text, { x: Math.min(0, G.box[2] - 54 - x).toFixed(1) }); } }
  stand();
  return () => {
    if (h.look()) stand(); if (!pace.due(root.performance.now())) return; const on = T.sounds(track), now = T.clock();
    if (!on) { if (people.some(p => p.cents)) { people.forEach(p => { p.cents = 0; }); draw(); } people.forEach(p => { if (p.was) p.was = null; }); return; }
    // (where each is, as the engine says; and from how fast that changes, how sharp it is heard)
    for (const p of people) { const v = face.seen && face.seen[p.i]; if (v == null || !(v > 0)) continue; const ms = Math.min(FAR, v * 38); if (p.was && now > p.was.at + 0.02) { const by = 1200 * Math.log2(Math.max(0.5, 1 - (ms - p.was.ms) / 1000 / (now - p.was.at))); p.cents += (by - p.cents) * Math.min(1, (now - p.was.at) * 6); p.was = { ms, at: now }; } else if (!p.was) p.was = { ms, at: now }; p.ms = ms; }
    draw();
  };
}
root.S88ClassicLay.define('promenade', { name: 'PROMENADE', face: 'geo', ink: INK, knob: CREAM, point: DEEP, wheel: CREAM, key: CREAM, lit: AMBER, list: PROGRAMS, per: 8, tick: alive, eyes: ['walk1', 'walk2', 'walk3'],
  groups: {
    osc: ['OSCILLATOR', [['octave', 'OCTAVE', { names: ['16', '8', '4'] }], ['width', 'WIDTH'], ['width_depth', 'BREATHES'], ['width_rate', 'HOW FAST'], ['sub', 'SUB'], ['noise', 'NOISE'], '|', ['saw', '', { as: 'keys', keys: [['saw', '', 'M-6,4L5,-4V4'], ['pulse', '', 'M-7,4V-4H0V4H7V-4']] }], ['sub_two', '2 DOWN', KEY]]],
    filter: ['FILTER', [['cutoff', 'CUTOFF', { r: 21, R: 24 }], ['resonance', 'RESONANCE'], ['env_amount', 'ENVELOPE'], ['follow', 'KEYS'], ['touch', 'TOUCH']]],
    walk: ['THE WALK', [['late', 'LATE', C], ['stride', 'STRIDE', C], ['pace', 'PACE', C], ['fidget', 'FIDGET', C], ['apart', 'APART', C], ['company', 'COMPANY', C]]],
    env: ['ENVELOPE', [...[['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']].map(([k, t]) => [k, t, { as: 'fader', h: 112, cap: CORAL }]), ['gate', 'KEY ALONE', KEY]]],
    lfo: ['LFO', [['lfo', 'SPEED'], ['lfo_wait', 'WAIT'], ['lfo_pitch', 'PITCH'], ['lfo_filter', 'FILTER'], ['lfo_loud', 'LOUDNESS']]],
    six: ['THE SIX', [['unwell', 'UNWELL'], ['glide', 'GLIDE'], ['tune', 'TUNE'], ['unison', 'UNISON', { as: 'key', mono: true }]]],
    out: ['OUT', [['volume', 'VOLUME', { r: 21 }]]],
    wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'modulation wheel', cap: CORAL }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 1140, 240], areas: [[20, 304, 1140, 140, ['osc filter walk']], [20, 450, 1140, 134, ['env lfo six out']], [24, 594, 112, 122, ['wheels']]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#f6f0de', black: '#143331' } },
  phone: { h: 392, room: 44, order: ['walk', 'osc', 'filter', 'env', 'lfo', 'six', 'out wheels'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? SEA : DEEP, 'satin', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 298, G.w - 24, 288, SEA, 'satin', 5, 'cl-raised') + P.plate(138, 592, 1024, 128, '#081413', 'satin', 3, 'cl-inset'))
    + CH().stage('promenade', G.box, picture(G.phone ? phone : desk, G.box[2], G.box[3])) + [0, 1, 2, 3].map(i => CH().pick(face, 'walkers', i, ['ALONE', 'ONE', 'TWO', 'THREE'][i], msg('panel-walkers', { n: i }), G.phone ? [10 + 91 * i, G.room, 87, 44] : [768 + 96 * i, 60, 90, 36])).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
