// SNAPPER's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): two filters, one from below and one from above, on a green tube
// that is written in lines (ui/kit/display.js, docs/DISPLAYS.md). The nearest ribbon is what the two circuits let through now, over ten octaves,
// and each one behind it is a moment earlier; while a note sounds what stands in it are the partials that its two oscillators play, by their
// waves, their octaves and their levels, and the noise and what the two make multiplied. In silence every ribbon is the settings'.
// An edge is pulled along for its cutoff and up for its peak, in the dark glass over the ribbons; a dotted line goes down from it to where it
// is set. Where the envelope and the slow oscillator have it at the moment, as the unit says, is a green mark of its own on the scale.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, { clamp } = S, SEA = '#24413f', BONE = '#efe4cb', DARK = '#142524', PALE = 'rgba(240, 232, 212, 0.94)', OCT = Math.log2(800);
/** where the unit says a filter is (0 to 1 of 9.97 octaves from 20 Hz), on the drawing's own scale @param {number} v */
const seenAt = v => v * 9.97 / OCT;
/** @param {number} q */
const K = q => (q < 0.9 ? 2 * Math.pow(Math.max(1e-6, q / 0.9), 0.55) : 2 + 3.2 * (q - 0.9));
/** what gets through at W octaves over a cutoff, in dB @param {number} w @param {number} k */
const den = (w, k) => Math.max(0.03, Math.hypot(1 - w * w, (2 - Math.min(1.97, k)) * w));
/** @param {number} o @param {number} q */
const lowAt = (o, q) => 1 / den(2 ** o, K(q));
/** @param {number} o @param {number} q */
const highAt = (o, q) => { const w = 2 ** o; return w * Math.hypot(1, w) / den(w, K(q)); };
/** SEEN the glass; L and R where the scale ends, B the nearest ribbon, BACK how much higher and IN how much narrower the furthest is, TALL a dB in px; a handle is
 *  at LOW with no peak and PULL higher with all of it */
const DP = () => root.S88Display, ROWS = 9, EVERY = 0.24;
const desk = { SEEN: /** @type {[number, number, number, number]} */ ([13, 13, 824, 278]), L: 66, R: 790, B: 246, BACK: 90, IN: 0.17, LOW: 112, PULL: 36, TALL: 1.95, dot: 1.7, MANY: 400, TICKS: [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000], HEAD: 28 }, phone = { SEEN: /** @type {[number, number, number, number]} */ ([13, 13, 354, 254]), L: 42, R: 342, B: 220, BACK: 68, IN: 0.15, LOW: 108, PULL: 32, TALL: 1.55, dot: 1.5, MANY: 200, TICKS: [20, 100, 500, 2000, 10000], HEAD: 27 };
/** what a wave has at N times its pitch: a saw, a triangle, or a pulse that is up for W of its turn @param {number} n */
const SAW = n => 0.64 / n;
/** @param {number} n */
const TRI = n => (n & 1 ? 0.81 / (n * n) : 0);
/** @param {number} w @returns {(n: number) => number} */
const PULSE = w => n => 1.27 / n * Math.abs(Math.sin(Math.PI * n * w));
/** what comes out of the mixer for a note of HZ, along the scale: 0 to 1 over 48 dB (src/stellate88/UnitSnapper.cpp)
 * @param {ClassicSceneReader} V @param {number} hz @param {number} MANY */
function mixer(V, hz, MANY) {
  const w1 = Math.round(V.raw('wave1')), w2 = Math.round(V.raw('wave2')), f1 = hz * 2 ** (Math.round(V.raw('foot1')) - 2), f2 = hz * 2 ** (Math.round(V.raw('foot2')) - 1 + V.raw('freq2') / 12), one = w1 === 3 ? () => 0 : ([TRI, SAW, PULSE(0.5 - 0.46 * V.raw('width'))][w1] ?? SAW), two = w2 ? PULSE(w2 === 2 ? 0.22 : 0.5) : SAW;
  const v1 = 0.77 * V.raw('vol1') ** 2, v2 = w2 === 3 ? 0 : 0.77 * V.raw('vol2') ** 2, ring = 0.9 * V.raw('ring') ** 2 + (w2 === 3 ? 0.9 * V.raw('vol2') ** 2 : 0);
  /** @type {Array<[number, number]>} */
  const all = [];
  /** @param {number} f @param {number} a */
  const add = (f, a) => { if (f > 16 && f < 17000 && a > 1e-4) all.push([f, a]); };
  for (let n = 1; n <= 60; ++n) { add(f1 * n, v1 * one(n)); add(f2 * n, v2 * two(n)); } if (ring > 0.001) for (let m = 1; m <= 6; ++m) for (let n = 1; n <= 6; ++n) { const a = 0.5 * ring * one(m) * two(n); add(Math.abs(m * f1 - n * f2), a); add(m * f1 + n * f2, a); }
  const hiss = w1 === 3 ? 0.16 * (v1 + 0.4 * ring) : 0, most = Math.max(1e-4, hiss, ...all.map(q => q[1])), out = new Float32Array(MANY + 1);
  /** @param {number} a */
  const high = a => clamp(1 + 20 * Math.log10(a / most) / 48), per = MANY / OCT;
  if (hiss) for (let i = 0; i <= MANY; ++i) out[i] = high(hiss / Math.hypot(1, 20 * 2 ** (i / per) / 2700));
  for (const [f, a] of all) { const at = Math.log2(f / 20) * per, h = high(a); for (let i = Math.max(0, Math.ceil(at - 3)); i <= Math.min(MANY, at + 3); ++i) { const d = (i - at) / 1.05, v = h * Math.exp(-d * d); if (v > (out[i] ?? 0)) out[i] = v; } }
  return out;
}
/** @param {number} hz */
const said = hz => (hz < 1000 ? String(Math.round(hz)) : (hz / 1000).toFixed(hz < 9950 ? 1 : 0) + 'K');
/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, { L, R, B } = D, [SX, SY, SW, SH] = D.SEEN;
  /** @param {number} v */ const x = v => L + (R - L) * v;
  /** @param {number} q */ const up = q => D.LOW - D.PULL * q;
  const at = /** @type {[number, number, number, number]} */ ([G.box[0] + SX, G.box[1] + SY, SW, SH]);
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-sn-tube')}${DP().shine(at)}${DP().house('tube', at)}`, tick(box, track, V) {
    const T = root.S88True, voices = T.voices(() => (T.sounds(track) ? { t: track } : null)), lit = DP().view(box.querySelector('[data-sn-tube]'), 'raster', { w: SW, h: SH, dot: D.dot, fades: 0.055 });
    /** @typedef {{ s: Float32Array; loud: number; on: boolean }} SnapperRibbon */
    /** @type {SnapperRibbon[]} */
    const rows = []; let due = 0, still = ROWS; const first = { on: '', at: 0, v: 0, from: 0 };
    const { MANY } = D;
    /** @type {Float32Array | null} */ let mix = null; let mixed = '';
    /** what gets through, ribbon by ribbon: HP and LP on the scale, IN what comes in (null: the filters alone), BY how many octaves it is bent, and how loud
     * @param {number} hp @param {number} lp @param {Float32Array | null} in_ @param {number} by @param {number} loud @returns {SnapperRibbon} */
    const ribbon = (hp, lp, in_, by, loud) => { const s = new Float32Array(MANY + 1), p = V.raw('hp_peak'), q = V.raw('lp_peak'), off = Math.round(by * MANY / OCT); for (let i = 0; i <= MANY; ++i) { const v = i / MANY, db = 20 * Math.log10(highAt((v - hp) * OCT, p) * lowAt((v - lp) * OCT, q) + 1e-6), h = Math.max(0, 30 + clamp(db, -30, 15)) * D.TALL; s[i] = in_ ? h * (0.05 + 0.95 * (in_[i - off] || 0)) * (0.34 + 0.72 * loud) : h * 0.72; } return { s, loud, on: !!in_ }; };
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { was?: string; at?: string; pause?: () => void }} */
    const each = (seen, held) => {
      const on = T.sounds(track);
      /** @type {TrueVoiceSlot | null} */ let best = null;
      if (on) for (let i = 0; i < 6; ++i) { const s = voices.slot(i); if (s && s.level > 0.004 && (!best || s.level > best.level)) best = s; }
      // (envelope 1, from when the key went down and by its three times: the unit does not say where it is)
      const T0 = root.performance.now() / 1000, down = best ? (best.held ? 'held ' : 'let ') + best.note : '', since = T0 - first.at, one = first.on.startsWith('held') ? clamp(first.from + Math.max(0, since - V.raw('wait')) / Math.max(0.001, V.raw('rise'))) : first.from * Math.exp(-3 * since / Math.max(0.005, V.raw('fall'))); if (down !== first.on) { first.from = best && best.held && !first.on.startsWith('held') ? 0 : first.on ? one : 0; first.on = down; first.at = T0; first.v = first.from; } else first.v = one;
      const seen0 = seen[0], seen1 = seen[1], live = Boolean(on && best && seen0 != null), bent = live ? V.raw('pitch_lfo') ** 2 * (seen[3] || 0) + V.raw('pitch_env') / 12 * first.v + V.raw('bend') / 12 : 0, hp = live && seen0 != null ? seenAt(seen0) : V('hp_cutoff'), lp = live && seen1 != null ? seenAt(seen1) : V('lp_cutoff');
      const key = [V('hp_cutoff'), V('lp_cutoff'), V.raw('hp_peak'), V.raw('lp_peak'), held || ''].join(), at_ = `${Math.round(20 * 800 ** hp)} ${Math.round(20 * 800 ** lp)}`, moving = !!live || still < ROWS;
      if (live && best) { const now = [best.note, ...['tune', 'wave1', 'foot1', 'width', 'vol1', 'wave2', 'foot2', 'freq2', 'vol2', 'ring'].map(V.raw)].join(); if (now !== mixed) { mixed = now; mix = mixer(V, 440 * 2 ** ((best.note + V.raw('tune') - 69) / 12), MANY); } }
      if (key !== each.was) { each.was = key; if (!live) { /* (a hand moves every ribbon at once: they are one setting) */ rows.length = 0; still = ROWS; } }
      if (at_ !== each.at) { each.at = at_; box.dataset.snHz = at_; } lit.tick(key, moving, (pen, secs) => {
        const now = ribbon(hp, lp, live ? mix : null, bent, live && best ? clamp(Math.sqrt(best.level)) : 0); while (rows.length < ROWS) rows.push(ribbon(V('hp_cutoff'), V('lp_cutoff'), null, 0, 0)); due += secs; while (due >= EVERY) { due -= EVERY; rows.unshift(now); rows.length = ROWS; still = live ? 0 : still + 1; }
        const line = new Float32Array(2 * MANY + 2), put = (/** @type {SnapperRibbon} */ r, /** @type {number} */ k, /** @type {number} */ level) => { const far = Math.pow(k, 0.86), y = B - SY - D.BACK * far, tight = 1 - D.IN * far, mid = (L + R) / 2 - SX, h = 1 - 0.5 * far; for (let i = 0; i <= MANY; ++i) { line[2 * i] = mid + (x(i / MANY) - SX - mid) * tight; line[2 * i + 1] = y - (r.s[i] ?? 0) * h; } pen.cut(line, y + 2); pen.line(line, level, { wide: k ? 0.66 : D.dot * 0.58 }); };
        for (let i = ROWS - 1; i >= 0; --i) { const k = (i + 0.6 + (live || still < ROWS ? due / EVERY : 0)) / ROWS, ri = rows[i]; if (k > 1 || !ri) continue; put(ri, k, (ri.on ? 0.26 + 0.26 * ri.loud : 0.30) * (1 - 0.6 * k)); }
        put(now, 0, live ? 2.1 : 1.1);
        // the scale, in the machine's own letters
        pen.keep('scale', 0, () => { for (let i = 0; i <= 40; ++i) { const o = i / 4, v = o / OCT; if (v > 1) break; pen.line([x(v) - SX, B - SY + 7, x(v) - SX, B - SY + (i % 4 ? 9.5 : 12.5)], 0.45); } for (const f0 of D.TICKS) pen.word(f0 < 1000 ? String(f0) : f0 / 1000 + 'K', clamp(x(Math.log(f0 / 20) / Math.log(800)) - SX, 14, SW - 24), B - SY + 30, 0.72, { at: 'middle' }); });
        const word = (/** @type {string} */ name, /** @type {number} */ k, /** @type {number} */ side) => { const a = side ? SW - 22 : 22; const h = V.raw(k ? 'lp_cutoff' : 'hp_cutoff'); pen.word(name, a, D.HEAD, 0.82, { at: side ? 'end' : 'start' }); pen.word(`${said(h)}HZ`.replace('KHZ', ' KHZ').replace(/(\d)HZ/, '$1 HZ'), a, D.HEAD + 9.5 * D.dot + 1, 1.05, { at: side ? 'end' : 'start' }); }; pen.keep('said', V.raw('hp_cutoff') + ' ' + V.raw('lp_cutoff'), () => { word('HIGH-PASS', 0, 0); word('LOW-PASS', 1, 1); });
        // each edge down to where it is set; and where it is at the moment, if something moves it
        for (const [k, set, now] of /** @type {Array<[string, number, number]>} */ ([['hp', V('hp_cutoff'), hp], ['lp', V('lp_cutoff'), lp]])) { const a = x(set) - SX, top = up(V.raw(k + '_peak')) - SY + 15, y = B - SY + 9; pen.keep(k, [a, top, held === k].join(), () => { for (let q = B - SY; q > top; q -= 3 * D.dot) pen.point(a, q, held === k ? 1.1 : 0.55, D.dot * 0.45); });
          if (live) { const b = clamp(x(clamp(now)) - SX, 6, SW - 6), d = D.dot; for (let i = 0; i < 5; ++i) pen.line([b - i * d, y - 5 * d + i * d * 1.4, b + i * d, y - 5 * d + i * d * 1.4], 1.7); if (Math.abs(b - a) > 6) pen.line([a, y - 0.4, b, y - 0.4], 0.9); } }
      }, !!held);
    };
    each.was = each.at = ''; each.pause = () => { voices.stop(); lit.pause(); }; return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 32, eyes: ['hp_at', 'lp_at', 'env', 'lfo'], light, art: () => '',
    apart: { of: ['hp', 'lp'], by: 46 },
    grips: (/** @type {Array<[string, string]>} */ ([['hp', 'High-pass'], ['lp', 'Low-pass']])).map(([k, say]) => /** @type {ClassicSceneGrip} */ ({ id: k, say, x: k + '_cutoff', y: k + '_peak', hit: [22, 22], at: V => [x(V(k + '_cutoff')), up(V.raw(k + '_peak'))], art: () => DP().ring('x'),
      to: (px, py) => ({ [k + '_peak']: clamp((D.LOW - py) / D.PULL), [k + '_cutoff']: clamp((px - L) / (R - L)) }) })) });
}
root.S88ClassicLay.define('snapper', { name: 'SNAPPER', face: 'geo', ink: PALE, knob: BONE, point: DARK, model: 'dome', wheel: BONE, key: BONE, lit: '#ffb245', made: true, scene, eyes: ['hp_at', 'lp_at', 'env', 'lfo'],
  list: 'snapper snapper-growl snapper-shriek snapper-throat snapper-kick snapper-zip snapper-gull snapper-wire snapper-tin snapper-bellows snapper-glass snapper-storm'.split(' '),
  groups: {
    one: ['OSCILLATOR 1', [['wave1', 'WAVE', { names: ['TRI', 'SAW', 'PULSE', 'NOISE'] }], ['foot1', 'FEET', { names: ['32', '16', '8', '4'] }], ['width', 'WIDTH'], ['vol1', 'LEVEL']]],
    two: ['OSCILLATOR 2', [['wave2', 'WAVE', { names: ['SAW', 'SQUARE', 'NARROW', 'RING'] }], ['foot2', 'FEET', { names: ['16', '8', '4', '2'] }], ['freq2', 'TUNE'], ['vol2', 'LEVEL']]],
    more: ['MIX', [['ring', 'RING'], ['external', 'EXT']]],
    mouth: ['FILTERS', [['drive', 'DRIVE'], ['keys', 'KEYS']]],
    env2: ['ENVELOPE 2', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['hold', 'HOLD']]],
    env1: ['ENVELOPE 1', [['wait', 'WAIT'], ['rise', 'RISE'], ['fall', 'FALL'], ['pitch_env', 'PITCH']]],
    slow: ['LFO', [['rate', 'RATE'], ['shape', 'SHAPE'], ['pitch_lfo', 'PITCH']]],
    hp: ['HIGH-PASS', [['hp_env', 'ENV 2', { r: 19 }], ['hp_lfo', 'LFO', { r: 19 }]]], lp: ['LOW-PASS', [['lp_env', 'ENV 2', { r: 19 }], ['lp_lfo', 'LFO', { r: 19 }]]],
    play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 19 }], ['chip', 'ROUND', { as: 'key' }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 636, size: { r: 19 }, draw: [20, 52, 850, 304], areas: [[894, 54, 266, 300, ['hp', 'lp', 'play']], [20, 372, 1140, 250, ['one two more mouth wheel', 'env1 env2 slow']]] },
  phone: { h: 280, order: ['hp lp env1 env2 slow one two more mouth play wheel'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, SEA, 'wrinkle', 4, 'cl-body') });
})(typeof window !== 'undefined' ? window : globalThis);
