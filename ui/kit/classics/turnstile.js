// TURNSTILE's panel (ui/kit/classic-panel.js, classic-hands.js): cream tiles and oxblood iron. Four oscillators, each with a colour, stand at the
// key each has; every way leads to the one gate, which is the filter, as wide as it is open now, as the engine says. A new key opens it
// for all of them. The gate is taken by hand: across is the cutoff, up is the emphasis. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands;
const W = 1180, H = 876, TILE = '#e6dfcb', BOX = '#5e1a17', INK = '#2c1a14', PALE = 'rgba(250, 240, 220, 0.95)', AMBER = '#ffb245', CREAM = '#f3ecd8', R1 = 414, R2 = 608, TENS = [[0, '0'], [0.5, '5'], [1, '10']], COLOUR = ['#c0392b', '#c27c0e', '#2f7d4f', '#7a4b9e'];
const knob = (k, x, y, label, more) => ({ k, x, y, r: 17, model: 'knurl', cap: BOX, point: CREAM, label, w: 66, nums: TENS, ...more }), sw = (k, x, y, label, more) => ({ k, x, y, as: 'press', cap: CREAM, lit: AMBER, label, ...more }), fade = (k, x, word, cap = BOX) => ({ k, x, y: R2, as: 'fader', w: 32, h: 122, cap, label: '', word }), free = { nums: undefined };
const FEET = [[0, '32'], [0.25, '16'], [0.5, '8'], [0.75, '4'], [1, '2']], WAVES = [[0, 'TRI'], [0.2, 'T+S'], [0.4, 'SAW'], [0.6, 'SQ'], [0.8, 'WIDE'], [1, 'THIN']];
const osc = (n, x) => [{ k: 'octave' + n, x, y: R1 - 26, r: 15, model: 'selector', label: 'OCTAVE', w: 66, nums: FEET }, { k: 'wave' + n, x: x + 76, y: R1 - 26, r: 15, model: 'selector', label: 'WAVE', w: 82, nums: WAVES }, knob('freq' + n, x, R1 + 48, 'PITCH', { nums: [[0, '-7'], [0.5, '0'], [1, '7']] }), knob('mix' + n, x + 76, R1 + 48, 'LEVEL', { cap: COLOUR[n - 1] })];
const controls = [
  ...osc(1, 74), ...osc(2, 252), ...osc(3, 430), ...osc(4, 608), sw('sync2', 780, R1 - 26, 'SYNC 2'), sw('slow4', 780, R1 + 48, 'SLOW 4'), knob('noise', 846, R1 - 26, 'NOISE'), knob('drive', 846, R1 + 48, 'DRIVE'),
  { k: 'cutoff', x: 962, y: R1 + 4, r: 42, model: 'ribs', cap: BOX, point: CREAM, label: 'CUTOFF', w: 150, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] }, knob('emphasis', 1066, R1 - 26, 'EMPHASIS'), knob('contour', 1066, R1 + 48, 'CONTOUR'), knob('follow', 1126, R1 + 12, 'KEYS', { w: 50, r: 15 }),
  fade('attack', 74, 'A'), fade('decay', 116, 'D'), fade('sustain', 158, 'S'), fade('let_go', 200, 'R'), ...['loud_attack', 'loud_decay', 'loud_sustain', 'loud_let_go'].map((k, i) => fade(k, 284 + 42 * i, 'ADSR'[i], CREAM)), sw('again', 480, R2 - 6, 'AGAIN'),
  sw('mod_pitch', 580, R2 - 6, 'PITCH'), sw('mod_filter', 632, R2 - 6, 'FILTER'), knob('unwell', 750, R2 - 26, 'UNWELL'), knob('touch', 750, R2 + 48, 'TOUCH'), knob('glide', 836, R2 - 26, 'GLIDE'), knob('tune', 836, R2 + 48, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), knob('volume', 1030, R2 - 2, 'VOLUME', { r: 32, w: 110 }),
];
const PROGRAMS = 'turnstile season queue turn platform sync late exact whistle crush stile glide hum conductor ferry exit'.split(' ').map(n => (n === 'turnstile' ? n : 'turnstile-' + n));
const head = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.8, track: 0.3 }) + P.line(x0, y + 7, x1, y + 7);
// ---- the station, 1152 by 232: the keys along the top, the gate at the foot
const STAGE = [14, 84, 1152, 232], LOW = 24, HIGH = 96, KEY = 1088 / (HIGH - LOW + 1), keyX = n => 32 + KEY * (Math.max(LOW, Math.min(HIGH, n)) - LOW + 0.5), GATE = 576, SILL = 176, BLACK = [1, 3, 6, 8, 10], LEAF = 118;
const picture = () => `${Array.from({ length: HIGH - LOW + 1 }, (_, i) => { const b = BLACK.includes((LOW + i) % 12); return `<rect class="tn-key${b ? ' is-black' : ''}" data-tn-key="${LOW + i}" x="${(32 + KEY * i).toFixed(2)}" y="50" width="${(KEY - 1).toFixed(2)}" height="${b ? 13 : 21}" rx="1.5"/>`; }).join('')}
  ${COLOUR.map((c, i) => `<path class="tn-way" data-tn-way="${i}" stroke="${c}"/>`).join('')}<path class="tn-out" data-tn-out/><rect class="tn-leaf" data-tn-leaf="-1" y="${SILL - 4}" width="${LEAF}" height="9" rx="3"/><rect class="tn-leaf" data-tn-leaf="1" y="${SILL - 4}" width="${LEAF}" height="9" rx="3"/>
  <path class="tn-post" data-tn-post="-1"/><path class="tn-post" data-tn-post="1"/>${COLOUR.map((c, i) => `<g data-tn-one="${i}"><circle r="12" fill="${c}" stroke="#fff" stroke-width="1.5"/><text class="tn-name" y="4">${i + 1}</text></g>`).join('')}${CH().bead('data-tn-gate', 8)}`;
function alive(box, track, face) {
  const T = root.S88True, h = CH().of(box, track, face), pace = T.pace(box), U = T.units(() => (T.sounds(track) ? { t: track } : null)), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, q = s => box.querySelector(s), all = s => [...box.querySelectorAll(s)];
  const ways = all('[data-tn-way]'), ones = all('[data-tn-one]'), leaves = all('[data-tn-leaf]'), posts = all('[data-tn-post]'), keys = new Map(all('[data-tn-key]').map(e => [+e.dataset.tnKey, e])), gate = q('[data-tn-gate]'), out = q('[data-tn-out]');
  const OCT = 10.3, wide = v => (Math.log2(v) - 4) / OCT, reach = LEAF - 12; let now = '', lit = []; // (the gate is shut at 16 Hz and quite open at 20,000)
  const g = h.grip(gate, { x: { k: 'cutoff', per: OCT / reach, log: true }, y: { k: 'emphasis', per: 1 / 60, step: 0.01, key: 0.05 }, name: msg('panel-gate'), says: () => msg('panel-gate-said', { hz: Math.round(h.val.cutoff), n: (h.val.emphasis * 10).toFixed(1) }) });
  const places = has => { const seen = {}; return has.map((n, i) => { const k = seen[n] = (seen[n] || 0) + 1, many = has.filter(x => x === n).length; return [keyX(n) + (k - (many + 1) / 2) * 26, 92]; }); };
  /** where the four stand, how loud each is, how open the gate is and how loud it is beyond */
  function draw(has, mix, open, loud, down) {
    const key = [has, mix.map(v => v.toFixed(2)), open.toFixed(3), loud.toFixed(2), down].join('|'); if (key === now) return; now = key; const at = places(has), half = Math.max(2, reach * open);
    ways.forEach((e, i) => { const [x, y] = at[i], to = GATE + (i - 1.5) * Math.min(22, half * 0.42); put(e, { d: `M${x},${y}C${x},${y + 52} ${to},${SILL - 62} ${to},${SILL - 8}`, opacity: (0.12 + 0.88 * Math.min(1, mix[i] * 1.6)).toFixed(2) }); put(ones[i], { transform: `translate(${x},${y})`, opacity: mix[i] > 0.02 ? 1 : 0.35 }); });
    leaves.forEach((e, i) => put(e, { x: i ? GATE + half : GATE - half - LEAF })); put(out, { d: `M${GATE - half},${SILL + 5}H${GATE + half}L${GATE + half * 1.5 + 14},232H${GATE - half * 1.5 - 14}Z`, opacity: Math.min(1, loud).toFixed(2) });
    for (const n of lit) keys.get(n)?.classList.remove('is-down'); lit = down ? [...new Set(has.filter((_, i) => mix[i] > 0.02))] : []; for (const n of lit) keys.get(n)?.classList.add('is-down');
  }
  function stand() { const e = 14 + 44 * h.val.emphasis; posts.forEach((p, i) => { const x = GATE + (i ? 1 : -1) * (LEAF + 6); put(p, { d: `M${x - 7},${SILL + 14}V${SILL - 6}L${x},${SILL - e}L${x + 7},${SILL - 6}V${SILL + 14}Z` }); }); put(gate, { transform: `translate(${GATE + 12 + reach * wide(h.val.cutoff)},${SILL + 24 - 0.1 * e})` }); g.tell(); now = ''; }
  const mixOf = () => [1, 2, 3, 4].map(i => 0.5 * h.val['mix' + i]), still = () => draw([60, 60, 60, 60], mixOf(), Math.max(0, Math.min(1, wide(h.val.cutoff))), 0, false);
  stand(); still();
  const see = () => {
    const moved = h.look(); if (moved) stand(); if (!pace.due(root.performance.now(), moved)) return; const s = T.sounds(track) ? U.said(face.name) || U.said('turnstile') : null;
    if (!s || s.length < 12) { still(); return; }
    draw([...s.slice(2, 6)].map(Math.round), [...s.slice(6, 10)].map(v => v * 1.4), s[10], s[11], s[0] > 0);
  };
  see.pause = U.stop; return see;
}
const SHARE = [['ALL ON ONE', 'panel-share-all'], ['SHARED OUT', 'panel-share-shared'], ['IN TURN', 'panel-share-turn']];
root.S88Classics.define('turnstile', { face: 'din', w: W, h: H, ink: INK, controls, tick: alive, bands: [[14, 14, W - 28, 62, PALE], [14, 708, W - 28, 156, PALE]],
  body: (P, face) => P.plate(0, 0, W, H, BOX, 'satin', 2, 'cl-body') + P.plate(14, 14, W - 28, 62, BOX, 'satin', 4, 'cl-inset') + P.plate(14, 326, W - 28, 372, TILE, 'satin', 5, 'cl-raised') + P.plate(14, 708, W - 28, 156, '#2a100e', 'satin', 7, 'cl-inset') + P.plate(176, 718, 986, 136, '#120706', 'satin', 3, 'cl-inset')
    + CH().stage('turnstile', STAGE, picture()) + SHARE.map(([t, id], i) => CH().pick(face, 'share', i, t, msg(id), [26 + 124 * i, 90, 116, 34])).join(''),
  print: P => `<g style="--pt-ink:${PALE}">` + P.word('TURNSTILE', 40, 53, { size: 17, track: 0.42, wide: 1.1, pen: 2, anchor: 'start' }) + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 890 + 32 * i, 67, { size: 4.6 })).join('') + P.word('BANK', 862, 67, { size: 4.6 }) + P.word('PITCH', 58, 844) + P.word('WHEEL', 118, 844) + '</g>'
    + [1, 2, 3, 4].map(n => head(P, 'OSCILLATOR ' + n, -140 + 178 * n, 22 + 178 * n, 346)).join('') + head(P, 'WITH THEM', 748, 882, 346) + head(P, 'THE GATE', 900, 1150, 346) + head(P, 'FILTER', 48, 226, 540) + head(P, 'LOUDNESS', 258, 510, 540) + head(P, 'WHEEL, FROM 4', 540, 672, 540) + head(P, 'THE FOUR', 704, 882, 540) + head(P, 'OUT', 900, 1150, 540)
    + controls.filter(c => c.word).map(c => P.word(c.word, c.x, c.y + c.h / 2 + 11)).join(''),
  programs: { x: 790, first: 890, by: 32, y: 50, cap: CREAM, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 58, y: 782, back: true, name: 'pitch wheel', cap: CREAM }, { k: 'wheel', x: 118, y: 782, name: 'modulation wheel', cap: AMBER }],
  keys: { x: 196, y: 727, low: 24, high: 96, white: '#f6f0de', black: '#2a100e' },
});
})(typeof window !== 'undefined' ? window : globalThis);
