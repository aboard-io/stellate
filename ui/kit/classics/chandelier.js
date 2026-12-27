// CHANDELIER's panel (ui/kit/classic-lay.js, classic-hands.js): oxblood lacquer and brass, and over it the thing itself. An arm is a voice, a
// candle an oscillator, and a flame is as large as that voice is loud, as the engine says, times how much of that oscillator is in the
// mix. How far a candle leans is how far it is out of tune, and how low an arm hangs is how much darker its filter is: both by hand. The
// middle candle stands on a step, so that three that lean on each other can still be told apart by a finger. Beside the arms (on a phone
// under them) is what bends which candle: a row for each voice's own, a row for the wheel's.
// TUNE stands all eighteen up; KNOCK is somebody walking into it. On a phone the six arms hang in three tiers. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, WINE = '#54192a', DARK = '#1d080d', BRASS = '#d8b263', CREAM = '#efe4c8', INK = 'rgba(246, 232, 204, 0.95)', TAPER = '#f6dc7a';
const SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4', FEET = { names: ['16', '8', '4', '2'] }, KEY = { as: 'key' }, waves = n => [n, '', { as: 'keys', keys: [['saw' + n, '', SAW], ['tri' + n, '', TRI], ['pulse' + n, '', PULSE]] }];
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 122, ...more }]);
const PROGRAMS = 'chandelier opera tallow sconce eighteen icicle gala draught snuffer nave footman soprano waltz dimmer powercut dust'.split(' ').map(n => (n === 'chandelier' ? n : 'chandelier-' + n));
// ---- the thing itself: where an arm hangs when nothing pulls it down, a semitone in px, and the hub
const ARMS = 6, STEP = 46, desk = { HUB: 424, DROP: 2.1, CUP: [-34.6, 0, 34.6], at: i => [78 + 138.4 * i, 152] }, phone = { HUB: 190, DROP: 1.2, CUP: [-46, 0, 46], at: i => [100 + 180 * (i % 2), 140 + 173 * (i >> 1)] };
/** a candle is taken hold of UP its foot, and goes as far as the hand does: REACH px for 50 cents, the first of them finer, so that a cent can be found */
const UP = 28, REACH = 16, FINE = 1.6, place = c => Math.sign(c) * REACH * Math.pow(Math.abs(c) / 50, 1 / FINE), back = x => Math.sign(x) * 50 * Math.pow(Math.min(1, Math.abs(x) / REACH), FINE), lean = c => Math.asin(place(c) / UP) * 180 / Math.PI;
const n0 = (D, i) => `<g data-cd-arm="${i}"><g data-cd-bar><path class="cd-brass" d="M${D.CUP[0] - 8},0H${D.CUP[2] + 8}M0,0V${-STEP}M-9,${-STEP}H9"/>${D.CUP.map((x, k) => `<g transform="translate(${x},${k === 1 ? -STEP - 3 : -3})"><g data-cd-candle="${k}"><circle class="cd-glow" r="40"/><rect class="cd-wax" x="-6" width="12" rx="2"/><path class="cd-wick" d="M0,0V-6"/><g data-cd-flame><path class="cd-flame" d="M0,2C-7,-3 -5,-12 0,-22C5,-12 7,-3 0,2Z"/><path class="cd-heart" d="M0,0C-3,-3 -2,-7 0,-11C2,-7 3,-3 0,0Z"/></g>${CH().bead(`data-cd-lean="${k}"`, 10, 'h')}</g></g>`).join('')}${CH().bead('data-cd-drop', 11, 'v')}<text x="34" y="28"></text></g></g>`;
const picture = D => `<defs><radialGradient id="cd-halo"><stop offset="0" stop-color="#ffc25e" stop-opacity="0.62"/><stop offset="1" stop-color="#ffc25e" stop-opacity="0"/></radialGradient></defs><path class="cd-brass" d="M${D.HUB},0V22"/><path d="M${D.HUB - 15},20h30l-6,18h-18z" fill="#b98d43"/>${D === phone ? `<path class="cd-brass" d="M${D.HUB},34V482"/>` : ''}${Array.from({ length: ARMS }, (_, i) => `<g data-cd-way="${i}"><path class="cd-brass"/><path class="cd-brass is-thin"/></g>`).join('')}${Array.from({ length: ARMS }, (_, i) => n0(D, i)).join('')}`;
/** the four places of the slider under KEYS */
const THIRDS = ['0', '1/3', '2/3', '1'], NOTCH = 44, FROM = 72, FOLLOW = { as: 'place', w: 228 };
const slider = at => CH().stage('follow', at, `<path class="cd-slot" d="M${FROM},${at[3] / 2}h${3 * NOTCH}"/>${THIRDS.map((_, i) => `<path class="cd-notch" d="M${FROM + NOTCH * i},${at[3] / 2 - 13}v26"/>`).join('')}${CH().bead('data-cd-keys', 13, 'h')}`);
// ---- what bends which candle: under 1, 2 and 3, and for the whole arm its FILTER. The third is what bends in each voice, so it is not bent there
const ROWS = [['voice', 'PITCH', 'voice_freq', 2], ['voice', 'WIDTH', 'voice_width', 2], ['wheel', 'PITCH', 'lfo_freq', 3], ['wheel', 'WIDTH', 'lfo_width', 3]];
const bends = (X, Y, side, w, wide, F, type) => { const y = r => Y + 26 + F / 2 + (F + 4) * r, x = k => X + side + w / 2 + (w + 2) * k, one = (k, label, says, at, r, wd) => ({ as: 'key', k, label, says, x: at, y: y(r), w: wd, h: F, cap: CREAM, lit: TAPER, type });
  return { x, y, controls: [...ROWS.flatMap(([by, t, k, n], r) => Array.from({ length: n }, (_, i) => one(k + (i + 1), t, `${by} ${t} ${i + 1}`, x(i), r, w))), one('voice_filter', 'FILTER', 'voice FILTER', X + side + 3 * (w + 2) + wide / 2, 0, wide), one('lfo_filter', 'FILTER', 'wheel FILTER', X + side + 3 * (w + 2) + wide / 2, 2, wide)] }; };
const grid = G => (G.phone ? bends(8, G.room + 54, 68, 72, 72, 44, 10.2) : bends(878, 56, 58, 55, 56, 36, 9));
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, T = root.S88True, V = T.voices(() => (T.sounds(track) ? { t: track } : null)), h = CH().of(box, track, face, hand), pace = T.pace(box), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
  const arms = [...box.querySelectorAll('[data-cd-arm]')].map((g, i) => ({ i, way: [...box.querySelectorAll(`[data-cd-way="${i}"] path`)], bar: g.querySelector('[data-cd-bar]'), note: g.querySelector('text'), drop: g.querySelector('[data-cd-drop]'), was: '', now: -1,
    candles: [...g.querySelectorAll('[data-cd-candle]')].map(c => ({ c, wax: c.querySelector('.cd-wax'), wick: c.querySelector('.cd-wick'), flame: c.querySelector('[data-cd-flame]'), glow: c.querySelector('.cd-glow'), bead: c.querySelector('[data-cd-lean]'), top: 0 })) }));
  const cents = v => msg('panel-cents', { n: Math.round(v) }), grips = [];
  for (const a of arms) {
    a.candles.forEach((q, k) => { const key = `lean${a.i + 1}${k + 1}`; grips.push(h.grip(q.bead, { x: { k: key, place, back, step: 1 }, name: msg('panel-candle', { arm: a.i + 1, osc: k + 1 }), says: () => cents(h.val[key]), home: { [key]: 0 } })); });
    const key = 'arm' + (a.i + 1); grips.push(h.grip(a.drop, { y: { k: key, per: 1 / D.DROP, step: 0.1, key: 0.5 }, name: msg('panel-arm', { arm: a.i + 1 }), says: () => msg('panel-semitones', { n: h.val[key].toFixed(1) }), home: { [key]: 0 } }));
  }
  // how far the filter follows the keys: one slider over the unit's two switches, a third and two
  const keysAt = () => (h.val.key_third >= 0.5 ? 1 : 0) + (h.val.key_two >= 0.5 ? 2 : 0), follow = box.querySelector('[data-cd-keys]'), of = n => { const v = Math.max(0, Math.min(3, Math.round(n))); return { key_third: v & 1, key_two: v >> 1 }; };
  grips.push(h.grip(follow, { name: msg('panel-follow'), says: () => THIRDS[keysAt()], home: of(3), free: { k: 'key_two', span: [0, 3, keysAt], grab: keysAt, move: (was, dx) => of(was + dx / NOTCH), key: (x, y) => of(keysAt() + (x || y)) } }));
  function stand() {
    put(follow, { transform: `translate(${FROM + NOTCH * keysAt()},${G.places.key_two[3] / 2})` });
    for (const a of arms) {
      const [x, low] = D.at(a.i), y = low - D.DROP * h.val['arm' + (a.i + 1)], from = G.phone ? low - 100 : 30, sag = 8 + 26 * Math.min(1, Math.abs(x - D.HUB) / 260), d = `M${D.HUB},${from}C${D.HUB + (x - D.HUB) * 0.3},${y + sag} ${x - (x - D.HUB) * 0.14},${y + sag} ${x},${y}`; a.way.forEach(p => put(p, { d })); put(a.bar, { transform: `translate(${x},${y})` }); put(a.drop, { transform: 'translate(0,24)' });
      a.candles.forEach((q, k) => { const mix = h.val['mix' + (k + 1)], top = 30 + 16 * mix; q.top = top; q.mix = mix; put(q.c, { transform: `rotate(${lean(h.val[`lean${a.i + 1}${k + 1}`])})` }); put(q.wax, { y: -top, height: top }); put(q.wick, { transform: `translate(0,${-top})` }); put(q.glow, { cy: -top - 12 }); put(q.bead, { transform: `translate(0,${-UP})` }); });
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
root.S88ClassicLay.define('chandelier', { name: 'CHANDELIER', face: 'slab', ink: INK, knob: BRASS, point: DARK, wheel: CREAM, fader: BRASS, key: CREAM, lit: TAPER, list: PROGRAMS, per: 8, tick: alive,
  groups: {
    osc1: ['OSCILLATOR 1', [['octave1', 'OCTAVE', FEET], ['width1', 'WIDTH'], '|', waves(1)]],
    osc2: ['OSCILLATOR 2', [['octave2', 'OCTAVE', FEET], ['freq2', 'PITCH'], ['width2', 'WIDTH'], '|', waves(2), ['sync2', 'SYNC', KEY]]],
    osc3: ['OSCILLATOR 3', [['octave3', 'OCTAVE', FEET], ['freq3', 'PITCH'], ['width3', 'WIDTH'], '|', waves(3), ['low3', 'SLOW', KEY], ['keyed3', 'KEYS', KEY]]],
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 20, R: 24 }], ['emphasis', 'PEAK'], ['contour', 'ENVELOPE'], '|', ['key_two', '', FOLLOW]]],
    contours: ['ENVELOPES', [['release', 'RELEASE', KEY], ['zero', 'TO ZERO', KEY], '|', ['whole', 'WHOLE', KEY], ['follow', 'FOLLOW', KEY]]],
    mix: ['MIX', [...fades([['mix1', '1'], ['mix2', '2'], ['mix3', '3']]), ['noise', 'NOISE', { as: 'fader', h: 122, cap: CREAM }]]],
    filter: ['FILTER', fades([['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']])], loud: ['LOUDNESS', fades([['loud_attack', 'A'], ['loud_decay', 'D'], ['loud_sustain', 'S'], ['loud_let_go', 'R']], { cap: CREAM })],
    voice: ['VOICE', [['voice3', 'OSC 3'], ['voice_env', 'ENVELOPE'], '¦', ['voice_shaped', 'SHAPED', KEY], ['voice_invert', 'INVERT', KEY]]],
    lfo: ['WHEEL', [['lfo', 'SPEED'], ['lfo_wave', 'WAVE', { names: ['TRI', 'UP', 'DOWN', 'SQUARE', 'DICE'] }], '¦', ['lfo_depth', 'DEPTH']]],
    six: ['THE SIX', [['unwell', 'UNWELL'], ['wide', 'APART'], '¦', ['touch', 'TOUCH'], ['glide', 'GLIDE']]],
    out: ['OUT', [['tune', 'TUNE'], ['level', 'LEVEL'], '¦', ['unison', 'UNISON', { as: 'key', mono: true }], ['volume', 'VOLUME']]],
    wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'modulation wheel', cap: TAPER }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 848, 212], controls: G => grid(G).controls, areas: [[20, 272, 1140, 146, ['osc1 osc2 osc3 ladder contours']], [20, 422, 1140, 158, ['mix filter loud voice lfo six out']], [7, 594, 126, 122, ['wheels']]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#f3ead2', black: '#2a1016' } },
  phone: { h: 536, room: 278, controls: G => grid(G).controls, order: ['voice', 'lfo', 'ladder', 'mix contours', 'filter loud', 'osc1', 'osc2', 'osc3', 'six', 'out wheels'] },
  print: (P, face, G) => { const g = grid(G), size = G.phone ? 10.2 : 9, left = G.phone ? 12 : 882, at = G.places.key_two, W = G.phone ? 48 : 36; return [1, 2, 3].map(n => P.word(String(n), g.x(n - 1) + 9, g.y(0) - W / 2 - 9, { size: 10.2 }) + P.path(`M${g.x(n - 1) - 12},${g.y(0) - W / 2 - 8}v-11h6v11zm3,-11v-4`)).join('') + [['VOICE', 0], ['WHEEL', 2]].map(([t, r]) => P.word(t, left, (g.y(r) + g.y(r + 1)) / 2 + 5, { size, track: 0.06, anchor: 'start' })).join('') + P.word('KEYS', at[0] + 4, at[1] + at[3] / 2 + 5, { size: 10.2, track: 0.08, anchor: 'start' }); },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? WINE : DARK, 'satin', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 266, G.w - 24, 320, WINE, 'satin', 5, 'cl-raised') + P.plate(874, 50, 294, 212, WINE, 'satin', 6, 'cl-raised') + P.plate(138, 592, 1024, 128, '#0b0607', 'satin', 3, 'cl-inset'))
    + slider(G.places.key_two)
    + CH().stage('chandelier', G.box, picture(G.phone ? phone : desk)) + (G.phone ? [[10, G.room, 177, 44], [193, G.room, 177, 44]] : [[704, 7, 78, 36], [788, 7, 80, 36]]).map((at, i) => CH().act(i ? 'knock' : 'tune', i ? 'KNOCK' : 'TUNE', msg(i ? 'panel-knock' : 'panel-tune'), at)).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
