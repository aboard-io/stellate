// TURNSTILE's panel (ui/kit/classic-lay.js, classic-hands.js): cream tiles and oxblood iron. Four oscillators, each with a colour, stand at the
// key each sounds; every way leads to the one gate, which is the filter, as wide as it is open now, as the engine says. A new key opens it
// for all of them. An oscillator is carried to another key by hand, which is its octave and its pitch, and it is heard on the way; the gate
// is taken by hand too: across is the cutoff, up is the peak: the handle goes where the hand goes. The keys that are lit are the ones held. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, TILE = '#e6dfcb', BOX = '#5e1a17', INK = '#2c1a14', PALE = 'rgba(250, 240, 220, 0.95)', AMBER = '#ffb245', CREAM = '#f3ecd8', COLOUR = ['#c0392b', '#c27c0e', '#2f7d4f', '#7a4b9e'], KEY = { as: 'key' };
const osc = n => ['OSCILLATOR ' + n, [['octave' + n, 'OCTAVE', { names: ['32', '16', '8', '4', '2'] }], ['wave' + n, 'WAVE', { names: ['TRI', 'T+S', 'SAW', 'SQUARE', 'WIDE', 'THIN'] }], ['freq' + n, 'PITCH'], ['mix' + n, 'LEVEL', { cap: COLOUR[n - 1] }]]];
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 112, cap: BOX, ...more }]);
const PROGRAMS = 'turnstile season queue turn platform sync late exact whistle crush stile glide hum conductor ferry exit'.split(' ').map(n => (n === 'turnstile' ? n : 'turnstile-' + n));
// ---- the station: the keys, the four under them, the gate at the foot. A phone shows four octaves, a desk six
const BLACK = [1, 3, 6, 8, 10], make = o => ({ ...o, KEY: (o.w - 2 * o.X) / (o.HIGH - o.LOW + 1) }), desk = make({ w: 880, h: 240, X: 20, TOP: 54, TALL: 26, LOW: 24, HIGH: 96, SILL: 192, LEAF: 118, ONE: 104, NEXT: 40, FALL: 0, FOOT: 24, LIFT: 60 }), phone = make({ w: 380, h: 346, X: 8, TOP: 14, TALL: 34, LOW: 36, HIGH: 84, SILL: 280, LEAF: 92, ONE: 78, NEXT: 34, FALL: 30, FOOT: 30, LIFT: 90 });
const picture = D => `${Array.from({ length: D.HIGH - D.LOW + 1 }, (_, i) => { const b = BLACK.includes((D.LOW + i) % 12); return `<rect class="tn-key${b ? ' is-black' : ''}" data-tn-key="${D.LOW + i}" x="${(D.X + D.KEY * i).toFixed(2)}" y="${D.TOP}" width="${(D.KEY - 0.8).toFixed(2)}" height="${b ? D.TALL * 0.62 : D.TALL}" rx="1.5"/>`; }).join('')}
  ${COLOUR.map((c, i) => `<path class="tn-way" data-tn-way="${i}" stroke="${c}"/>`).join('')}<path class="tn-out" data-tn-out/>${[-1, 1].map(s => `<rect class="tn-leaf" data-tn-leaf="${s}" y="${D.SILL - 5}" width="${D.LEAF}" height="10" rx="3"/>`).join('')}${[-1, 1].map(s => `<path class="tn-post" data-tn-post="${s}"/>`).join('')}
  ${COLOUR.map((c, i) => `<path class="tn-stem" data-tn-stem="${i}" stroke="${c}"/>`).join('')}${COLOUR.map((c, i) => `<g data-tn-one="${i}"><circle class="ch-reach" r="23"/><circle class="tn-ring" r="17" fill="${c}"/><circle class="ch-bead" r="12"/><text class="tn-name" y="5">${i + 1}</text></g>`).join('')}${CH().bead('data-tn-gate', 13, 'x')}`;
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, { SILL, LEAF, LOW, HIGH } = D, GATE = D.w / 2, keyX = n => D.X + D.KEY * (Math.max(LOW, Math.min(HIGH, n)) - LOW + 0.5);
  const T = root.S88True, h = CH().of(box, track, face, hand), pace = T.pace(box), U = T.units(() => (T.sounds(track) ? { t: track } : null)), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, q = s => box.querySelector(s), all = s => [...box.querySelectorAll(s)];
  const ways = all('[data-tn-way]'), stems = all('[data-tn-stem]'), ones = all('[data-tn-one]'), leaves = all('[data-tn-leaf]'), posts = all('[data-tn-post]'), keys = new Map(all('[data-tn-key]').map(e => [+e.dataset.tnKey, e])), gate = q('[data-tn-gate]'), out = q('[data-tn-out]');
  const OCT = 10.3, wide = v => (Math.log2(v) - 4) / OCT, reach = LEAF - 12; let now = '', lit = [], base = [60, 60, 60, 60], held = -1; // (the gate is shut at 16 Hz and quite open at 20,000)
  /** how far an oscillator sounds from the key it has, in semitones; and the octave and pitch that put it so far. FINE: what it is out of tune by, which a hand on the keys leaves alone */
  const off = i => 12 * (Math.round(h.val['octave' + (i + 1)]) - 2) + h.val['freq' + (i + 1)], fine = v => v - Math.round(v);
  const apart = (i, semis, out) => { const o = Math.max(0, Math.min(4, Math.round(semis / 12) + 2)); return { ['octave' + (i + 1)]: o, ['freq' + (i + 1)]: +Math.max(-7, Math.min(7, semis - 12 * (o - 2) + out)).toFixed(3) }; }, whole = i => Math.round(off(i));
  const far = (i, s) => Math.max(-30, Math.min(30, Math.max(LOW - base[i], Math.min(HIGH - base[i], s))));
  const g = h.grip(gate, { x: { k: 'cutoff', per: OCT / reach, log: true }, y: { k: 'emphasis', per: 1 / D.LIFT, step: 0.01, key: 0.05 }, name: msg('panel-gate'), says: () => msg('panel-gate-said', { hz: Math.round(h.val.cutoff), n: (h.val.emphasis * 10).toFixed(1) }) });
  const grips = ones.map((el, i) => h.grip(el, { name: msg('panel-oscillator', { n: i + 1 }), says: () => root.S88.noteName(base[i] + whole(i)), note: 60, home: { ['octave' + (i + 1)]: 2, ['freq' + (i + 1)]: 0 },
    also: () => (h.val['mix' + (i + 1)] > 0.02 ? {} : { ['mix' + (i + 1)]: 0.7 }), free: { k: 'freq' + (i + 1), grab: () => { held = i; return { from: whole(i), out: fine(off(i)) }; }, move: (was, dx) => apart(i, far(i, Math.round(was.from + dx / D.KEY)), was.out), key: (across, up) => apart(i, far(i, whole(i) + (up ? 12 * up : across)), fine(off(i))), done: () => { held = -1; now = ''; } } }));
  /** where each hangs: under its key, and beside or under the others that are there */
  const places = at => {
    const lo = 24, hi = D.w - 24, order = [0, 1, 2, 3].sort((a, b) => keyX(at[a]) - keyX(at[b]) || a - b), x = order.map(i => keyX(at[i]));
    // (those on one key stand to both sides of it, and nobody outside the drawing)
    const groups = []; for (const q of x) { groups.push({ at: q, n: 1 }); for (;;) { const b = groups[groups.length - 1], a = groups[groups.length - 2]; if (!a || b.at - a.at >= D.NEXT * (a.n + b.n) / 2) break; groups.splice(-2, 2, { at: (a.at * a.n + b.at * b.n) / (a.n + b.n), n: a.n + b.n }); } }
    let j = 0; for (const g of groups) for (let k = 0; k < g.n; ++k) x[j++] = g.at + D.NEXT * (k - (g.n - 1) / 2);
    for (let k = 0; k < 4; ++k) x[k] = Math.max(x[k], lo, k ? x[k - 1] + D.NEXT : lo); for (let k = 3; k >= 0; --k) x[k] = Math.min(x[k], hi, k < 3 ? x[k + 1] - D.NEXT : hi);
    const xy = []; order.forEach((i, k) => { xy[i] = [x[k], D.ONE + (D.FALL && k % 2 ? D.FALL : 0)]; }); return xy;
  };
  /** HAS: the keys the four have; how loud each is, how open the gate is and how loud it is beyond */
  function draw(has, mix, open, loud, down) {
    const other = has.some((n, i) => n !== base[i]); base = has; if (other) grips.forEach(x => x.tell()); const at = has.map((n, i) => n + whole(i)), key = [has, at, mix.map(v => v.toFixed(2)), open.toFixed(3), loud.toFixed(2), down].join('|'); if (key === now) return; now = key; const xy = places(at), half = Math.max(2, reach * open);
    ways.forEach((e, i) => { const [x, y] = xy[i], to = GATE + (i - 1.5) * Math.min(22, half * 0.42); put(e, { d: `M${x},${y}C${x},${y + 52} ${to},${SILL - 62} ${to},${SILL - 8}`, opacity: (0.2 + 0.8 * Math.min(1, mix[i] * 1.6)).toFixed(2) }); put(stems[i], { d: `M${keyX(at[i])},${D.TOP + D.TALL - 5}L${x},${y}` }); put(ones[i], { transform: `translate(${x.toFixed(1)},${y})` }); ones[i].classList.toggle('is-faint', mix[i] <= 0.02); });
    leaves.forEach((e, i) => put(e, { x: i ? GATE + half : GATE - half - LEAF })); put(out, { d: `M${GATE - half},${SILL + 5}H${GATE + half}L${GATE + half * 1.5 + 14},${D.h}H${GATE - half * 1.5 - 14}Z`, opacity: Math.min(1, loud).toFixed(2) });
    for (const n of lit) keys.get(n)?.classList.remove('is-down'); lit = down ? [...new Set(has.filter((_, i) => mix[i] > 0.02))] : []; for (const n of lit) keys.get(n)?.classList.add('is-down');
  }
  function stand() { const e = 14 + 0.73 * D.LIFT * h.val.emphasis; posts.forEach((p, i) => { const x = GATE + (i ? 1 : -1) * (LEAF + 6); put(p, { d: `M${x - 7},${SILL + 14}V${SILL - 6}L${x},${SILL - e}L${x + 7},${SILL - 6}V${SILL + 14}Z` }); }); put(gate, { transform: `translate(${GATE + 12 + reach * wide(h.val.cutoff)},${SILL + D.FOOT - D.LIFT * h.val.emphasis})` }); g.tell(); grips.forEach(x => x.tell()); now = ''; }
  const mixOf = () => [1, 2, 3, 4].map(i => 0.5 * h.val['mix' + i]), still = () => draw(held < 0 ? [60, 60, 60, 60] : base, mixOf(), Math.max(0, Math.min(1, wide(h.val.cutoff))), 0, false);
  stand(); still();
  const see = () => {
    const moved = h.look(); if (moved) stand(); if (!pace.due(root.performance.now(), moved)) return; const s = T.sounds(track) ? U.said(face.name) || U.said('turnstile') : null;
    if (!s || s.length < 12) { still(); return; }
    draw([...s.slice(2, 6)].map(Math.round), [...s.slice(6, 10)].map(v => v * 1.4), s[10], s[11], s[0] > 0);
  };
  see.pause = U.stop; return see;
}
const SHARE = [['ALL ON ONE', 'panel-share-all'], ['SHARED OUT', 'panel-share-shared'], ['IN TURN', 'panel-share-turn']];
root.S88ClassicLay.define('turnstile', { name: 'TURNSTILE', face: 'din', ink: INK, knob: BOX, point: CREAM, wheel: CREAM, key: CREAM, lit: AMBER, list: PROGRAMS, per: 8, tick: alive,
  groups: {
    osc1: osc(1), osc2: osc(2), osc3: osc(3), osc4: osc(4),
    gate: ['THE GATE', [['cutoff', 'CUTOFF', { r: 21, R: 24 }], ['emphasis', 'PEAK'], ['contour', 'ENVELOPE'], ['follow', 'KEYS'], ['noise', 'NOISE'], ['drive', 'DRIVE']]],
    with: ['TOGETHER', [['sync2', 'SYNC 2', KEY], ['slow4', 'SLOW 4', KEY], '|', ['again', 'AGAIN', KEY]]],
    filter: ['FILTER', fades([['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']])], loud: ['LOUDNESS', fades([['loud_attack', 'A'], ['loud_decay', 'D'], ['loud_sustain', 'S'], ['loud_let_go', 'R']], { cap: CREAM })],
    bend: ['WHEEL, FROM 4', [['mod_pitch', 'PITCH', KEY], ['mod_filter', 'FILTER', KEY]]],
    four: ['THE FOUR', [['unwell', 'UNWELL'], ['touch', 'TOUCH'], ['glide', 'GLIDE']]], out: ['OUT', [['tune', 'TUNE'], ['volume', 'VOLUME', { r: 20 }]]],
    wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'modulation wheel', cap: AMBER }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 880, 240], areas: [[926, 62, 228, 218, ['four', 'out']], [20, 304, 1140, 122, ['osc1 osc2 osc3 osc4']], [20, 436, 1140, 148, ['gate filter loud with bend']], [24, 594, 112, 122, ['wheels']]], bands: [[0, 0, 1180, 48, PALE], [0, 590, 1180, 134, PALE]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#f6f0de', black: '#2a100e' } },
  phone: { h: 346, room: 44, order: ['gate', 'osc1', 'osc2', 'osc3', 'osc4', 'filter with', 'loud bend', 'four out', 'wheels'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? TILE : BOX, 'satin', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 298, G.w - 24, 288, TILE, 'satin', 5, 'cl-raised') + P.plate(912, 50, 256, 240, TILE, 'satin', 6, 'cl-raised') + P.plate(138, 592, 1024, 128, '#120706', 'satin', 3, 'cl-inset'))
    + CH().stage('turnstile', G.box, picture(G.phone ? phone : desk)) + SHARE.map(([t, id], i) => CH().pick(face, 'share', i, t, msg(id), G.phone ? [10 + 122 * i, G.room, 116, 44] : [32 + 124 * i, 60, 116, 36])).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
