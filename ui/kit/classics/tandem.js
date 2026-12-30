// TANDEM's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): two oscillators on two keys, on a tube whose beam draws
// (ui/kit/display.js, docs/DISPLAYS.md). The first moves the beam across and the second one up and down, each as far as its level, through the filter as it is now:
// when one is a whole ratio of the other, or SYNC holds it, the figure stands still; a little out of tune it turns, as fast as the two beat. Beside it is what
// the filter lets through: the bright line is where the envelope and the LFO have it, the faint one where it is set. What a hand takes: along each
// side of the figure the oscillator's own tuning, and over the line the cutoff, up for its peak. Under the glass are three keys for the three filters.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, { clamp } = S, DP = () => root.S88Display, CREAM = '#ddd5c3', BONE = '#f3eee1', INK = '#2a2622', KINDS = ['TWO STAGES', 'LADDER', 'FOUR STAGES'];
const OCT = Math.log2(1000);
/** SEEN the glass; FIG the figure's middle and how far it goes to each side; UP the second one's handle and ALONG the first one's: [where, from, to]. L and R where the filter's scale ends, ZERO the line where all of it gets through, DB a dB in px,
 *  FOOT the scale; the handle is at LOW with no peak and PULL higher with all of it. SAID the line of the words, KEYS the middle of the three keys, W each one's width and NEXT the way to the next. In the glass's units, but KEYS */
const desk = { SEEN: /** @type {[number, number, number, number]} */ ([15, 15, 760, 300]), FIG: /** @type {[number, number, number]} */ ([200, 126, 112]), UP: /** @type {[number, number, number]} */ ([36, 216, 36]), ALONG: /** @type {[number, number, number]} */ ([262, 82, 318]), L: 424, R: 716, ZERO: 176, DB: 1.7, FOOT: 236, LOW: 104, PULL: 66, SAID: 280, KEYS: /** @type {[number, number]} */ ([395, 357]), W: 136, NEXT: 148, TICKS: [50, 200, 1000, 5000], size: 11 };
const phone = { SEEN: /** @type {[number, number, number, number]} */ ([15, 15, 350, 252]), FIG: /** @type {[number, number, number]} */ ([118, 86, 70]), UP: /** @type {[number, number, number]} */ ([26, 148, 26]), ALONG: /** @type {[number, number, number]} */ ([194, 56, 180]), L: 220, R: 322, ZERO: 124, DB: 1.15, FOOT: 168, LOW: 84, PULL: 56, SAID: 236, KEYS: /** @type {[number, number]} */ ([190, 309]), W: 114, NEXT: 120, TICKS: [50, 500, 5000], size: 9.5 };
/** what gets through at O octaves over the cutoff, dB: two stages in a ring, or four in a row with what comes back round them
 * @param {number} o @param {number} q @param {number} version */
const gain = (o, q, version) => { const w = 2 ** o; if (!version) return -20 * Math.log10(Math.max(0.05, Math.hypot(1 - w * w, (0.05 + 1.6 * (1 - q) ** 2) * w))); const k = Math.min(3.8, 4.6 * q); let re = 1, im = 0; for (let i = 0; i < 4; ++i) [re, im] = [re - im * w, im + re * w]; return -20 * Math.log10(Math.max(0.05, Math.hypot(re + k, im)) / 1); };
/** the key at P, as the unit says it: 0 to 1 of seven octaves from 32 Hz @param {number} p */
const keyOf = p => 69 + 12 * (p * 7 + 5 - Math.log2(440));
/** RATIO as M over N, the nearest of the small ones: [m, n] @param {number} ratio @returns {[number, number]} */
function near(ratio) { let best = /** @type {[number, number]} */ ([1, 1]); let d = 9; for (let n = 1; n <= 6; ++n) { const m = Math.max(1, Math.round(ratio * n)); if (m > 24) continue; const e = Math.abs(Math.log2(ratio * n / m)) + 0.0016 * (m + n); if (e < d) { d = e; best = [m, n]; } } return best; }
/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, [SX, SY, SW, SH] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + SX, G.box[1] + SY, SW, SH]), [FX, FY, HALF] = D.FIG;
  /** @param {number} v */ const x = v => D.L + (D.R - D.L) * v;
  /** @param {ClassicSceneReader} V @param {string} k */ const tuned = (V, k) => (V.raw(k) + 24) / 48;
  /** @param {ClassicSceneReader} V */ const across = V => D.ALONG[1] + (D.ALONG[2] - D.ALONG[1]) * tuned(V, 'freq1');
  /** @param {ClassicSceneReader} V */ const high = V => D.UP[1] + (D.UP[2] - D.UP[1]) * tuned(V, 'freq2');
  /** @param {ClassicSceneReader} V */ const lift = V => D.LOW - D.PULL * V.raw('resonance');
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-tm-tube')}${DP().shine(at)}${DP().house('scope', at)}`, tick(box, track, V) {
    const T = root.S88True, voices = T.voices(() => (T.sounds(track) ? { t: track } : null)), lit = DP().view(box.querySelector('[data-tm-tube]'), 'vector', { w: SW, h: SH, tint: [0.40, 1.0, 0.42], hot: [0.6, 0.55, 0.5], fades: 0.10 }); let phase = 0;
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { pause?: () => void }} */
    const each = ([low, up, env, where], held) => {
      let loud = 0; if (T.sounds(track)) for (let i = 0; i < 6; ++i) { const s = voices.slot(i); if (s && s.level > loud) loud = s.level; }
      const live = loud > 0.004 && where != null, k1 = live && low != null ? keyOf(low) : 45, k2 = live && up != null ? keyOf(up) : 45, sync = V.raw('lock') >= 0.5, v = Math.round(V.raw('version')), now = live && where != null ? clamp((where * 11 - 0.5) / OCT) : V('cutoff'), key = ['freq1', 'freq2', 'vol1', 'vol2', 'wave1', 'wave2', 'width', 'lock', 'version', 'cutoff', 'resonance'].map(k => V.raw(k).toFixed(3)).join() + (held || ''), bright = live ? 0.3 + 0.9 * Math.sqrt(clamp(loud)) : 0.42;
      lit.tick(key, live, (pen, secs) => {
        const f1 = 440 * 2 ** ((k1 + V.raw('freq1') + V.raw('tune') - 69) / 12), ratio = 2 ** ((k2 + V.raw('freq2') - k1 - V.raw('freq1')) / 12 + (sync && live ? 3 * V.raw('sync_env') * clamp(env || 0) : 0)), [m, n] = sync ? /** @type {[number, number]} */ ([ratio, 1]) : near(ratio);
        // (how fast the second one gets ahead of the ratio: that is the beat, and a faster one than a turn and a fifth a second would only flicker)
        if (live && !sync) phase = (phase + secs * clamp(f1 * (ratio - m / n), -1.2, 1.2)) % 1; if (!live) phase = 0;
        const each_ = 110, N = each_ * n, d = 0.5 - 0.45 * V.raw('width'), wave = (/** @type {string} */ k, /** @type {number} */ p) => { const q = ((p % 1) + 1) % 1; return V.raw(k) < 0.5 ? 2 * q - 1 : q < d ? 1 : -1; }, c = 16 * 1000 ** now / (f1 * each_), g = Math.min(0.9, 2 * Math.sin(Math.PI * Math.min(0.15, c))), damp = Math.max(0.12, 1.5 * (1 - V.raw('resonance'))), a = /** @type {[number, number]} */ ([0, 0]), b = /** @type {[number, number]} */ ([0, 0]), line = new Float32Array(2 * N), far = /** @type {[number, number]} */ ([HALF * V.raw('vol1'), HALF * V.raw('vol2')]);
        for (let i = -N; i < N; ++i) { const t = (i + N) % N / each_, s = /** @type {[number, number]} */ ([wave('wave1', t), wave('wave2', sync ? (t % 1) * m : t * m / n + phase + 0.25)]); for (let j = 0; j < 2; ++j) { const sj = s[j] ?? 0, aj = a[j] ?? 0, bj = b[j] ?? 0, na = aj + g * (sj - bj - damp * aj); a[j] = na; b[j] = bj + g * na; } if (i >= 0) { line[2 * i] = FX + far[0] * clamp(1.05 * b[0], -1.1, 1.1); line[2 * i + 1] = FY - far[1] * clamp(1.05 * b[1], -1.1, 1.1); } }
        pen.trace(line, bright * 1.25 / Math.sqrt(n), { shut: true, wide: 0.8 });
        // the filter, as it is set and as it is at the moment
        const curve = (/** @type {number} */ at_, /** @type {number} */ level, /** @type {number} */ wide) => { const p = []; for (let i = 0; i <= 90; ++i) p.push(x(i / 90), Math.min(D.FOOT - 3, D.ZERO - D.DB * Math.min(26, gain((i / 90 - at_) * OCT, V.raw('resonance'), v)))); let e = p.length; while (e > 6 && (p[e - 3] ?? 0) >= D.FOOT - 3.01) e -= 2; pen.line(p.slice(0, e), level, { wide }); };
        const set = [V('cutoff'), V.raw('resonance'), v, held === 'road'].join(); if (live) curve(now, 0.5 + 0.7 * bright, 0.8); pen.keep('set', set + live, () => { curve(V('cutoff'), live ? 0.22 : 0.62, live ? 0.6 : 0.75); const e = x(V('cutoff')); for (let y = lift(V) + 15; y < D.FOOT; y += 5) pen.dot_(e, y, held === 'road' ? 1.6 : 0.9, 0.7); });
        pen.keep('scale', [across(V), high(V)].map(q => q.toFixed(1)).join(), () => {
          pen.line([D.L, D.FOOT, D.R, D.FOOT], 0.3, { wide: 0.5 }); for (const hz of D.TICKS) { const e = x(Math.log(hz / 16) / Math.log(1000)); pen.line([e, D.FOOT, e, D.FOOT + 5], 0.45, { wide: 0.5 }); pen.word(hz < 1000 ? String(hz) : hz / 1000 + 'K', e, D.FOOT + 9 + D.size, 0.75, { at: 'middle', size: D.size }); }
          // (a mark at each octave, a longer one where it is not moved, and none under a handle)
          for (let i = -2; i <= 2; ++i) { const h = i ? 3 : 6, e = D.ALONG[1] + (D.ALONG[2] - D.ALONG[1]) * (i + 2) / 4, y = D.UP[1] + (D.UP[2] - D.UP[1]) * (i + 2) / 4; if (Math.abs(e - across(V)) > 14) pen.line([e, D.ALONG[0] - h, e, D.ALONG[0] + h], 0.5, { wide: 0.5 }); if (Math.abs(y - high(V)) > 14) pen.line([D.UP[0] - h, y, D.UP[0] + h, y], 0.5, { wide: 0.5 }); } });
        const hz = 16 * 1000 ** V('cutoff'), names = live ? [k1, k2].map(k => root.S88.noteName(Math.round(k))) : ['', '']; box.dataset.tmKeys = names.join(' '); pen.keep('said', [hz, ...names].join(), () => { pen.word(('1  ' + (names[0] ?? '')).trim(), FX - (G.phone ? 92 : 70), D.SAID, 0.9, { size: D.size + 1 }); pen.word(('2  ' + (names[1] ?? '')).trim(), FX + (G.phone ? 0 : 30), D.SAID, 0.9, { size: D.size + 1 }); pen.word(hz < 1000 ? Math.round(hz) + ' HZ' : (hz / 1000).toFixed(1) + ' KHZ', D.R, D.SAID, 0.9, { at: 'end', size: D.size + 1 }); });
      }, !!held);
    };
    each.pause = () => { voices.stop(); lit.pause(); }; return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 26, eyes: ['low', 'high', 'env', 'at'], light, art: () => '',
    grips: [{ id: 'freq1', say: 'Oscillator 1, on the lowest key', x: 'freq1', step: { freq1: 0.01 }, hit: [22, 22], at: V => [SX + across(V), SY + D.ALONG[0]], art: () => DP().ring('h'), to: px => { const v = clamp((px - SX - D.ALONG[1]) / (D.ALONG[2] - D.ALONG[1])); return { freq1: Math.abs(v - 0.5) < 0.012 ? 0.5 : v }; } },
      { id: 'freq2', say: 'Oscillator 2, on the highest key', y: 'freq2', step: { freq2: 0.01 }, hit: [22, 22], at: V => [SX + D.UP[0], SY + high(V)], art: () => DP().ring('v'), to: (_px, py) => { const v = clamp((py - SY - D.UP[1]) / (D.UP[2] - D.UP[1])); return { freq2: Math.abs(v - 0.5) < 0.012 ? 0.5 : v }; } },
      { id: 'road', say: 'Cutoff, and the peak', x: 'cutoff', y: 'resonance', hit: [22, 22], at: V => [SX + x(V('cutoff')), SY + lift(V)], art: () => DP().ring('x'), to: (px, py) => ({ cutoff: clamp((px - SX - D.L) / (D.R - D.L)), resonance: clamp((D.LOW - py + SY) / D.PULL) }) },
      ...KINDS.map((t, i) => { const on = (/** @type {ClassicSceneReader} */ V) => Math.round(V.raw('version')) === i; return /** @type {ClassicSceneGrip} */ ({ id: 'ring' + i, say: 'The filter: ' + t.toLowerCase(), pressed: on, hit: [D.W / 2, 22], at: () => [D.KEYS[0] + D.NEXT * (i - 1), D.KEYS[1]], art: V => DP().cap(D.W, G.phone ? 44 : 38, t, on(V), '#ffbf5c', BONE, INK), press: () => ({ version: i / 2 }) }); })] });
}
const KEY = { as: 'key' };
root.S88ClassicLay.define('tandem', { name: 'TANDEM', face: 'geo', ink: INK, knob: '#3a3532', point: BONE, wheel: BONE, key: BONE, lit: '#ffbf5c', litInk: INK, made: true, scene, eyes: ['low', 'high', 'env', 'at'],
  list: 'tandem tandem-uphill tandem-tunnel tandem-bells tandem-freewheel tandem-puncture tandem-sprint tandem-lamp tandem-cobbles tandem-duet tandem-picnic tandem-downhill'.split(' '),
  groups: {
    mixer: ['MIXER', [['vol1', 'ONE', { r: 18 }], ['vol2', 'TWO', { r: 18 }], ['third', 'THIRD', { r: 18 }], ['volume', 'VOLUME', { r: 18 }]]],
    waves: ['', [['wave1', 'PULSE 1', KEY], ['wave2', 'PULSE 2', KEY], ['third_is', 'NOISE', KEY], ['lock', 'SYNC', KEY], ['two_keys', 'TWO KEYS', KEY]]],
    filter: ['FILTER', [['env', 'ENVELOPE'], ['lfo', 'LFO'], ['steps', 'RANDOM'], ['keys', 'KEYS'], ['low_cut', 'LOW CUT']]],
    env: ['ENVELOPE 1', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]],
    plain: ['ENVELOPE 2', [['swell', 'ATTACK'], ['fade', 'RELEASE'], ['loud_by', 'LOUDNESS BY', { as: 'pick', words: ['1', '2'], tips: ['Envelope 1 is the loudness', 'Envelope 2 is the loudness'] }]]],
    osc: ['OSCILLATORS', [['width', 'WIDTH'], ['width_lfo', 'LFO'], ['pitch_lfo', 'VIBRATO'], ['pitch_steps', 'RANDOM'], ['sync_env', 'ENV 1 TO 2']]],
    slow: ['LFO', [['rate', 'RATE'], ['lag', 'LAG']]], play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE']]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 790, 390], areas: [[830, 52, 330, 390, ['mixer', 'waves', 'filter', 'slow play']], [20, 456, 1140, 122, ['wheel env plain osc']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#f3eee1', black: '#a03c2d' } },
  phone: { h: 340, order: ['mixer', 'waves', 'filter', 'env plain', 'osc', 'slow play wheel'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, CREAM, 'paint', 6, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, INK, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
