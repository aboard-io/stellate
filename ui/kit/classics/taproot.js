// TAPROOT's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): walnut and bronze, with two windows of light-emitting
// dies in it and eight small lamps (ui/kit/display.js, docs/DISPLAYS.md). In the large one each oscillator and each of its divided
// tones is a source of rings, the first oscillator's red and the second's green; a tone divided by N has rings N times as far apart, and where
// both colours fall there is amber. The rings run outward while it sounds, as bright as it is loud, and stand still when it does not.
// In the small one is a row for each of the four dividers: a mark at every beat it lets through, and they light when it comes round. Under it are
// the two rows of steps, and over each step its lamp, which burns while the step is the one that is heard.
(function (root) {
'use strict';
const S = root.S88Scene, { f, clamp } = S, DP = () => root.S88Display, WALNUT = '#6a4126', BRONZE = '#43362d', PALE = '#efe5cf', INK = '#2a1d14', LAMP = '#ffc857', BRASS = '#c8a468', ROW = [LAMP, '#a9d37c'];
const KEY = (r, i) => 'ab'[r] + (i + 1), beats = (V, i) => 1 + Math.round(V.raw('ring' + (i + 1))), DIV = Array.from({ length: 16 }, (_, i) => 'over ' + (i + 1));
/** FIELD and DIVIDE the two windows, PIT from die to die. TOP and FOOT how far an oscillator's level goes; GROUND and DEPTH the four octaves of its divided tones,
 *  OUT how far to the side one is, by its level. A divider's row is LINE high, its first mark at FROM, one beat BY; its two keys at TO. STEP the middle of the steps, TALL how far they go, X8 where the first is */
const desk = { FIELD: [10, 10, 470, 370], PIT: 10, SRC: [127, 363], TOP: 34, FOOT: 98, GROUND: 146, DEPTH: 206, OUT: [30, 62], DIVIDE: [506, 10, 234, 182], P2: 6.5, LINE: 45.5, FROM: 13, BY: 13, TO: [769, 811], STEP: 306, TALL: 48, X8: 526, B8: 41, LAMPS: 228 };
const phone = { FIELD: [10, 10, 360, 288], PIT: 9, SRC: [98, 282], TOP: 30, FOOT: 78, GROUND: 124, DEPTH: 142, OUT: [25, 44], DIVIDE: [10, 322, 252, 192], P2: 7, LINE: 48, FROM: 14, BY: 14, TO: [293, 341], STEP: 630, TALL: 46, X8: 32.5, B8: 45, LAMPS: 550 };
function scene(G) {
  const D = G.phone ? phone : desk, { SRC, GROUND, DEPTH, TALL, TO } = D, [FX, FY, FW, FH] = D.FIELD, [DX, DY, DW, DH] = D.DIVIDE, cols = Math.round(FW / D.PIT), rows = Math.round(FH / D.PIT), c2 = Math.round(DW / D.P2), r2 = Math.round(DH / D.P2), [BX, BY] = G.box, at = q => [q[0] + BX, q[1] + BY, q[2], q[3]];
  const deep = d => GROUND + DEPTH * Math.log2(Math.max(1, d)) / 4, high = v => D.FOOT - (D.FOOT - D.TOP) * v, x8 = k => D.X8 + D.B8 * k, line = i => DY + D.LINE * (i + 0.5), root_ = (V, i) => [SRC[i >> 1] + (i & 1 ? 1 : -1) * (D.OUT[0] + D.OUT[1] * V.raw(`root${i + 1}_vol`)), deep(1 + Math.round(V.raw('root' + (i + 1))))];
  const light = { html: `${DP().screen(at(D.FIELD), ' data-tp="field"')}${DP().shine(at(D.FIELD), 'is-flat')}${DP().house('window', at(D.FIELD))}${DP().screen(at(D.DIVIDE), ' data-tp="divide"')}${DP().house('window', at(D.DIVIDE))}${DP().screen([BX + x8(0) - 40, BY + D.LAMPS - 40, D.B8 * 7 + 80, 80], ' data-tp="lamps"')}`, tick(box, track, V) {
    const T = root.S88True, el = n => box.querySelector(`[data-tp="${n}"]`), field = DP().view(el('field'), 'leds', { w: FW, h: FH, cols, rows }), divide = DP().view(el('divide'), 'leds', { w: DW, h: DH, cols: c2, rows: r2, steps: 12 }), lamps = DP().bulbs(el('lamps'), { w: D.B8 * 7 + 80, h: 80, size: 36, at: Array.from({ length: 8 }, (_, k) => [40 + D.B8 * k, 40]) }), pace = T.pace(box), glows = el('lamps'); let run = 0, warm = true, drawn = '', soft = 0; lamps.there.then(() => { warm = true; });
    const red = new Float32Array(cols * rows), green = new Float32Array(cols * rows), NEAR = 3.1;
    const each = ([a, b, ...more], held) => {
      const loud = more[4], on = loud != null && loud > 0.008, key = ['vol1', 'vol2', 'ring1', 'ring2', 'ring3', 'ring4', 'to1', 'to2', 'to3', 'to4', ...[1, 2, 3, 4].flatMap(i => ['root' + i, `root${i}_vol`])].map(k => V.raw(k).toFixed(3)).join();
      field.tick(key, on, (cells, _, secs) => {
        soft += ((on ? Math.sqrt(clamp(loud)) : 0) - soft) * Math.min(1, secs * 12); run = on ? run + secs * 9 : run; red.fill(0); green.fill(0); const lit = 0.40 + 0.62 * soft;
        for (let o = 0; o < 2; ++o) { const to = o ? green : red, level = V.raw('vol' + (o + 1)), l = [[SRC[o], high(level), 1, level], ...[2 * o, 2 * o + 1].map(i => [...root_(V, i), 1 + Math.round(V.raw('root' + (i + 1))), V.raw(`root${i + 1}_vol`)])];
          for (const [x, y, n, v] of l) { if (v < 0.02) continue; const cx = (x - FX) / D.PIT - 0.5, cy = (y - FY) / D.PIT - 0.5, w = 2 * Math.PI / (NEAR * n), far = 2.6 + 3.4 * Math.sqrt(n) + 5 * v; // (all go at one speed, so a divided tone's rings pass as much more slowly as it is lower)
            for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) { const d = Math.hypot(c - cx, r - cy), e = d / far; if (e < 2.4) to[c + r * cols] += v * Math.cos((d - run) * w) * Math.exp(-e * e * 0.62) * Math.min(1, 0.35 + n * 0.4); } } }
        for (let i = 0; i < red.length; ++i) { const p = red[i], q = green[i]; cells[2 * i] = p > 0.17 ? Math.min(1, p * 1.25 * lit) : 0; cells[2 * i + 1] = q > 0.17 ? Math.min(1, q * 1.25 * lit) : 0; }
      }, !!held);
      divide.tick(key, on, cells => {
        const set = (c, r, p, q) => { if (c >= 0 && c < c2 && r >= 0 && r < r2) { const i = 2 * (c + r * c2); cells[i] = Math.max(cells[i], p); cells[i + 1] = Math.max(cells[i + 1], q); } };
        for (let i = 0; i < 4; ++i) { const n = beats(V, i), use = Math.round(V.raw('to' + (i + 1))), hit = on && use ? clamp(more[i] || 0) : 0, mid = Math.round((line(i) - DY) / D.P2 - 0.5), glow = use ? 0.42 + 0.58 * hit : 0.16; for (let k = 0; k <= 16; ++k) { const c = Math.round((D.FROM + D.BY * k) / D.P2 - 0.5), is = k % n === 0; if (is) for (const r of [-1, 0, 1]) set(c, mid + r, use & 1 || !use ? glow : 0, use & 2 || !use ? glow : 0); else set(c, mid, 0.13, 0.05); } }
      }, !!held);
      const now = on ? `${Math.round(a)},${Math.round(b)}` : ''; if (now !== drawn) { drawn = now; warm = true; } if (warm) { const secs = pace.due(root.performance.now()); if (secs) { lamps.still = T.still(); warm = lamps.show(Array.from({ length: 8 }, (_, k) => (on && (k < 4 ? a != null && Math.round(a) === k : b != null && Math.round(b) === k - 4) ? 1 : 0)), secs); glows.dataset.dpFrames = String(lamps.frames); } }
    };
    each.pause = () => { field.pause(); divide.pause(); }; return each;
  } };
  const slot = k => `<path d="M${f(x8(k))},${D.STEP - TALL}V${D.STEP + TALL}" stroke="#0d0907" stroke-width="9" stroke-linecap="round"/><path d="M${f(x8(k) + 1.6)},${D.STEP - TALL}V${D.STEP + TALL}" stroke="#7b6a5b" stroke-opacity="0.5" stroke-width="0.8"/><path d="M${f(x8(k) - 14)},${D.STEP}h6M${f(x8(k) + 8)},${D.STEP}h6M${f(x8(k) - 12)},${D.STEP - TALL}h4M${f(x8(k) + 8)},${D.STEP - TALL}h4M${f(x8(k) - 12)},${D.STEP + TALL}h4M${f(x8(k) + 8)},${D.STEP + TALL}h4" stroke="${PALE}" stroke-opacity="0.8" stroke-width="1.2"/>`;
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 13, eyes: ['step_a', 'step_b', 'beat1', 'beat2', 'beat3', 'beat4', 'loud'], light,
    art: V => [0, 1].map(o => S.word(`ROW ${o + 1}`, x8(4 * o + 1.5), D.STEP + TALL + 27, PALE, 9.4)).join('') + Array.from({ length: 8 }, (_, k) => slot(k)).join(''),
    grips: [...SRC.map((x, o) => ({ id: 'tree' + o, say: 'Oscillator ' + (o + 1), y: 'vol' + (o + 1), hit: [24, 20], at: V => [x, high(V.raw('vol' + (o + 1)))], art: () => DP().ring('v', 12), to: (px, py) => ({ ['vol' + (o + 1)]: (D.FOOT - py) / (D.FOOT - D.TOP) }) })),
      ...[0, 1, 2, 3].map(i => ({ id: 'root' + i, say: `Divided tone ${(i & 1) + 1} of oscillator ${(i >> 1) + 1}`, y: 'root' + (i + 1), x: `root${i + 1}_vol`, step: { ['root' + (i + 1)]: 1 }, words: { ['root' + (i + 1)]: DIV }, hit: 24, at: V => root_(V, i),
        art: V => DP().ring('1/' + (1 + Math.round(V.raw('root' + (i + 1)))), 16), to: (px, py) => ({ ['root' + (i + 1)]: (Math.round(2 ** (4 * clamp((py - GROUND) / DEPTH))) - 1) / 15, [`root${i + 1}_vol`]: ((i & 1 ? 1 : -1) * (px - SRC[i >> 1]) - D.OUT[0]) / D.OUT[1] }) })),
      // (a divider's handle is on its second mark: as many beats from the first as it takes to come round)
      ...[0, 1, 2, 3].map(i => ({ id: 'ring' + i, say: 'Divider ' + (i + 1), x: 'ring' + (i + 1), step: { ['ring' + (i + 1)]: 1 }, words: { ['ring' + (i + 1)]: DIV.map((_, k) => 'once in ' + (k + 1)) }, hit: 22, at: V => [DX + D.FROM + D.BY * beats(V, i), line(i)], art: V => DP().ring(String(beats(V, i)), 13), to: px => ({ ['ring' + (i + 1)]: (Math.round(clamp((px - DX - D.FROM) / D.BY, 1, 16)) - 1) / 15 }) })),
      ...[0, 1, 2, 3].flatMap(i => [1, 2].map(r => { const on = V => !!(Math.round(V.raw('to' + (i + 1))) & r), k = 'to' + (i + 1); return { id: `to${i}-${r}`, say: `Divider ${i + 1} moves row ${r} on`, pressed: on, hit: [20, 20], at: () => [TO[r - 1], line(i)],
        art: V => cap(G.phone ? 42 : 36, G.phone ? 42 : 36, String(r), on(V), ROW[r - 1]), press: V => ({ [k]: (Math.round(V.raw(k)) ^ r) / 3 }) }; })),
      ...[0, 1].flatMap(r => [0, 1, 2, 3].map(i => ({ id: KEY(r, i), say: `${r ? 'Second' : 'First'} row, step ${i + 1}`, y: KEY(r, i), hit: [22, 22], at: V => [x8(4 * r + i), D.STEP - TALL * V.raw(KEY(r, i))], art: () => TAB, to: (px, py) => ({ [KEY(r, i)]: ((D.STEP - py) / TALL + 1) / 2 }) })))] });
}
/** a fader's cap, which a hand moves */
const TAB = '<rect x="-15" y="-6.5" width="33" height="18" rx="4" fill="#000" fill-opacity="0.38"/><rect class="sc-bead dp-tab" x="-16" y="-9" width="32" height="18" rx="3.4"/><path d="M-15,-6.2V-6Q-15,-8.2 -12.6,-8.2H12.6Q15,-8.2 15,-6" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="1.3"/><path d="M-15,-5.2H15V-2.2H-15zM-15,2.2H15V5.4H-15z" fill="#fff" fill-opacity="0.14"/><path d="M-15.4,6.4H15.4V7Q15,8.6 12.6,8.6H-12.6Q-15,8.6 -15.4,7z" fill="#000" fill-opacity="0.32"/><path class="dp-way" d="M-13,0H13"/>';
/** a moulded key in the drawing, W by H about its middle */
const cap = (w, h, word, on, lit) => `<rect class="sc-key" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5.4" style="fill:${on ? lit : PALE};stroke:none"/><foreignObject x="${-w / 2 - 8}" y="${-h / 2 - 8}" width="${w + 16}" height="${h + 16}"><i class="dp-cap${on ? ' is-in' : ''}"></i></foreignObject>${S.word(word, 0, 5, on ? INK : '#5d5140', 9.8, { pen: 1.8 })}`;
const WAVE = { names: ['SAW', 'SQUARE', 'NARROW'] }, INTO = { names: ['TONE', 'BELOW', 'BOTH'] };
root.S88ClassicLay.define('taproot', { name: 'TAPROOT', face: 'geo', ink: PALE, knob: BRASS, point: INK, wheel: PALE, key: PALE, keyInk: INK, lit: LAMP, litInk: INK, made: true, scene, eyes: ['step_a', 'step_b', 'beat1', 'beat2', 'beat3', 'beat4', 'loud'],
  list: 'taproot taproot-oak taproot-willow taproot-moss taproot-monk taproot-ivy taproot-fern taproot-burr taproot-clock taproot-well taproot-seedling taproot-axe'.split(' '),
  groups: {
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 23, R: 24 }], ['resonance', 'PEAK', { r: 18, R: 24 }], ['env', 'ENVELOPE', { R: 24 }], ['keys', 'KEYS']]],
    loud: ['LOUDNESS', [['loud_attack', 'ATTACK'], ['loud_decay', 'DECAY']]], filter: ['FILTER', [['filter_attack', 'ATTACK'], ['filter_decay', 'DECAY']]],
    play: ['PLAY', [['run', 'TURN', { as: 'paddle', cap: PALE, lamp: true }], ['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 18 }]]],
    trees: ['OSCILLATORS', [['wave1', 'WAVE 1', WAVE], ['wave2', 'WAVE 2', WAVE], ['freq2', 'TUNE 2']]],
    steps: ['STEPS', [['range', 'OCTAVES', { names: ['0', '1', '2', '3', '4', '5'] }], ['scale', 'SCALE', { names: ['FREE', '12', '7', 'JUST 12', 'JUST 7'] }], ['row1_into', 'ROW 1', INTO], ['row2_into', 'ROW 2', INTO], ['clock', 'BEAT', { names: ['1/4', '1/8', '1/12', '1/16', '1/32'] }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 840, 390], areas: [[880, 60, 274, 376, ['ladder', 'loud filter', 'play']], [20, 456, 1140, 122, ['wheel trees steps']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#efe5cf', black: '#3a241a' } },
  phone: { h: 720, order: ['ladder loud filter trees steps play wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, WALNUT, 'walnut', 6, 'cl-body') + (G.phone ? P.plate(4, 4, G.w - 8, G.h - 8, BRONZE, 'satin', 3, 'cl-raised') : P.plate(14, 48, 1152, 534, BRONZE, 'satin', 3, 'cl-raised') + P.plate(42, 590, 1096, 126, '#100a07', 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
