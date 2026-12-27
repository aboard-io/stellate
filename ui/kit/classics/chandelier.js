// CHANDELIER's panel (ui/kit/classic-panel.js, classic-hands.js): oxblood lacquer and brass, and over it the thing itself. An arm is a voice, a
// candle an oscillator, and a flame is as large as that voice is loud, as the engine says, times how much of that oscillator is in the
// mix. How far a candle leans is how far it is out of tune, and how low an arm hangs is how much darker its filter is: both by hand.
// TUNE stands all eighteen up; KNOCK is somebody walking into it. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands;
const W = 1290, H = 914, WINE = '#54192a', DARK = '#1d080d', BRASS = '#d8b263', CREAM = '#efe4c8', INK = 'rgba(246, 232, 204, 0.95)', AMBER = '#ffb245', R1 = 452, R2 = 646, TENS = [[0, '0'], [0.5, '5'], [1, '10']], MID = [[0, '-'], [0.5, '0'], [1, '+']];
const FEET = [[0, '16'], [1 / 3, '8'], [2 / 3, '4'], [1, '2']], SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4';
const knob = (k, x, y, label, more) => ({ k, x, y, r: 17, model: 'knurl', cap: BRASS, point: DARK, label, w: 66, nums: TENS, ...more }), sw = (k, x, y, label, more) => ({ k, x, y, as: 'press', cap: CREAM, lit: AMBER, label, ...more }), fade = (k, x, y, word, cap = BRASS) => ({ k, x, y, as: 'fader', w: 30, h: 122, cap, label: '', word });
const osc = (n, x, feet) => [{ k: 'octave' + n, x, y: R1 - 26, r: 15, model: 'selector', label: 'OCTAVE', w: 66, nums: FEET }, ...(feet ? [knob('freq' + n, x + 62, R1 - 26, 'PITCH', { nums: [[0, '-7'], [0.5, '0'], [1, '7']] })] : []), knob('width' + n, x + (feet ? 124 : 62), R1 - 26, 'WIDTH'), sw('saw' + n, x - 10, R1 + 48, 'SAW', { glyph: SAW }), sw('tri' + n, x + 34, R1 + 48, 'TRI', { glyph: TRI }), sw('pulse' + n, x + 78, R1 + 48, 'PULSE', { glyph: PULSE })];
const controls = [
  ...osc(1, 64, false), ...osc(2, 208, true), sw('sync2', 332, R1 + 48, 'SYNC'), ...osc(3, 408, true), sw('low3', 532, R1 + 48, 'SLOW'), sw('keyed3', 576, R1 + 48, 'KEYS'),
  fade('mix1', 640, R1 + 6, '1'), fade('mix2', 678, R1 + 6, '2'), fade('mix3', 716, R1 + 6, '3'), fade('noise', 754, R1 + 6, 'NOISE', CREAM),
  { k: 'cutoff', x: 852, y: R1 - 6, r: 38, model: 'ribs', cap: BRASS, point: DARK, label: 'CUTOFF', w: 130, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] }, knob('emphasis', 960, R1 - 26, 'EMPHASIS'), knob('contour', 1040, R1 - 26, 'CONTOUR'), sw('key_third', 978, R1 + 48, 'KEYS 1/3'), sw('key_two', 1030, R1 + 48, 'KEYS 2/3'),
  sw('release', 1130, R1 - 26, 'RELEASE'), sw('zero', 1206, R1 - 26, 'TO ZERO'), sw('whole', 1130, R1 + 48, 'WHOLE'), sw('follow', 1206, R1 + 48, 'FOLLOW'),
  knob('voice3', 64, R2 - 26, 'OSC 3'), knob('voice_env', 64, R2 + 48, 'CONTOUR'), sw('voice_shaped', 128, R2 - 26, 'SHAPED'), sw('voice_invert', 128, R2 + 48, 'INVERT'), sw('voice_freq1', 186, R2 - 26, 'PITCH 1'), sw('voice_freq2', 234, R2 - 26, 'PITCH 2'), sw('voice_width1', 186, R2 + 48, 'WIDTH 1'), sw('voice_width2', 234, R2 + 48, 'WIDTH 2'), sw('voice_filter', 284, R2 - 26, 'FILTER'),
  knob('lfo', 354, R2 - 26, 'SPEED', { nums: undefined }), { k: 'lfo_wave', x: 354, y: R2 + 48, r: 15, model: 'selector', label: 'WAVE', w: 76, nums: [[0, 'TRI'], [0.25, 'UP'], [0.5, 'DN'], [0.75, 'SQ'], [1, 'S+H']] }, knob('lfo_depth', 420, R2 - 26, 'DEPTH'),
  ...[1, 2, 3].flatMap(n => [sw('lfo_freq' + n, 426 + 48 * n, R2 - 26, 'PITCH ' + n), sw('lfo_width' + n, 426 + 48 * n, R2 + 48, 'WIDTH ' + n)]), sw('lfo_filter', 420, R2 + 48, 'FILTER'),
  ...['attack', 'decay', 'sustain', 'let_go'].map((k, i) => fade(k, 660 + 40 * i, R2, 'ADSR'[i])), ...['loud_attack', 'loud_decay', 'loud_sustain', 'loud_let_go'].map((k, i) => fade(k, 860 + 40 * i, R2, 'ADSR'[i], CREAM)),
  knob('level', 1064, R2 - 6, 'LEVEL', { r: 22, w: 80 }), knob('volume', 1180, R2 - 6, 'VOLUME', { r: 28, w: 94 }),
  knob('unwell', 1088, 142, 'UNWELL', { r: 20, w: 80 }), knob('wide', 1208, 142, 'APART', { r: 20, w: 80 }), knob('touch', 1088, 222, 'TOUCH'), knob('glide', 1208, 222, 'GLIDE'), knob('tune', 1088, 300, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), sw('unison', 1208, 294, 'UNISON', { mono: true }),
];
const PROGRAMS = 'chandelier opera tallow sconce eighteen icicle gala draught snuffer nave footman soprano waltz dimmer powercut dust'.split(' ').map(n => (n === 'chandelier' ? n : 'chandelier-' + n));
const head = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.8, track: 0.3 }) + P.line(x0, y + 7, x1, y + 7);
// ---- the thing itself, in a picture 1004 by 270
const ARMS = 6, HUB = 502, STAGE = [14, 84, 1004, 270], armX = i => 87 + 166 * i, LOW = 192, CUP = [-44, 0, 44], DROP = 2.6, LEAN = 0.7; // (LEAN: degrees for a cent. The hand moves a cent for a px, finer than the candle does, so that a cent can be found)
const n0 = i => `<g data-cd-arm="${i}"><g data-cd-bar><path class="cd-brass" d="M-52,0H52"/>${CUP.map((x, k) => `<g transform="translate(${x},-3)"><g data-cd-candle="${k}"><circle class="cd-glow" r="40"/><rect class="cd-wax" x="-5" width="10" rx="2"/><path class="cd-wick" d="M0,0V-6"/><g data-cd-flame><path class="cd-flame" d="M0,2C-7,-3 -5,-12 0,-22C5,-12 7,-3 0,2Z"/><path class="cd-heart" d="M0,0C-3,-3 -2,-7 0,-11C2,-7 3,-3 0,0Z"/></g>${CH().bead(`data-cd-lean="${k}"`, 5.5)}</g></g>`).join('')}${CH().bead('data-cd-drop')}<text y="50"></text></g></g>`;
function picture() { return `<defs><radialGradient id="cd-halo"><stop offset="0" stop-color="#ffc25e" stop-opacity="0.62"/><stop offset="1" stop-color="#ffc25e" stop-opacity="0"/></radialGradient></defs><path class="cd-brass" d="M${HUB},0V74"/><path class="cd-brass is-thin" d="M${HUB},0V74"/><path d="M${HUB - 15},74h30l-6,22h-18z" fill="#b98d43"/>${Array.from({ length: ARMS }, (_, i) => `<g data-cd-way="${i}"><path class="cd-brass"/><path class="cd-brass is-thin"/></g>`).join('')}${Array.from({ length: ARMS }, (_, i) => n0(i)).join('')}`; }
function alive(box, track, face) {
  const T = root.S88True, V = T.voices(() => (T.sounds(track) ? { t: track } : null)), h = CH().of(box, track, face), pace = T.pace(box), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
  const arms = [...box.querySelectorAll('[data-cd-arm]')].map((g, i) => ({ i, way: [...box.querySelectorAll(`[data-cd-way="${i}"] path`)], bar: g.querySelector('[data-cd-bar]'), note: g.querySelector('text'), drop: g.querySelector('[data-cd-drop]'), was: '', now: -1,
    candles: [...g.querySelectorAll('[data-cd-candle]')].map(c => ({ c, wax: c.querySelector('.cd-wax'), wick: c.querySelector('.cd-wick'), flame: c.querySelector('[data-cd-flame]'), glow: c.querySelector('.cd-glow'), bead: c.querySelector('[data-cd-lean]'), top: 0 })) }));
  const cents = v => msg('panel-cents', { n: Math.round(v) }), grips = [];
  for (const a of arms) {
    a.candles.forEach((q, k) => { const key = `lean${a.i + 1}${k + 1}`; grips.push(h.grip(q.bead, { x: { k: key, per: 1, step: 1 }, name: msg('panel-candle', { arm: a.i + 1, osc: k + 1 }), says: () => cents(h.val[key]), home: { [key]: 0 } })); });
    const key = 'arm' + (a.i + 1); grips.push(h.grip(a.drop, { y: { k: key, per: 1 / DROP, step: 0.1, key: 0.5 }, name: msg('panel-arm', { arm: a.i + 1 }), says: () => msg('panel-semitones', { n: h.val[key].toFixed(1) }), home: { [key]: 0 } }));
  }
  function stand() {
    for (const a of arms) {
      const x = armX(a.i), sag = 8 + 34 * Math.min(1, Math.abs(x - HUB) / 260), y = LOW - DROP * h.val['arm' + (a.i + 1)], d = `M${HUB},84C${HUB + (x - HUB) * 0.3},${y + sag} ${x - (x - HUB) * 0.14},${y + sag} ${x},${y}`; a.way.forEach(p => put(p, { d })); put(a.bar, { transform: `translate(${x},${y})` }); put(a.drop, { transform: 'translate(0,24)' });
      a.candles.forEach((q, k) => { const mix = h.val['mix' + (k + 1)], top = 20 + 34 * mix; q.top = top; q.mix = mix; put(q.c, { transform: `rotate(${h.val[`lean${a.i + 1}${k + 1}`] * LEAN})` }); put(q.wax, { y: -top, height: top }); put(q.wick, { transform: `translate(0,${-top})` }); put(q.glow, { cy: -top - 12 }); put(q.bead, { transform: `translate(0,${-top + 9})` }); });
      a.now = -1;
    }
    grips.forEach(g => g.tell());
  }
  box.addEventListener('click', ev => {
    const b = ev.target.closest('[data-ch-act]'); if (!b) return; ev.stopPropagation(); const set = {}, tune = b.dataset.chAct === 'tune'; let seed = 7; for (let a = 1; a <= ARMS; ++a) for (let k = 1; k <= 3; ++k) seed = (seed * 31 + Math.round(h.val[`lean${a}${k}`] * 8) + 4096) >>> 0;
    // (a knock is a draw from where they lean already: the same knock from the same place is the same)
    const draw = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2147483648 - 1; };
    for (let a = 1; a <= ARMS; ++a) for (let k = 1; k <= 3; ++k) { const q = `lean${a}${k}`, v = h.val[q]; draw(); set[q] = tune ? 0 : Math.round(v * 0.5 + 9 * draw() + 7 * draw()); }
    h.put(set, msg(tune ? 'panel-tune' : 'panel-knock'));
  });
  stand();
  const see = () => {
    if (h.look()) stand(); if (!pace.due(root.performance.now())) return;
    const on = T.sounds(track), all = h.val.unison >= 0.5 ? V.slot(0) : null;
    for (const a of arms) {
      const v = on ? all || V.slot(a.i) : null, level = v ? Math.round(Math.min(1, v.level) * 60) / 60 : 0, note = v ? root.S88.noteName(v.note) : ''; if (note !== a.was) { a.was = note; a.note.textContent = note; } if (level === a.now) continue; a.now = level;
      for (const q of a.candles) { const s = Math.sqrt(level * q.mix); put(q.flame, { transform: `translate(0,${-q.top - 4}) scale(${(0.35 + 0.75 * s).toFixed(3)},${(0.3 + 0.9 * s).toFixed(3)})`, opacity: s > 0.02 ? 1 : 0 }); put(q.glow, { opacity: s.toFixed(3) }); }
    }
  };
  see.pause = V.stop; return see;
}
root.S88Classics.define('chandelier', { face: 'slab', w: W, h: H, ink: INK, controls, tick: alive,
  body: P => P.plate(0, 0, W, H, DARK, 'satin', 2, 'cl-body') + P.plate(14, 14, W - 28, 62, DARK, 'satin', 4, 'cl-inset') + P.plate(1028, 84, 248, 270, WINE, 'satin', 6, 'cl-raised') + P.plate(14, 364, W - 28, 372, WINE, 'satin', 5, 'cl-raised') + P.plate(14, 746, W - 28, 156, '#160a0c', 'satin', 7, 'cl-inset') + P.plate(196, 756, 1066, 136, '#0b0607', 'satin', 3, 'cl-inset')
    + CH().stage('chandelier', STAGE, picture()) + CH().act('tune', 'TUNE', msg('panel-tune'), [28, 96, 92, 36]) + CH().act('knock', 'KNOCK', msg('panel-knock'), [128, 96, 92, 36]),
  print: P => P.word('CHANDELIER', 40, 53, { size: 17, track: 0.42, wide: 1.1, pen: 2, anchor: 'start' }) + head(P, 'THE SIX', 1052, 1252, 104) + head(P, 'OSCILLATOR 1', 34, 162, 384) + head(P, 'OSCILLATOR 2', 178, 356, 384) + head(P, 'OSCILLATOR 3', 376, 600, 384) + head(P, 'MIX', 622, 776, 384) + head(P, 'LADDER', 796, 1076, 384) + head(P, 'THE CONTOURS', 1098, 1256, 384)
    + head(P, 'VOICE MODULATION', 34, 306, 574) + head(P, 'LFO AND WHEEL', 322, 594, 574) + head(P, 'FILTER', 636, 806, 574) + head(P, 'LOUDNESS', 836, 1006, 574) + head(P, 'OUT', 1030, 1256, 574)
    + controls.filter(c => c.word).map(c => P.word(c.word, c.x, c.y + c.h / 2 + 11)).join('') + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 1000 + 32 * i, 67, { size: 4.6 })).join('') + P.word('BANK', 972, 67, { size: 4.6 }) + P.word('PITCH', 72, 882) + P.word('WHEEL', 136, 882),
  programs: { x: 900, first: 1000, by: 32, y: 50, cap: CREAM, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 72, y: 820, back: true, name: 'pitch wheel', cap: CREAM }, { k: 'wheel', x: 136, y: 820, name: 'modulation wheel', cap: AMBER }],
  keys: { x: 223, y: 765, low: 24, high: 101, white: '#f3ead2', black: '#2a1016' },
});
})(typeof window !== 'undefined' ? window : globalThis);
