// TURNSTILE's panel (ui/kit/classic-lay.js, classic-hands.js): cream enamel and oxblood iron, and in it a board of discs that a magnet turns over (ui/kit/display.js,
// docs/DISPLAYS.md). Four oscillators and one filter. Each oscillator has a band of the board and its own paint: its partials, from the low on the left
// to the high, as strong as they come out. Under them in white is the one filter, and it cuts all four at the same place. A key is a clatter:
// SHARED OUT or IN TURN, only the bands that got it move; and as the filter opens and shuts, its edge goes through all four at once, as the engine says.
// At rest it is what the settings make of middle C. An oscillator is carried to another key by hand, which is its octave and its
// pitch, and it is heard on the way; the filter is taken by hand too: across is the cutoff, up is the peak: the handle goes where the hand goes. (docs/CLASSICS.md)
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {string} id @param {Record<string, string | number>} [a] */
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, TILE = '#e6dfcb', BOX = '#5e1a17', INK = '#2c1a14', PALE = 'rgba(250, 240, 220, 0.95)', AMBER = '#ffb245', CREAM = '#f3ecd8', COLOUR = ['#c0392b', '#c27c0e', '#2f7d4f', '#7a4b9e'], KEY = { as: 'key' };
/** @param {number} n @returns {ClassicGroupSpec} */
const osc = n => ['OSCILLATOR ' + n, [['octave' + n, 'OCTAVE', { names: ['32', '16', '8', '4', '2'] }], ['wave' + n, 'WAVE', { names: ['TRI', 'T+S', 'SAW', 'SQUARE', 'WIDE', 'THIN'] }], ['freq' + n, 'PITCH'], ['mix' + n, 'LEVEL', { cap: COLOUR[n - 1] }]]];
/** @param {Array<[string, string]>} l @param {Record<string, unknown>} [more] @returns {ClassicControlSpec[]} */
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 112, cap: BOX, ...more }]);
const PROGRAMS = 'turnstile season queue turn platform sync late exact whistle crush stile glide hum conductor ferry exit'.split(' ').map(n => (n === 'turnstile' ? n : 'turnstile-' + n));
// ---- the board. A desk has a column of discs to a semitone, a phone eleven to two octaves; the first is LOW (a key), and COL of them make an octave. Each oscillator has BAND rows, the filter under
// them FOOT rows. A handle stands NEXT to the right of its oscillator's first partial, where there is nothing until the second; the filter's stands PAST the cutoff, where it has let nothing more through, and goes from SHUT up to SINGS. The
// line lies as low as THROUGH discs where all is let through, so the handle is over it wherever the envelope has the edge
const INKS = [[224, 74, 52], [234, 162, 40], [88, 182, 112], [176, 132, 226], [236, 230, 212]], DP = () => root.S88Display;
/** @typedef {{ X: number; Y: number; U: number; cols: number; LOW: number; COL: number; BAND: number; FOOT: number; NEXT: number; PAST: number; SHUT: number; SINGS: number }} TurnstileBase */
/** @typedef {TurnstileBase & { w: number; h: number; rows: number }} TurnstileLay */
/** @param {TurnstileBase} o @returns {TurnstileLay} */
const make = o => ({ ...o, w: +(o.cols * o.U).toFixed(1), h: +((4 * o.BAND + o.FOOT) * o.U).toFixed(1), rows: 4 * o.BAND + o.FOOT });
const desk = make({ X: 12, Y: 10, U: 6.7, cols: 126, LOW: 20, COL: 12, BAND: 6, FOOT: 10, NEXT: 24, PAST: 52, SHUT: 197, SINGS: 176 }), phone = make({ X: 13, Y: 14, U: 6.3, cols: 56, LOW: 24, COL: 5.46, BAND: 7, FOOT: 11, NEXT: 17, PAST: 30, SHUT: 214, SINGS: 196 });
const THROUGH = 3, LOWEST = 24, HIGHEST = 96, picture = () => COLOUR.map((_, i) => `<g data-tn-one="${i}"><circle class="ch-reach" r="22"/>${DP().ring(String(i + 1), 10, 'ch-bead')}</g>`).join('') + `<g data-tn-gate><circle class="ch-reach" r="22"/>${DP().ring('x', 10, 'ch-bead')}</g>`;
/** @param {TurnstileLay} D @param {ClassicLayoutG} G */
const board = (D, G) => { const at = /** @type {[number, number, number, number]} */ ([G.box[0] + D.X, G.box[1] + D.Y, D.w, D.h]); return DP().screen(at, ' data-tn-board') + DP().shine(at, 'is-flat') + DP().house('window', at); };
// ---- what is on it: how strong each partial of a wave is, a saw's first being 1
const MOST = 64;
/** @type {Map<string, Float32Array>} */
const waves = new Map();
/** WAVE: which of the six. RATIO: how many times it goes round before it is started again (SYNC 2), or 0
 * @param {number} wave @param {number} ratio @returns {Float32Array} */
function partials(wave, ratio) {
  const key = wave + ' ' + ratio.toFixed(2); let l = waves.get(key); if (l) return l; if (waves.size > 200) waves.clear(); l = new Float32Array(MOST + 1); const wide = wave === 4 ? 0.29 : wave === 5 ? 0.15 : 0.5, tri = wave === 0 ? 1 : wave === 1 ? 0.75 : 0, saw = wave === 2 ? 1 : wave === 1 ? 0.25 : 0;
  if (!ratio) { for (let h = 1; h <= MOST; ++h) l[h] = (h & 1 ? tri * 1.27 / (h * h) : 0) + saw / h + (wave > 2 ? 2 * Math.abs(Math.sin(Math.PI * h * wide)) / h : 0); waves.set(key, l); return l; }
  const N = 512, y = Float32Array.from({ length: N }, (_, i) => { const p = i / N * ratio % 1; return tri * (1 - 4 * Math.abs(p - 0.5)) + saw * (1 - 2 * p) + (wave > 2 ? (p < wide ? 1 : -1) : 0); }); for (let h = 1; h <= MOST; ++h) { let a = 0, b = 0; for (let i = 0; i < N; ++i) { const t = i * h / N * 2 * Math.PI, yi = y[i] ?? 0; a += yi * Math.cos(t); b += yi * Math.sin(t); } l[h] = Math.hypot(a, b) * Math.PI / N; } waves.set(key, l); return l;
}
/** @param {number} v */
const dB = v => 20 * Math.log10(Math.max(1e-6, v));
const KEY_HZ = 440 * 2 ** (-69 / 12);
/** @param {number} hz */
const keyOf = hz => 12 * Math.log2(hz / KEY_HZ);
/** what the ladder lets through of a tone W times its cutoff, in dB; K: how much of it is fed back @param {number} w @param {number} k */
const ladder = (w, k) => { let a = 1, b = 0; for (let i = 0; i < 4; ++i) [a, b] = [a - b * w, a * w + b]; return dB((1 + k) / Math.hypot(a + k, b)); };
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand | undefined} hand @param {ClassicLayoutG} G @returns {ClassicTickReturn} */
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, T = root.S88True, h = CH().of(box, track, face, hand), U = T.units(() => (T.sounds(track) ? { t: track } : null));
  /** @param {Element | null} e @param {[number, number]} t */
  const put = (e, t) => { if (e) e.setAttribute('transform', `translate(${t[0].toFixed(1)},${t[1].toFixed(1)})`); };
  /** @param {string} s */
  const all = s => [...box.querySelectorAll(s)];
  const lit = DP().view(box.querySelector('[data-tn-board]'), 'flips', { w: D.w, h: D.h, cols: D.cols, rows: D.rows, inks: Array.from({ length: D.rows }, (_, r) => INKS[Math.min(4, r / D.BAND | 0)]) });
  const ones = all('[data-tn-one]'), gate = box.querySelector('[data-tn-gate]'), px = D.COL * D.U / 12;
  /** @param {number} n */
  const colOf = n => (n - D.LOW) * D.COL / 12;
  const ROOM = 22 - D.X; let base = [60, 60, 60, 60], held = false, count = 0;
  /** how far an oscillator sounds from the key it has, in semitones; and the octave and pitch that put it so far. FINE: what it is out of tune by, which a hand leaves alone @param {number} i */
  const off = i => 12 * (Math.round(h.val['octave' + (i + 1)] ?? 2) - 2) + (h.val['freq' + (i + 1)] ?? 0);
  /** @param {number} v */
  const fine = v => v - Math.round(v);
  /** @param {number} i */
  const whole = i => Math.round(off(i));
  /** @param {number} i @param {number} s */
  const far = (i, s) => { const b = base[i] ?? 60; return Math.max(-30, Math.min(30, Math.max(LOWEST - b, Math.min(HIGHEST - b, s)))); };
  /** @param {number} i @param {number} semis @param {number} out */
  const apart = (i, semis, out) => { const o = Math.max(0, Math.min(4, Math.round(semis / 12) + 2)); return { ['octave' + (i + 1)]: o, ['freq' + (i + 1)]: +Math.max(-7, Math.min(7, semis - 12 * (o - 2) + out)).toFixed(3) }; };
  const g = h.grip(gate, { x: { k: 'cutoff', per: 1 / (D.COL * D.U), log: true }, y: { k: 'emphasis', per: 1 / (D.SHUT - D.SINGS), step: 0.01, key: 0.05 }, name: msg('panel-gate'), says: () => msg('panel-gate-said', { hz: Math.round(h.val.cutoff ?? 0), n: ((h.val.emphasis ?? 0) * 10).toFixed(1) }) });
  const grips = ones.map((el, i) => h.grip(el, { name: msg('panel-oscillator', { n: i + 1 }), says: () => root.S88.noteName((base[i] ?? 60) + whole(i)), note: 60, home: { ['octave' + (i + 1)]: 2, ['freq' + (i + 1)]: 0 },
    also: () => ((h.val['mix' + (i + 1)] ?? 0) > 0.02 ? {} : { ['mix' + (i + 1)]: 0.7 }), free: { k: 'freq' + (i + 1), grab: () => { held = true; return { from: whole(i), out: fine(off(i)) }; }, move: (was, dx) => apart(i, far(i, Math.round(was.from + dx / px)), was.out), key: (across, up) => apart(i, far(i, whole(i) + (up ? 12 * up : across)), fine(off(i))), done: () => { held = false; } } }));
  /** nothing of the line is under the handle: the peak goes by it */
  /** @type {[number, number]} */
  let spot = [0, 0];
  /** @param {number} c @param {number} r */
  const free = (c, r) => Math.hypot((c + 0.5) * D.U - spot[0], (r + 0.5) * D.U - spot[1]) > 10 + D.U;
  function stand() {
    ++count; const x = (/** @type {number} */ v) => D.X + Math.max(ROOM, Math.min(D.w - ROOM, v));
    ones.forEach((e, i) => { put(e, [x(D.U * (Math.floor(colOf((base[i] ?? 60) + off(i))) + 0.5) + D.NEXT), D.Y + D.U * D.BAND * i + 19]); e.classList.toggle('is-faint', (h.val['mix' + (i + 1)] ?? 0) <= 0.02); });
    /** @type {[number, number]} */
    const to = [x(D.U * colOf(keyOf(h.val.cutoff ?? 1000)) + D.PAST), D.Y + D.SHUT - (D.SHUT - D.SINGS) * (h.val.emphasis ?? 0)]; spot = [to[0] - D.X, to[1] - D.Y]; put(gate, to); g.tell(); grips.forEach(q => q.tell());
  }
  stand();
  /** HAS: the key each has; MIX: how loud each is; CUT: the cutoff now, in Hz; LOUD: the loudness
   * @param {Float32Array} cells @param {number[]} has @param {number[]} mix @param {number} cut @param {number} loud */
  function draw(cells, has, mix, cut, loud) {
    const { cols, rows, BAND, FOOT } = D, k = Math.min(3.9, 4.24 * ((h.val.emphasis ?? 0) / 0.7) ** 1.2), up = (/** @type {number} */ col, /** @type {number} */ foot, /** @type {number} */ n) => { for (let j = 0; j < n; ++j) cells[(foot - j) * cols + col] = 1; }, sync = (h.val.sync2 ?? 0) >= 0.5, tune = h.val.tune ?? 0, bend = h.val.bend ?? 0;
    for (let i = 0; i < 4; ++i) {
      const mi = mix[i] ?? 0; if (mi <= 0.02) continue; const own = (has[i] ?? 60) + off(i) + tune + bend, tied = i === 1 && sync, root_ = tied ? (has[0] ?? 60) + off(0) + tune + bend : own, l = partials(Math.round(h.val['wave' + (i + 1)] ?? 0), tied ? Math.max(1, 2 ** ((own - root_) / 12)) : 0);
      for (let n = 1; n <= MOST; ++n) { const ln = l[n] ?? 0; if (ln < 1e-3) continue; const note = root_ + 12 * Math.log2(n), col = Math.floor(colOf(note)); if (col >= cols) break; if (col < 0) continue;
        const level = dB(ln * mi * loud) + ladder(KEY_HZ * 2 ** (note / 12) / cut, k), tall = Math.min(BAND - 1, Math.ceil((BAND - 1) + level / 7)); if (tall > 0) up(col, BAND * i + BAND - 1, tall); }
    }
    // (the filter: its edge alone, two discs thick, and down as far as the next)
    const top = (/** @type {number} */ c) => Math.max(0, Math.min(FOOT - 1, Math.round(THROUGH + ladder(KEY_HZ * 2 ** ((D.LOW + (c + 0.5) * 12 / D.COL) / 12) / cut, k) / 6))); for (let c = 0; c < cols; ++c) { const n = top(c), low = Math.min(n - 2, top(c - 1), top(c + 1)); for (let j = Math.max(0, low); j < n; ++j) if (free(c, rows - 1 - j)) cells[(rows - 1 - j) * cols + c] = 1; }
  }
  const see = () => {
    if (h.look()) stand(); const s = T.sounds(track) ? U.said(face.name) || U.said('turnstile') : null, on = !!s && s.length >= 12, has = on ? [...s.slice(2, 6)].map(Math.round) : held ? base : [60, 60, 60, 60]; if (has.some((n, i) => n !== base[i])) { base = has; stand(); }
    lit.tick(count, on, cells => (on ? draw(cells, has, [...s.slice(6, 10)].map(v => Math.min(1.2, 3 * v)), 2 ** (5 + 9 * (s[10] ?? 0)), s[11] ?? 0) : draw(cells, has, [1, 2, 3, 4].map(i => (i === 4 && (h.val.slow4 ?? 0) >= 0.5 ? 0 : (h.val['mix' + i] ?? 0))), h.val.cutoff ?? 1000, 1)), box.querySelector('.ch-grip.is-held') != null);
  };
  see.pause = () => { U.stop(); lit.pause(); }; return see;
}
/** @type {Array<[string, string]>} */
const SHARE = [['ALL ON ONE', 'panel-share-all'], ['SHARED OUT', 'panel-share-shared'], ['IN TURN', 'panel-share-turn']];
root.S88ClassicLay.define('turnstile', { name: 'TURNSTILE', face: 'din', ink: INK, knob: BOX, point: CREAM, wheel: CREAM, key: CREAM, lit: AMBER, made: true, list: PROGRAMS, per: 8, tick: alive,
  groups: {
    osc1: osc(1), osc2: osc(2), osc3: osc(3), osc4: osc(4),
    gate: ['FILTER', [['cutoff', 'CUTOFF', { r: 21, R: 24 }], ['emphasis', 'PEAK'], ['contour', 'ENVELOPE'], ['follow', 'KEYS'], ['noise', 'NOISE'], ['drive', 'DRIVE']]],
    with: ['TOGETHER', [['sync2', 'SYNC 2', KEY], ['slow4', 'SLOW 4', KEY], '|', ['again', 'RESTART', KEY]]],
    filter: ['FILTER ENVELOPE', fades([['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']])], loud: ['LOUDNESS', fades([['loud_attack', 'A'], ['loud_decay', 'D'], ['loud_sustain', 'S'], ['loud_let_go', 'R']], { cap: CREAM })],
    bend: ['WHEEL, FROM 4', [['mod_pitch', 'PITCH', KEY], ['mod_filter', 'FILTER', KEY]]],
    four: ['VOICES', [['unwell', 'DRIFT'], ['touch', 'TOUCH'], ['glide', 'GLIDE']]], out: ['OUT', [['tune', 'TUNE'], ['volume', 'VOLUME', { r: 20 }]]],
    wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'modulation wheel', cap: AMBER }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 48, 880, 246], areas: [[926, 62, 228, 218, ['four', 'out']], [20, 304, 1140, 122, ['osc1 osc2 osc3 osc4']], [20, 436, 1140, 148, ['gate filter loud with bend']], [24, 594, 112, 122, ['wheels']]], bands: [[0, 0, 1180, 48, PALE], [0, 590, 1180, 134, PALE]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#f6f0de', black: '#2a100e' } },
  phone: { h: 268, room: 44, order: ['gate', 'osc1', 'osc2', 'osc3', 'osc4', 'filter with', 'loud bend', 'four out', 'wheels'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? TILE : BOX, 'paint', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 298, G.w - 24, 288, TILE, 'paint', 5, 'cl-raised') + P.plate(912, 50, 256, 240, TILE, 'paint', 6, 'cl-raised') + P.plate(138, 592, 1024, 128, '#120706', 'satin', 3, 'cl-inset'))
    + board(G.phone ? phone : desk, G) + CH().stage('turnstile', G.box, picture()) + SHARE.map(([t, id], i) => CH().pick(face, 'share', i, t, msg(id), G.phone ? [10 + 122 * i, G.room ?? 0, 116, 44] : [590 + 112 * i, 7, 106, 36])).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
