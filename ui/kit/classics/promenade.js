// PROMENADE's panel (ui/kit/classic-lay.js, classic-hands.js): sea-green enamel, and in it a sheet that glows, with dark liquid crystal over it (ui/kit/display.js,
// docs/DISPLAYS.md). Across it goes time, in milliseconds. The first line is the voice as it is; each line under it is a copy, the same wave, and
// it begins as much later as the engine says that copy is late now. They move to and fro: one that is catching up is heard a little sharp, one that
// falls behind a little flat, and that is all a chorus is. Beside each is where it stands from left to right. The sheet is as bright as the sound is loud. (docs/CLASSICS.md)
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {string} id @param {Record<string, string | number>} [a] */
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, SEA = '#2f6a67', DEEP = '#143331', CREAM = '#f3ecd8', CORAL = '#e8795a', INK = 'rgba(246, 240, 222, 0.96)', AMBER = '#ffb245', KEY = { as: 'key' }, C = { cap: CORAL }, FAR = 38;
const PROGRAMS = 'promenade deckchairs pier crowd whistle organist gulls ices brass undertow penny fog railings bathing seasick lamps'.split(' ').map(n => (n === 'promenade' ? n : 'promenade-' + n));
/** in dots, DOT units each: X is where 0 ms is and MS how many units one is; a line has ROW units, and WAVE is how far its wave goes from its middle; END is where the waves end, and from L to R is where a copy stands.
 *  The three handles are on DELAY, DEPTH and SPREAD. A phone has less to a line, and its left and right under it all */
const DP = () => root.S88Display;
/** @typedef {{ SEEN: [number, number, number, number]; DOT: number; X: number; MS: number; ROW: number; WAVE: number; TOP: number; END: number; L: number; R: number; FIGURES: number; DELAY: number; DEPTH: number; SPREAD: number; TICKS: number[]; word(n: number, ms: string): string; CENTS: number }} PromenadeLay */
/** @type {PromenadeLay} */
const desk = { SEEN: [13, 12, 1114, 214], DOT: 2, X: 168, MS: 19.6, ROW: 33, WAVE: 12, TOP: 19, END: 924, L: 956, R: 1076, FIGURES: 144, DELAY: 160, DEPTH: 197, SPREAD: 160, TICKS: [0, 5, 10, 15, 20, 25, 30, 35], word: (n, ms) => `${n} ${ms} MS`, CENTS: 158 };
/** @type {PromenadeLay} */
const phone = { SEEN: [13, 14, 354, 244], DOT: 1.8, X: 74, MS: 6.1, ROW: 26, WAVE: 9.4, TOP: 15, END: 312, L: 96, R: 290, FIGURES: 116, DELAY: 130, DEPTH: 175, SPREAD: 220, TICKS: [0, 10, 20, 30], word: (_n, ms) => ms + ' MS', CENTS: 348 };
/** where each of N copies stands, from -1 to 1 (src/stellate88/UnitPromenade.cpp) @param {number} w @param {number} n */
const across = (w, n) => (n < 2 ? (n === 1 ? 0.6 : 0) : 2 * w / (n - 1) - 1);
/** @param {PromenadeLay} D @param {ClassicLayoutG} G */
const glass = (D, G) => { const [x, y, w, h] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + x, G.box[1] + y, w, h]); return DP().screen(at, ' data-pr-sheet') + DP().shine(at) + DP().house('window', at); };
const picture = () => ['late', 'stride', 'apart'].map(k => `<g data-pr-${k}><circle class="ch-reach" r="22"/>${DP().ring('h', 10, 'ch-bead')}</g>`).join('');
// ---- the wave: one turn of it in N points, out of the settings, as the filter leaves it
const N = 128;
/** @param {Record<string, number>} v @param {number} hz */
function shape(v, hz) {
  const y = new Float32Array(N), open = Math.max(1, (v.cutoff ?? 1000) * 2 ** ((v.follow ?? 0) * Math.log2(hz / 261.6) + 10 * (v.env_amount ?? 0) * (v.sustain ?? 0) * 0.5) / hz), under = (v.sub_two ?? 0) >= 0.5 ? 0.25 : 0.5, width = v.width ?? 0.5;
  for (let h = 1; h <= 40; ++h) { const g = 1 / (1 + (h / open) ** 2) ** 2; if (g < 0.004) break; const s = (v.saw ?? 0) >= 0.5 ? 0.64 / h : 0, p = (v.pulse ?? 0) >= 0.5 ? 1.27 / h * Math.sin(Math.PI * h * width) : 0; for (let i = 0; i < N; ++i) { const t = 2 * Math.PI * h * i / N; y[i] = (y[i] ?? 0) + g * (s * Math.sin(t) + p * Math.cos(t - Math.PI * h * width)); } }
  let top = 0.2; for (const a of y) top = Math.max(top, Math.abs(a)); return { y, top, sub: (v.sub ?? 0) * 0.8, under };
}
/** @param {{ y: Float32Array; top: number; sub: number; under: number }} s @param {number} t */
const read = (s, t) => { const x = (t - Math.floor(t)) * N, i = x | 0, u = x - i, a = (s.y[i % N] ?? 0) * (1 - u) + (s.y[(i + 1) % N] ?? 0) * u, b = (t * s.under) % 1 < 0.5 ? 1 : -1; return (a / s.top + s.sub * b) / (1 + s.sub); };
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand | undefined} hand @param {ClassicLayoutG} G @returns {ClassicTickReturn} */
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, [SX, SY, SW, SH] = D.SEEN, T = root.S88True, h = CH().of(box, track, face, hand), V = T.voices(() => (T.sounds(track) ? { t: track } : null));
  /** @param {Element | null} e @param {number} x @param {number} y */
  const put = (e, x, y) => { if (e) e.setAttribute('transform', `translate(${(SX + x).toFixed(1)},${(SY + y).toFixed(1)})`); };
  /** @param {string} s */
  const q = s => box.querySelector(s);
  /** @param {string} k */
  const tenths = k => msg('panel-tenths', { n: Math.round((h.val[k] ?? 0) * 10) });
  /** @param {number} ms */
  const at = ms => D.X + D.MS * ms, mid = (D.L + D.R) / 2, half = (D.R - D.L) / 2;
  /** @param {number} v */
  const snap = v => (Math.round(v / D.DOT - 0.5) + 0.5) * D.DOT;
  const lit = DP().view(q('[data-pr-sheet]'), 'sheet', { w: SW, h: SH, dot: D.DOT }), late = q('[data-pr-late]'), stride = q('[data-pr-stride]'), apart = q('[data-pr-apart]');
  /** @type {Array<{ i: number; ms: number; was: { ms: number; at: number } | null; cents: number; says: [number, number] }>} */
  const copies = [0, 1, 2].map(i => ({ i, ms: 0, was: null, cents: 0, says: [0, 0] }));
  const end = () => Math.min(FAR, (h.val.late ?? 0) + (h.val.stride ?? 0)); let count = 0, note = 48, loud = 0, said = 0;
  const grips = [h.grip(late, { x: { k: 'late', per: 1 / D.MS, step: 0.05, key: 0.25 }, name: msg('panel-late'), says: () => msg('panel-ms', { n: (h.val.late ?? 0).toFixed(1) }), home: { late: 4.5 } }),
    h.grip(stride, { x: { k: 'stride', per: 1 / D.MS, step: 0.05, key: 0.1 }, name: msg('panel-stride'), says: () => msg('panel-ms', { n: (h.val.stride ?? 0).toFixed(1) }), home: { stride: 1.8 } }),
    h.grip(apart, { x: { k: 'apart', per: 1 / half, step: 0.01, key: 0.05 }, name: msg('panel-apart'), says: () => tenths('apart'), home: { apart: 0.9 } })];
  function stand() { ++count; const n = Math.round(h.val.walkers ?? 0), lateVal = h.val.late ?? 0, strideVal = h.val.stride ?? 0; for (const p of copies) if (p.was == null) p.ms = Math.max(0.3, lateVal + strideVal * Math.sin(p.i / Math.max(1, n) * 2 * Math.PI)); put(late, at(lateVal), D.DELAY); put(stride, at(end()), D.DEPTH); put(apart, mid + half * (h.val.apart ?? 0), D.SPREAD); grips.forEach(g => g.tell()); }
  stand();
  /** a line: from MS on, and before that nothing */
  /** the fewer there are, the more room has each */
  const rows = () => { const n = Math.max(2, Math.round(h.val.walkers ?? 0)), wave = D.WAVE * (n > 2 ? 1 : 1.34); return { wave, top: D.TOP - D.WAVE + wave, row: (3 * D.ROW + 2 * (D.WAVE - wave)) / n }; };
  /** @param {DisplayPen} pen @param {number} row @param {number} ms @param {{ y: Float32Array; top: number; sub: number; under: number }} wave @param {number} turns @param {number} tall */
  function line(pen, row, ms, wave, turns, tall) {
    const Q = rows(), y = snap(Q.top + Q.row * row), x0 = snap(at(ms)), step = D.DOT / 2, l = [x0, y]; if (row) for (let x = snap(at(0)); x < x0 - 3; x += 4 * D.DOT) pen.dot_(x, y, 0.9, 0.7); for (let x = x0; x <= D.END; x += step) l.push(x, y - Q.wave * tall * read(wave, (x - x0) / D.MS * turns)); pen.line(l, 1, { wide: 0.8 });
  }
  /** @param {DisplayPen} pen */
  function scale(pen) {
    const size = 7 * D.DOT, up = (/** @type {number} */ y) => snap(y); pen.line([at(0), up(D.DELAY), at(FAR), up(D.DELAY)], 0.95, { wide: 0.6 }); for (let t = 0; t <= FAR; ++t) { const big = !(t % 5), x = snap(at(t)); if (big || !G.phone) pen.line([x, up(D.DELAY), x, up(D.DELAY) - (big ? 7 : 3)], 0.95, { wide: 0.6 }); } for (const t of D.TICKS) pen.word(String(t), snap(at(t)), D.FIGURES + 2, 1, { at: 'middle', size });
    pen.word('DELAY', 6, D.DELAY + 6, 1, { size }); pen.word('DEPTH', 6, D.DEPTH + 6, 1, { size });
    // (how far to and fro they go)
    const a = at(Math.max(0, (h.val.late ?? 0) - (h.val.stride ?? 0))), b = at(end()), y = up(D.DEPTH); if (b - 12 > a) pen.line([a, y, b - 12, y], 0.95, { wide: 0.8 }); for (const x of [a]) pen.line([snap(x), y - 6, snap(x), y + 6], 0.95, { wide: 0.8 });
    // (left to right)
    const s = up(D.SPREAD), m = snap(mid); pen.line([D.L, s, D.R, s], 0.95, { wide: 0.6 }); for (const x of [D.L, m, D.R]) pen.line([snap(x), s - 6, snap(x), s + 6], 0.95, { wide: 0.6 }); pen.word('L', D.L - 16, s + 6, 1, { size }); pen.word('R', D.R + 8, s + 6, 1, { size }); if (G.phone) pen.word('SPREAD', 6, s + 6, 1, { size });
  }
  /** @param {DisplayPen} pen */
  function draw(pen) {
    const n = Math.round(h.val.walkers ?? 0), v = h.val, hz = 440 * 2 ** ((note + (v.tune ?? 0) + 12 * (Math.round(v.octave ?? 1) - 1) - 69) / 12), wave = shape(v, hz), turns = hz / 1000, size = 7 * D.DOT, tall = 0.45 + 0.55 * (v.company ?? 0), Q = rows(), apartVal = v.apart ?? 0; pen.glow = 0.54 + 0.42 * Math.min(1, loud * 1.6); pen.keep('scale', count, () => scale(pen));
    pen.keep('dry', count + ' ' + note, () => { pen.word(G.phone ? 'DRY' : 'DRY 0 MS', 6, Q.top + 7, 1, { size }); line(pen, 0, 0, wave, turns, 1); });
    for (const p of copies) { if (p.i >= n) continue; const y = Q.top + Q.row * (p.i + 1), c = p.says[1]; pen.word(D.word(p.i + 1, p.says[0].toFixed(1)), 6, y + 7, 1, { size }); if (c) pen.word((c > 0 ? '+' : '-') + Math.abs(c), D.CENTS, y + 7, 1, { at: 'end', size }); line(pen, p.i + 1, p.ms, wave, turns, tall); }
    if (!G.phone) for (let i = 0; i <= n; ++i) { const y = snap(Q.top + Q.row * i), x = snap(mid + (i ? across(i - 1, n) * apartVal * half : 0)); for (let a = D.L; a <= D.R; a += 6 * D.DOT) pen.dot_(snap(a), y, 0.8, 0.6); for (const d of [-2, 0, 2]) pen.line([x + d, y - 7, x + d, y + 7], 1, { wide: 0.8 }); }
    else for (let i = 0; i <= n; ++i) { const x = snap(mid + (i ? across(i - 1, n) * apartVal * half : 0)), y = snap(D.SPREAD - 11); for (const d of [-1.8, 0, 1.8]) pen.line([x + d, y - 4, x + d, y + 4], 1, { wide: 0.8 }); }
  }
  const see = () => {
    if (h.look()) stand(); const on = !!T.sounds(track), now = T.clock();
    /** @type {TrueVoiceSlot | null} */ let top = null;
    if (on) for (let i = 0; i < 6; ++i) { const v = V.slot(i); if (v && v.level > 0.004 && (!top || ((v.held ? 1 : 0) - (top.held ? 1 : 0) || v.level - top.level) > 0)) top = v; }
    loud = top ? Math.min(1, Math.sqrt(top.level)) : 0; if (top) note = Math.round(top.note);
    if (!on) copies.forEach(p => { p.was = null; p.cents = 0; });
    // (how late each is, as the engine says; and from how fast that changes, how sharp it is heard)
    else for (const p of copies) { const v = face.seen && face.seen[p.i]; if (v == null || !(v > 0)) continue; const ms = Math.min(FAR, v * 38); if (p.was && now > p.was.at + 0.02) { const by = 1200 * Math.log2(Math.max(0.5, 1 - (ms - p.was.ms) / 1000 / (now - p.was.at))); p.cents += (by - p.cents) * Math.min(1, (now - p.was.at) * 6); p.was = { ms, at: now }; } else if (!p.was) p.was = { ms, at: now }; p.ms = ms; }
    // (its figures change three times a second, or nobody could read them)
    if (!on || Math.abs(now - said) > 0.33) { said = now; for (const p of copies) p.says = [p.ms, Math.round(p.cents)]; }
    lit.tick(count + ' ' + on, on && !!top, draw, box.querySelector('.ch-grip.is-held') != null);
  };
  see.pause = () => { V.stop(); lit.pause(); }; return see;
}
root.S88ClassicLay.define('promenade', { name: 'PROMENADE', face: 'geo', ink: INK, knob: CREAM, point: DEEP, wheel: CREAM, key: CREAM, lit: AMBER, made: true, list: PROGRAMS, per: 8, tick: alive, eyes: ['walk1', 'walk2', 'walk3'],
  groups: {
    osc: ['OSCILLATOR', [['octave', 'OCTAVE', { names: ['16', '8', '4'] }], ['width', 'WIDTH'], ['width_depth', 'PWM'], ['width_rate', 'PWM RATE'], ['sub', 'SUB'], ['noise', 'NOISE'], '|', ['saw', '', { as: 'keys', keys: [['saw', '', 'M-6,4L5,-4V4'], ['pulse', '', 'M-7,4V-4H0V4H7V-4']] }], ['sub_two', '2 DOWN', KEY]]],
    filter: ['FILTER', [['cutoff', 'CUTOFF', { r: 21, R: 24 }], ['resonance', 'RESONANCE'], ['env_amount', 'ENVELOPE'], ['follow', 'KEYS'], ['touch', 'TOUCH']]],
    walk: ['CHORUS', [['late', 'DELAY', C], ['stride', 'DEPTH', C], ['pace', 'RATE', C], ['fidget', 'FLUTTER', C], ['apart', 'SPREAD', C], ['company', 'LEVEL', C]]],
    env: ['ENVELOPE', [...(/** @type {Array<[string, string]>} */ ([['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']])).map(([k, t]) => /** @type {ClassicControlSpec} */ ([k, t, { as: 'fader', h: 112, cap: CORAL }])), ['gate', 'GATE', KEY]]],
    lfo: ['LFO', [['lfo', 'SPEED'], ['lfo_wait', 'DELAY'], ['lfo_pitch', 'PITCH'], ['lfo_filter', 'FILTER'], ['lfo_loud', 'LOUDNESS']]],
    six: ['VOICES', [['unwell', 'DRIFT'], ['glide', 'GLIDE'], ['tune', 'TUNE'], ['unison', 'UNISON', { as: 'key', mono: true }]]],
    out: ['OUT', [['volume', 'VOLUME', { r: 21 }]]],
    wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'modulation wheel', cap: CORAL }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 1140, 240], areas: [[20, 304, 1140, 140, ['osc filter walk']], [20, 450, 1140, 134, ['env lfo six out']], [24, 594, 112, 122, ['wheels']]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#f6f0de', black: '#143331' } },
  phone: { h: 272, room: 44, order: ['walk', 'osc', 'filter', 'env', 'lfo', 'six', 'out wheels'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? SEA : DEEP, 'paint', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 298, G.w - 24, 288, SEA, 'paint', 5, 'cl-raised') + P.plate(138, 592, 1024, 128, '#081413', 'satin', 3, 'cl-inset'))
    + glass(G.phone ? phone : desk, G) + CH().stage('promenade', G.box, picture()) + [0, 1, 2, 3].map(i => CH().pick(face, 'walkers', i, (G.phone ? ['OFF', '1 COPY', '2', '3'] : ['OFF', '1 COPY', '2 COPIES', '3 COPIES'])[i] ?? '', msg('panel-walkers', { n: i }), G.phone ? [10 + 91 * i, G.room ?? 0, 87, 44] : [590 + 102 * i, 7, 96, 36])).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
