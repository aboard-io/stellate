// SNAPPER's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): two filters, one from below and one from above, on a green tube
// that is written in lines (ui/kit/display.js, docs/DISPLAYS.md). The nearest ribbon is what the two circuits let through now, over ten octaves,
// and each one behind it is a moment earlier; while a note sounds its own partials stand in it, as high as the note is loud, and the edges
// are where the envelope and the slow oscillator have them, as the unit says. In silence every ribbon is the settings'.
// An edge is pulled along for its cutoff and up for its peak.
(function (root) {
'use strict';
const S = root.S88Scene, { clamp } = S, SEA = '#24413f', BONE = '#efe4cb', DARK = '#142524', PALE = 'rgba(240, 232, 212, 0.94)', OCT = Math.log2(800);
/** where the unit says a filter is (0 to 1 of 9.97 octaves from 20 Hz), on the drawing's own scale */
const seenAt = v => v * 9.97 / OCT;
const K = q => (q < 0.9 ? 2 * Math.pow(Math.max(1e-6, q / 0.9), 0.55) : 2 + 3.2 * (q - 0.9));
/** what gets through at W octaves over a cutoff, in dB */
const den = (w, k) => Math.max(0.03, Math.hypot(1 - w * w, (2 - Math.min(1.97, k)) * w)), lowAt = (o, q) => 1 / den(2 ** o, K(q)), highAt = (o, q) => { const w = 2 ** o; return w * Math.hypot(1, w) / den(w, K(q)); };
/** SEEN the glass; L and R where the scale ends, B the nearest ribbon, BACK how much higher and how much narrower the furthest is, PULL how far a peak is, TALL a dB in px */
const DP = () => root.S88Display, ROWS = 15, EVERY = 0.19, MANY = 290;
const desk = { SEEN: [13, 13, 824, 278], L: 66, R: 790, B: 246, BACK: 128, IN: 0.17, PULL: 116, TALL: 2.2, dot: 1.7, TICKS: [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000], HEAD: 28 }, phone = { SEEN: [13, 13, 354, 404], L: 42, R: 342, B: 370, BACK: 190, IN: 0.15, PULL: 170, TALL: 2.6, dot: 1.5, TICKS: [20, 100, 500, 2000, 10000], HEAD: 28 };
const said = hz => (hz < 1000 ? String(Math.round(hz)) : (hz / 1000).toFixed(hz < 9950 ? 1 : 0) + 'K');
function scene(G) {
  const D = G.phone ? phone : desk, { L, R, B } = D, [SX, SY, SW, SH] = D.SEEN, x = v => L + (R - L) * v, up = q => B - 30 - D.PULL * q, at = [G.box[0] + SX, G.box[1] + SY, SW, SH];
  const light = { html: `${DP().screen(at, ' data-sn-tube')}${DP().shine(at)}${DP().house('tube', at)}`, tick(box, track, V) {
    const T = root.S88True, voices = T.voices(() => (T.sounds(track) ? { t: track } : null)), lit = DP().view(box.querySelector('[data-sn-tube]'), 'raster', { w: SW, h: SH, dot: D.dot, fades: 0.055 }), rows = /** @type {any[]} */ ([]); let due = 0, still = ROWS;
    /** what gets through, ribbon by ribbon: HP and LP on the scale, a note's Hz (0: none) and how loud */
    const ribbon = (hp, lp, hz, loud) => { const s = new Float32Array(MANY + 1), p = V.raw('hp_peak'), q = V.raw('lp_peak'); for (let i = 0; i <= MANY; ++i) { const v = i / MANY, db = 20 * Math.log10(highAt((v - hp) * OCT, p) * lowAt((v - lp) * OCT, q) + 1e-6); let h = Math.max(0, 30 + clamp(db, -30, 15)) * D.TALL * 0.55;
      if (hz) { const n = 20 * 2 ** (v * OCT) / hz, near = Math.max(1, Math.round(n)), away = Math.log2(n / near) / Math.min(0.08, 0.62 / near), many = clamp((near - 11) / 10), tooth = n < 0.5 ? 0 : Math.exp(-away * away * 2.2) * (1 - many) + 0.42 * many; h *= (0.10 + 1.02 * tooth) * (0.30 + 0.80 * loud); } s[i] = h; } return { s, loud: hz ? loud : 0, on: !!hz }; };
    const each = (seen, held) => {
      const on = T.sounds(track); let best = null; if (on) for (let i = 0; i < 6; ++i) { const s = voices.slot(i); if (s && s.level > 0.004 && (!best || s.level > best.level)) best = s; }
      const live = on && best && seen[0] != null, hp = live ? seenAt(seen[0]) : V('hp_cutoff'), lp = live ? seenAt(seen[1]) : V('lp_cutoff'), foot = [32, 16, 8, 4][Math.round(V.raw('foot1'))] || 8, hz = live ? 440 * 2 ** ((best.note - 69) / 12) * 8 / foot : 0;
      const key = [V('hp_cutoff'), V('lp_cutoff'), V.raw('hp_peak'), V.raw('lp_peak'), held || ''].join(), at_ = `${Math.round(20 * 800 ** hp)} ${Math.round(20 * 800 ** lp)}`, moving = !!live || still < ROWS;
      if (key !== each.was) { each.was = key; if (!live) { /* (a hand moves every ribbon at once: they are one setting) */ rows.length = 0; still = ROWS; } }
      if (at_ !== each.at) { each.at = at_; box.dataset.snHz = at_; } lit.tick(key, moving, (pen, secs) => {
        const now = ribbon(hp, lp, hz, live ? clamp(Math.sqrt(best.level)) : 0); while (rows.length < ROWS) rows.push(ribbon(V('hp_cutoff'), V('lp_cutoff'), 0, 0)); due += secs; while (due >= EVERY) { due -= EVERY; rows.unshift(now); rows.length = ROWS; still = live ? 0 : still + 1; }
        const line = new Float32Array(2 * MANY + 2), put = (r, k, level) => { const far = Math.pow(k, 0.86), y = B - SY - D.BACK * far, tight = 1 - D.IN * far, mid = (L + R) / 2 - SX, h = 1 - 0.42 * far; for (let i = 0; i <= MANY; ++i) { line[2 * i] = mid + (x(i / MANY) - SX - mid) * tight; line[2 * i + 1] = y - r.s[i] * h; } pen.cut(line, y + 2); pen.line(line, level, { wide: k ? 0.72 : 0.95 }); };
        for (let i = ROWS - 1; i >= 0; --i) { const k = (i + 0.6 + (live || still < ROWS ? due / EVERY : 0)) / ROWS; if (k > 1) continue; put(rows[i], k, (rows[i].on ? 0.52 + 0.55 * rows[i].loud : 0.42) * (1 - 0.62 * k)); }
        put(now, 0, live ? 1.25 : 0.85);
        // the scale, in the machine's own letters
        for (let i = 0; i <= 40; ++i) { const o = i / 4, v = o / OCT; if (v > 1) break; pen.line([x(v) - SX, B - SY + 7, x(v) - SX, B - SY + (i % 4 ? 9.5 : 12.5)], 0.55); } for (const f0 of D.TICKS) pen.word(f0 < 1000 ? String(f0) : f0 / 1000 + 'K', clamp(x(Math.log(f0 / 20) / Math.log(800)) - SX, 14, SW - 24), B - SY + 30, 0.72, { at: 'middle' });
        const word = (name, k, side) => { const a = side ? SW - 22 : 22; const h = 20 * 800 ** clamp(k ? lp : hp); pen.word(name, a, D.HEAD, 0.82, { at: side ? 'end' : 'start' }); pen.word(`${said(h)}HZ`.replace('KHZ', ' KHZ').replace(/(\d)HZ/, '$1 HZ'), a, D.HEAD + 9.5 * D.dot + 1, 1.05, { at: side ? 'end' : 'start' }); }; word('HIGH-PASS', 0, 0); word('LOW-PASS', 1, 1);
        // each edge down to its ribbon, so that a handle belongs to it
        for (const [k, v] of [['hp', V('hp_cutoff')], ['lp', V('lp_cutoff')]]) { const a = x(v) - SX, top = up(V.raw(k + '_peak')) - SY + 15; for (let y = B - SY; y > top; y -= 3 * D.dot) pen.point(a, y, held === k ? 1.1 : 0.6, D.dot * 0.45); }
      }, !!held);
    };
    each.was = each.at = ''; each.pause = () => { voices.stop(); lit.pause(); }; return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 32, eyes: ['hp_at', 'lp_at', 'env', 'lfo'], light, art: () => '',
    apart: { of: ['hp', 'lp'], by: 46 },
    grips: [['hp', 'High-pass'], ['lp', 'Low-pass']].map(([k, say]) => ({ id: k, say, x: k + '_cutoff', y: k + '_peak', hit: [34, 34], at: V => [x(V(k + '_cutoff')), up(V.raw(k + '_peak'))], art: () => DP().ring('x', 13),
      to: (px, py) => ({ [k + '_peak']: clamp((B - 30 - py) / D.PULL), [k + '_cutoff']: clamp((px - L) / (R - L)) }) })) });
}
root.S88ClassicLay.define('snapper', { name: 'SNAPPER', face: 'geo', ink: PALE, knob: BONE, point: DARK, model: 'dome', wheel: BONE, key: BONE, lit: '#ffb245', made: true, scene, eyes: ['hp_at', 'lp_at', 'env', 'lfo'],
  list: 'snapper snapper-growl snapper-shriek snapper-throat snapper-kick snapper-zip snapper-gull snapper-wire snapper-tin snapper-bellows snapper-glass snapper-storm'.split(' '),
  groups: {
    one: ['ONE', [['wave1', 'WAVE', { names: ['TRI', 'SAW', 'PULSE', 'NOISE'] }], ['foot1', 'FEET', { names: ['32', '16', '8', '4'] }], ['width', 'WIDTH'], ['vol1', 'LEVEL']]],
    two: ['TWO', [['wave2', 'WAVE', { names: ['SAW', 'SQUARE', 'NARROW', 'RING'] }], ['foot2', 'FEET', { names: ['16', '8', '4', '2'] }], ['freq2', 'TUNE'], ['vol2', 'LEVEL']]],
    more: ['ADDED', [['ring', 'RING'], ['external', 'EXT']]],
    mouth: ['INTO THEM', [['drive', 'DRIVE'], ['keys', 'KEYS']]],
    env2: ['ENVELOPE 2', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['hold', 'HOLD']]],
    env1: ['ENVELOPE 1', [['wait', 'WAIT'], ['rise', 'RISE'], ['fall', 'FALL'], ['pitch_env', 'PITCH']]],
    slow: ['SLOW', [['rate', 'RATE'], ['shape', 'SHAPE'], ['pitch_lfo', 'PITCH']]],
    hp: ['HIGH-PASS BY', [['hp_env', 'ENVELOPE', { r: 19 }], ['hp_lfo', 'SLOW', { r: 19 }]]], lp: ['LOW-PASS BY', [['lp_env', 'ENVELOPE', { r: 19 }], ['lp_lfo', 'SLOW', { r: 19 }]]],
    play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 19 }], ['chip', 'LATER', { as: 'key' }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 636, size: { r: 19 }, draw: [20, 52, 850, 304], areas: [[894, 54, 266, 300, ['hp', 'lp', 'play']], [20, 372, 1140, 250, ['one two more mouth wheel', 'env2 env1 slow']]] },
  phone: { h: 430, order: ['hp lp env2 env1 slow one two more mouth play wheel'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, SEA, 'wrinkle', 4, 'cl-body') });
})(typeof window !== 'undefined' ? window : globalThis);
