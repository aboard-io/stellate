// CHANDELIER's panel (ui/kit/classic-lay.js, classic-hands.js): oxblood enamel, and in it an amber tube whose beam draws the six
// voices (ui/kit/display.js, docs/DISPLAYS.md). A figure is one voice: its three oscillators push the beam three ways, the first down to
// the left, the second up, the third down to the right, each with its own wave, its octave and how much of it is in the mix, after the ladder
// has rounded it. So a figure that is in tune stands still, one that is not turns as fast as it beats, and one whose filter is shut is
// smooth; SYNC holds the second to the first, SLOW makes the third a slow push, and off the KEYS it runs at its own pitch. It is as bright and as
// large as that voice is loud, as the engine says; at rest it is the settings alone, dim.
// A press takes a voice in hand, and on one line under the six are its three pitches and its own filter, higher or lower than the others'.
// Beside the tube (on a phone under it) is what bends which oscillator: a row for each voice's own, a row for the wheel's.
// TUNE brings all eighteen together; DETUNE is somebody walking into it. On a phone the six stand in two rows. (docs/CLASSICS.md)
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {string} id @param {Record<string, string | number>} [a] */
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, WINE = '#54192a', DARK = '#1d080d', BRASS = '#d8b263', CREAM = '#efe4c8', INK = 'rgba(246, 232, 204, 0.95)', TAPER = '#f6dc7a';
const SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4', FEET = { names: ['16', '8', '4', '2'] }, KEY = { as: 'key' };
/** @param {number} n @returns {ClassicControlSpec} */
const waves = n => [String(n), '', { as: 'keys', keys: [['saw' + n, '', SAW], ['tri' + n, '', TRI], ['pulse' + n, '', PULSE]] }];
/** @param {Array<[string, string]>} l @param {Record<string, unknown>} [more] @returns {ClassicControlSpec[]} */
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 122, ...more }]);
const PROGRAMS = 'chandelier opera tallow sconce eighteen icicle gala draught snuffer nave footman soprano waltz dimmer powercut dust'.split(' ').map(n => (n === 'chandelier' ? n : 'chandelier-' + n));
// ---- the tube. SEEN is the glass in the picture's box; a voice has a cell of it, CELL its size, its middle at AT, its figure R across and its name SAY under
// that. On the lines under them, RAIL(i): the middle of one of the four, how far a hand goes from there, and where its name is
const ARMS = 6, DP = () => root.S88Display;
/** @typedef {{ SEEN: [number, number, number, number]; CELL: [number, number]; R: number; SAY: number; FINE: number; at(i: number): [number, number]; rail(i: number): [number, number, number, number] }} ChandelierLay */
/** @type {ChandelierLay} */
const desk = { SEEN: [15, 15, 818, 182], CELL: [136, 134], R: 47, SAY: 63, FINE: 128, at: i => [818 / 6 * (i + 0.5), 60], rail: i => (i < 3 ? [204 * i + 114, 158, 66, 204 * i + 24] : [204 * i + 122, 158, 58, 204 * i + 26]) };
/** @type {ChandelierLay} */
const phone = { SEEN: [15, 15, 350, 254], CELL: [116, 82], R: 28, SAY: 41, FINE: 96, at: i => [350 / 3 * (i % 3 + 0.5), 36 + 82 * (i / 3 | 0)], rail: i => (i < 3 ? [175 * (i % 2) + 100, 188 + 44 * (i >> 1), 50, 175 * (i % 2) + 22] : [284, 232, 42, 202]) };
/** a pitch is taken by its handle and goes as far as the hand does: the first cents of the 50 finer, so that one can be found */
const FINE = 1.4;
/** @param {number} c @param {number} far */
const place = (c, far) => Math.sign(c) * far * Math.pow(Math.abs(c) / 50, 1 / FINE);
/** @param {number} x @param {number} far */
const back = (x, far) => Math.sign(x) * 50 * Math.pow(Math.min(1, Math.abs(x) / far), FINE);
/** which voice is in hand on a track: it is a way of looking at the panel, and no part of the song @type {Map<number, number>} */
const inHand = new Map();
/** @param {ChandelierLay} D */
const picture = D => Array.from({ length: ARMS }, (_, i) => { const [x, y] = D.at(i), [w, h] = D.CELL; return `<g class="cd-voice" data-cd-arm="${i}" role="button" tabindex="0" aria-label="${root.S88ClassicLay.esc(msg('panel-voice', { arm: i + 1 }))}"><rect x="${(D.SEEN[0] + x - w / 2 + 1).toFixed(1)}" y="${D.SEEN[1] + y - D.at(0)[1]}" width="${w - 2}" height="${h}" fill="#000" fill-opacity="0"/></g>`; }).join('') + [0, 1, 2, 3].map(i => `<g ${i < 3 ? `data-cd-lean="${i}"` : 'data-cd-drop'}><circle class="ch-reach" r="22"/>${DP().ring('h', 10, 'ch-bead')}</g>`).join('');
/** @param {ClassicLayoutG} G */
const tube = G => { const D = G.phone ? phone : desk, [x, y, w, h] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + x, G.box[1] + y, w, h]); return DP().screen(at, ' data-cd-tube') + DP().shine(at) + DP().house('scope', at); };

// ---- what the beam draws: a wave after the ladder, one turn of it in 128 points
const N = 128, HIGH = 20, SIN = Float32Array.from({ length: N }, (_, i) => Math.sin(i / N * 2 * Math.PI));
/** @type {Map<number, Float32Array>} */
const shapes = new Map();
/** what a ladder of four with K fed back lets through of a sine W times its cutoff: its two parts @param {number} w @param {number} k @returns {[number, number]} */
const ladder = (w, k) => { let a = 1, b = 0; for (let i = 0; i < 4; ++i) [a, b] = [a - b * w, a * w + b]; a += k; const m = a * a + b * b; return [a * (1 + k) / m, -b * (1 + k) / m]; };
/** OPEN: the cutoff over the note, K the ladder's ring, WAVES which of the three are on. The last few hundred are kept, and the one that was longest not wanted goes first
 * @param {[boolean, boolean, boolean]} waves @param {number} width @param {number} open @param {number} k @returns {Float32Array} */
function shape(waves, width, open, k) {
  const key = ((waves[0] ? 1 : 0) + (waves[1] ? 2 : 0) + (waves[2] ? 4 : 0)) + 8 * (Math.round(width * 40) + 64 * (Math.round(Math.log2(open) * 8) + 64 + 256 * Math.round(k * 12))); let s = shapes.get(key); if (s) { shapes.delete(key); shapes.set(key, s); return s; } if (shapes.size > 300) { const first = shapes.keys().next().value; if (first !== undefined) shapes.delete(first); } s = new Float32Array(N);
  for (let h = 1; h <= HIGH; ++h) {
    let c = 0, q = 0; if (waves[0]) q += 0.64 / h; if (waves[1] && h & 1) c += 0.81 / (h * h); if (waves[2]) { c += 1.27 / h * Math.sin(Math.PI * h * width) * Math.cos(Math.PI * h * width); q += 1.27 / h * Math.sin(Math.PI * h * width) ** 2; }
    const [a, b] = ladder(h / open, k), x = c * a + q * b, y = q * a - c * b; if (h > open && (a * a + b * b) / (h * h) < 4e-5) break; if (Math.abs(x) + Math.abs(y) < 1e-3) continue; for (let i = 0; i < N; ++i) { const p = i * h; s[i] = (s[i] ?? 0) + x * (SIN[(p + N / 4) % N] ?? 0) + y * (SIN[p % N] ?? 0); }
  }
  shapes.set(key, s); return s;
}
/** @param {Float32Array} s @param {number} p */
const read = (s, p) => { const x = (p - Math.floor(p)) * N, i = x | 0, u = x - i; return (s[i % N] ?? 0) * (1 - u) + (s[(i + 1) % N] ?? 0) * u; };
/** @type {Array<[number, number]>} */
const WAY = [[-0.866, 0.5], [0, -1], [0.866, 0.5]];
/** what the parts of each voice are off by, always the same (src/stellate88/UnitChandelier.cpp, reset): its three pitches, in cents at DRIFT 1, and its filter, in octaves */
const OFF = Array.from({ length: ARMS }, (_, who) => { let n = (Math.imul(who + 1, 2654435769) ^ 0x18) >>> 0; const draw = () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return (n | 0) / 2147483648; }; for (let i = 0; i < 9; ++i) draw(); const t = Array.from({ length: 14 }, draw); return { cents: /** @type {[number, number, number]} */ ([9 * (t[0] ?? 0), 9 * (t[1] ?? 0), 9 * (t[2] ?? 0)]), filter: 0.22 * (t[7] ?? 0) }; });
/** the four places of the slider under KEYS */
const THIRDS = ['0', '1/3', '2/3', '1'], NOTCH = 44, FROM = 72, FOLLOW = { as: 'place', w: 228 };
/** @param {ClassicRect} at */
const MID = at => at[3] - 12;
/** @param {ClassicRect} at */
const slider = at => CH().stage('follow', at, `<path class="cd-slot" d="M${FROM},${MID(at)}h${3 * NOTCH}"/>${THIRDS.map((t, i) => `<path class="cd-notch" d="M${FROM + NOTCH * i},${MID(at) - 9}v18"/>${root.S88Scene.word(t, FROM + NOTCH * i, MID(at) - 13.6, INK, 10.2, { track: 0.04 })}`).join('')}<g data-cd-keys><circle class="ch-reach" r="23"/><rect class="ch-bead cd-cap" x="-8" y="-11" width="16" height="22" rx="4"/><path d="M0,-7V7" stroke="${DARK}" stroke-width="1.8" stroke-linecap="round"/></g>`);
// ---- what bends which candle: under 1, 2 and 3, and for the whole arm its FILTER. The third is what bends in each voice, so it is not bent there
/** @type {Array<[string, string, string, number]>} */
const ROWS = [['voice', 'PITCH', 'voice_freq', 2], ['voice', 'WIDTH', 'voice_width', 2], ['wheel', 'PITCH', 'lfo_freq', 3], ['wheel', 'WIDTH', 'lfo_width', 3]];
/** @param {number} X @param {number} Y @param {number} side @param {number} w @param {number} wide @param {number} F @param {number} type */
const bends = (X, Y, side, w, wide, F, type) => {
  /** @param {number} r */ const y = r => Y + 26 + F / 2 + (F + 4) * r;
  /** @param {number} k */ const x = k => X + side + w / 2 + (w + 2) * k;
  /** @param {string} k @param {string} label @param {string} says @param {number} at @param {number} r @param {number} wd */
  const one = (k, label, says, at, r, wd) => ({ as: 'key', k, label, says, x: at, y: y(r), w: wd, h: F, cap: CREAM, lit: TAPER, type });
  return { x, y, controls: [...ROWS.flatMap(([by, t, k, n], r) => Array.from({ length: n }, (_, i) => one(k + (i + 1), t, `${by} ${t} ${i + 1}`, x(i), r, w))), one('voice_filter', 'FILTER', 'voice FILTER', X + side + 3 * (w + 2) + wide / 2, 0, wide), one('lfo_filter', 'FILTER', 'wheel FILTER', X + side + 3 * (w + 2) + wide / 2, 2, wide)] }; };
/** @param {ClassicLayoutG} G */
const grid = G => (G.phone ? bends(8, (G.room ?? 0) + 54, 68, 72, 72, 44, 10.2) : bends(878, 56, 58, 55, 56, 36, 9));
/** @typedef {{ i: number; g: HTMLElement; turn: [number, number, number]; level: number; note: number; on: string; since: number; held: boolean; let: number; from: number; still: Float32Array; mark: string; line?: Float32Array; wide?: number; turns?: number; was?: number }} ChandelierArm */
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand | undefined} hand @param {ClassicLayoutG} G @returns {ClassicTickReturn} */
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, T = root.S88True, V = T.voices(() => (T.sounds(track) ? { t: track } : null)), h = CH().of(box, track, face, hand);
  /** @param {Element | null} e @param {Record<string, string>} a */
  const put = (e, a) => { if (!e) return; for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); };
  const [SX, SY, SW, SH] = D.SEEN, lit = DP().view(box.querySelector('[data-cd-tube]'), 'vector', { w: SW, h: SH });
  /** @type {ChandelierArm[]} */
  const arms = [...box.querySelectorAll('[data-cd-arm]')].map((g, i) => ({ i, g: /** @type {HTMLElement} */ (g), turn: [0, i * 0.13, i * 0.29], level: 0, note: 48, on: '', since: 0, held: false, let: 0, from: 0, still: new Float32Array(0), mark: '' }));
  let mine = inHand.get(track) || 0;
  const rails = [...box.querySelectorAll('[data-cd-lean]'), box.querySelector('[data-cd-drop]')];
  /** @param {number} i */ const keyOf = i => (i < 3 ? `lean${mine + 1}${i + 1}` : 'arm' + (mine + 1));
  /** @param {number} i */ const far = i => D.rail(i)[2];
  /** @param {number} v */ const cents = v => msg('panel-cents', { n: Math.round(v) });
  const grips = rails.map((q, i) => h.grip(q, { x: i < 3 ? { get k() { return keyOf(i); }, place: v => place(v, far(i)), back: x => back(x, far(i)), step: 1 } : { get k() { return keyOf(3); }, per: 12 / far(3), step: 0.1, key: 0.5 }, get name() { return i < 3 ? msg('panel-candle', { arm: mine + 1, osc: i + 1 }) : msg('panel-arm', { arm: mine + 1 }); }, says: () => (i < 3 ? cents(h.val[keyOf(i)] ?? 0) : msg('panel-semitones', { n: (h.val[keyOf(3)] ?? 0).toFixed(1) })), get home() { return { [keyOf(i)]: 0 }; } }));
  /** @param {number} i */
  const take = i => { mine = i; inHand.set(track, i); arms.forEach(a => a.g.setAttribute('aria-pressed', String(a.i === i))); rails.forEach((q, n) => { if (q) q.setAttribute('aria-label', n < 3 ? msg('panel-candle', { arm: i + 1, osc: n + 1 }) : msg('panel-arm', { arm: i + 1 })); }); };
  for (const a of arms) { a.g.addEventListener('click', () => { take(a.i); stand(); }); a.g.addEventListener('keydown', ev => { if (ev.key !== 'Enter' && ev.key !== ' ') return; ev.preventDefault(); ev.stopPropagation(); take(a.i); stand(); }); }
  // how far the filter follows the keys: one slider over the unit's two switches, a third and two
  const keysAt = () => ((h.val.key_third ?? 0) >= 0.5 ? 1 : 0) + ((h.val.key_two ?? 0) >= 0.5 ? 2 : 0), follow = box.querySelector('[data-cd-keys]');
  /** @param {number} n */
  const of = n => { const v = Math.max(0, Math.min(3, Math.round(n))); return { key_third: v & 1, key_two: v >> 1 }; };
  grips.push(h.grip(follow, { name: msg('panel-follow'), says: () => THIRDS[keysAt()] ?? '0', home: of(3), free: { k: 'key_two', span: [0, 3, keysAt], grab: keysAt, move: (was, dx) => of(was + dx / NOTCH), key: (x, y) => of(keysAt() + (x || y)) } }));
  let count = 0;
  function stand() {
    ++count; const ktPlace = G.places.key_two ?? [0, 0, 228, 36]; put(follow, { transform: `translate(${FROM + NOTCH * keysAt()},${MID(ktPlace)})` });
    rails.forEach((q, i) => { const [x, y, w] = D.rail(i), v = h.val[keyOf(i)] ?? 0; put(q, { transform: `translate(${(SX + x + (i < 3 ? place(v, w) : v / 12 * w)).toFixed(2)},${SY + y})` }); });
    grips.forEach(g => g.tell());
  }
  box.addEventListener('click', ev => {
    const b = ev.target instanceof Element ? /** @type {HTMLElement | null} */ (ev.target.closest('[data-ch-act]')) : null; if (!b) return; ev.stopPropagation();
    /** @type {Record<string, number>} */ const set = {}; const tune = b.dataset.chAct === 'tune'; let seed = 7; for (let a = 1; a <= ARMS; ++a) for (let k = 1; k <= 3; ++k) seed = (seed * 31 + Math.round((h.val[`lean${a}${k}`] ?? 0) * 8) + 4096) >>> 0;
    // (a knock is a draw from where they lean already: the same knock from the same place is the same)
    const draw = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2147483648 - 1; };
    for (let a = 1; a <= ARMS; ++a) for (let k = 1; k <= 3; ++k) { const q = `lean${a}${k}`, v = h.val[q] ?? 0; draw(); set[q] = tune ? 0 : Math.round(v * 0.5 + 9 * draw() + 7 * draw()); }
    h.put(set, msg(tune ? 'panel-tune' : 'panel-knock'));
  });
  take(mine); stand();
  // ---- the picture: what each voice's three oscillators do together
  /** how far the filter's contour is open, 0 to 1, worked out from its settings since the key went down @param {ChandelierArm} a @param {number} now */
  const contour = (a, now) => { const v = h.val, t = now - a.since, att = v.attack ?? 0, sus = v.sustain ?? 0; if (a.held) return t < att ? t / att : sus + (1 - sus) * Math.exp(-(t - att) / Math.max(0.01, v.decay ?? 0) * 3); return a.from * Math.exp(-(now - a.let) / Math.max(0.01, (v.release ?? 0) >= 0.5 ? (v.let_go ?? 0) : 0.03) * 3); };
  const QUICK = 1.2; // (turns a second: a beat that is faster than that is seen to be fast)
  /** a voice's figure, as it is now, into LINE: how many points, and in how many turns of its first oscillator
   * @param {ChandelierArm} a @param {number} secs @param {number} now @param {boolean} on */
  function draw(a, secs, now, on) {
    const v = h.val, [cx, cy] = D.at(a.i), u = v.unwell ?? 0, tune = v.tune ?? 0, armOff = OFF[a.i] ?? { cents: [0, 0, 0], filter: 0 }, oct = [1, 2, 3].map(n => 12 * (Math.round(v['octave' + n] ?? 1) - 1)), off = [0, 1, 2].map(k => ((v[`lean${a.i + 1}${k + 1}`] ?? 0) + u * (armOff.cents[k] ?? 0)) / 100), keyed = (v.keyed3 ?? 0) >= 0.5;
    const hz = 440 * 2 ** ((a.note + tune + (oct[0] ?? 0) + (off[0] ?? 0) - 69) / 12), low = 12 * Math.log2(hz / 440) + 69, ratio = [1, 2 ** ((a.note + tune + (oct[1] ?? 0) + (v.freq2 ?? 0) + (off[1] ?? 0) - low) / 12), 2 ** (((keyed ? a.note + tune + (v.freq3 ?? 0) : 60 + (v.freq3 ?? 0) * 30 / 7) + (oct[2] ?? 0) + (off[2] ?? 0) - ((v.low3 ?? 0) >= 0.5 ? 84 : 0) - low) / 12)], held = [false, (v.sync2 ?? 0) >= 0.5, false], slow = ratio.map(r => r < 0.12);
    // (drawn in as few turns of the first as bring the others round, and turned by what is left over: that is how fast it beats)
    let turns = 1, worst = 99; for (const t of [1, 2, 3, 4, 8]) { /* (8: a 2' over a 16') */ let e = 0; for (const k of [1, 2]) if (!held[k] && !slow[k] && (v['mix' + (k + 1)] ?? 0) > 0.02) { const rk = ratio[k] ?? 1; e = Math.max(e, Math.abs(12 * Math.log2((Math.round(rk * t) || 1) / t / rk))); } if (e < worst - 0.01) { worst = e; turns = t; } if (e < 0.8) break; }
    const open = Math.max(0.2, Math.min(60, (v.cutoff ?? 1000) * 2 ** ((v[`arm${a.i + 1}`] ?? 0) / 12 + u * armOff.filter + (keysAt() / 3) * (a.note - 60) / 12 + 10 * (v.contour ?? 0) * (on ? contour(a, now) : (v.sustain ?? 0))) / hz));
    const of = ratio.map((r, k) => { const n = k + 1, hk = !!held[k], sk = !!slow[k], tight = hk || sk ? r : (Math.round(r * turns) || 1) / turns, beat = hk ? 0 : sk ? hz * r : hz * (r - tight); if (hk) a.turn[k] = 0; else if (on) a.turn[k] = ((a.turn[k] ?? 0) + Math.max(-QUICK, Math.min(QUICK, beat)) * secs) % 1;
      return { k, s: shape([(v['saw' + n] ?? 0) >= 0.5, (v['tri' + n] ?? 0) >= 0.5, (v['pulse' + n] ?? 0) >= 0.5], v['width' + n] ?? 0.5, Math.max(0.05, Math.min(60, open / r)), 4 * (v.emphasis ?? 0)), r: tight, m: Math.sqrt(v['mix' + n] ?? 0), p: a.turn[k] ?? 0, held: hk, slow: sk }; }).filter(q => q.m > 0.05);
    const loud = Math.min(1, Math.sqrt(a.level)), n = Math.round(D.FINE * Math.sqrt(turns)); if (a.line?.length !== 2 * n) a.line = new Float32Array(2 * n); const line = a.line; line.fill(0); let wide = 0;
    for (const q of of) { const [wx, wy] = WAY[q.k] ?? [0, 0]; for (let i = 0; i < n; ++i) { const p = i / n * turns, s = q.m * read(q.s, q.slow ? q.p : q.held ? q.r * (p - Math.floor(p)) : q.r * p + q.p); line[2 * i] = (line[2 * i] ?? 0) + wx * s; line[2 * i + 1] = (line[2 * i + 1] ?? 0) + wy * s; } }
    for (let i = 0; i < n; ++i) wide = Math.max(wide, (line[2 * i] ?? 0) ** 2 + (line[2 * i + 1] ?? 0) ** 2); wide = Math.sqrt(wide) || 1; a.wide = on && a.wide ? Math.max(wide * 0.94, a.wide + (wide - a.wide) * Math.min(1, secs * 6)) : wide; // (it fills its place whatever is mixed)
    const size = D.R * (0.66 + 0.34 * loud) / a.wide; for (let i = 0; i < n; ++i) { line[2 * i] = cx + size * (line[2 * i] ?? 0); line[2 * i + 1] = cy + size * (line[2 * i + 1] ?? 0); } a.turns = turns;
  }
  /** @param {DisplayPen} pen @param {ChandelierArm} a @param {number} secs @param {number} now */
  function figure(pen, a, secs, now) {
    const on = a.level > 0.004, loud = Math.min(1, Math.sqrt(a.level)), [cx, cy] = D.at(a.i), mark = on ? '' : 'rest ' + count; if (on || a.mark !== mark) { a.mark = mark; draw(a, secs, now, on); } // (at rest it is the settings', worked out when they change)
    const near = a.i === mine, turns = a.turns ?? 1; if (a.line) pen.trace(a.line, (on ? 0.30 + 0.92 * loud : near ? 0.42 : 0.28) / Math.sqrt(turns), { shut: true, wide: 0.62, pace: 2.6 * 210 / D.FINE * D.R / 41 / Math.sqrt(turns) });
    const tenth = Math.round(loud * 10) / 10, name = () => { pen.word(on ? root.S88.noteName(a.note) : String(a.i + 1), cx, cy + D.SAY, on ? 0.62 + 0.35 * tenth : near ? 0.8 : 0.5, { at: 'middle', size: 10 }); if (near) pen.line([cx - 16, cy + D.SAY + 4.5, cx + 16, cy + D.SAY + 4.5], 0.8, { wide: 0.55 }); }; if (on) pen.keep('name' + a.i, `${a.note} ${tenth} ${near}`, name); else name();
  }
  /** the lines the four handles run on: where a thing is right, and how far it goes @param {DisplayPen} pen */
  const lines_ = pen => { for (let i = 0; i < 4; ++i) { const [x, y, w, t] = D.rail(i); pen.line([x - w, y, x + w, y], 0.34, { wide: 0.5 }); for (const s of [-1, -0.5, 0, 0.5, 1]) { const at = x + (i < 3 ? place(50 * s, w) : s * w), tall = s === 0 ? 9 : s % 1 ? 3 : 5; pen.line([at, y - tall, at, y + tall], s === 0 ? 0.5 : 0.34, { wide: 0.5 }); } pen.word(i < 3 ? String(i + 1) : 'FILTER', t, y + 4, 0.8, { at: 'middle', size: 10 }); } };
  const see = () => {
    if (h.look()) stand(); const sound = T.sounds(track), all = (h.val.unison ?? 0) >= 0.5 ? V.slot(0) : null, now = T.clock(); let moving = false;
    for (const a of arms) {
      const v = sound ? all || V.slot(a.i) : null, on = v && v.level > 0.004 ? '1' : '0', held = !!(v && v.held && on === '1'); a.level = v ? Math.min(1, v.level) : 0; if (on === '1') moving = true; if (v && on === '1') a.note = v.note; if (held && v && (!a.held || a.was !== v.note)) { a.since = now; a.was = v.note; } if (!held && a.held) { a.from = contour(a, now); a.let = now; } a.held = held; if (on !== a.on) { a.on = on; a.g.dataset.lit = on; }
    }
    lit.tick(count, moving, (pen, secs) => { pen.keep('rails', 0, () => lines_(pen)); for (const a of arms) { if (a.level > 0.004) figure(pen, a, secs, now); else pen.keep('arm' + a.i, `${count} ${a.i === mine}`, () => figure(pen, a, secs, now)); } });
  };
  see.pause = () => { V.stop(); lit.pause(); }; return see;
}
root.S88ClassicLay.define('chandelier', { name: 'CHANDELIER', face: 'slab', ink: INK, knob: BRASS, point: DARK, wheel: CREAM, fader: BRASS, key: CREAM, lit: TAPER, made: true, list: PROGRAMS, per: 8, tick: alive,
  groups: {
    osc1: ['OSCILLATOR 1', [['octave1', 'OCTAVE', FEET], ['width1', 'WIDTH'], '|', waves(1)]],
    osc2: ['OSCILLATOR 2', [['octave2', 'OCTAVE', FEET], ['freq2', 'PITCH'], ['width2', 'WIDTH'], '|', waves(2), ['sync2', 'SYNC', KEY]]],
    osc3: ['OSCILLATOR 3', [['octave3', 'OCTAVE', FEET], ['freq3', 'PITCH'], ['width3', 'WIDTH'], '|', waves(3), ['low3', 'SLOW', KEY], ['keyed3', 'KEYS', KEY]]],
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 20, R: 24 }], ['emphasis', 'PEAK'], ['contour', 'ENVELOPE'], '|', ['key_two', '', FOLLOW]]],
    contours: ['ENVELOPES', [['release', 'RELEASE', KEY], ['zero', 'RESTART', KEY], '|', ['whole', 'ONE SHOT', KEY], ['follow', 'KEY TRACK', KEY]]],
    mix: ['MIX', [...fades([['mix1', '1'], ['mix2', '2'], ['mix3', '3']]), ['noise', 'NOISE', { as: 'fader', h: 122, cap: CREAM }]]],
    filter: ['FILTER', fades([['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']])], loud: ['LOUDNESS', fades([['loud_attack', 'A'], ['loud_decay', 'D'], ['loud_sustain', 'S'], ['loud_let_go', 'R']], { cap: CREAM })],
    voice: ['VOICE', [['voice3', 'OSC 3'], ['voice_env', 'ENVELOPE'], '¦', ['voice_shaped', 'SHAPED', KEY], ['voice_invert', 'INVERT', KEY]]],
    lfo: ['WHEEL', [['lfo', 'SPEED'], ['lfo_wave', 'WAVE', { names: ['TRI', 'UP', 'DOWN', 'SQUARE', 'DICE'] }], '¦', ['lfo_depth', 'DEPTH']]],
    six: ['VOICES', [['unwell', 'DRIFT'], ['wide', 'SPREAD'], '¦', ['touch', 'TOUCH'], ['glide', 'GLIDE']]],
    out: ['OUT', [['tune', 'TUNE'], ['level', 'LEVEL'], '¦', ['unison', 'UNISON', { as: 'key', mono: true }], ['volume', 'VOLUME']]],
    wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'modulation wheel', cap: TAPER }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 848, 212], controls: G => grid(G).controls, areas: [[20, 272, 1140, 146, ['osc1 osc2 osc3 ladder contours']], [20, 422, 1140, 158, ['mix filter loud voice lfo six out']], [7, 594, 126, 122, ['wheels']]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#f3ead2', black: '#2a1016' } },
  phone: { h: 284, room: 278, controls: G => grid(G).controls, order: ['voice', 'lfo', 'ladder', 'mix contours', 'filter loud', 'osc1', 'osc2', 'osc3', 'six', 'out wheels'] },
  print: (P, _face, G) => { const g = grid(G), size = G.phone ? 10.2 : 9, left = G.phone ? 12 : 882, at = G.places.key_two ?? [0, 0, 228, 36], W = G.phone ? 48 : 36; return [1, 2, 3].map(n => P.word(String(n), g.x(n - 1), g.y(0) - W / 2 - 9, { size: 11.2 })).join('') + (/** @type {Array<[string, number]>} */ ([['VOICE', 0], ['WHEEL', 2]])).map(([t, r]) => P.word(t, left, (g.y(r) + g.y(r + 1)) / 2 + 5, { size, track: 0.06, anchor: 'start' })).join('') + P.word('KEYS', at[0] + 4, at[1] + MID(at) + 5, { size: 10.2, track: 0.08, anchor: 'start' }); },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, G.phone ? WINE : DARK, 'paint', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 266, G.w - 24, 320, WINE, 'paint', 5, 'cl-raised') + P.plate(874, 50, 294, 212, WINE, 'paint', 6, 'cl-raised') + P.plate(138, 592, 1024, 128, '#0b0607', 'satin', 3, 'cl-inset'))
    + [0, 1].map(k => { const g = grid(G), w = G.phone ? 72 : 55, H = G.phone ? 44 : 36; return P.plate(g.x(2) - w / 2, g.y(k) - H / 2, w, H, DARK, 'satin', 3, 'cl-inset'); }).join('') + slider(G.places.key_two ?? [0, 0, 228, 36])
    + tube(G) + CH().stage('chandelier', G.box, picture(G.phone ? phone : desk)) + (G.phone ? /** @type {Array<[number, number, number, number]>} */ ([[10, G.room ?? 0, 177, 44], [193, G.room ?? 0, 177, 44]]) : /** @type {Array<[number, number, number, number]>} */ ([[704, 7, 78, 36], [788, 7, 80, 36]])).map((at, i) => CH().act(i ? 'knock' : 'tune', i ? 'DETUNE' : 'TUNE', msg(i ? 'panel-knock' : 'panel-tune'), at)).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
