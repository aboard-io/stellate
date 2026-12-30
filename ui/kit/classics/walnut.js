// WALNUT's panel (ui/kit/classic-panel.js): ivory enamel in a walnut case. What sounds stands in five strips with a lever each,
// the filter is one great knob, the contours are drawn by their faders, and under them the peg board (ui/kit/classic-pegs.js)
// is the keys and the steps in one, with what the wheel moves beside the wheel. The sound is the three-oscillator machine's of
// 1970; the look is its own (docs/CLASSICS.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1290, H = 832, WOOD = '#6b3a1a', IVORY = '#ece2cb', INK = '#38231a', PALE = 'rgba(246, 234, 210, 0.92)', BROWN = '#3a2318', ORANGE = '#d9601f', TEAL = '#1f7a78', CREAM = '#f3ead6', TENS = [[0, '0'], [0.5, '5'], [1, '10']];
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] */
const knob = (k, x, y, label, more) => ({ k, x, y, r: 16, model: 'knurl', cap: BROWN, point: CREAM, label, w: 60, ...more });
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Array<[number, string]>} nums */
const turn = (k, x, y, label, nums) => ({ k, x, y, r: 15, model: 'selector', label, w: 70, nums });
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {string} [cap] */
const lever = (k, x, y, label, cap = ORANGE) => ({ k, x, y, as: 'paddle', cap, label });
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {number} h @param {string} [cap] */
const fade = (k, x, y, label, h, cap = BROWN) => ({ k, x, y, as: 'fader', w: 30, h, cap, label: '', word: label });
/** @type {Array<[number, string]>} */
const FEET = ['LO', '32', '16', '8', '4', '2'].map((t, i) => [i / 5, t]);
const WAVES = ['M0,3L3,-3L9,3', 'M0,3L4,-2L5.5,-3V3H9', 'M0,3L8,-3V3', 'M0,3V-3H4.5V3H9V-3', 'M0,3V-3H2.8V3H9', 'M0,3V-3H1.4V3H9'], BACK = 'M0,3V-3L8,3';
/** @param {ClassicPartsKit} P @param {number} cx @param {number} cy @param {boolean} third */
const glyphs = (P, cx, cy, third) => WAVES.map((d, i) => { const a = (-135 + 54 * i) * Math.PI / 180, x = cx + 36 * Math.sin(a) - 4.5, y = cy - 35 * Math.cos(a); return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${P.path(third && i === 1 ? BACK : d)}</g>`; }).join('');
/** @param {number} n @param {number} fader @param {number} on @param {number} x */
const strip = (n, fader, on, x) => [{ k: 'wave' + n, x, y: 134, r: 23, model: 'selector', label: '', w: 90 }, turn('range' + n, x - 29, 214, 'OCTAVE', FEET), knob(n === 1 ? 'tune' : 'freq' + n, x + 29, 214, 'TUNE', { nums: n === 1 ? [[0, '-2'], [1, '2']] : [[0, '-7'], [1, '7']] }), fade('vol' + n, fader, 306, '', 88), lever('on' + n, on, 300, 'ON')];
const X = /** @type {const} */ ([90, 214, 360, 486, 590]);
/** @param {ClassicPartsKit} P @param {string} t @param {number} x */
const title = (P, t, x) => P.word(t, x, 88, { size: 6.6, track: 0.3 });
// five banks: basses; more of them, and leads; bright leads and signals; winds, strings and bells; machines, weather and drums
const PROGRAMS = 'walnut barrel upright elastic bear cellar stairs elbow molasses stalk torn piston lead comet candle needle banner blaze kettle bugle fourths whistle siren zap clarinet flute horn reed harp celeste chime drizzle loom pinball clockwork harmonics wind furnace stomp snare'.split(' ').map(n => (n === 'walnut' ? n : 'walnut-' + n));
/** @type {Array<{ x: number; y: number; word?: string; [key: string]: unknown }>} */
const controls = [
  ...strip(1, 60, 112, X[0]), ...strip(2, 186, 236, X[1]), ...strip(3, 306, 356, X[2]), lever('free3', 410, 300, 'FREE', TEAL),
  lever('pink', X[3], 170, 'PINK', TEAL), fade('noise', 460, 306, '', 88), lever('noise_on', 508, 300, 'ON'),
  knob('external', X[4], 150, 'EXTERNAL', { nums: TENS }), fade('feedback', 564, 306, '', 88), lever('feedback_on', 612, 300, 'ON'),
  { k: 'cutoff', x: 758, y: 206, r: 62, model: 'ribs', cap: BROWN, point: CREAM, label: 'CUTOFF', w: 190, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] },
  knob('emphasis', 892, 128, 'PEAK', { r: 19, nums: TENS }), knob('contour', 892, 212, 'CONTOUR', { r: 19, nums: TENS }), turn('keys', 892, 300, 'KEYS', [[0, '0'], [1 / 3, '1/3'], [2 / 3, '2/3'], [1, '1']]),
  ...(/** @type {Array<[string, string]>} */ ([['attack', 'A'], ['decay', 'D'], ['sustain', 'S']])).map(([k, t], i) => fade(k, 976 + 33 * i, 210, t, 200, TEAL)), ...(/** @type {Array<[string, string]>} */ ([['loud_attack', 'A'], ['loud_decay', 'D'], ['loud_sustain', 'S']])).map(([k, t], i) => fade(k, 1094 + 33 * i, 210, t, 200, ORANGE)),
  knob('volume', 1222, 142, 'VOLUME', { r: 24, w: 80, nums: TENS }), lever('let_go', 1222, 270, 'LET GO', TEAL),
  knob('glide', 62, 592, 'GLIDE'), knob('mod_mix', 122, 592, '', { nums: [[0, 'OSC 3'], [1, 'NOISE']] }), lever('osc_mod', 62, 726, 'PITCH'), lever('filter_mod', 122, 726, 'FILTER'),
];
// Even the faders outside the twelve performance controls use the same
// command here. Keep the panel mounted while the rack graph changes.
/** @param {number} track @param {Record<string, number>} set @param {string} label */
function turnKnobs(track, set, label) {
  const H = root.S88Hosts, S = root.S88;
  root.S88C.exec('track.knobs', { t: track, set }, { label, merge: 'walnut ' + track + ' ' + label });
  const at = H.at(S.song, track);
  if (at && root.S88RackStudio) root.S88RackStudio.state.seen = S.song.micro?.[at.design];
}

/** @param {HTMLElement} box @param {number} track @returns {ClassicTickReturn} */
function plots(box, track) {
  const HW = root.S88HwControls, svg = HW.plotLayer(box, W, box.offsetHeight || H);
  svg.style.setProperty('--grip', TEAL);
  svg.style.setProperty('--rim', CREAM);
  /** @type {Record<string, HTMLElement>} */
  const knobs = {};
  const rows = [['cutoff', 'emphasis'], ['attack', 'decay', 'sustain'],
    ['loud_attack', 'loud_decay', 'loud_sustain']];
  const list = rows.map((keys, i) => {
    for (const k of keys) {
      const el = /** @type {HTMLElement | null} */ (box.querySelector('[data-rk-node$=".i_' + k + '"]'));
      if (el) knobs[k] = el;
    }
    const path = /** @type {SVGPathElement} */ (document.createElementNS(svg.namespaceURI, 'path'));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', [BROWN, TEAL, ORANGE][i] ?? BROWN);
    path.setAttribute('stroke-width', '2');
    svg.append(path);
    return { path, keys, box: /** @type {[number, number, number, number]} */ ([210 + i * 226, 30, 202, 29]) };
  });
  /** @param {string} k */
  const get = k => {
    const el = knobs[k];
    if (!el) return 0;
    const s = HW.specOf(el);
    return HW.normFor(s.val, s.min, s.max, s.curve);
  };
  /** @param {Record<string, number>} values @param {boolean} [key] */
  function put(values, key) {
    /** @type {Record<string, number>} */
    const set = {};
    for (const [k, v] of Object.entries(values)) {
      const el = knobs[k]; if (!el) continue;
      const s = HW.specOf(el);
      if (Math.abs(v - get(k)) < 1e-9) continue;
      let raw = HW.valueAt(v, s.min, s.max, s.curve);
      // At the short end of a log time scale, an arrow can be less than a millisecond.
      if (key && Math.abs(raw - s.val) < s.step) raw = s.val + Math.sign(raw - s.val) * s.step;
      const value = HW.snap(raw, s.min, s.max, s.step);
      if (value !== s.val) set[el.dataset.rkNode + '.' + el.dataset.rkParam] = value;
    }
    if (!Object.keys(set).length) return;
    const firstKey = Object.keys(values)[0];
    turnKnobs(track, set, (firstKey ? knobs[firstKey]?.getAttribute('aria-label') : null) ?? '');
    for (const k of Object.keys(values)) {
      const el = knobs[k]; if (!el) continue;
      const value = set[el.dataset.rkNode + '.' + el.dataset.rkParam];
      if (value != null) HW.updateKnobElement(el, value, root.S88Classics.read(el, value));
    }
  }
  const draw = HW.curves(svg, list, get, put, k => knobs[k]?.getAttribute('aria-valuetext') ?? null);
  /** @type {string | undefined} */
  let seen;
  return () => {
    const next = Object.keys(knobs).map(get).join() + '/' + root.S88RackStudio?.state.scale;
    if (next !== seen) { draw(); seen = next; }
  };
}
root.S88Classics.define('walnut', { tick: plots, turn: turnKnobs, face: 'geo', w: W, h: H, ink: INK, controls, bands: [[18, 380, 176, 440, PALE]], laneInk: PALE,
  body: P => P.plate(0, 0, W, H, WOOD, 'wood', 2, 'cl-body') + P.plate(16, 16, W - 32, 352, IVORY, 'satin', 4, 'cl-raised') + P.plate(16, 380, W - 32, 436, '#24150d', 'satin', 9, 'cl-inset'),
  print: P => P.word('WALNUT', 34, 52, { size: 17, track: 0.42, wide: 1.1, pen: 2.1, anchor: 'start' }) + title(P, 'ONE', X[0]) + title(P, 'TWO', X[1]) + title(P, 'THREE', X[2]) + title(P, 'NOISE', X[3]) + title(P, 'FEEDBACK', X[4]) + title(P, 'FILTER', 800) + title(P, 'FILTER', 1009) + title(P, 'LOUDNESS', 1127) + title(P, 'OUT', 1222)
    + [152, 276, 434, 538, 644, 946, 1068, 1178].map(x => P.line(x, 82, x, 354)).join('') + P.line(30, 72, W - 30, 72) + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 1000 + 32 * i, 66, { size: 4.6 })).join('') + P.word('BANK', 972, 66, { size: 4.6 }) + X.slice(0, 3).map((x, i) => glyphs(P, x, 134, i === 2)).join('')
    + controls.filter(c => c.word).map(c => P.word(c.word ?? '', c.x, 328)).join('')
    + `<g style="--pt-ink:${PALE}">${P.word('PITCH', 62, 522)}${P.word('WHEEL', 122, 522)}${P.word('THE WHEEL MOVES', 92, 674, { size: 4.8 })}</g>`,
  wheels: [{ k: 'bend', x: 62, y: 452, back: true, name: 'pitch wheel', cap: CREAM }, { k: 'wheel', x: 122, y: 452, name: 'modulation wheel', cap: ORANGE }],
  programs: { x: 900, first: 1000, by: 32, y: 50, cap: BROWN, list: PROGRAMS },
  line: { pegs: true, x: 224, y: 390, col: 20, row: 18, low: 24, light: '#c79358', dark: '#4e2a14', lightFoot: '#e2bd86', darkFoot: '#2b1409', caps: { note: '#fbf4e2', accent: '#ec5a1c', on: '#3f86c9', off: '#6b5a4a' } },
});
})(typeof window !== 'undefined' ? window : globalThis);
