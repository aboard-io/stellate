// THE DRONE LAB AS A MACHINE: the same sound as its panel (ui/drone-lab.js), drawn as a line cut from an old textbook and moved
// by hand. Black on white, no greys: shade is ruled lines (S88Engrave, ui/drone-tubes.js).
//   A wheel is a voice. Its size is the ratio (larger is lower), its rim is the wave it sounds, one tooth a cycle, and wheels in
//   mesh turn with one rim speed. Pressed into its neighbour, that voice feeds it (a line of the feedback circle).
//   The seismograph cuts the wheel its rod stands on: pull the line on its paper, or the three weights that bend it (the voice's
//   place in its set of waves), or put another paper on.
//   The disc inside a wheel is its rhythm: it moves on by one hole at each tick, and a peg lifts the felt damper as it passes.
//   The pendulum is the clock: longer is slower. The hanging weight is how long any change takes, the spiral is the note.
//   Each wheel's sound runs down a glass tube of its own, through its own effects, into the room, where the voices stand or go round.
//   Its wall is SPACE, the board in it the delay. One tube comes out: the thirteen throttles of the filter bank, the effects for all.
//   What stands beside the wheels, the switchboard, the gauge and lever, the horn and the notebook, is in ui/drone-desk.js.
// A solid part is where the sound is; dashed, where it is headed. The light is fixed: a wheel turns under its shading.
// What moves is true (the engine's report, S88True). The sound in a tube is the voice's own wave, as high as the engine says it is and
// slowed a hundred times (or twice that and twice again, until the quickest goes by slowly enough to be seen), all four alike, so two
// that beat are seen to. The first wheel goes on by a tooth for each of its cycles so slowed, and turns the others. A throttle's line
// is as high as its band is in what comes out. Nothing sounding, the lines lie flat; not playing, nothing turns.
// What the hand can take is found by place (grasp), and each has a slider of its own for the keyboard (keys).
// Defines window.S88DroneMachine {mount(parent, api), state, make() -> another, picture(state, width)}.
'use strict';
(function (/** @type {typeof globalThis} */ root) {
const l10n = root.S88L10n || (typeof require === 'function' ? require('./lib/l10n/index.js') : null);
/** @param {string} id @param {Record<string, string | number>} [vars] @returns {string} */
const msg = (id, vars) => (typeof l10n === 'object' && l10n !== null && 't' in l10n && typeof l10n.t === 'function' ? l10n.t(id, vars) : id);
const D = root.S88DroneVoices, T = root.S88DroneTunings, E = root.S88Engrave, TAU = 2 * Math.PI, N = 96, { INK, WHITE } = E, True = root.S88True;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {number} a @param {number} b @param {number} x */
const mix = (a, b, x) => a + (b - a) * x;
/** @param {number} x */
const ease = x => x * x * (3 - 2 * x), LONG = 600; // (the longest the weight here goes to; the panel's goes on to an hour)
/** one machine: { mount, state, picture }. A page may have as many as it likes, each with its own (a rack's: ui/kit/classics/dronelab.js) @returns {S88DroneMachineInstance} */
const make = () => {
/** what the plate remembers between two drawings of the page @type {S88DroneMachineState} */
const m = { api: null, box: null, cvs: null, was: 0, soft: new Map(), wheels: [0, 1, 2, 3].map(() => ({ wave: new Float32Array(N), ver: 0, theta: 0, x: 0, y: 0, r: 1, R: 1, high: 0, teeth: 8, inner: 0, hole: 0, ring: 0, band: 0, hub: 0, on: 1, shut: 0, goal: 1, disc: 0, tied: [] })), beat: 0, run: 0, turned: 0, grit: [0, 0, 0, 0], phase: [0, 0, 0, 0], hz: [0, 0, 0, 0], high: [0, 0, 0, 0], loud: 0, bands: null, busy: false, calm: false, drawn: '', laid: false, drag: null, sel: 0, wide: null, still: null, keys: [], paths: new Map(), ghosts: [], R: 104, wall: 104, z: 1, scale: 1, near: 1, rate: 60, len: 100, low: 40, far: 40, half: 15, turns: [0, 0, 0, 0], lanes: [], stations: [], hits: [] };

// ---------------------------------------------------------------- what moves slowly: v goes to where it is told, over `secs`
/** @param {string} id @param {number} to @param {number} dt @param {number} secs */
function slow(id, to, dt, secs) {
  let q = m.soft.get(id); if (!q) m.soft.set(id, q = { v: to, d: 0 }); if (!(dt > 0)) return q.v;
  if (q.v === to && !q.d) return to; if (Math.abs(q.v - to) < 1e-4 * Math.max(1, Math.abs(to)) && Math.abs(q.d) < 1e-3 * Math.max(1, Math.abs(to))) { q.d = 0; return (q.v = to); }
  m.busy = true; const w = 6 / Math.max(0.12, secs), x = q.v - to, e = Math.exp(-w * dt), b = q.d + w * x; q.v = to + (x + b * dt) * e; q.d = (q.d - w * b * dt) * e; return q.v;
}
let clock = 0, heavy = 0;
/** @param {string} id @param {number} to */
const slowly = (id, to) => slow(id, to, clock, Math.max(0.2, heavy));
/** @param {string} id @param {number} to */
const quick = (id, to) => slow(id, to, clock, 0.2);

// ---------------------------------------------------------------- where things stand
/** @type {DroneMachineLayout} */
const WIDE = { W: 1320, H: 1108, note: [100, 116, 78], pend: [112, 262, 50, 190], seis: [250, 10, 612, 1], train: [240, 224, 600, 350], lanes: [626, 690, 754, 818], room: [1070, 402, 176], lane: [262, 1240], out: 1292, bank: [886, 984], row: 1054, last: [962, 1060, 1132, 1166], hang: [896, 14, 226], dash: [220, 16, 168], board: [0, 1, 2, 3].map(i => [6, 536 + i * 140]), book: [946, 16, 1], glass: [1276, 12, 1] };
/** @type {DroneMachineLayout} */
const TALL = { W: 560, H: 2500, note: [104, 112, 78], pend: [336, 34, 46, 176], seis: [22, 234, 516, 2], train: [24, 468, 512, 300], lanes: [852, 942, 1032, 1122], room: [226, 1384, 164], lane: [36, 524], out: 0, bank: [1612, 1710], row: 1780, last: [490, 420, 330, 296], turn: 1874, hang: [506, 8, 180], dash: [236, 16, 170], board: [[14, 1986], [300, 1986], [14, 2128], [300, 2128]], book: [30, 2290, 1.4], glass: [496, 2290, 1.4] };
const OCT = r => Math.log2(r), SIZE = oct => 100 * Math.pow(2, -0.35 * oct), OCT_OF = r => -Math.log2(r / 100) / 0.35;
const tieOf = (s, k) => s.ties.reduce((a, t) => (t.from === 'v' + k && t.to === 'v' + (k + 1) || t.to === 'v' + k && t.from === 'v' + (k + 1) ? Math.max(a, t.amt) : a), 0);
/** the four in mesh, each at its angle from the one before; one that would lie on an earlier one comes round until it clears */
function train(R, turn, bite) {
  const P = [[0, 0]];
  for (let k = 1; k < 4; ++k) {
    const d = R[k - 1] + R[k] + 3 - bite[k] * 13, p = P[k - 1]; let a = turn[k] * Math.PI / 180, at = null;
    for (let i = 0; i < 60; ++i) { at = [p[0] + d * Math.cos(a), p[1] + d * Math.sin(a)]; if (P.every((q, j) => j === k - 1 || Math.hypot(at[0] - q[0], at[1] - q[1]) > R[j] + R[k] + 16)) break; a *= 0.93; }
    P.push(at);
  }
  return P;
}


// ---------------------------------------------------------------- the parts
function words(g, text, x, y, size = 15, align = 'center', style = 'italic ') { g.font = `${style}600 ${size}px Baskerville, 'Century Schoolbook', Georgia, serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(text, x, y); }
/** where a part is headed */
const ghost = f => m.ghosts.push(f), dashed = (g, f) => { g.save(); g.setLineDash([6, 4]); g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); f(); g.stroke(); g.restore(); };
/** what never moves: drawn once for each size */
function sheet(L, k) {
  const key = L.W + 'x' + k.toFixed(3); if (m.still && m.still.key === key) return m.still.cvs;
  const cvs = document.createElement('canvas'); cvs.width = Math.round(L.W * k); cvs.height = Math.round(L.H * k); const g = cvs.getContext('2d'); g.scale(k, k); g.fillStyle = WHITE; g.fillRect(0, 0, L.W, L.H);
  const [x, y, r] = L.note; E.shade(g, x, y, r, 8); E.disc(g, x, y, r, WHITE, 1.8); E.rings(g, x, y, r - 5, r - 0.5, 2.4, 0.1, 0.8); E.disc(g, x, y, r - 5.5, WHITE, 1);
  for (const [w, c] of [[9.6, INK], [7.4, WHITE]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let i = -2; i <= 47 * 6 + 2; ++i) { const p = spiral(L, i / 6); g[i > -2 ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.stroke(); } g.lineCap = 'butt';
  for (let i = 0; i < 48; ++i) { const p = spiral(L, i); if (D.NOTES[i % 12].includes('#')) E.disc(g, p[0], p[1], 1.5, WHITE, 0.8); else E.disc(g, p[0], p[1], 2, INK, 0); }
  for (let i = 0; i < 12; ++i) if (!D.NOTES[i].includes('#')) { const a = i / 12 * TAU - Math.PI / 2; words(g, D.NOTES[i], x + (r + 14) * Math.cos(a), y + (r + 14) * Math.sin(a), 14); }
  E.disc(g, x, y, 23, WHITE, 1.3); m.still = { key, cvs }; return cvs;
}
const spiral = (L, i) => { const [x, y, r] = L.note, u = i / 12, a = u * TAU - Math.PI / 2, q = mix(33, r - 8, u / 3.92); return [x + q * Math.cos(a), y + q * Math.sin(a)]; };

/** a rim: one tooth is one cycle of the wave */
function rim(k, r, teeth, high) {
  const w = m.wheels[k], key = r.toFixed(1) + '|' + teeth + '|' + w.ver + '|' + high.toFixed(1), was = m.paths.get(k); if (was && was.key === key) return was.path;
  const path = new Path2D(), n = Math.max(12, Math.min(32, Math.round(TAU * r / teeth * 1.6))); for (let i = 0; i < teeth * n; ++i) { const at = (i % n) / n * N, j = at | 0, v = mix(w.wave[j], w.wave[(j + 1) % N], at - j), q = r + v * high, a = i / (teeth * n) * TAU; path[i ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); }
  path.closePath(); m.paths.set(k, { key, path }); return path;
}
function wheel(g, k, s) {
  const w = m.wheels[k], v = s.voices[k], { x, y, r } = w, high = w.high, path = rim(k, r, w.teeth, high), inner = w.inner, off = w.on < 0.5;
  if (!off) E.shade(g, x, y, r + high * 0.5, 9); g.save(); g.translate(x, y); g.rotate(w.theta);
  g.save(); g.rotate(-w.theta); g.translate(2.6, 3.4); g.rotate(w.theta); g.fillStyle = INK; g.fill(path); g.restore(); // (its thickness)
  g.fillStyle = WHITE; g.fill(path); if (off) g.setLineDash([4, 2.5]); g.strokeStyle = INK; g.lineWidth = m.sel === k ? 2 : 1.35; g.lineJoin = 'round'; g.stroke(path); g.setLineDash([]); g.rotate(-w.theta);
  const root_ = r - high - 1; if (root_ - inner > 3) E.rings(g, 0, 0, inner + 1, root_, 2.5, 0.06, 0.8);
  // the recess, and the disc in it
  E.disc(g, 0, 0, inner, WHITE, 1.6); g.save(); g.beginPath(); g.arc(0, 0, inner, 0, TAU); g.clip(); E.rule(g, -inner, -inner, 2 * inner, 2 * inner, 2.5, 1.5, 0); g.restore();
  const out = inner - 3, gap = w.band - 1, hub = w.hub, low = hub + 6, arms = r > 74 ? 6 : 5, spin = w.disc, plate = new Path2D(); plate.arc(0, 0, out, 0, TAU);
  if (gap - low > 7) for (let i = 0; i < arms; ++i) { const a = spin + i / arms * TAU, t = 4.4 * Math.max(0.7, r / 110), a0 = a + t / gap, a1 = a + TAU / arms - t / gap, b0 = a + t / low, b1 = a + TAU / arms - t / low; plate.moveTo(gap * Math.cos(a1), gap * Math.sin(a1)); plate.arc(0, 0, gap, a1, a0, true); if (b1 > b0) plate.arc(0, 0, low, b0, b1); else plate.lineTo(low * Math.cos((b0 + b1) / 2), low * Math.sin((b0 + b1) / 2)); plate.closePath(); }
  g.save(); g.beginPath(); g.arc(0, 0, inner, 0, TAU); g.clip(); g.translate(2.2, 3); g.fillStyle = INK; g.fill(plate, 'evenodd'); g.restore(); g.fillStyle = WHITE; g.fill(plate, 'evenodd'); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(plate);
  g.save(); g.clip(plate, 'evenodd'); E.rings(g, 0, 0, w.ring + w.hole + 1.5, out, 2.2, 0.02, 0.62); g.restore();
  // its holes and pegs
  const beats = v.shut > 0.5; for (let i = 0; i < v.holes; ++i) { const a = spin - Math.PI / 2 + i / v.holes * TAU, px = w.ring * Math.cos(a), py = w.ring * Math.sin(a), peg = beats ? v.pegs[i] / 100 : 0, q = w.hole; if (peg < 0.01) { E.disc(g, px, py, q, WHITE, 1); continue; }
    const z = q * (0.8 + 0.6 * peg), d = 1.2 + 2 * peg; E.disc(g, px + d * 0.8, py + d, z, INK, 0); E.disc(g, px, py, z, INK, 0); E.disc(g, px - z * 0.3, py - z * 0.34, z * 0.34, WHITE, 0); }
  E.disc(g, 1.8, 2.4, hub, INK, 0); E.disc(g, 0, 0, hub, WHITE, 1.4); E.rings(g, 0, 0, hub - 4, hub, 1.9, 0.05, 0.8); E.disc(g, 0, 0, hub - 4, WHITE, 0.8); words(g, String(k + 1), 0, 1, hub * 1.1, 'center', '');
  g.restore(); words(g, D.ratio(m.api.st(), m.api.st().voices[k])[0], x + 10, y - r - high - 28, 16, 'left');
  // Engrave the LFO numbers on the other side of the damper from the pitch.
  const tied = w.tied;
  for (let i = 0; i < tied.length; i += 4) {
    const text = msg('drone-lab-tied', { numbers: tied.slice(i, i + 4).join(', ') });
    words(g, text, x - 10, y - r - high - 28 - 15 * (i / 4), 14, 'right', '');
  }
  if (Math.abs(w.goal - w.R) > 0.8) ghost(() => dashed(g, () => g.arc(x, y, w.goal * m.z, 0, TAU)));
}
/** the felt over a disc's topmost hole: down on it, or up off a peg */
function damper(g, k, s, live) {
  const w = m.wheels[k], v = s.voices[k], open = live && live.open ? live.open[k] || 0 : 0, shut = w.shut, y = w.y - w.ring - w.hole - 3 - (1 - shut) * 24 - (shut > 0.02 ? open * 9 : 0), x = w.x, wide = 7 + v.fall * 0.13, top = w.y - w.r - w.high - 30; w.felt = [x, y, wide];
  E.box(g, x - 2.2, top, 4.4, y - 8 - top); E.line(g, [[x + 1, top], [x + 1, y - 8]], 1.4); E.box(g, x - wide, y - 9, 2 * wide, 5); E.box(g, x - wide, y - 4, 2 * wide, 6.5); g.save(); g.beginPath(); g.rect(x - wide, y - 4, 2 * wide, 6.5); g.clip(); E.rule(g, x - wide, y - 4, 2 * wide, 7, 2.3, 1); E.rule(g, x - wide, y - 4, 2 * wide, 7, 2.3, 0.7, -Math.PI / 4); g.restore(); E.ball(g, x, top, 4.6);
}

// ---------------------------------------------------------------- the tubes
// Each wheel has one of its own, through its own effects and into the room, where its voice is put. One comes out of the room, with
// all four in it: through the throttles, the effects for all, and out. The four lie one inside another, so none crosses another.
const THIN = 8, SMALL = 0.74; // (a wheel's own tube beside the one they share)
/** each wheel's tube: { y: how high it lies, x0..x1: where its effects are, end: what it goes into first, amt } */
function lanes(L, s, wires) {
  const wide = L === WIDE, [rx, ry] = L.room, order = [0, 1, 2, 3].sort((a, b) => m.wheels[a].x - m.wheels[b].x);
  return m.wheels.map((w, k) => { const at = wide ? 3 - order.indexOf(k) : k, y = slow('lane' + k, L.lanes[at], clock, 0.5), b = D.branch(s, k), first = b.on[0] ? 'i' + b.on[0].id : 'p' + (k + 1), amt = (wires.find(q => q.from === 'v' + (k + 1) && q.to === first) || { amt: 0 }).amt / 100;
    if (wide) { const x = rx + slow('mouth' + k, [-51, -17, 17, 51][at], clock, 0.5), my = ry + Math.sqrt((m.R + 5) ** 2 - (x - rx) ** 2); return { k, y, b, first, amt, x0: w.x + 24, x1: x - 58, add: [x - 34, y], drop: [[w.x, w.y], [w.x, y]], pts: [[w.x, y], [x, y], [x, my]] }; }
    const x = 546 - at * 23, my = ry + 40 - at * 27, mx = rx + Math.sqrt((m.R + 5) ** 2 - (my - ry) ** 2); return { k, y, b, first, amt, x0: 44, x1: 432, add: [450, y], drop: [[w.x, w.y], [w.x, y - 46], [30, y - 46], [30, y]], pts: [[30, y], [x, y], [x, my], [mx, my]] }; });
}
/** the effects, where they lie: { x: the effect, k: whose (-1: everybody's), cx, y, z: how large it is drawn, half, goal, on: in the way of the sound } */
function stations(L, s, four, wires) {
  const all = [], w = (q, most) => Math.max(Math.min(17, most), most * mix(0.3, 1, q / 100)), lay = (list, on, k, x0, x1, y, z, top) => { const d = (x1 - x0) / Math.max(1, list.length), most = Math.min(top, d / 2 - 7); list.forEach((x, i) => all.push({ x, k, y, z, i, most, cx: x0 + d * (i + 0.5), half: w(slowly('mix' + x.id, x.mix), most), goal: w(x.mix, most), on: on.includes(x) })); };
  for (const q of four) lay([...q.b.on, ...q.b.off], q.b.on, q.k, q.x0, q.x1, q.y, SMALL, 52);
  const mine = s.inserts.filter(x => D.tray(x.id) === 2), on = []; let at = 'bank'; for (;;) { const n = mine.find(x => !on.includes(x) && wires.some(q => q.from === at && q.to === 'i' + x.id)); if (!n) break; on.push(n); at = 'i' + n.id; }
  lay([...on, ...mine.filter(x => !on.includes(x))], on, -1, L.lane[0] + 26, L.last[0] - 26, L.row, 1, 74); return all;
}
/** how high a line is drawn for a peak of P: nothing for nothing */
const height = p => (p > 0.0005 ? clamp(Math.sqrt(p) * 0.95, 0, 1) : 0);
/** how many times slower than it sounds the sound is shown, so that the quickest of HZ goes by at no more than 6 cycles a second */
const slowed = hz => { let s = 100; while (Math.max(...hz) / s > 6) s *= 2; return s; };
/** a voice's wave as it is on a tube, as long as its wheel is large, gone on by its own cycles */
const together = (w, x, k) => { const at = ((x / (15 * Math.pow(w.R / 100, 1.3)) - m.phase[k]) % 1 + 1) % 1 * N, i = at | 0; return mix(w.wave[i], w.wave[(i + 1) % N], at - i); };
/** a coupling where another effect goes in */
const coupling = (g, [x, y], r) => { E.joint(g, x - r - 2, y, false, r); E.joint(g, x + r + 2, y, false, r); E.disc(g, x, y, r - 0.5, WHITE, 1.4); E.line(g, [[x - r * 0.48, y], [x + r * 0.48, y]], 1.7); E.line(g, [[x, y - r * 0.48], [x, y + r * 0.48]], 1.7); };
function tubes(g, L, s, live) {
  const wires = D.wires(s), four = m.lanes = lanes(L, s, wires), list = m.stations = stations(L, s, four, wires), [xl, xr] = L.lane, [b0, b1] = L.bank, [rx, ry] = L.room, wide = L === WIDE, R = E.R, two = list.filter(q => q.k < 0 && q.on);
  const loud = m.high, sum = Math.max(0.001, loud.reduce((a, q) => a + q, 0)), all = x => { let v = 0; for (let k = 0; k < 4; ++k) if (loud[k] > 0.001) v += loud[k] * together(m.wheels[k], x, k); return clamp(v / sum * 1.5, -1, 1); }, before = Math.max(...loud), after = m.loud;
  // what keeps to no tube of these goes behind them, in thin tube
  const main = new Set(['bank:' + (two[0] ? 'i' + two[0].x.id : 'out')]); two.forEach((q, i) => main.add('i' + q.x.id + ':' + (two[i + 1] ? 'i' + two[i + 1].x.id : 'out'))); for (const q of four) { let at = 'v' + (q.k + 1); for (const x of q.b.on) { main.add(at + ':i' + x.id); at = 'i' + x.id; } main.add(at + ':p' + (q.k + 1)); main.add('p' + (q.k + 1) + ':bank'); }
  const port = (id, out) => { const q = list.find(z => 'i' + z.x.id === id), k = +id[1] - 1; return q ? [q.cx + (out ? q.half - 5 : 5 - q.half), q.y - R - 2] : id[0] === 'v' ? [m.wheels[k].x, m.wheels[k].y] : id[0] === 'p' ? (out ? [rx + (wide ? 0 : -m.R * 0.6), ry + m.R * 0.8] : four[k].pts[2]) : id === 'bank' ? (out ? [xl + 60, b1] : [xl + 90, b0]) : id === 'out' ? [L.last[0], L.row] : null; };
  for (const w of wires) { if (w.amt < 1 || w.from === 'fb' || main.has(w.from + ':' + w.to)) continue; const a = port(w.from, true), b = port(w.to); if (!a || !b) continue; const mid = b[1] > a[1] ? b[1] - 34 : Math.min(a[1], b[1]) - 26; E.glass(g, E.bend([a, [a[0], mid], [b[0], mid], b], 9, 5), 1.8 + 2.6 * w.amt / 100); }
  // each wheel's own
  const own = k => x => together(m.wheels[k], x, k);
  for (let k = 3; k >= 0; --k) { const q = four[k], w = m.wheels[k], to = m.drag && m.drag.h.line === k && m.drag.to; w.line = wide ? q.drop : q.drop.slice(0, 2);
    if (q.amt > 0.97) { const P = E.bend([...q.drop, ...q.pts.slice(1)], 17); E.glass(g, P, THIN); E.sound(g, P, own(k), THIN * 0.66 * loud[k]); }
    else { const P = E.bend(q.pts, 17), r = 3 + 5 * q.amt; if (q.amt > 0.005) E.glass(g, E.bend(q.drop, 10), r); E.glass(g, P, THIN); E.joint(g, q.pts[0][0], q.y, false, THIN); if (q.amt > 0.005) E.sound(g, P, own(k), THIN * 0.66 * loud[k] * q.amt); }
    if (to) dashed(g, () => { g.moveTo(w.x, w.y + w.r); g.lineTo(...to); }); }
  // out of the room to the throttles, and on
  const first_ = E.bend(wide ? [[rx + m.R + 2, ry], [L.out, ry], [L.out, b0], [xl, b0]] : [[rx, ry + m.R + 2], [rx, b0]], 22), top = wide ? first_ : [[xl, b0], [xr, b0]], [, gauge, valve, horn] = L.last, second = E.bend(wide ? [[xr, b1], [xl, b1], [xl, L.row], [horn, L.row]] : [[xr, b1], [xl, b1], [xl, L.row], [xr, L.row], [xr, L.turn], [horn, L.turn]], 22);
  E.glass(g, first_); if (!wide) { E.glass(g, top); g.fillStyle = WHITE; g.fillRect(rx - R + 0.7, b0 - R - 3, 2 * R - 1.4, 6); E.joint(g, xl, b0); }
  // thirteen throttles between two mains: how wide each stands is how much of its band goes through
  const n = s.bank.length, d = (xr - xl - 40) / n, fat = i => Math.min(24, d * 0.36) * mix(1.15, 0.62, i / (n - 1)); m.gate = { x: xl + 20, d, n };
  for (let i = 0; i < n; ++i) { const x = xl + 20 + d * (i + 0.5), full = fat(i), q = slowly('bank' + i, s.bank[i] / 100), r = Math.max(0.5, full * q), my = (b0 + b1) / 2, top = b0 + R, bot = b1 - R, bore = k => `M${x + k * full} ${top - 2}V${top + 7}C${x + k * full} ${my - 13} ${x + k * r} ${my - 17} ${x + k * r} ${my}S${x + k * full} ${my + 13} ${x + k * full} ${bot - 7}V${bot + 2}`;
    E.box(g, x - full - 5, my - 22, 2 * full + 10, 44, WHITE, 1.3); g.save(); g.beginPath(); g.rect(x - full - 5, my - 22, 2 * full + 10, 44); g.clip(); E.rule(g, x - full - 5, my - 22, 2 * full + 10, 44, 2.8, 1); g.restore();
    const fill = new Path2D(`${bore(-1)}L${x + full} ${bot + 2}V${bot - 7}C${x + full} ${my + 13} ${x + r} ${my + 17} ${x + r} ${my}S${x + full} ${my - 13} ${x + full} ${top + 7}V${top - 2}Z`); g.fillStyle = WHITE; g.fill(fill); E.path(g, bore(-1), null, 1.4); E.path(g, bore(1), null, 2.4);
    if (q > 0.03 && (!live || m.bands)) { const swing = live ? m.bands[i] : 0; g.beginPath(); for (let y = top - 2; y < bot + 2; y += 1.2) { const v = Math.sin(y / (17 - i * 1.05) * TAU) * r * 0.62 * swing; g[y > top - 2 ? 'lineTo' : 'moveTo'](x + v, y); } g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); }
    const want = m.api.st().bank[i] / 100; if (Math.abs(want - q) > 0.015) ghost(() => dashed(g, () => { for (const k of [-1, 1]) { g.moveTo(x + k * full * want, my - 20); g.lineTo(x + k * full * want, my + 20); } })); }
  E.glass(g, second); for (let i = 0; i < n; ++i) { const x = xl + 20 + d * (i + 0.5), r = fat(i); g.fillStyle = WHITE; g.fillRect(x - r + 1, b0 + R - 2.5, 2 * r - 2, 5); g.fillRect(x - r + 1, b1 - R - 2.5, 2 * r - 2, 5); }
  E.sound(g, first_, all, R * 0.66 * before); if (!wide) E.sound(g, top, all, R * 0.66 * before); E.sound(g, second, all, R * 0.66 * after); words(g, 'low', xl + 6, (b0 + b1) / 2, 14, 'right'); words(g, 'high', xr - 8, (b0 + b1) / 2, 14, 'left');
  E.joint(g, wide ? xl + 2 : xr, b0); E.joint(g, xr, b1);
  // the effects, each a length of its tube
  for (const q of list) { const z = q.z, r = R * z, sound = q.k < 0 ? all : own(q.k), c = { w: q.half / z, turn: m.turned, amp: live && live.insert ? height(live.insert[q.x.id - 1] || 0) : 0, on: q.x.on }, held = m.drag && m.drag.h.part === q.x.id && m.drag.away, x = q.cx + (held ? held[0] : 0), y = q.y + (held ? held[1] : 0), fed = q.on || wires.some(w => w.to === 'i' + q.x.id && w.from !== w.to && w.amt > 0);
    if (held) { g.fillStyle = WHITE; dashed(g, () => g.rect(q.cx - q.half, q.y - r - 8, 2 * q.half, 2 * r + 16)); } else { g.fillStyle = WHITE; g.fillRect(q.cx - q.half, q.y - r - 2, 2 * q.half, 2 * r + 4); }
    const make = () => { g.save(); g.translate(x, y); g.scale(z, z); E.draw(g, q.x.type, { ...c, val: v => sound(v + q.cx) }); E.joint(g, -c.w, 0); E.joint(g, c.w, 0); g.restore(); const name = q.x.type.toLowerCase(); words(g, name + (q.x.on ? '' : ', off') + (fed ? '' : ', loose'), x, y + (z < 1 ? 25 : 33), clamp(q.most * 0.42, 9.5, z < 1 ? 12.5 : 15)); }; if (held) ghost(make); else make();
    const cut = q.cut = [x + q.half + 3, y - r - 13 * z]; if (!held) { g.lineCap = 'round'; const a = z < 1 ? 3.2 : 4; E.line(g, [[cut[0] - a, cut[1] - a], [cut[0] + a, cut[1] + a]], 1.5); E.line(g, [[cut[0] + a, cut[1] - a], [cut[0] - a, cut[1] + a]], 1.5); g.lineCap = 'butt'; } if (Math.abs(q.goal - q.half) > 1) ghost(() => dashed(g, () => { for (const k of [-1, 1]) { g.moveTo(q.cx + k * q.goal, q.y - r - 9); g.lineTo(q.cx + k * q.goal, q.y + r + 9); } })); }
  m.adds = [...four.map(q => q.add), [L.last[0], L.row]]; m.adds.forEach((p, i) => coupling(g, p, i < 4 ? THIN : 10)); m.end = { gauge, valve, horn, y: wide ? L.row : L.turn, way: wide ? 1 : -1 };
  const over = m.drag && m.drag.aim; if (over != null) ghost(() => dashed(g, () => (over < 0 ? g.rect(xl + 20, L.row - 24, L.last[0] - xl, 48) : g.rect(four[over].x0 - 8, four[over].y - 18, four[over].add[0] - four[over].x0 + 26, 36))));
}
/** whose tube a point is on: 0..3, -1 the one they share, null none */
function tubeAt(x, y) { const L = m.L, k = m.lanes.findIndex(q => Math.abs(y - q.y) < 30 && x > q.x0 - 14 && x < q.add[0] + 34); return k >= 0 ? k : Math.abs(y - L.row) < 40 && x > L.lane[0] - 20 && x < L.last[0] + 24 ? -1 : null; }

// ---------------------------------------------------------------- the room, from above: the middle is where it is heard
const metre = s => (m.R - 22) / Math.max(4, ...s.voices.filter(v => v.orbit).map(v => D.metres(v.size) * (1 + v.stretch / 100))), METRE = s => (m.drag ? m.drag.metre || (m.drag.metre = metre(s)) : metre(s)); // (how large a metre is, which holds still under the hand)
/** where a voice is headed: how far round it is (the engine's count), on the way it is given */
function placed(s, k, v = s.voices[k]) { const [x, y] = m.L.room, z = METRE(s); if (v.orbit) { const q = D.orbitAt(v, D.sweep(m.turns[k] + v.start / 360, v.stretch / 100)); return [x + q[0] * z, y - q[1] * z]; } const a = v.pan / 100 * 1.35, q = (1.7 + 0.32 * k) * z; return [x + q * Math.sin(a), y - q * Math.cos(a)]; }
function room(g, L, s, live) {
  const [x, y] = L.room, R = m.R, wall = 13, z = METRE(s), st = m.api.st(); E.shade(g, x, y, R + wall, 10); E.disc(g, x, y, R + wall, WHITE, 2); g.save(); g.beginPath(); g.arc(x, y, R + wall, 0, TAU); g.clip(); E.rule(g, x - R - wall, y - R - wall, 2 * (R + wall), 2 * (R + wall), 4, 1.2, -Math.PI / 4); g.restore(); E.disc(g, x, y, R, WHITE, 1.6);
  const flat = L === WIDE, open = (dx, dy, r, up) => { g.fillStyle = WHITE; if (up) { const s_ = Math.sign(dy), y0 = y + dy - s_ * 5; g.fillRect(x + dx - r + 0.8, Math.min(y0, y0 + s_ * (wall + 12)), 2 * r - 1.6, wall + 12); for (const q of [-1, 1]) E.line(g, [[x + dx + q * r, y0], [x + dx + q * r, y0 + s_ * (wall + 12)]], 1.4); } else { const x0 = x + dx - 5; g.fillRect(x0, y + dy - r + 0.8, wall + 12, 2 * r - 1.6); for (const q of [-1, 1]) E.line(g, [[x0, y + dy + q * r], [x0 + wall + 12, y + dy + q * r]], 1.4); } };
  for (const q of m.lanes) { const e = q.pts[q.pts.length - 1], a = e[0] - x, b = e[1] - y; open(flat ? a : Math.sqrt(R * R - b * b), flat ? Math.sqrt(R * R - a * a) : b, THIN, flat); } if (flat) open(R, 0, E.R, false); else open(0, R, E.R, true);
  g.save(); g.beginPath(); g.arc(x, y, R - 0.5, 0, TAU); g.clip(); E.rings(g, x + 3, y + 4, R - 6, R + 8, 2.6, 0, 0.8, false); g.restore(); g.setLineDash([1, 5]); for (const q of [1, 2, 4]) if (q * z < R - 12) { g.beginPath(); g.arc(x, y, q * z, 0, TAU); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); } g.setLineDash([]); E.line(g, [[x - 5, y], [x + 5, y]], 1.2); E.line(g, [[x, y - 5], [x, y + 5]], 1.2);
  // the board that sends it back: further is later, wider is more of it, and FEEDBACK as the lines before it
  const at = v => mix(30, R - 20, v / 100), wide = v => 15 + v * 0.7, far = at(slowly('time', s.delay.div ? 60 : s.delay.time)), half = wide(slowly('dmix', s.delay.mix)); m.far = at(st.delay.div ? 60 : st.delay.time); m.half = wide(st.delay.mix); g.save(); g.beginPath(); g.arc(x, y, R - 1, 0, TAU); g.clip();
  if (s.delay.mix >= 0.5) for (let i = 1, a = 1; i < 6 && a > 0.12; ++i, a *= 0.3 + s.delay.feedback / 140) { g.beginPath(); g.arc(x, y + far + 40, 40 + i * 7, -Math.PI / 2 - half / 72, -Math.PI / 2 + half / 72); g.strokeStyle = INK; g.lineWidth = 1.7 * a; g.stroke(); }
  g.fillStyle = INK; g.fillRect(x - half + 3, y + far + 4, 2 * half, 10); E.box(g, x - half, y + far, 2 * half, 10); g.beginPath(); for (const [i, w] of [[2.6, 0], [5, 1], [7.4, 0]]) { g.moveTo(x - half, y + far + i); g.bezierCurveTo(x - half * 0.3, y + far + i - 1.6 + w * 3, x + half * 0.3, y + far + i + 1.6 - w * 3, x + half, y + far + i); } g.lineWidth = 0.8; g.stroke(); g.restore();
  if (Math.abs(m.far - far) > 1.5 || Math.abs(m.half - half) > 1.5) ghost(() => dashed(g, () => g.rect(x - m.half, y + m.far, 2 * m.half, 10)));
  if (Math.abs(m.wall - R) > 1) ghost(() => dashed(g, () => g.arc(x, y, m.wall, 0, TAU)));
  s.voices.forEach((v, k) => { m.wheels[k].end = null; if (!v.orbit || v.still) return; const p = new Path2D(); for (let i = 0; i <= 72; ++i) { const q = D.orbitAt(v, i / 72 * TAU); p[i ? 'lineTo' : 'moveTo'](x + q[0] * z, y - q[1] * z); } g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke(p); const q = D.orbitAt(v, Math.PI), e = m.wheels[k].end = [x + q[0] * z, y - q[1] * z]; E.box(g, e[0] - 4.5, e[1] - 4.5, 9, 9, WHITE, 1.4); });
  s.voices.forEach((v, k) => { const w = m.wheels[k], goal = w.goalAt = placed(st, k), real = live && live.place && live.place[k], p = w.at = v.orbit && real && (real[0] || real[1]) ? [x + real[0] * z, y - real[1] * z] : v.orbit ? goal : [slowly('px' + k, goal[0]), slowly('py' + k, goal[1])], r = w.big = 7 + slowly('level' + k, v.level) * 0.115, e = m.high[k];
    if (e > 0.03) for (let i = 1; i < 4; ++i) { g.beginPath(); g.arc(p[0], p[1], r + i * 4.5 * (0.6 + e * 0.6), 0, TAU); g.strokeStyle = INK; g.lineWidth = 1.5 * e * (1 - i * 0.24); g.stroke(); }
    if (w.on < 0.5) { E.disc(g, p[0], p[1], r, WHITE, 0); dashed(g, () => g.arc(p[0], p[1], r, 0, TAU)); } else E.ball(g, p[0], p[1], r); E.disc(g, p[0], p[1], Math.max(6, r * 0.52), WHITE, 0.9); words(g, String(k + 1), p[0], p[1] + 0.8, Math.max(10.5, r * 0.8), 'center', '');
    const out = Math.hypot(goal[0] - p[0], goal[1] - p[1]); if (out > 9 && (st.voices[k].still || !v.orbit)) ghost(() => dashed(g, () => { g.moveTo(goal[0] + r, goal[1]); g.arc(goal[0], goal[1], r, 0, TAU); g.moveTo(p[0] + (goal[0] - p[0]) * r / out, p[1] + (goal[1] - p[1]) * r / out); g.lineTo(goal[0] - (goal[0] - p[0]) * r / out, goal[1] - (goal[1] - p[1]) * r / out); })); });
}

// ---------------------------------------------------------------- the seismograph
/** one cycle of a set's wave at a place in it, about its middle and as high as it goes */
function shape(set_, at) { const raw = Float32Array.from({ length: N }, (_, j) => root.S88.cubeAt(set_, at[0], at[1], j / N, at[2])); let mean = 0, top = 0.05; for (const q of raw) mean += q / N; for (const q of raw) top = Math.max(top, Math.abs(q - mean)); return raw.map(q => (q - mean) / top); }
const laid = new Map(), lattice = set_ => { const key = set_ + root.S88.TABLE_ROM.length; let q = laid.get(key); if (!q) { q = []; for (let x = 0; x < 8; ++x) for (let y = 0; y < 8; ++y) for (let z = 0; z < 5; ++z) { const at = [x * 127 / 7, y * 127 / 7, z * 127 / 4]; q.push([at, shape(set_, at)]); } laid.set(key, q); } return q; };
/** where in its set the wave is that comes nearest to a line pulled to `high` at `i`; nearer places first */
function nearest(set_, was, from, i, high) {
  const pull = Float32Array.from({ length: N }, (_, j) => { const d = Math.min(Math.abs(j - i), N - Math.abs(j - i)) / 8; return Math.exp(-d * d); }), want = was.map((v, j) => clamp(v + (high - was[i]) * pull[j], -1.15, 1.15));
  const far = (w, at) => { let e = 0; for (let j = 0; j < N; ++j) { const d = w[j] - want[j]; e += d * d * (1 + 60 * pull[j]); } return e / N + 0.05 * at.reduce((a, q, k) => a + (q - from[k]) ** 2, 0) / 16129; };
  let at = from, best = far(shape(set_, from), from); for (const [p, w] of lattice(set_)) { const e = far(w, p); if (e < best) { best = e; at = p; } }
  for (let step = 9; step > 1; step *= 0.55) for (let k = 0; k < 3; ++k) for (const q of [-step, step]) { const p = at.slice(); p[k] = clamp(p[k] + q, 0, 127); const e = far(shape(set_, p), p); if (e < best) { best = e; at = p; } }
  return [at, want];
}
const SETS = () => D.CUBES.filter(n => root.S88.TABLE_ROM.some(t => t.name === n)), AXES = ['x', 'y', 'z'];
/** the drum's paper has one turn of the wave the wheel under its rod is cut to; three weights bend it, and its line can be pulled */
function seismograph(g, L, s, live) {
  const [x, y, w, rows] = L.seis, k = m.sel, W = m.wheels[k], v = s.voices[k], x0 = x + 116, x1 = x + w - 14, top = y + 26, high = 112, mid = top + high / 2, amp = 40, X = i => x0 + 12 + (x1 - x0 - 24) * i / N, Y = q => mid - q * amp; m.seis = { x0: X(0), x1: X(N), mid, amp, top, high };
  const line = f => { for (let i = 0; i <= N; ++i) g[i ? 'lineTo' : 'moveTo'](X(i), Y(f[i % N])); };
  // the drum: its paper bare where the light is, ruled closer as it turns away
  E.box(g, x0 + 5, top + 7, x1 - x0, high, INK, 0); E.box(g, x0, top, x1 - x0, high, WHITE, 1.7); g.beginPath(); for (let i = 1; i < 9; ++i) { const q = 1 - Math.cos(i * 0.155); g.moveTo(x0, top + high - q * high * 0.36); g.lineTo(x1, top + high - q * high * 0.36); } g.strokeStyle = INK; g.lineWidth = 1.25; g.stroke(); g.beginPath(); for (const q of [2, 4.6, 8.4]) { g.moveTo(x0, top + q); g.lineTo(x1, top + q); } g.lineWidth = 0.7; g.stroke();
  g.save(); g.setLineDash([1, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 8, mid); g.lineTo(x1 - 8, mid); for (let i = 0; i <= 4; ++i) { g.moveTo(X(i * N / 4), mid - 44); g.lineTo(X(i * N / 4), mid + 44); } g.stroke(); g.restore();
  for (const q of [x0, x1]) { E.box(g, q - 5, top - 5, 10, high + 10); g.beginPath(); for (let i = 0; i < 12; ++i) { const u = i / 11; g.moveTo(q - 5, top + high + 5 - u * u * high * 0.8); g.lineTo(q + 5, top + high + 5 - u * u * high * 0.8); } g.lineWidth = 1.1; g.stroke(); }
  g.save(); g.lineJoin = 'round'; g.beginPath(); line(W.wave); g.strokeStyle = WHITE; g.lineWidth = 6; g.stroke(); g.strokeStyle = INK; g.lineWidth = 2.3; g.stroke(); g.restore();
  const st = m.api.st().voices[k], goal = AXES.map(q => st[q]), key = st.cube + goal.map(q => q.toFixed(1)) + root.S88.TABLE_ROM.length; if (m.goalKey !== key) { m.goalKey = key; m.goalWave = shape(st.cube, goal); } if (m.goalWave.some((q, i) => Math.abs(q - W.wave[i]) > 0.14)) ghost(() => dashed(g, () => line(m.goalWave)));
  if (m.drag && m.drag.want) { const f = m.drag.want; g.save(); g.setLineDash([2, 3]); g.beginPath(); line(f); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); g.restore(); } // (what the hand asks for, whether or not there is such a wave)
  // the pen, on its rail, going over the line once for eight of its cycles in the tubes
  const u = m.calm ? 0.25 : m.phase[k] / 8 % 1, at = u * N, i = at | 0, px = X(at), py = Y(mix(W.wave[i % N], W.wave[(i + 1) % N], at - i)); E.line(g, [[x0 - 5, y + 9], [x1 + 5, y + 9]], 3.4); E.line(g, [[px + 7, y + 9], [px + 7, py - 15]], 1.8); E.path(g, `M${px} ${py}L${px + 3} ${py - 15}H${px + 11}Z`, INK, 1); E.box(g, px - 3, y + 2, 20, 14); E.rule((g.save(), g.beginPath(), g.rect(px + 7, y + 2, 10, 14), g.clip(), g), px - 3, y + 2, 20, 14, 2.4, 1.1, 0); g.restore();
  // three weights on springs, one for each way the wave bends
  const live_ = live && live.cube && live.cube[k]; m.bend = AXES.map((a, j) => { const bx = x + 14 + j * 31, now = live_ ? live_[j] : quick('bend' + j, v[a] / 127), wy = q => y + 40 + q * 74, by = wy(now), P = []; for (let q = 0; q <= 60; ++q) P.push([bx + 5.5 * Math.sin(q / 60 * TAU * 8), y + 12 + (by - y - 20) * q / 60]); E.line(g, P, 1.4); E.shade(g, bx, by, 11, 4); E.ball(g, bx, by, 11); E.disc(g, bx, by, 6.6, WHITE, 0.9); words(g, a, bx, by - 0.5, 12.5); const to = wy(st[a] / 127); if (Math.abs(to - by) > 1.5) ghost(() => dashed(g, () => g.arc(bx, to, 11, 0, TAU))); return [bx, by, to]; }); E.line(g, [[x, y + 9], [x + 92, y + 9]], 3.4);
  // the papers there are, and the one on the drum
  const list = SETS(), each = Math.ceil(list.length / rows), d = (x1 - x0 + (rows > 1 ? 112 : 10)) / each, sx = rows > 1 ? x : x0 - 5; m.papers = list.map((n, i) => { const cx = sx + d * (i % each + 0.5), cy = top + high + 24 + Math.floor(i / each) * 26, on = n === st.cube; words(g, n.replace(' CUBE', '').toLowerCase(), cx, cy, rows > 1 ? 18 : 15, 'center', on ? '' : 'italic '); if (on) E.line(g, [[cx - 24, cy + 10], [cx + 24, cy + 10]], 2.4); return [cx, cy, d / 2, n]; });
  // and the rod that cuts its wheel: it stands on the teeth, and slides along the rail to another
  const ry = top + high + 24 + rows * 26 - (rows > 1 ? 0 : 8), off = -W.r * 0.5, rx = W.x + off, foot = W.y - Math.sqrt(Math.max(0, (W.r + W.high) ** 2 - off * off)); E.line(g, [[x, ry], [x + w, ry]], 4.6); E.line(g, [[x + 1, ry - 0.6], [x + w - 1, ry - 0.6]], 1.6, WHITE); const hold = m.drag && m.drag.rod != null ? m.drag.rod : rx; m.rod = [rx, ry]; E.line(g, [[hold, ry], [rx, foot - 9]], 4.4); E.line(g, [[hold - 0.6, ry], [rx - 0.6, foot - 9]], 1.8, WHITE); E.path(g, `M${rx - 5} ${foot - 11}H${rx + 5}L${rx} ${foot + 1}Z`, INK, 1); E.disc(g, hold, ry, 10.5, WHITE, 1.6); E.rings(g, hold, ry, 7.4, 10.5, 1.5, 0.05, 0.8); words(g, String(k + 1), hold, ry + 0.8, 12, 'center', '');
}

// ---------------------------------------------------------------- the clock and the weight
function pendulum(g, L, s) {
  const [x, y, lo, hi] = L.pend, c = s.pulse, per = m.rate, len = m.len = mix(hi, lo, quick('len', c.div ? D.rateFor(clamp(per, 5, 300)) : c.rate) / 100), swing = quick('swing', c.swing), a = m.calm ? 0 : m.run * 0.2 * Math.min(1, 0.45 + len / hi) * Math.cos(Math.PI * m.beat), p = m.bob = [x + len * Math.sin(a), y + len * Math.cos(a)], nx = Math.cos(a), ny = -Math.sin(a);
  E.line(g, [[x, y], p], 5.4); E.line(g, [[x, y], p], 2.8, WHITE); E.line(g, [[x + nx * 0.8, y + ny * 0.8], [p[0] + nx * 0.8, p[1] + ny * 0.8]], 0.9);
  E.box(g, x - 64, y - 3.5, 128, 7); E.line(g, [[x - 64, y + 1.6], [x + 64, y + 1.6]], 1.7); g.beginPath(); for (let i = 0; i <= 10; ++i) { g.moveTo(x + i * 5.4, y - 5); g.lineTo(x + i * 5.4, y - (i % 5 ? 9 : 13)); } g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
  const q = x + swing * 0.54; m.rider = [q, y]; E.path(g, `M${q - 6} ${y - 7}H${q + 6}V${y + 6}L${q} ${y + 12}L${q - 6} ${y + 6}Z`, WHITE, 1.4); E.path(g, `M${q} ${y - 7}H${q + 6}V${y + 6}L${q} ${y + 12}Z`, INK, 0);
  E.shade(g, p[0], p[1], 25, 6); E.disc(g, p[0], p[1], 25, WHITE, 1.7); E.rings(g, p[0], p[1], 15.5, 25, 2.4, 0.04, 0.8); E.disc(g, p[0], p[1], 15.5, WHITE, 1); const n = per < 20 ? per.toFixed(1) : String(Math.round(per)); words(g, n, p[0], p[1] + 1, n.length > 3 ? 12 : 15, 'center', ''); if (c.div) words(g, root.S88.LFO_DIVS[c.div] + ' in time', p[0], p[1] + 38, 14);
}
function weight(g, L, s) {
  const [x, y, h] = L.hang, u = Math.pow(clamp(s.weight / LONG, 0, 1), 0.25), at = m.low = y + 26 + u * (h - 90), k = 0.85 + 0.3 * u; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, at); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke(); g.setLineDash([2.4, 2.4]); g.strokeStyle = WHITE; g.lineWidth = 1; g.stroke(); g.setLineDash([]);
  g.save(); g.translate(x, at); g.scale(k, k); E.disc(g, 0, 4, 5, null, 1.8); const w = new Path2D('M-9 9H9L20 50Q0 56 -20 50Z'); g.save(); g.translate(4, 5); g.clip(w); E.rule(g, -30, 0, 60, 70, 2.6, 1.1, -Math.PI / 4); g.restore(); E.path(g, w, WHITE, 1.7); g.save(); g.clip(w); for (let i = 0; i < 9; ++i) E.line(g, [[-1 + i * 1.3, 9], [-1 + i * 2.7, 58]], 0.5 + i * 0.26); E.line(g, [[-7.5, 9], [-17, 56]], 0.8); g.restore(); g.restore(); words(g, D.span(s.weight).toLowerCase(), x, at + 70 * k, 16);
}

// ---------------------------------------------------------------- one drawing
/** @type {DroneDeskInstance | null} */
let desk = null;
/** nothing sounds, nothing is on its way and nothing was changed since the last picture, which stands */
function unchanged(k, s, st) { const now = JSON.stringify([k, m.sel, root.S88.TABLE_ROM.length, m.api.bpm(), m.api.progress(), s === st ? 0 : s, st]), same = now === m.drawn; m.drawn = now; return same && m.laid && !m.busy && !m.drag && !m.wheels.some(w => w.move); }
function draw(t) {
  const api = m.api, cvs = m.cvs; if (!m.lone && (!cvs || !cvs.isConnected || !cvs.clientWidth)) return; const wide = m.lone || m.box.clientWidth >= 760, L = m.L = wide ? WIDE : TALL; if (m.wide !== wide) { m.wide = wide; cvs.style.aspectRatio = `${L.W} / ${L.H}`; m.soft.clear(); }
  const dpr = Math.min(2, root.devicePixelRatio || 1), own = m.lone || cvs.clientWidth, seen = m.lone || cvs.getBoundingClientRect().width || own, k = Math.abs(seen - own) < 1 ? own * dpr / L.W : clamp(Math.ceil(seen * dpr / L.W * 4) / 4, 0.25, 2), /* (in a rack it is as large as the rack is near: drawn again at four sizes, not at each) */ W = Math.round(L.W * k), H = Math.round(L.H * k); if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; } m.scale = own / L.W; m.near = seen / L.W;
  m.calm = True.still(); const dt = clamp((t - m.was) / 1000, 0, m.calm ? 1 : 0.1), live = api.now(), s = api.shown(), st = api.st(), M = root.S88; m.was = t; clock = dt; heavy = live && !st.travel ? st.weight : 0; 
  // (it comes up to speed and runs down again in a quarter of a second, and then it stands)
  m.run = m.calm ? (live ? 1 : 0) : clamp(m.run + (live ? 1 : -1) * dt / 0.25, 0, 1); if (!live && !m.run && unchanged(k, s, st)) return; m.busy = m.run > 0 || !!m.drag; m.ghosts = []; m.hits = [];
  if (live && live.hz) m.hz = live.hz; const each = slowed(m.hz), gone = m.calm ? 0 : dt * m.run, cycles = gone * m.hz[0] / each; for (let i = 0; i < 4; ++i) { m.phase[i] = (m.phase[i] + gone * (m.hz[i] || 0) / each) % 1024; m.high[i] = live ? height(live.node[i] || 0) : 0; if (m.high[i]) m.grit[i] += gone * 0.9; }
  m.turned += gone * 1.6; m.loud = live ? height(live.out || 0) : 0; m.bands = live && api.bands ? api.bands() : null;
  if (live && live.turns) m.turns = live.turns; m.turns = m.turns || [0, 0, 0, 0];
  // the clock: the engine's, and between two of its reports our own
  const c = s.pulse; m.rate = c.div ? api.bpm() / M._internal.LFO_DIV_BEATS[c.div] : D.ticks(quick('rate', c.rate)); if (live) { m.beat += m.rate / 60 * dt; const off = (live.tick || 0) - m.beat; m.beat += m.calm || Math.abs(off) > 0.6 ? off : off * 0.12; }
  const late = c.swing / 200, when = i => i + (i % 2 ? late : 0), i0 = D.tooth(m.beat, c.swing), step = m.calm ? i0 : i0 + ease(clamp(1 - (when(i0 + 1) - m.beat) / 0.42, 0, 1));
  // the wheels: how large, where, and how far round
  const R = [], turn = [], bite = []; s.voices.forEach((v, i) => { const w = m.wheels[i]; R.push(SIZE(slowly('oct' + i, OCT(D.ratio(s, v)[1]) + v.fine / 1200))); turn.push(slow('turn' + i, s.arrange[i], dt, 0.4)); bite.push(i ? slowly('bite' + i, tieOf(s, i) / 100) : 0); w.on = slow('on' + i, D.heard(s, v) ? 1 : 0, dt, Math.max(0.5, heavy)); w.shut = quick('shut' + i, v.shut / 100); w.goal = SIZE(OCT(D.ratio(st, st.voices[i])[1]) + st.voices[i].fine / 1200);
    const at = (live && live.cube && live.cube[i]) || [v.x / 127, v.y / 127, v.z / 127], key = v.cube + at.map(q => q.toFixed(3)) + M.TABLE_ROM.length; if (w.key !== key) { w.key = key; w.want = shape(v.cube, at.map(q => q * 127)); w.move = true; }
    if (w.move) { let far = 0; const q = w.ver ? 1 - Math.exp(-dt / 0.16) : 1; for (let j = 0; j < N; ++j) { const x = w.want[j] - w.wave[j]; w.wave[j] += x * q; far = Math.max(far, Math.abs(x)); } w.ver++; w.move = far > 0.01; } });
  const P = train(R, turn, bite), [bx, by, bw, bh] = L.train, lo = [0, 1].map(q => Math.min(...P.map((p, i) => p[q] - R[i] - 9))), hi = [0, 1].map(q => Math.max(...P.map((p, i) => p[q] + R[i] + 9))), z = slow('fit', Math.min(1.25, bw / (hi[0] - lo[0]), bh / (hi[1] - lo[1] + 16)), dt, 0.5), ox = bx + bw / 2 - (lo[0] + hi[0]) / 2 * z, oy = by + bh / 2 - (lo[1] + hi[1]) / 2 * z; m.z = z;
  let before = null; m.wheels.forEach((w, i) => { w.x = ox + P[i][0] * z; w.y = oy + P[i][1] * z; w.R = R[i]; w.r = R[i] * z; w.high = 5.6 * z; w.teeth = Math.max(7, Math.round(TAU * R[i] / 17));
    if (!before) w.theta = (w.theta + cycles / w.teeth * TAU) % TAU; else { const a = Math.atan2(w.y - before.y, w.x - before.x), u = before.teeth * (a - before.theta) / TAU; w.theta = (a + Math.PI - TAU * (0.5 - u) / w.teeth) % TAU; } before = w;
    const thin = clamp(w.r * 0.1, 6, 11); w.inner = w.r - w.high - thin; w.hole = clamp(w.r * 0.052, 3, 6.5); w.ring = w.inner - w.hole - 6; w.band = w.ring - w.hole - 4; w.hub = clamp(w.r * 0.17, 10, 18); w.tied = D.tied(s, i);
    const v = s.voices[i], moving = v.shut > 0.5 || w.shut > 0.02;
    w.disc = -(moving || w.tied.length ? step : 0) / v.holes * TAU; });
  const size = v => 104 + v * (L.room[2] - 104) / 100; m.R = size(slowly('space', s.space)); m.wall = size(st.space);
  const g = cvs.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sheet(L, k), 0, 0, W, H); g.setTransform(k, 0, 0, k, 0, 0);
  tubes(g, L, s, live); m.wheels.forEach((_, i) => wheel(g, i, s)); m.wheels.forEach((_, i) => damper(g, i, s, live)); seismograph(g, L, s, live); room(g, L, s, live); pendulum(g, L, s); weight(g, L, st); desk.draw(g, L, s, live, st);
  const want = (st.oct - 1) * 12 + st.root, n = slow('note', want, dt, live ? st.glide : 0), p = spiral(L, clamp(n, 0, 47)); E.ball(g, p[0], p[1], 7); if (Math.abs(want - n) > 0.3) { const q = spiral(L, clamp(want, 0, 47)); ghost(() => dashed(g, () => g.arc(q[0], q[1], 7.5, 0, TAU))); } words(g, D.NOTES[st.root] + st.oct, L.note[0], L.note[1] + 1, 18, 'center', '');
  for (const f of m.ghosts) f();
  m.laid = false; if (t - (m.told || 0) > 200) { m.told = t; m.laid = true; for (const q of m.keys) q.lay(); }
}

// ---------------------------------------------------------------- the hand. grasp: what is under it, as { say, cur, id?, move?, tap?, up? }
const near = (x, y, p, r) => p && Math.hypot(x - p[0], y - p[1]) < r;
const set = (id, v) => { const s = m.api.st(), c = D.control(s, id); if (!c) return; if (id.startsWith('pulse.rate')) s.pulse.div = 0; if (id === 'delay.time') s.delay.div = 0; c.set(c.step >= 1 ? Math.round(v) : v); m.api.push(); };
const read = id => { const c = D.control(m.api.st(), id); return c.show(c.get()); }, NAME = k => 'Voice ' + (k + 1);
const peg = (k, i, v) => { D.peg(m.api.st().voices[k], i, v); m.api.push(); };
const pegsOf = k => { const o = m.api.st().voices[k]; return o.shut < 1 ? 'sounds on, no pegs' : o.pegs.slice(0, o.holes).filter(q => q > 0).length + ' of ' + o.holes + ' holes pegged'; };
/** all of what one thing sends down goes to another */
function fall(s, from, to) { for (const w of s.wires.filter(q => q.from === from && q.to !== 'fb')) D.unwire(s, from, w.to); D.wire(s, from, to, 100); m.api.push(); }
const wait = () => { const w = m.api.st().weight; return w >= 1 && m.api.now() ? '. The sound takes ' + D.span(w).toLowerCase() + ' to follow' : ''; };
function press(k, amt) { const s = m.api.st(), a = 'v' + k, b = 'v' + (k + 1); if (amt < 1) { D.untie(s, a, b); D.untie(s, b, a); } else D.tie(s, a, b, Math.round(amt)); }
const NOTE = () => { const s = m.api.st(); return { get: () => (s.oct - 1) * 12 + s.root, set: v => { v = clamp(Math.round(v), 0, 47); s.oct = 1 + Math.floor(v / 12); s.root = v % 12; m.api.push(); }, text: () => D.NOTES[s.root] + s.oct }; };
function grasp(x, y, fat = 0) {
  for (const { box: b, make } of m.hits || []) if (x >= b[0] - fat / 2 && x <= b[2] + fat / 2 && y >= b[1] - fat / 2 && y <= b[3] + fat / 2) return make(x, y);
  { const q = m.seis, v = m.api.st().voices[m.sel], id = 'v' + (m.sel + 1), s = m.api.st();
    if (m.rod && near(x, y, m.rod, 13 + fat)) return { cur: 'ew-resize', say: () => 'This rod cuts wheel ' + (m.sel + 1) + '. Slide it to another wheel', move: px => { m.drag.rod = px; const k = m.wheels.reduce((a, w, i) => (Math.abs(w.x - px) < Math.abs(m.wheels[a].x - px) ? i : a), 0); if (k !== m.sel) { m.sel = k; m.pick = true; } } };
    for (let j = 0; m.bend && j < 3; ++j) if (near(x, y, m.bend[j], 14 + fat) || near(x, y, [m.bend[j][0], m.bend[j][2]], 14 + fat)) { const c = v[AXES[j]]; return { cur: 'ns-resize', say: () => 'Weight ' + AXES[j] + ', ' + read(id + '.' + AXES[j]) + '. It bends the wave' + wait(), move: (px, py) => set(id + '.' + AXES[j], c + (py - y) / 74 * 127) }; }
    for (const [cx, cy, w, n] of m.papers || []) if (Math.abs(x - cx) < w && Math.abs(y - cy) < 13) return { cur: 'pointer', say: () => (n === v.cube ? 'On the drum: ' : 'Put on the paper of ') + n.replace(' CUBE', '').toLowerCase() + ' waves', tap: () => { v.cube = n; m.api.push(); } };
    if (q && x > q.x0 - 10 && x < q.x1 + 10 && y > q.top && y < q.top + q.high) { const i = clamp(Math.round((x - q.x0) / (q.x1 - q.x0) * N), 0, N) % N, was = shape(v.cube, AXES.map(a => v[a])), from = AXES.map(a => v[a]), c = was[i]; return { cur: 'ns-resize', say: () => 'The wave of voice ' + (m.sel + 1) + '. Pull its line: it goes to the nearest wave on this paper' + wait(), move: (px, py) => { const [to, want] = nearest(v.cube, was, from, i, clamp(c - (py - y) / q.amp, -1.1, 1.1)); m.drag.want = want; to.forEach((p, j) => { v[AXES[j]] = Math.round(p * 10) / 10; }); m.api.push(); } }; } }
  const L = m.L, s = m.api.st(), W = m.wheels; if (!L) return null;
  const [nx, ny, nr] = L.note, [rx, ry] = L.room, dr = Math.hypot(x - rx, y - ry);
  if (Math.hypot(x - nx, y - ny) < nr + 16) { const go = (px, py) => { let best = 0, d = 1e9; for (let i = 0; i < 48; ++i) { const p = spiral(L, i), q = Math.hypot(px - p[0], py - p[1]); if (q < d) { d = q; best = i; } } NOTE().set(best); }; return { cur: 'pointer', say: () => 'The note, ' + NOTE().text() + '. Round the spiral, an octave a turn', move: go, tap: go, abs: true }; }
  if (dr < Math.max(m.R, m.wall) + 24) {
    /** the way a voice is given so that, as far round as it is, it stands at a point */
    const stand = (v, k, px, py) => { const z = METRE(s), unit = D.orbitAt({ ...v, size: D.sizeOf(1), turn: 0 }, D.sweep(m.turns[k] + v.start / 360, v.stretch / 100)), q = [(px - rx) / z, (ry - py) / z], l = Math.hypot(unit[0], unit[1]) || 1; v.size = Math.round(D.sizeOf(clamp(Math.hypot(...q), 0.3, 6) / l) * 10) / 10; v.turn = Math.round(((Math.atan2(q[0], q[1]) - Math.atan2(unit[0], unit[1])) * 180 / Math.PI + 720) % 360 * 10) / 10; };
    for (let k = 3; k >= 0; --k) { const v = s.voices[k], w = W[k]; if (near(x, y, w.end, 11 + fat)) return { sel: k, cur: 'move', say: () => NAME(k) + ' comes round every ' + read('v' + (k + 1) + '.period') + '. Pull this end to stretch its way', move: (px, py) => { const z = METRE(s), q = [(px - rx) / z, (ry - py) / z], near_ = m.drag.close || (m.drag.close = D.metres(v.size) * (1 - v.stretch / 100)), out = Math.max(0.3, Math.hypot(...q)), close = Math.min(near_, out); v.size = Math.round(D.sizeOf((out + close) / 2) * 10) / 10; v.stretch = clamp(Math.round(100 * (out - close) / (out + close)), 0, 95); v.turn = Math.round((Math.atan2(q[0], q[1]) * 180 / Math.PI + 360) % 360); m.api.push(); } };
      const there = near(x, y, w.at, w.big + 5), then = near(x, y, w.goalAt, w.big + 5); if (there || then) { const c = then ? w.goalAt : w.at, dx = c[0] - x, dy = c[1] - y; return { sel: k, cur: 'grab', say: () => NAME(k) + (v.orbit && !v.still ? ' goes round every ' + read('v' + (k + 1) + '.period') + '. Take hold to stop it' : '. Drag it anywhere; let go while it moves and it goes on round') + wait(),
        move: (px, py) => { if (!v.orbit) { v.orbit = 1; v.stretch = 0; v.tilt = 0; } v.still = 1; { const a = px + dx - rx, b = py + dy - ry, q = Math.min(1, (m.R - 22) / Math.max(1, Math.hypot(a, b))); stand(v, k, rx + a * q, ry + b * q); } m.api.push(); }, tap: () => { if (!v.orbit) { v.orbit = 1; v.stretch = 0; v.tilt = 0; stand(v, k, ...w.at); v.still = 0; } else v.still = v.still ? 0 : 1; m.api.push(); },
        flung: (vx, vy, px, py) => { const q = [px + dx - rx, py + dy - ry], far = q[0] * q[0] + q[1] * q[1], turn = (q[0] * vy - q[1] * vx) / Math.max(400, far); if (Math.abs(turn) < 0.12) return; v.still = 0; v.back = turn < 0 ? 1 : 0; const secs = clamp(TAU / Math.abs(turn), 1.5, 240); v.period = clamp(Math.round(D.periodOf(secs) * 10) / 10, 0, 100); m.api.push(); } }; }
      if (near(x, y, w.at, w.big + 14 + fat)) { const id = 'v' + (k + 1) + '.level', c = v.level, d0 = Math.hypot(x - w.at[0], y - w.at[1]); return { sel: k, cur: 'nesw-resize', say: () => NAME(k) + ', level ' + read(id) + '. Its edge makes it larger' + wait(), move: (px, py) => set(id, c + (Math.hypot(px - w.at[0], py - w.at[1]) - d0) * 1.6) }; } }
    if (Math.abs(x - rx) < m.half + 12 && Math.abs(y - ry - m.far - 5) < 13 + fat && dr < m.R) { const end = Math.abs(x - rx) > m.half - 9, c = s.delay.mix, x0 = Math.abs(x - rx); return end ? { cur: 'ew-resize', say: () => 'The echo, how much: ' + read('delay.mix'), move: px => set('delay.mix', c + (Math.abs(px - rx) - x0) / 0.7) } : { cur: 'ns-resize', say: () => 'The echo comes ' + read('delay.time') + ' later. Pull an end to hear more of it', move: (_, py) => set('delay.time', clamp((py - ry - 5 - 30) / (m.R - 50), 0, 1) * 100) }; }
    if (dr > m.R - 8 || Math.abs(dr - m.wall) < 9) { const c = s.space, span = (L.room[2] - 104) / 100; return { cur: 'nwse-resize', say: () => 'The room, ' + read('space') + '. Pull its wall: larger rings longer' + wait(), move: (px, py) => set('space', c + (Math.hypot(px - rx, py - ry) - dr) / span) }; }
    return null;
  }
  for (let k = 3; k >= 0; --k) { const w = W[k], v = s.voices[k], id = 'v' + (k + 1), d = Math.hypot(x - w.x, y - w.y), f = w.felt;
    if (f && Math.abs(x - f[0]) < f[2] + 5 + fat && y > f[1] - (v.shut > 1 ? 34 : 22) && y < f[1] + (v.shut > 1 ? 1 : 6)) { const a = v.shut, b = v.fall; let way = ''; return { sel: k, cur: 'move', say: () => NAME(k) + ', damper ' + read(id + '.shut') + ' down, falls in ' + read(id + '.fall') + '. Up or down, or wider', move: (px, py) => { way = way || (Math.abs(px - x) > Math.abs(py - y) ? 'x' : 'y'); if (way === 'y') { if (v.shut < 1 && py > y && !v.pegs.slice(0, v.holes).some(q => q > 0)) v.pegs[0] = 100; set(id + '.shut', a + (py - y) * 2.4); } else set(id + '.fall', b + (px - x) * (x < w.x ? -1 : 1) * 1.4); } }; }
    if (d < w.hub + 3) { const c = v.holes; return { sel: k, cur: 'ns-resize', say: () => NAME(k) + ', ' + v.holes + ' holes. Up or down for more or fewer; tap to ' + (v.mute ? 'start' : 'stop') + ' the wheel', move: (_, py) => { const n = clamp(Math.round(c + (y - py) / 9), 1, D.HOLES); if (n !== v.holes) { v.holes = n; if (v.shut > 0 && !v.pegs.slice(0, n).some(q => q > 0)) v.pegs[0] = 100; m.api.push(); } }, tap: () => { v.mute = v.mute ? 0 : 1; m.api.push(); m.api.voice(k); } }; }
    if (Math.abs(d - w.ring) < w.hole + 5 + fat) { const a = Math.atan2(y - w.y, x - w.x) + Math.PI / 2 - w.disc, q = a / TAU * v.holes, i = ((Math.round(q) % v.holes) + v.holes) % v.holes, off = Math.abs(q - Math.round(q)) / v.holes * TAU * w.ring; if (off < w.hole + 5 + fat) { const c = v.shut < 1 ? 0 : v.pegs[i]; return { sel: k, cur: 'pointer', say: () => NAME(k) + ', hole ' + (i + 1) + ' of ' + v.holes + (v.shut > 0 && v.pegs[i] > 0 ? ': a peg, ' + v.pegs[i] + '% high' : ': empty') + '. ' + (v.shut > 0 ? 'Tap for a peg, pull up for its height' : 'A peg here makes it beat'), tap: () => peg(k, i), move: (_, py) => peg(k, i, (c || 100) + (y - py) * 1.6) }; } }
    if ((d < w.r + w.high + 9 + fat && d > w.ring + w.hole + 2 || Math.abs(d - w.goal * m.z) < 8)) { const tn = D.tuning(s), c = w.goal; return { sel: k, cur: 'nwse-resize', say: () => NAME(k) + ', ' + D.ratio(s, v)[0] + ' of the note, ' + D.noteName(D.pitch(s, v).hz).name + '. Pull the rim: larger is lower' + wait(), move: (px, py) => { const r = clamp(c + (Math.hypot(px - w.x, py - w.y) - d) / m.z, 45, 170), at = T.nearest(tn, Math.pow(2, OCT_OF(r))); if (at !== v.ratio) { v.ratio = at; m.api.push(); } } }; }
    if (d <= w.ring + w.hole + 2) { const p = k ? W[k - 1] : null, a0 = p && Math.atan2(w.y - p.y, w.x - p.x), d0 = p && Math.hypot(w.x - p.x, w.y - p.y), c = k ? tieOf(s, k) : 0, dx = w.x - x, dy = w.y - y; return { sel: k, cur: k ? 'grab' : 'default', say: () => NAME(k) + (k ? tieOf(s, k) ? ', pressed into voice ' + k + ' by ' + Math.round(tieOf(s, k)) + '%' : ', in mesh with voice ' + k + '. Swing it round, or press it in and that voice feeds it' : ', ' + pegsOf(k)), move: k ? (px, py) => { const qx = px + dx - p.x, qy = py + dy - p.y; let a = Math.atan2(qy, qx) * 180 / Math.PI, amt = c + (d0 - Math.hypot(qx, qy)) * 2.4; if (Math.abs(amt - c) < 14) amt = c; else amt -= Math.sign(amt - c) * 14; a = clamp(a, -100, 100); s.arrange[k] = Math.round(a); if (Math.round(clamp(amt, 0, 100)) !== Math.round(tieOf(s, k))) press(k, clamp(amt, 0, 100)); m.api.push(); } : null }; } }
  for (let k = 3; k >= 0; --k) { const q = W[k].line; if (!q || y < W[k].y + W[k].r + 8 || y > q[1][1] - 10) continue; if (Math.abs(x - q[0][0]) > 11 + fat) continue; return { sel: k, cur: 'grab', say: () => NAME(k) + ' goes down here. Drop its tube on any wheel\'s effect, or in the room', line: k, move: (px, py) => { m.drag.to = [px, py]; }, drop: (px, py) => { const p = m.stations.find(z => z.k >= 0 && Math.abs(px - z.cx) < z.half + 16 && Math.abs(py - z.y) < 32), to = p ? 'i' + p.x.id : Math.hypot(px - rx, py - ry) < m.R + 14 ? 'p' + (k + 1) : ''; if (to) fall(s, 'v' + (k + 1), to); } }; }
  if (near(x, y, m.rider, 15 + fat)) { const c = s.pulse.swing; return { cur: 'ew-resize', say: () => 'Swing, ' + read('pulse.swing') + ': every second tick comes late', move: px => set('pulse.swing', c + (px - x) / 0.54) }; }
  if (near(x, y, m.bob, 32 + fat)) { const len = m.len, [, , lo, hi] = L.pend; return { cur: 'ns-resize', say: () => (s.pulse.div ? 'The pulse keeps the song\'s time, ' + root.S88.LFO_DIVS[s.pulse.div] + '. Tap to free it' : 'The pulse, ' + read('pulse.rate') + '. Pull down for slower; tap to keep the song\'s time'), move: (_, py) => set('pulse.rate', clamp((hi - len - (py - y)) / (hi - lo), 0, 1) * 100), tap: () => { s.pulse.div = s.pulse.div ? 0 : 9; m.api.push(); } }; }
  const [hx, hy, hh] = L.hang; if (Math.abs(x - hx) < 34 && y < m.low + 80) { const c = m.low; return { cur: 'ns-resize', say: () => (s.weight ? 'The weight: any change takes ' + D.span(s.weight).toLowerCase() : 'The weight: pull it down and every change takes longer'), move: (_, py) => { const u = clamp((c + py - y - hy - 26) / (hh - 90), 0, 1), v = LONG * Math.pow(u, 4); s.weight = v < 0.05 ? 0 : v < 10 ? Math.round(v * 10) / 10 : Math.round(v); m.api.push(); } }; }
  const G = m.gate; if (x > G.x && x < G.x + G.d * G.n && y > L.bank[0] + E.R && y < L.bank[1] - E.R) { const at = px => clamp(Math.floor((px - G.x) / G.d), 0, G.n - 1), i0 = at(x), c = s.bank[i0]; let i = i0, way = ''; return { cur: 'ns-resize', say: () => 'Throttle at ' + D.bandName(i, true).toLowerCase().replace('hz', 'Hz') + ', ' + Math.round(s.bank[i]) + '% open. Up opens it; across sets its neighbours' + wait(), move: (px, py) => { way = way || (Math.abs(px - x) > 14 ? 'x' : ''); const v = clamp(Math.round(c + (y - py) * 1.3), 0, 100); i = way ? at(px) : i0; s.bank[i] = v; m.api.push(); } }; }
  for (let i = 0; i < 5; ++i) if (near(x, y, m.adds[i], 15 + fat)) return { cur: 'pointer', say: () => (i < 4 ? 'Fit an effect into the tube of ' + NAME(i).toLowerCase() : 'Fit an effect in for all'), tap: () => m.api.add(i < 4 ? 1 : 2, x * m.scale, y * m.scale, i) };
  for (const q of m.stations) { const o = q.x, name = o.type[0] + o.type.slice(1).toLowerCase(), gone = () => { D.without(s, o.id); m.api.push(); }; if (near(x, y, q.cut, 10 + fat)) return { cur: 'pointer', say: () => 'Take ' + name.toLowerCase() + ' out', tap: gone };
    if (Math.abs(x - q.cx) < Math.max(q.half, q.goal) + 9 && y > q.y - 48 * q.z && y < q.y + 40 * q.z) { const side = Math.abs(x - q.cx), edge = Math.abs(side - q.half) < Math.min(11, q.half * 0.4) || Math.abs(side - q.goal) < 7; if (edge) { const c = o.mix; return { cur: 'ew-resize', say: () => name + ', ' + Math.round(o.mix) + '% of it. Longer is more' + wait(), move: px => { o.mix = clamp(Math.round(c + (Math.abs(px - q.cx) - side) / (q.most * 0.7) * 100), 0, 100); m.api.push(); } }; }
      return { cur: 'grab', part: o.id, say: () => name + (o.on ? '' : ', off') + '. Pull an end for more of it, carry it to another tube or right off, tap for ' + (o.on ? 'off' : 'on'), move: (px, py) => { m.drag.away = [px - x, py - y]; const to = tubeAt(px, py); m.drag.aim = to === q.k ? null : to; }, tap: () => { o.on = o.on ? 0 : 1; m.api.push(); }, drop: (px, py) => { const to = tubeAt(px, py); if (to === q.k) return; if (to == null) { if (Math.hypot(px - x, py - y) > 42) gone(); } else if (D.carry(s, o.id, to < 0 ? null : to)) m.api.push(); else m.api.tell('There is room for eight.'); } }; } }
  return null;
}
const say = text => { if (m.said && m.said.textContent !== text) m.said.textContent = text; };
const REST = 'Take hold of anything. A rim sets the pitch, a hole takes a peg, an effect grows longer. Dashed is where it is headed.';
const pt = e => { const r = m.cvs.getBoundingClientRect(), k = r.width / m.L.W; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
function hands(cvs) {
  const fat = e => (e.pointerType === 'touch' ? 6 / Math.max(0.5, m.near) : 0);
  cvs.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = pt(e), h = grasp(x, y, fat(e)); if (!h) return; e.preventDefault(); cvs.setPointerCapture(e.pointerId); if (h.sel != null && h.sel !== m.sel) { m.sel = h.sel; m.pick = true; } m.drag = { h, x, y, past: [[e.timeStamp, x, y]] }; if (h.abs) h.move(x, y); say(h.say()); cvs.style.cursor = h.cur === 'grab' ? 'grabbing' : h.cur; });
  cvs.addEventListener('pointermove', e => { const [x, y] = pt(e), d = m.drag; if (!d) { const h = grasp(x, y, 0); cvs.style.cursor = h ? h.cur : 'default'; say(h ? h.say() : REST); return; } d.past.push([e.timeStamp, x, y]); if (d.past.length > 12) d.past.shift(); if (!d.on && Math.hypot(x - d.x, y - d.y) < 4) return; d.on = true; if (d.h.move) d.h.move(x, y); say(d.h.say()); });
  cvs.addEventListener('touchstart', e => { const q = e.touches[0]; if (e.touches.length === 1 && m.L && grasp(...pt(q), fat({ pointerType: 'touch' }))) e.preventDefault(); }, { passive: false }); // (a part taken hold of moves; the paper between scrolls the page)
  const up = e => { const d = m.drag; if (!d) return; if (e.type === 'pointerup') { if (!d.on) { if (d.h.tap && !d.h.abs) d.h.tap(d.x, d.y); } else if (d.h.drop) d.h.drop(...pt(e)); else if (d.h.flung) { const b = d.past[d.past.length - 1], a = d.past.find(q => b[0] - q[0] < 130), t = (b[0] - a[0]) / 1000; if (t > 0.012 && e.timeStamp - b[0] < 90) { const vx = (b[1] - a[1]) / t, vy = (b[2] - a[2]) / t; if (Math.hypot(vx, vy) > 25) d.h.flung(vx, vy, b[1], b[2]); } } if (!d.h.drop) say(d.h.say()); } m.drag = null; if (m.pick) { m.pick = false; m.api.voice(m.sel); } if (m.api.done) m.api.done(); };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up); cvs.addEventListener('pointerleave', () => { if (!m.drag) say(REST); });
}
/** the same by keyboard: a slider for each part, where it stands */
function keys(over) {
  m.keys = []; const add = (name, at, c, extra) => { const e = document.createElement('div'); e.className = 'dm-key'; e.tabIndex = 0; e.setAttribute('role', extra === 'button' ? 'button' : extra ? 'group' : 'slider'); e.setAttribute('aria-label', name); e.dataset.part = name; over.append(e);
    const lay = () => { const p = at(); if (p && m.L) { e.style.left = p[0] / m.L.W * 100 + '%'; e.style.top = p[1] / m.L.H * 100 + '%'; } const q = c(); if (!extra) { e.setAttribute('aria-valuemin', q.lo); e.setAttribute('aria-valuemax', q.hi); e.setAttribute('aria-valuenow', Math.round(q.get() * 100) / 100); } e.setAttribute(extra ? 'aria-description' : 'aria-valuetext', q.text()); }; m.keys.push({ lay });
    e.addEventListener('focus', () => say(name + ', ' + c().text())); e.addEventListener('keydown', ev => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key], go = ev.key === 'Enter' || ev.key === ' '; if (!by && !(go && c().press)) return; ev.preventDefault(); ev.stopPropagation(); const q = c(); if (by && !q.set) return; if (by) q.set(clamp(q.get() + by * (q.step || 1), q.lo, q.hi)); else q.press(); lay(); say(name + ', ' + c().text()); }); };
  const ctl = (id, name, at) => add(name, at, () => { const c = D.control(m.api.st(), id); return { lo: c.lo, hi: c.hi, step: c.step, get: c.get, set: v => set(id, v), text: () => c.show(c.get()) }; });
  add('Note', () => m.L && m.L.note, () => ({ lo: 0, hi: 47, ...NOTE() })); ctl('pulse.rate', 'Tempo of the pulse', () => m.bob); ctl('pulse.swing', 'Swing', () => m.rider);
  add('Weight', () => m.L && [m.L.hang[0], m.low + 30], () => { const s = m.api.st(); return { lo: 0, hi: 100, get: () => 100 * Math.pow(Math.min(1, s.weight / LONG), 0.25), set: v => { const q = LONG * Math.pow(v / 100, 4); s.weight = q < 0.05 ? 0 : q < 10 ? Math.round(q * 10) / 10 : Math.round(q); m.api.push(); }, step: 2, text: () => D.span(s.weight) }; });
  for (let k = 0; k < 4; ++k) { const w = m.wheels[k], id = 'v' + (k + 1), n = NAME(k); let hole = 0; ctl(id + '.ratio', n + ', wheel', () => [w.x + w.r, w.y]); ctl(id + '.holes', n + ', holes', () => [w.x, w.y]);
    add(n + ', pegs', () => [w.x - w.ring, w.y], () => { const v = m.api.st().voices[k]; hole = Math.min(hole, v.holes - 1); return { lo: 0, hi: v.holes - 1, get: () => hole, set: q => { hole = q; }, press: () => peg(k, hole), text: () => 'hole ' + (hole + 1) + (v.shut > 0 && v.pegs[hole] > 0 ? ', a peg' : ', empty') + '. Arrows choose, Enter puts a peg in or takes it out' }; }, true);
    ctl(id + '.shut', n + ', damper', () => w.felt); ctl(id + '.fall', n + ', how it falls', () => w.felt); ctl(id + '.level', n + ', level', () => w.at); }
  for (let j = 0; j < 3; ++j) add('Wave, weight ' + AXES[j], () => m.bend && m.bend[j], () => { const id = 'v' + (m.sel + 1) + '.' + AXES[j], c = D.control(m.api.st(), id); return { lo: c.lo, hi: c.hi, step: c.step, get: c.get, set: v => set(id, v), text: () => 'voice ' + (m.sel + 1) + ', ' + c.show(c.get()) }; });
  add('Paper of waves', () => m.papers && m.papers[0], () => { const v = m.api.st().voices[m.sel], l = SETS(); return { lo: 0, hi: l.length - 1, get: () => Math.max(0, l.indexOf(v.cube)), set: q => { v.cube = l[Math.round(q)]; m.api.push(); }, text: () => v.cube.replace(' CUBE', '').toLowerCase() }; });
  add('Rod to a wheel', () => m.rod, () => ({ lo: 0, hi: 3, get: () => m.sel, set: q => { m.sel = Math.round(q); m.api.voice(m.sel); }, text: () => 'wheel ' + (m.sel + 1) }));
  ctl('space', 'The room', () => m.L && [m.L.room[0] + m.R, m.L.room[1]]); ctl('delay.time', 'The echo, how late', () => m.L && [m.L.room[0], m.L.room[1] + m.far]); ctl('delay.mix', 'The echo, how much', () => m.L && [m.L.room[0] + m.half, m.L.room[1] + m.far]); desk.keys(add, ctl);
}
const tools = () => { desk = desk || root.S88DroneDesk(m, { slowly, quick, ghost, dashed, words, set, read, wait, train, SIZE }); };
/** api: { st(), shown() (on its way, during a move), now() (what the engine says), push() (its copy was changed), run(act, args) (one command), bpm(), voice(k) (its card), add(tray, x, y, k: whose), tell(text), progress() (0..1 of a move), again() (push, and the page drawn over), done() (the hand has let go) } */
function mount(parent, api) {
  m.api = api; m.drag = null; m.drawn = ''; tools(); if (!m.box) { const box = m.box = document.createElement('div'); box.className = 'dm'; const cvs = m.cvs = document.createElement('canvas'); cvs.className = 'dm-plate'; cvs.setAttribute('role', 'img'); cvs.setAttribute('aria-label', msg('drone-machine-the-drone-as-a-machine')); const over = document.createElement('div'); over.className = 'dm-keys'; const said = m.said = document.createElement('p'); said.className = 'dm-say'; said.setAttribute('role', 'status'); said.textContent = REST; const frame = document.createElement('div'); frame.className = 'dm-frame'; frame.append(cvs, over); box.append(said, frame); keys(over); hands(cvs); }
  parent.append(m.box); return draw;
}
/** how state S looks, at rest: an image's address, W wide */
function picture(s, W) {
  m.lone = W; m.cvs = m.cvs || document.createElement('canvas'); m.api = { st: () => s, shown: () => s, now: () => null, bpm: () => 120, progress: () => 1, push() {}, voice() {}, tell() {}, run() {} }; m.drawn = ''; m.soft.clear(); tools();
  for (const w of m.wheels) { w.key = ''; w.ver = 0; } for (let i = 0; i < 3; ++i) { m.busy = true; m.drawn = ''; draw(i * 1000); } return m.cvs.toDataURL('image/webp', 0.86);
}
return { mount, state: m, picture };
};
root.S88DroneMachine = { ...make(), make };
})(typeof window !== 'undefined' ? window : globalThis);
