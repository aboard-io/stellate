// TAPROOT's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): walnut and bronze, with two windows of light-emitting
// dies in it and eight small lamps (ui/kit/display.js, docs/DISPLAYS.md). In the large one each oscillator is a source of rings, the first one's
// red and the second one's green, closer together the higher it is; and a tone that is divided by N makes every Nth of its rings a bright one, as every
// Nth turn is the only one that it makes. Where both colours fall there is amber. The rings run outward while it sounds, as bright as it is loud, and
// stand still when it does not. In the small one is a row for each of the four dividers: a mark at every beat it lets through, and they light when it
// comes round. What a hand takes on the glass is under what it moves. Beside them are the two rows of steps, and over each step its lamp, which
// burns while the step is the one that is heard.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, DP = () => root.S88Display, WALNUT = '#6a4126', BRONZE = '#43362d', PALE = '#efe5cf', INK = '#2a1d14', LAMP = '#ffc857', BRASS = '#c8a468', ROW = ['#ff8058', '#a9d37c'];
const KEY = (r, i) => 'ab'[r] + (i + 1), beats = (V, i) => 1 + Math.round(V.raw('ring' + (i + 1))), DIV = Array.from({ length: 16 }, (_, i) => 'over ' + (i + 1));
/** FIELD and DIVIDE the two windows, PIT from die to die. SRC the middles of the two sources and RINGS how far down from the glass's top, NEAR the first one's rings in dies.
 *  Under them the handles: HAND their line and GO how far up and down of it, OSC and OUT where an oscillator's and its two tones' are in its half, and by OUT[2] a tone's level.
 *  A divider's row is LINE high, its first mark at FROM, one beat BY; its two keys at TO. STEP the middle of the steps, TALL how far they go, X8 where the first is, FOUR between the two rows */
const desk = { FIELD: [10, 10, 470, 370], PIT: 8.1, SRC: [134, 356], RINGS: 128, NEAR: 4, HAND: 322, GO: 34, OSC: 32, OUT: [96, 176, 18], DIVIDE: [506, 10, 234, 184], P2: 6.5, LINE: 46, FROM: 13, BY: 13, TO: [769, 811], STEP: 306, TALL: 48, X8: 526, B8: 40, FOUR: 14, LAMPS: 228, H: 390 };
const phone = { FIELD: [10, 10, 360, 250], PIT: 7.5, SRC: [100, 280], RINGS: 76, NEAR: 3.6, HAND: 204, GO: 34, OSC: 24, OUT: [78, 142, 10], DIVIDE: [10, 444, 252, 184], P2: 6.5, LINE: 46, FROM: 13, BY: 13, TO: [293, 341], STEP: 362, TALL: 40, X8: 26, B8: 44, FOUR: 8, LAMPS: 288, H: 644 };
function scene(G) {
  const D = G.phone ? phone : desk, { SRC, HAND, GO, TALL, TO } = D, [FX, FY, FW, FH] = D.FIELD, [DX, DY, DW, DH] = D.DIVIDE, cols = Math.round(FW / D.PIT), rows = Math.round(FH / D.PIT), c2 = Math.round(DW / D.P2), r2 = Math.round(DH / D.P2), [BX, BY] = G.box, at = q => [q[0] + BX, q[1] + BY, q[2], q[3]];
  const half = i => FX + (i >> 1) * FW / 2, over = d => HAND - GO + 2 * GO * (d - 1) / 15, high = v => HAND + GO - 2 * GO * v, x8 = k => D.X8 + D.B8 * k + (k > 3 ? D.FOUR : 0), line = i => DY + D.LINE * (i + 0.5), div = (V, i) => 1 + Math.round(V.raw('root' + (i + 1))), root_ = (V, i) => [half(i) + D.OUT[i & 1] + D.OUT[2] * (2 * V.raw(`root${i + 1}_vol`) - 1), over(div(V, i))];
  const light = { html: `${DP().screen(at(D.FIELD), ' data-tp="field"')}${DP().shine(at(D.FIELD), 'is-flat')}${DP().house('window', at(D.FIELD))}${DP().screen(at(D.DIVIDE), ' data-tp="divide"')}${DP().shine(at(D.DIVIDE), 'is-flat')}${DP().house('window', at(D.DIVIDE))}${DP().screen([BX + x8(0) - 40, BY + D.LAMPS - 40, x8(7) - x8(0) + 80, 80], ' data-tp="lamps"')}`, tick(box, track, V) {
    const T = root.S88True, el = n => box.querySelector(`[data-tp="${n}"]`), field = DP().view(el('field'), 'leds', { w: FW, h: FH, cols, rows }), divide = DP().view(el('divide'), 'leds', { w: DW, h: DH, cols: c2, rows: r2, steps: 12 }), lamps = DP().bulbs(el('lamps'), { w: x8(7) - x8(0) + 80, h: 80, size: 36, at: Array.from({ length: 8 }, (_, k) => [40 + x8(k) - x8(0), 40]) }), pace = T.pace(box), glows = el('lamps'); let run = 0, warm = true, drawn = '', soft = 0; lamps.there.then(() => { warm = true; });
    const each = ([a, b, ...more], held) => {
      const loud = more[4], on = loud != null && loud > 0.008, key = ['vol1', 'vol2', 'ring1', 'ring2', 'ring3', 'ring4', 'to1', 'to2', 'to3', 'to4', ...[1, 2, 3, 4].flatMap(i => ['root' + i, `root${i}_vol`]), 'freq2'].map(k => V.raw(k).toFixed(3)).join() + (held || '');
      field.tick(key, on, (cells, _, secs) => {
        soft += ((on ? Math.sqrt(clamp(loud)) : 0) - soft) * Math.min(1, secs * 12); run = on ? run + secs * 8 : run; const lit = 0.92 + 0.40 * soft, mine = held && /^(tree|root)/.test(held) ? (held[0] === 't' ? +held[4] : +held[4] >> 1) : -1;
        for (let o = 0; o < 2; ++o) {
          // (every ring is a turn of the oscillator, which its row of steps may move by octaves; a tone that is divided by N has the ones that N goes into, and a row of steps may move N)
          const own = V.raw('vol' + (o + 1)), step = Math.round((o ? b : a) || 0), moved = on && V.raw('run') >= 0.5 && Math.round(V.raw(`row${o + 1}_into`)) >= 1 && V.raw('range') >= 0.5 ? -Math.round(V.raw(KEY(o, step)) * 8) : 0, tones = [2 * o, 2 * o + 1].map(i => [clamp(div(V, i) + moved, 1, 16), V.raw(`root${i + 1}_vol`)]).filter(q => q[1] > 0.02);
          const sung = on && V.raw('run') >= 0.5 && Math.round(V.raw(`row${o + 1}_into`)) !== 1 ? V.raw(KEY(o, step)) * V.raw('range') : 0, near = clamp(D.NEAR / 2 ** ((o ? V.raw('freq2') / 12 : 0) + sung), 2.6, 9), cx = (SRC[o] - FX) / FW * cols - 0.5, cy = D.RINGS / FH * rows - 0.5, much = Math.max(own, ...tones.map(q => q[1])), far = (G.phone ? 6 : 9) + 9 * much, bright = lit * (mine >= 0 && mine !== o ? 0.45 : 1), end = Math.min(rows, Math.round((HAND - GO - 20 - FY) / FH * rows)); if (much < 0.02) continue;
          for (let r = 0; r < end; ++r) for (let c = 0; c < cols; ++c) {
            const d = Math.hypot(c - cx, r - cy), t = (d - run) / near, j = Math.round(t), away = Math.abs(t - j) * near; if (away > 0.95 || d > far * 1.7) continue;
            let v = own * 0.5; for (const [n, l] of tones) if (((j % n) + n) % n === 0) v = Math.max(v, 0.3 + 0.7 * l); v *= bright * (1 - away * away) * Math.exp(-((d / far) ** 2) * 0.55); if (v > 0.06) cells[2 * (c + r * cols) + o] = Math.min(1, v);
          } }
      }, !!held);
      divide.tick(key, on, cells => {
        const set = (c, r, p, q) => { if (c >= 0 && c < c2 && r >= 0 && r < r2) { const i = 2 * (c + r * c2); cells[i] = Math.max(cells[i], p); cells[i + 1] = Math.max(cells[i + 1], q); } };
        for (let i = 0; i < 4; ++i) { const n = beats(V, i), use = Math.round(V.raw('to' + (i + 1))), hit = on && use ? clamp(more[i] || 0) : 0, mid = Math.floor((line(i) - 11 - DY) / D.P2 - 0.5), glow = use ? 0.5 + 0.5 * hit : 0.36; for (let k = 0; k <= 16; ++k) { const c = Math.round((D.FROM + D.BY * k) / D.P2 - 0.5), is = k % n === 0; if (is) for (const r of use ? [-1, 0, 1] : [0]) set(c, mid + r, use & 1 || !use ? glow : 0, use & 2 || !use ? glow : 0); else set(c, mid, k % 4 ? 0.20 : 0.36, k % 4 ? 0.11 : 0.20); /* (every fourth beat plainer, to count by) */ } }
      }, !!held);
      const now = on ? `${Math.round(a)},${Math.round(b)}` : ''; if (now !== drawn) { drawn = now; warm = true; } if (warm) { const secs = pace.due(root.performance.now()); if (secs) { lamps.still = T.still(); warm = lamps.show(Array.from({ length: 8 }, (_, k) => (on && (k < 4 ? a != null && Math.round(a) === k : b != null && Math.round(b) === k - 4) ? 1 : 0)), secs); glows.dataset.dpFrames = String(lamps.frames); } }
    };
    each.pause = () => { field.pause(); divide.pause(); }; return each;
  } };
  const slot = k => `<path d="M${f(x8(k))},${D.STEP - TALL}V${D.STEP + TALL}" stroke="#0d0907" stroke-width="9" stroke-linecap="round"/><path d="M${f(x8(k) + 1.6)},${D.STEP - TALL}V${D.STEP + TALL}" stroke="#7b6a5b" stroke-opacity="0.5" stroke-width="0.8"/><path d="M${f(x8(k) - 14)},${D.STEP}h6M${f(x8(k) + 8)},${D.STEP}h6M${f(x8(k) - 12)},${D.STEP - TALL}h4M${f(x8(k) + 8)},${D.STEP - TALL}h4M${f(x8(k) - 12)},${D.STEP + TALL}h4M${f(x8(k) + 8)},${D.STEP + TALL}h4" stroke="${PALE}" stroke-opacity="0.8" stroke-width="1.2"/>`;
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 13, eyes: ['step_a', 'step_b', 'beat1', 'beat2', 'beat3', 'beat4', 'loud'], light,
    art: V => [0, 1].map(o => S.word(`ROW ${o + 1}`, x8(4 * o + 1.5), D.STEP + TALL + 27, PALE, 9.4)).join('') + Array.from({ length: 8 }, (_, k) => slot(k)).join(''),
    // (under the rings, clear of them: an oscillator's level, and for each of its tones a tab that says what it is divided by, down for more, and to the right for its level)
    grips: [...SRC.map((_, o) => ({ id: 'tree' + o, say: 'Oscillator ' + (o + 1), y: 'vol' + (o + 1), hit: [22, 22], at: V => [half(2 * o) + D.OSC, high(V.raw('vol' + (o + 1)))], art: () => DP().ring('v'), to: (px, py) => ({ ['vol' + (o + 1)]: (HAND + GO - py) / (2 * GO) }) })),
      ...[0, 1, 2, 3].map(i => ({ id: 'root' + i, say: `Divided tone ${(i & 1) + 1} of oscillator ${(i >> 1) + 1}`, y: 'root' + (i + 1), x: `root${i + 1}_vol`, step: { ['root' + (i + 1)]: 1 }, words: { ['root' + (i + 1)]: DIV }, hit: 22, at: V => root_(V, i),
        art: V => DP().tab('1/' + div(V, i), 34, 20, 'sc-bead', 'x'), to: (px, py) => ({ ['root' + (i + 1)]: Math.round(clamp((py - HAND + GO) / (2 * GO)) * 15) / 15, [`root${i + 1}_vol`]: (px - half(i) - D.OUT[i & 1] + D.OUT[2]) / (2 * D.OUT[2]) }) })),
      // (a divider's handle is under its second mark: as many beats from the first as it takes to come round)
      ...[0, 1, 2, 3].map(i => ({ id: 'ring' + i, say: 'Divider ' + (i + 1), x: 'ring' + (i + 1), step: { ['ring' + (i + 1)]: 1 }, words: { ['ring' + (i + 1)]: DIV.map((_, k) => 'once in ' + (k + 1)) }, hit: [18, 18], at: V => [DX + D.FROM + D.BY * beats(V, i), line(i) + 9], art: V => DP().ring(String(beats(V, i)), 9.5), to: px => ({ ['ring' + (i + 1)]: (Math.round(clamp((px - DX - D.FROM) / D.BY, 1, 16)) - 1) / 15 }) })),
      ...[0, 1, 2, 3].flatMap(i => [1, 2].map(r => { const on = V => !!(Math.round(V.raw('to' + (i + 1))) & r), k = 'to' + (i + 1); return { id: `to${i}-${r}`, say: `Divider ${i + 1} moves row ${r} on`, pressed: on, hit: [20, 20], at: () => [TO[r - 1], line(i)],
        art: V => cap(G.phone ? 42 : 36, G.phone ? 42 : 36, String(r), on(V), ROW[r - 1]), press: V => ({ [k]: (Math.round(V.raw(k)) ^ r) / 3 }) }; })),
      ...[0, 1].flatMap(r => [0, 1, 2, 3].map(i => ({ id: KEY(r, i), say: `${r ? 'Second' : 'First'} row, step ${i + 1}`, y: KEY(r, i), hit: [22, 22], at: V => [x8(4 * r + i), D.STEP - TALL * V.raw(KEY(r, i))], art: () => TAB, to: (px, py) => ({ [KEY(r, i)]: ((D.STEP - py) / TALL + 1) / 2 }) })))] });
}
/** a fader's cap, which a hand moves */
const TAB = `<rect x="-15" y="-6.5" width="33" height="18" rx="4" fill="#000" fill-opacity="0.38"/><rect class="sc-bead dp-tab" x="-16" y="-9" width="32" height="18" rx="3.4"/><path d="M-15,-6.2V-6Q-15,-8.2 -12.6,-8.2H12.6Q15,-8.2 15,-6" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="1.3"/><path d="M-15,-5.2H15V-2.2H-15zM-15,2.2H15V5.4H-15z" fill="#fff" fill-opacity="0.14"/><path d="M-15.4,6.4H15.4V7Q15,8.6 12.6,8.6H-12.6Q-15,8.6 -15.4,7z" fill="#000" fill-opacity="0.32"/><path d="M-13,0H13" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
/** a moulded key in the drawing, W by H about its middle */
const cap = (w, h, word, on, lit) => `<rect class="sc-key" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5.4" style="fill:${on ? lit : PALE};stroke:none"/><foreignObject x="${-w / 2 - 8}" y="${-h / 2 - 8}" width="${w + 16}" height="${h + 16}"><i class="dp-cap${on ? ' is-in' : ''}"></i></foreignObject>${S.word(word, 0, 5, on ? INK : '#5d5140', 9.8, { pen: 1.8 })}`;
const WAVE = { names: ['SAW', 'SQUARE', 'NARROW'] }, INTO = { names: ['OSC', 'SUBS', 'BOTH'] };
root.S88ClassicLay.define('taproot', { name: 'TAPROOT', face: 'geo', ink: PALE, knob: BRASS, point: INK, wheel: PALE, key: PALE, keyInk: INK, lit: LAMP, litInk: INK, made: true, scene, eyes: ['step_a', 'step_b', 'beat1', 'beat2', 'beat3', 'beat4', 'loud'],
  list: 'taproot taproot-oak taproot-willow taproot-moss taproot-monk taproot-ivy taproot-fern taproot-burr taproot-clock taproot-well taproot-seedling taproot-axe'.split(' '),
  groups: {
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 23, R: 24 }], ['resonance', 'PEAK', { r: 18, R: 24 }], ['env', 'ENVELOPE', { R: 24 }], ['keys', 'KEYS']]],
    loud: ['LOUDNESS', [['loud_attack', 'ATTACK'], ['loud_decay', 'DECAY']]], filter: ['FILTER', [['filter_attack', 'ATTACK'], ['filter_decay', 'DECAY']]],
    play: ['PLAY', [['run', 'RUN', { as: 'paddle', cap: PALE, lamp: true }], ['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 18 }]]],
    trees: ['OSCILLATORS', [['wave1', 'WAVE 1', WAVE], ['wave2', 'WAVE 2', WAVE], ['freq2', 'TUNE 2']]],
    steps: ['STEPS', [['range', 'OCTAVES', { names: ['0', '1', '2', '3', '4', '5'] }], ['scale', 'SCALE', { names: ['FREE', '12', '7', 'JUST 12', 'JUST 7'] }], ['row1_into', 'ROW 1', INTO], ['row2_into', 'ROW 2', INTO], ['clock', 'BEAT', { names: ['1/4', '1/8', '1/12', '1/16', '1/32'] }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 840, 390], areas: [[880, 60, 274, 376, ['ladder', 'loud filter', 'play']], [20, 456, 1140, 122, ['wheel trees steps']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#efe5cf', black: '#3a241a' } },
  phone: { h: phone.H, order: ['ladder loud filter trees steps play wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, WALNUT, 'walnut', 6, 'cl-body') + (G.phone ? P.plate(4, 4, G.w - 8, G.h - 8, BRONZE, 'satin', 3, 'cl-raised') : P.plate(14, 48, 1152, 534, BRONZE, 'satin', 3, 'cl-raised') + P.plate(42, 590, 1096, 126, '#100a07', 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
