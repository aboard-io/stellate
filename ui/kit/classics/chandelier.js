// CHANDELIER's panel (ui/kit/classic-lay.js, classic-hands.js): oxblood enamel, and in it an amber tube whose beam draws the six
// voices (ui/kit/display.js, docs/DISPLAYS.md). A figure is one voice: its three oscillators push the beam three ways, the first down to
// the left, the second up, the third down to the right, each with its own wave, its octave and how much of it is in the mix, after the ladder
// has rounded it. So a figure that is in tune stands still, one that is not turns as fast as it beats, and one whose filter is shut is
// smooth. It is as bright and as large as that voice is loud, as the engine says; at rest it is the settings alone, dim.
// Under each are its three pitches, taken by hand and pulled up or down, and beside it its own filter, higher or lower than the others'.
// Beside the tube (on a phone under it) is what bends which oscillator: a row for each voice's own, a row for the wheel's.
// TUNE brings all eighteen together; KNOCK is somebody walking into it. On a phone the six stand in three rows. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, WINE = '#54192a', DARK = '#1d080d', BRASS = '#d8b263', CREAM = '#efe4c8', INK = 'rgba(246, 232, 204, 0.95)', TAPER = '#f6dc7a';
const SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4', FEET = { names: ['16', '8', '4', '2'] }, KEY = { as: 'key' }, waves = n => [n, '', { as: 'keys', keys: [['saw' + n, '', SAW], ['tri' + n, '', TRI], ['pulse' + n, '', PULSE]] }];
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 122, ...more }]);
const PROGRAMS = 'chandelier opera tallow sconce eighteen icicle gala draught snuffer nave footman soprano waltz dimmer powercut dust'.split(' ').map(n => (n === 'chandelier' ? n : 'chandelier-' + n));
// ---- the tube. SEEN is the glass in the picture's box; a voice has a cell of it, its middle at AT: there the figure at FIG, R across, the filter's
// handle beside it, DROP px a semitone, and the three pitches under it, OUT apart
const ARMS = 6, DP = () => root.S88Display, desk = { SEEN: [15, 15, 818, 182], FIG: [-17, -36, 41], ARM: [47, -38], DROP: 1.9, OUT: 43, LOW: 61, SAY: [47, 22], at: i => [15 + 818 / 6 * (i + 0.5), 105] }, phone = { SEEN: [15, 15, 350, 512], FIG: [-26, -31, 48], ARM: [56, -37], DROP: 1.8, OUT: 52, LOW: 53, SAY: [56, 14], at: i => [15 + 175 * (i % 2 + 0.5), 15 + 512 / 3 * ((i >> 1) + 0.5)] };
/** a pitch is taken by its handle and goes as far as the hand does: REACH px for 50 cents, the first of them finer, so that a cent can be found */
const REACH = 14, FINE = 1.6, place = c => Math.sign(c) * REACH * Math.pow(Math.abs(c) / 50, 1 / FINE), back = x => Math.sign(x) * 50 * Math.pow(Math.min(1, Math.abs(x) / REACH), FINE);
const grip_ = (data, way) => `<g ${data}><circle class="ch-reach" r="23"/>${DP().ring(way, 10, 'ch-bead')}</g>`;
const picture = D => Array.from({ length: ARMS }, (_, i) => { const [x, y] = D.at(i); return `<g data-cd-arm="${i}" transform="translate(${x.toFixed(1)},${y})">${[0, 1, 2].map(k => grip_(`data-cd-lean="${k}"`, String(k + 1))).join('')}${grip_('data-cd-drop', 'v')}</g>`; }).join('');
const tube = G => { const D = G.phone ? phone : desk, [x, y, w, h] = D.SEEN, at = [G.box[0] + x, G.box[1] + y, w, h]; return DP().screen(at, ' data-cd-tube') + DP().shine(at) + DP().house('scope', at); };

// ---- what the beam draws: a wave after the ladder, one turn of it in 256 points
const N = 256, HIGH = 28, SIN = Float32Array.from({ length: N }, (_, i) => Math.sin(i / N * 2 * Math.PI)), shapes = new Map();
/** what a ladder of four with K fed back lets through of a sine W times its cutoff: its two parts */
const ladder = (w, k) => { let a = 1, b = 0; for (let i = 0; i < 4; ++i) [a, b] = [a - b * w, a * w + b]; a += k; const m = a * a + b * b; return [a * (1 + k) / m, -b * (1 + k) / m]; };
/** OPEN: the cutoff over the note, K the ladder's ring, WAVES which of the three are on */
function shape(waves, width, open, k) {
  const key = [...waves, Math.round(width * 40), Math.round(Math.log2(open) * 10), Math.round(k * 12)].join(); let s = shapes.get(key); if (s) return s; if (shapes.size > 400) shapes.clear(); s = new Float32Array(N);
  for (let h = 1; h <= HIGH; ++h) {
    let c = 0, q = 0; if (waves[0]) q += 0.64 / h; if (waves[1] && h & 1) c += 0.81 / (h * h); if (waves[2]) { c += 1.27 / h * Math.sin(Math.PI * h * width) * Math.cos(Math.PI * h * width); q += 1.27 / h * Math.sin(Math.PI * h * width) ** 2; }
    const [a, b] = ladder(h / open, k), x = c * a + q * b, y = q * a - c * b; if (Math.abs(x) + Math.abs(y) < 1e-4) continue; for (let i = 0; i < N; ++i) { const p = i * h; s[i] += x * SIN[(p + N / 4) % N | 0] + y * SIN[p % N]; }
  }
  shapes.set(key, s); return s;
}
const read = (s, p) => { const x = (p - Math.floor(p)) * N, i = x | 0, u = x - i; return s[i % N] * (1 - u) + s[(i + 1) % N] * u; }, WAY = [[-0.866, 0.5], [0, -1], [0.866, 0.5]];
/** the four places of the slider under KEYS */
const THIRDS = ['0', '1/3', '2/3', '1'], NOTCH = 44, FROM = 72, FOLLOW = { as: 'place', w: 228 };
const slider = at => CH().stage('follow', at, `<path class="cd-slot" d="M${FROM},${at[3] / 2}h${3 * NOTCH}"/>${THIRDS.map((_, i) => `<path class="cd-notch" d="M${FROM + NOTCH * i},${at[3] / 2 - 13}v26"/>`).join('')}<g data-cd-keys><circle class="ch-reach" r="23"/>${DP().ring('h', 12, 'ch-bead')}</g>`);
// ---- what bends which candle: under 1, 2 and 3, and for the whole arm its FILTER. The third is what bends in each voice, so it is not bent there
const ROWS = [['voice', 'PITCH', 'voice_freq', 2], ['voice', 'WIDTH', 'voice_width', 2], ['wheel', 'PITCH', 'lfo_freq', 3], ['wheel', 'WIDTH', 'lfo_width', 3]];
const bends = (X, Y, side, w, wide, F, type) => { const y = r => Y + 26 + F / 2 + (F + 4) * r, x = k => X + side + w / 2 + (w + 2) * k, one = (k, label, says, at, r, wd) => ({ as: 'key', k, label, says, x: at, y: y(r), w: wd, h: F, cap: CREAM, lit: TAPER, type });
  return { x, y, controls: [...ROWS.flatMap(([by, t, k, n], r) => Array.from({ length: n }, (_, i) => one(k + (i + 1), t, `${by} ${t} ${i + 1}`, x(i), r, w))), one('voice_filter', 'FILTER', 'voice FILTER', X + side + 3 * (w + 2) + wide / 2, 0, wide), one('lfo_filter', 'FILTER', 'wheel FILTER', X + side + 3 * (w + 2) + wide / 2, 2, wide)] }; };
const grid = G => (G.phone ? bends(8, G.room + 54, 68, 72, 72, 44, 10.2) : bends(878, 56, 58, 55, 56, 36, 9));
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, T = root.S88True, V = T.voices(() => (T.sounds(track) ? { t: track } : null)), h = CH().of(box, track, face, hand), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, [SX, SY, SW, SH] = D.SEEN, lit = DP().view(box.querySelector('[data-cd-tube]'), 'vector', { w: SW, h: SH });
  const arms = [...box.querySelectorAll('[data-cd-arm]')].map((g, i) => ({ i, g, drop: g.querySelector('[data-cd-drop]'), leans: [...g.querySelectorAll('[data-cd-lean]')], turn: [0, i * 0.13, i * 0.29], level: 0, note: 48, on: '', since: 0, held: false, let: 0, from: 0 }));
  const cents = v => msg('panel-cents', { n: Math.round(v) }), grips = [];
  for (const a of arms) {
    a.leans.forEach((q, k) => { const key = `lean${a.i + 1}${k + 1}`; grips.push(h.grip(q, { y: { k: key, place, back, step: 1 }, name: msg('panel-candle', { arm: a.i + 1, osc: k + 1 }), says: () => cents(h.val[key]), home: { [key]: 0 } })); });
    const key = 'arm' + (a.i + 1); grips.push(h.grip(a.drop, { y: { k: key, per: 1 / D.DROP, step: 0.1, key: 0.5 }, name: msg('panel-arm', { arm: a.i + 1 }), says: () => msg('panel-semitones', { n: h.val[key].toFixed(1) }), home: { [key]: 0 } }));
  }
  // how far the filter follows the keys: one slider over the unit's two switches, a third and two
  const keysAt = () => (h.val.key_third >= 0.5 ? 1 : 0) + (h.val.key_two >= 0.5 ? 2 : 0), follow = box.querySelector('[data-cd-keys]'), of = n => { const v = Math.max(0, Math.min(3, Math.round(n))); return { key_third: v & 1, key_two: v >> 1 }; };
  grips.push(h.grip(follow, { name: msg('panel-follow'), says: () => THIRDS[keysAt()], home: of(3), free: { k: 'key_two', span: [0, 3, keysAt], grab: keysAt, move: (was, dx) => of(was + dx / NOTCH), key: (x, y) => of(keysAt() + (x || y)) } }));
  let count = 0; const armY = i => D.ARM[1] - D.DROP * h.val['arm' + (i + 1)];
  function stand() {
    ++count; put(follow, { transform: `translate(${FROM + NOTCH * keysAt()},${G.places.key_two[3] / 2})` });
    for (const a of arms) { put(a.drop, { transform: `translate(${D.ARM[0]},${armY(a.i).toFixed(2)})` }); a.leans.forEach((q, k) => put(q, { transform: `translate(${(k - 1) * D.OUT},${(D.LOW - place(h.val[`lean${a.i + 1}${k + 1}`])).toFixed(2)})` })); }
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
  // ---- the picture: what each voice's three oscillators do together
  /** how far the filter's contour is open, 0 to 1, worked out from its settings since the key went down */
  const contour = (a, now) => { const v = h.val, t = now - a.since; if (a.held) return t < v.attack ? t / v.attack : v.sustain + (1 - v.sustain) * Math.exp(-(t - v.attack) / Math.max(0.01, v.decay) * 3); return a.from * Math.exp(-(now - a.let) / Math.max(0.01, v.release >= 0.5 ? v.let_go : 0.03) * 3); };
  const line = new Float32Array(2 * 420);
  function figure(pen, a, secs, now) {
    const v = h.val, [ax, ay] = D.at(a.i), [fx, fy, R0] = D.FIG, cx = ax - SX + fx, cy = ay - SY + fy, hz = 440 * 2 ** ((a.note - 69) / 12), on = a.level > 0.004, follow = (keysAt() / 3) * (a.note - 60) / 12, open = Math.max(0.2, Math.min(60, v.cutoff * 2 ** (v[`arm${a.i + 1}`] / 12 + follow + 10 * v.contour * (on ? contour(a, now) : v.sustain)) / hz)), low = v.octave1;
    const of = [0, 1, 2].map(k => { const n = k + 1, cents = v[`lean${a.i + 1}${n}`], semis = 12 * (v['octave' + n] - low) + (k ? v['freq' + n] : 0) + cents / 100, tight = Math.round(2 ** (semis / 12) * 2) / 2 || 0.5, near = Math.abs(12 * Math.log2(tight / 2 ** (semis / 12))) < 1.2, ratio = near ? tight : 2 ** (semis / 12);
      // (in tune with a half or a whole it is drawn so, and turned as fast as it beats: past four turns in five seconds no faster)
      const beat = near ? hz * (2 ** (semis / 12) - tight) : hz * 0.004; if (on) a.turn[k] += Math.sign(beat) * Math.min(0.8, Math.abs(beat)) * secs; return { s: shape([v['saw' + n] >= 0.5, v['tri' + n] >= 0.5, v['pulse' + n] >= 0.5], v['width' + n], Math.min(60, open / 2 ** (semis / 12)), 4 * v.emphasis), r: ratio, m: Math.sqrt(v['mix' + n]), p: a.turn[k] }; });
    const loud = Math.min(1, Math.sqrt(a.level)), size = R0 * (0.62 + 0.36 * loud) / (a.wide || 1), turns = of.some(q => q.r % 1) ? 2 : 1, n = 210 * turns; let wide = 0;
    for (let i = 0; i < n; ++i) { let x = 0, y = 0; const p = i / n * turns;  of.forEach((q, k) => { const s = q.m * read(q.s, q.r * p + q.p); x += WAY[k][0] * s; y += WAY[k][1] * s; }); wide = Math.max(wide, x * x + y * y); line[2 * i] = cx + size * x; line[2 * i + 1] = cy + size * y; }
    wide = Math.sqrt(wide) || 1; if (!a.wide) { a.wide = wide; return figure(pen, a, 0, now); } a.wide = on ? Math.max(wide * 0.94, a.wide + (wide - a.wide) * Math.min(1, secs * 6)) : wide; // (it fills its place whatever is mixed)
    pen.trace(line.subarray(0, 2 * n), (0.26 + 0.92 * loud) / Math.sqrt(turns), { shut: true, wide: 0.62, pace: 2.6 / turns });
    // the graticule: where a pitch is right, how far it goes, and where the filter is that of the other five
    for (let k = 0; k < 3; ++k) { const x = ax - SX + (k - 1) * D.OUT, y = ay - SY + D.LOW; pen.line([x - 15, y, x + 15, y], 0.2, { wide: 0.45 }); } { const x = ax - SX + D.ARM[0], y = ay - SY + D.ARM[1]; pen.line([x - 15, y, x + 15, y], 0.2, { wide: 0.45 }); for (const s of [-1, 1]) pen.line([x - 4, y + s * 12 * D.DROP, x + 4, y + s * 12 * D.DROP], 0.16, { wide: 0.45 }); }
    pen.word(on ? root.S88.noteName(a.note) : String(a.i + 1), ax - SX + D.SAY[0], ay - SY + D.SAY[1], on ? 0.5 + 0.35 * loud : 0.28, { at: 'middle', size: 10 });
  }
  const see = () => {
    if (h.look()) stand(); const sound = T.sounds(track), all = h.val.unison >= 0.5 ? V.slot(0) : null, now = T.clock(); let moving = false;
    for (const a of arms) {
      const v = sound ? all || V.slot(a.i) : null, on = v && v.level > 0.004 ? '1' : '0', held = !!(v && v.held && on === '1'); a.level = v ? Math.min(1, v.level) : 0; if (on === '1') moving = true; if (v && on === '1') a.note = v.note; if (held && (!a.held || a.was !== v.note)) { a.since = now; a.was = v.note; } if (!held && a.held) { a.from = contour(a, now); a.let = now; } a.held = held; if (on !== a.on) { a.on = on; a.g.dataset.lit = on; }
    }
    lit.tick(count, moving, (pen, secs) => { for (const a of arms) figure(pen, a, secs, now); });
  };
  see.pause = () => { V.stop(); lit.pause(); }; return see;
}
root.S88ClassicLay.define('chandelier', { name: 'CHANDELIER', face: 'slab', ink: INK, knob: BRASS, point: DARK, wheel: CREAM, fader: BRASS, key: CREAM, lit: TAPER, made: true, list: PROGRAMS, per: 8, tick: alive,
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
  print: (P, face, G) => { const g = grid(G), size = G.phone ? 10.2 : 9, left = G.phone ? 12 : 882, at = G.places.key_two, W = G.phone ? 48 : 36; return [1, 2, 3].map(n => P.word(String(n), g.x(n - 1), g.y(0) - W / 2 - 9, { size: 11.2 })).join('') + [['VOICE', 0], ['WHEEL', 2]].map(([t, r]) => P.word(t, left, (g.y(r) + g.y(r + 1)) / 2 + 5, { size, track: 0.06, anchor: 'start' })).join('') + P.word('KEYS', at[0] + 4, at[1] + at[3] / 2 + 5, { size: 10.2, track: 0.08, anchor: 'start' }); },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? WINE : DARK, 'paint', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 266, G.w - 24, 320, WINE, 'paint', 5, 'cl-raised') + P.plate(874, 50, 294, 212, WINE, 'paint', 6, 'cl-raised') + P.plate(138, 592, 1024, 128, '#0b0607', 'satin', 3, 'cl-inset'))
    + slider(G.places.key_two)
    + tube(G) + CH().stage('chandelier', G.box, picture(G.phone ? phone : desk)) + (G.phone ? [[10, G.room, 177, 44], [193, G.room, 177, 44]] : [[704, 7, 78, 36], [788, 7, 80, 36]]).map((at, i) => CH().act(i ? 'knock' : 'tune', i ? 'KNOCK' : 'TUNE', msg(i ? 'panel-knock' : 'panel-tune'), at)).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
