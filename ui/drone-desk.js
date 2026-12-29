// THE DRONE MACHINE'S DESK: what stands beside its wheels (ui/drone-machine.js), in the same line cut (ui/drone-tubes.js).
//   A switchboard, a row a voice: on, solo, a hopper of grit let into its sound (the noise: the wider the gate the more, the finer
//   the grit the higher its colour), a lever for left and right, and a milled wheel for a few cents up or down.
//   On the last of the tube: a gauge that is DRIVE, a lever that is LEVEL, and the horn. By the note: a dashpot, which is GLIDE.
//   A notebook of four pages, each a sound kept: tap an empty one to keep this sound, a drawn one to go there in the time the glass
//   takes to run, and draw over one with the pencil.
// Every part puts what the hand can do with it in m.hits as it is drawn. Defines window.S88DroneDesk(m, tools) {draw, keys}.
'use strict';
(function (/** @type {typeof globalThis} */ root) {
const D = root.S88DroneVoices, E = root.S88Engrave, TAU = 2 * Math.PI, { INK, WHITE } = E;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {number} a @param {number} b @param {number} x */
const mix = (a, b, x) => a + (b - a) * x;

/** @type {S88DroneDeskFn} */
root.S88DroneDesk = (m, { slowly, quick, ghost, dashed, words, set, read, wait, train, SIZE }) => {
const api = () => {
  if (!m.api) throw new Error('DroneDesk requires mounted machine');
  return m.api;
};
/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {(x: number, y: number) => DroneMachineGrasp | null} make */
const hit = (x0, y0, x1, y1, make) => m.hits.push({ box: [x0, y0, x1, y1], make });
/** @param {number} k */
const NAME = k => 'Voice ' + (k + 1);
/** @param {string} t */
const one = t => (t[0] ?? '') + t.slice(1).toLowerCase();
/** @param {CanvasRenderingContext2D} g @param {Path2D} p @param {() => void} f */
const clipped = (g, p, f) => { g.save(); g.clip(p); f(); g.restore(); };
/** a setting under a pull: PER of its units for each unit up (or across)
 * @param {string} id @param {number} per @param {() => string} say @param {boolean} [across] @returns {(x: number, y: number) => DroneMachineGrasp} */
const pulled = (id, per, say, across) => (x, y) => {
  const ctl = D.control(api().st(), id);
  const c = ctl ? ctl.get() : 0;
  return {
    cur: across ? 'ew-resize' : 'ns-resize',
    say,
    move: (px, py) => {
      const q = D.control(api().st(), id);
      if (q) set(id, clamp(c + (across ? px - x : y - py) * per, q.lo, q.hi));
    },
  };
};

// ---------------------------------------------------------------- the switchboard
/** a bat switch: up is on
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {string} key @param {boolean} on */
function bat(g, x, y, key, on) {
  const t = quick(key, on ? 1 : 0) * 2 - 1; E.shade(g, x, y, 13, 4); E.disc(g, x, y, 13.5, WHITE, 1.6); E.rings(g, x, y, 9, 13.5, 1.7, 0.05, 0.8); E.disc(g, x, y, 8.6, WHITE, 1.1); E.disc(g, x, y, 5.4, INK, 0);
  const l = 33 * Math.max(0.16, Math.abs(t)), s = t < 0 ? 1 : -1, p = new Path2D(`M${x - 3.4} ${y}L${x - 7} ${y + s * l * 0.82}Q${x - 7} ${y + s * l * 1.06} ${x} ${y + s * l * 1.06}Q${x + 7} ${y + s * l * 1.06} ${x + 7} ${y + s * l * 0.82}L${x + 3.4} ${y}Z`);
  E.path(g, p, WHITE, 1.6);
  /** @type {readonly [number, number][]} */
  const ribs = [[6, 1.8], [3.9, 1.2], [2.1, 0.7]];
  clipped(g, p, () => { for (const [q, w] of ribs) E.line(g, [[x + q * 0.5, y], [x + q, y + s * l]], w); });
}
/** the grit's grains, at rest in its hopper: where, and how large beside one another */
const GRIT = (() => {
  let q = 7;
  const r = () => (q = q * 16807 % 2147483647) / 2147483647;
  /** @type {[number, number, number][]} */ const out = [];
  for (let i = 0; i < 260; ++i) out.push([r() * 2 - 1, r(), 0.7 + r() * 0.6]);
  return out;
})();
/** @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} k @param {DroneLabVoice} v @param {DroneLabVoice} st */
function hopper(g, x, y, k, v, st) {
  const c = slowly('tint' + k, v.color), n = slowly('grit' + k, v.noise) / 100, size = 2.9 * Math.pow(0.68, c), P = new Path2D(`M${x - 20} ${y}H${x + 20}V${y + 26}L${x + 6} ${y + 52}V${y + 60}H${x - 6}V${y + 52}L${x - 20} ${y + 26}Z`); E.path(g, P, WHITE, 0);
  clipped(g, P, () => {
    g.fillStyle = INK; g.beginPath(); const many = Math.min(260, 46 + 34 * c);
    for (let i = 0; i < many; ++i) { const row = GRIT[i]; if (!row) continue; const [a, b, z] = row, px = x + a * 20, py = y + 9 + b * 50, r = size * z; g.moveTo(px + r, py); g.arc(px, py, r, 0, TAU); }
    g.fill();
    /** @type {readonly [number, number][]} */ const edges = [[18.4, 1.7], [16, 0.9]];
    for (const [q, w] of edges) E.line(g, [[x + q, y], [x + q, y + 26], [x + q - 14, y + 52]], w);
  });
  E.path(g, P, null, 1.6); E.line(g, [[x - 23, y], [x + 23, y]], 2.4);
  // the gate slides aside, and what it lets by falls
  const open = 11 * Math.sqrt(n);
  if (n > 0.004) {
    g.fillStyle = INK; g.beginPath(); const many = Math.round((6 + 5 * c) * (0.4 + n * 2)), run = m.grit[k] ?? 0; // (it falls while the voice sounds)
    for (let i = 0; i < many; ++i) { const row = GRIT[259 - i]; if (!row) continue; const [a, b, z] = row, q = (b + run * z) % 1, px = x - 6 + open / 2 + a * open * (0.4 + q * 0.5), py = y + 64 + q * 26, r = Math.min(size * z, 1.4 + open * 0.2); g.moveTo(px + r, py); g.arc(px, py, r, 0, TAU); }
    g.fill();
  }
  E.box(g, x - 6 + open, y + 60, 22, 4.4, WHITE, 1.2); E.disc(g, x + 18 + open, y + 62.2, 3.2, INK, 0); E.path(g, `M${x - 17} ${y + 86}Q${x - 15} ${y + 95} ${x - 8} ${y + 95}H${x + 8}Q${x + 15} ${y + 95} ${x + 17} ${y + 86}`, null, 1.7);
  words(g, (D.COLORS[clamp(Math.round(st.color), 0, 4)] ?? '').toLowerCase(), x, y + 107, 13);
  const goPos = 11 * Math.sqrt(st.noise / 100); if (Math.abs(goPos - open) > 0.8) ghost(() => dashed(g, () => g.rect(x - 6 + goPos, y + 60, 22, 4.4)));
  hit(x - 24, y - 6, x + 32, y + 114, (px0, py0) => {
    const a = api().st().voices[k]; if (!a) return null;
    const n0 = a.noise, c0 = a.color, id = 'v' + (k + 1); let way = '';
    return {
      cur: 'move',
      say: () => NAME(k) + ', noise ' + read(id + '.noise') + ', ' + (D.COLORS[clamp(Math.round(a.color), 0, 4)] ?? '').toLowerCase() + '. Up for more, across for finer grit' + wait(),
      tap: () => set(id + '.color', (Math.round(a.color) + 1) % 5),
      move: (px, py) => { way = way || (Math.abs(px - px0) > Math.abs(py - py0) ? 'x' : 'y'); if (way === 'y') set(id + '.noise', clamp(n0 + (py0 - py) * 0.9, 0, 100)); else set(id + '.color', clamp(Math.round(c0 + (px - px0) / 14), 0, 4)); },
    };
  });
}
/** @param {CanvasRenderingContext2D} g @param {DroneMachineLayout} L @param {DroneLabPlainState} s @param {DroneLiveSnapshot | null} _live @param {DroneLabState} st */
function board(g, L, s, _live, st) {
  const firstBoard = L.board[0]; if (!firstBoard) return;
  const [, by] = firstBoard;
  /** @type {NonNullable<S88DroneMachineState['board']>} */
  const boardItems = L.board.map(([x, y]) => ({
    on: [x + 42, y + 46],
    solo: [x + 80, y + 46],
    grit: [x + 122, y + 4],
    pan: [x + 189, y + 56],
    fine: [x + 189, y + 86],
  }));
  m.board = boardItems;
  L.board.forEach(([x, y], i) => {
    if (y === by) { words(g, 'on', x + 42, y - 14, 14); words(g, 'solo', x + 80, y - 14, 14); words(g, 'grit', x + 122, y - 14, 14); words(g, 'left, right', x + 189, y - 14, 14); }
    const prev = i ? L.board[i - 1] : undefined;
    if ((prev && prev[0] === x) || (i > 1 && y !== by)) E.line(g, [[x + 4, y - 9], [x + 224, y - 9]], 0.8);
  });
  st.voices.forEach((v, k) => {
    const B = boardItems[k], now = s.voices[k], pos = L.board[k];
    if (!B || !now || !pos) return;
    const id = 'v' + (k + 1), [x, y] = pos; E.disc(g, x + 13, y + 46, 11, WHITE, 1.4); words(g, String(k + 1), x + 13, y + 47, 14, 'center', '');
    /** @type {readonly ['mute' | 'solo', [number, number], boolean][]} */
    const switches = [['mute', B.on, !v.mute], ['solo', B.solo, !!v.solo]];
    for (const [key, p, on] of switches) {
      bat(g, p[0], p[1], key + k, on);
      hit(p[0] - 20, y - 2, p[0] + 20, y + 94, (_x0, y0) => ({
        cur: 'pointer',
        say: () => (key === 'mute' ? NAME(k) + (v.mute ? ' is off' : ' is on') : NAME(k) + (v.solo ? ' alone' : ' with the others')),
        tap: () => { v[key] = v[key] ? 0 : 1; api().push(); },
        move: (_, py) => { const up = py < y0, to = (key === 'mute') !== up ? 1 : 0; if (Math.abs(py - y0) > 9 && !!v[key] !== !!to) { v[key] = to; api().push(); } },
      }));
    }
    hopper(g, B.grit[0], B.grit[1], k, now, v);
    // the lever: where the voice is from left to right, in orbit too, and taking it puts the voice there
    {
      const [px, py] = B.pan, wh = m.wheels[k], at = now.orbit && wh && wh.at ? clamp((wh.at[0] - L.room[0]) / m.R, -1, 1) * 100 : slowly('pan' + k, now.pan);
      const A = (/** @type {number} */ q) => q / 100 * 0.95;
      /** @param {number} q @param {number} r @returns {[number, number]} */
      const tip = (q, r) => [px + r * Math.sin(A(q)), py - r * Math.cos(A(q))];
      g.beginPath(); g.arc(px, py, 43, -Math.PI / 2 - A(100), -Math.PI / 2 + A(100)); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
      for (let q = -100; q <= 100; q += 25) E.line(g, [tip(q, 43), tip(q, q % 100 ? 39 : 36)], q ? 0.9 : 1.8);
      const a = tip(at, 8), b = tip(at, 37); E.line(g, [a, b], 6); E.line(g, [a, b], 3, WHITE); E.disc(g, px, py, 8.5, WHITE, 1.5); E.disc(g, px, py, 3, INK, 0); E.ball(g, b[0], b[1], 7.5);
      if (!v.orbit && Math.abs(v.pan - at) > 3) { const q = tip(v.pan, 37); ghost(() => dashed(g, () => g.arc(q[0], q[1], 7.5, 0, TAU))); }
      hit(px - 34, py - 56, px + 36, py + 9, x0 => ({ cur: 'ew-resize', say: () => NAME(k) + (v.orbit ? ' goes round. Move the lever and it stands still' : ', ' + read(id + '.pan') + '. Tap for the middle') + wait(), tap: () => { v.orbit = 0; set(id + '.pan', 0); }, move: qx => { v.orbit = 0; set(id + '.pan', clamp(at + (qx - x0) * 2.4, -100, 100)); } }));
    }
    // the milled wheel, seen on its edge
    {
      const [px, py] = B.fine, w = 27, at = slowly('cents' + k, now.fine), turn = at * 0.05;
      E.box(g, px - w + 3, py - 5, 2 * w, 16, INK, 0); E.box(g, px - w, py - 8, 2 * w, 16, WHITE, 1.5);
      g.beginPath(); for (let i = 0; i < 26; ++i) { const a = ((i / 26 * Math.PI + turn) % Math.PI + Math.PI) % Math.PI, qx = px - w * Math.cos(a); g.moveTo(qx, py - 7.5); g.lineTo(qx, py + 7.5); } g.lineWidth = 1; g.strokeStyle = INK; g.stroke();
      E.path(g, `M${px - 4} ${py - 14}H${px + 4}L${px} ${py - 9}Z`, INK, 0); words(g, (v.fine > 0 ? '+' : v.fine < 0 ? '−' : '') + +Math.abs(v.fine).toFixed(1) + ' ct', px, py + 20, 13);
      hit(px - 32, py - 10, px + 34, py + 27, x0 => { const c = v.fine; return { cur: 'ew-resize', say: () => NAME(k) + ', ' + read(id + '.fine') + ' from its pitch. Tap for none' + wait(), tap: () => set(id + '.fine', 0), move: qx => set(id + '.fine', clamp(c + (qx - x0) * 0.25, -50, 50)) }; });
    }
  });
}

// ---------------------------------------------------------------- the end of the tube, and the dashpot
/** @param {CanvasRenderingContext2D} g @param {DroneMachineLayout} _L @param {DroneLabPlainState} s @param {DroneLiveSnapshot | null} _live @param {DroneLabState} st */
function ending(g, _L, s, _live, st) {
  if (!m.end) return;
  const { gauge, valve, horn, y, way } = m.end, R = E.R;
  {
    const cy = y - 35, r = 20, at = slowly('drive', s.drive), a = (/** @type {number} */ q) => -Math.PI / 2 + (q / 100 - 0.5) * 4.1;
    E.box(g, gauge - 4, y - R - 7, 8, 9); E.shade(g, gauge, cy, r, 4); E.disc(g, gauge, cy, r, WHITE, 1.8); E.rings(g, gauge, cy, r - 4, r, 1.5, 0.05, 0.8); E.disc(g, gauge, cy, r - 4, WHITE, 1);
    for (let q = 0; q <= 100; q += 12.5) E.line(g, [[gauge + 15 * Math.cos(a(q)), cy + 15 * Math.sin(a(q))], [gauge + 12 * Math.cos(a(q)), cy + 12 * Math.sin(a(q))]], q > 70 ? 1.8 : 0.9);
    const n = a(at); E.line(g, [[gauge - 4 * Math.cos(n), cy - 4 * Math.sin(n)], [gauge + 13 * Math.cos(n), cy + 13 * Math.sin(n)]], 1.8); E.disc(g, gauge, cy, 2.4, INK, 0);
    if (Math.abs(st.drive - at) > 1.5) ghost(() => dashed(g, () => { g.moveTo(gauge, cy); g.lineTo(gauge + 13 * Math.cos(a(st.drive)), cy + 13 * Math.sin(a(st.drive))); }));
    words(g, 'drive', gauge, y + 26, 15); m.gauge = [gauge, cy]; hit(gauge - 26, cy - 24, gauge + 26, y + 34, pulled('drive', 0.8, () => 'Drive, ' + read('drive') + ', on all of it together. Up for more' + wait()));
  }
  {
    const at = slowly('loud', s.level), A = (/** @type {number} */ q) => (q / 100 - 0.5) * 1.9;
    /** @param {number} q @param {number} r @returns {[number, number]} */
    const tip = (q, r) => [valve + r * Math.sin(A(q)), y - r * Math.cos(A(q))];
    g.beginPath(); g.arc(valve, y, 45, -Math.PI / 2 + A(0), -Math.PI / 2 + A(100)); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    for (let q = 0; q <= 100; q += 12.5) E.line(g, [tip(q, 45), tip(q, 41)], 0.9);
    E.path(g, `M${valve - 19} ${y - R - 3}L${valve + 19} ${y + R + 3}V${y - R - 3}L${valve - 19} ${y + R + 3}Z`, WHITE, 1.6);
    const a = tip(at, 0), b = tip(at, 37); E.line(g, [a, b], 6.4); E.line(g, [a, b], 3.4, WHITE); E.disc(g, valve, y, 8, WHITE, 1.6); E.rings(g, valve, y, 4, 8, 1.5, 0.05, 0.8); E.ball(g, b[0], b[1], 7.5); m.valve = b;
    if (Math.abs(st.level - at) > 1.5) { const q = tip(st.level, 37); ghost(() => dashed(g, () => g.arc(q[0], q[1], 7.5, 0, TAU))); }
    words(g, 'level', valve, y + 26, 15); hit(valve - 40, y - 52, valve + 40, y + 34, pulled('level', 0.9, () => 'Level, ' + read('level') + wait(), true));
  }
  {
    const X = (/** @type {number} */ q) => horn + way * q;
    const d = `M${X(0)} ${y - R}C${X(30)} ${y - R - 1} ${X(46)} ${y - 18} ${X(56)} ${y - 38}`, e = `M${X(0)} ${y + R}C${X(30)} ${y + R + 1} ${X(46)} ${y + 18} ${X(56)} ${y + 38}`;
    const p = new Path2D(`${d}L${X(56)} ${y + 38}C${X(46)} ${y + 18} ${X(30)} ${y + R + 1} ${X(0)} ${y + R}Z`); E.path(g, p, WHITE, 0);
    /** @type {readonly [number, number][]} */ const lines = [[0.95, 2], [0.82, 1.5], [0.68, 1.1], [0.52, 0.7]];
    clipped(g, p, () => { for (const [q, w] of lines) { g.beginPath(); g.moveTo(X(0), y + R * q); g.bezierCurveTo(X(30), y + (R + 1) * q, X(46), y + 18 * q, X(56), y + 38 * q); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } });
    E.path(g, d, null, 1.5); E.path(g, e, null, 2.4); g.beginPath(); g.ellipse(X(56), y, 8.5, 38, 0, 0, TAU); g.fillStyle = WHITE; g.fill(); g.lineWidth = 1.7; g.stroke(); g.save(); g.clip(); E.rule(g, X(56) - 9, y - 38, 18, 76, 2.4, 1.2, 0); g.restore(); E.joint(g, horn, y);
    const out = m.loud; for (let i = 1; i < 5; ++i) { const w = out * 1.9 * (1 - i * 0.18); if (w < 0.12) continue; g.beginPath(); g.ellipse(X(52 + i * 11), y, 7, 26 + i * 4, 0, way > 0 ? -1.1 : Math.PI - 1.1, way > 0 ? 1.1 : Math.PI + 1.1); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); }
  }
}
const GLIDE = { of: (/** @type {number} */ t) => 100 * Math.pow(t / 240, 1 / 2.75), to: (/** @type {number} */ v) => +(240 * Math.pow(v / 100, 2.75)).toFixed(1) };
/** @param {CanvasRenderingContext2D} g @param {DroneMachineLayout} L @param {DroneLabPlainState} s @param {DroneLiveSnapshot | null} _live @param {DroneLabState} st */
function dashpot(g, L, s, _live, st) {
  const [x, y, h] = L.dash, at = (/** @type {number} */ q) => y + 34 + q / 100 * (h - 62), py = at(slowly('glide', GLIDE.of(s.glide))), low = y + h;
  E.line(g, [[x, y], [x, py]], 4.6); E.line(g, [[x, y], [x, py]], 2, WHITE);
  E.path(g, `M${x - 13} ${y + 26}V${low}H${x + 13}V${y + 26}`, WHITE, 1.8);
  g.save(); g.beginPath(); g.rect(x - 12, py + 7, 24, low - py - 8); g.clip(); E.rule(g, x - 13, py, 26, low - py, 3.2, 0.8, 0); g.restore();
  /** @type {readonly [number, number][]} */ const ribs = [[10.8, 1.8], [8.4, 0.9]];
  for (const [q, w] of ribs) E.line(g, [[x + q, y + 27], [x + q, low]], w);
  E.box(g, x - 11.5, py, 23, 8, INK, 1); E.line(g, [[x, y], [x, py]], 4.6); E.line(g, [[x - 0.4, y], [x - 0.4, py]], 1.8, WHITE); E.box(g, x - 15, y + 23, 30, 5); E.line(g, [[x - 9, y], [x + 9, y]], 3.4);
  m.dash = [x, py]; const want = at(GLIDE.of(st.glide)); if (Math.abs(want - py) > 2) ghost(() => dashed(g, () => g.rect(x - 11.5, want, 23, 8))); words(g, 'glide', x, low + 13, 14);
  hit(x - 17, y - 6, x + 17, low + 22, (_, y0) => { const c = GLIDE.of(st.glide); return { cur: 'ns-resize', say: () => 'Glide: a new note is reached ' + (st.glide < 0.05 ? 'at once' : 'in ' + D.span(st.glide).toLowerCase()) + '. Push the piston down for slower', move: (__, qy) => { api().st().glide = GLIDE.to(clamp(c + (qy - y0) / (h - 62) * 100, 0, 100)); api().push(); } }; });
}

// ---------------------------------------------------------------- the notebook
const TIME = { of: (/** @type {number} */ t) => 100 * Math.pow((t - 1) / (D.LONGEST - 1), 0.25), to: (/** @type {number} */ v) => { const t = 1 + (D.LONGEST - 1) * Math.pow(v / 100, 4); return t < 10 ? Math.round(t * 10) / 10 : Math.round(t); } };
const told = () => { if (!api().now()) api().tell('It sets off when the drone plays.'); };
/** @param {DroneLabStopKey} k */
const keep = k => api().run?.('store', { value: k });
/** @param {DroneLabStopKey} k */
const go = k => { if (api().run?.('go', { value: k })) told(); };
/** @param {DroneLabStopKey} k */
const page = k => ({
  say: () => { const s = api().st(); return 'Page ' + k + (s.stops[k] ? (s.travel && s.travel.to === k ? ': where it is, or is going' : ': tap to go to this sound in ' + D.span(s.secs).toLowerCase()) : ', empty: tap to keep the sound as it is now'); },
  tap: () => { if (api().st().stops[k]) go(k); else keep(k); },
});
/** @type {readonly ('hold' | 'back' | 'stay')[]} */
const WORD_KEYS = ['hold', 'back', 'stay'];
const WORDS = { hold: () => { api().run?.('hold'); }, back: () => { api().run?.('back'); }, stay: () => { api().run?.('stay'); } };
const MEANS = { hold: 'Hold the move where it is, or let it go on', back: 'Go back to where the move began', stay: 'Stop here, and keep the sound as it is now' };
/** a kept sound as its four wheels in mesh, drawn small
 * @param {CanvasRenderingContext2D} g @param {DroneLabPlainState} o @param {number} x @param {number} y @param {number} w @param {number} h */
function sketch(g, o, x, y, w, h) {
  const R = o.voices.map(v => SIZE(Math.log2(D.ratio(o, v)[1]) + v.fine / 1200)), P = train(R, o.arrange, [0, 0, 0, 0]);
  const lo0 = Math.min(...P.map((p, i) => p[0] - (R[i] ?? 0))), lo1 = Math.min(...P.map((p, i) => p[1] - (R[i] ?? 0)));
  const hi0 = Math.max(...P.map((p, i) => p[0] + (R[i] ?? 0))), hi1 = Math.max(...P.map((p, i) => p[1] + (R[i] ?? 0)));
  const z = Math.min(w / (hi0 - lo0), h / (hi1 - lo1));
  P.forEach((p, i) => {
    const v = o.voices[i]; if (!v) return;
    const cx = x + (p[0] - (lo0 + hi0) / 2) * z, cy = y + (p[1] - (lo1 + hi1) / 2) * z, r = (R[i] ?? 0) * z, on = D.heard(o, v);
    E.disc(g, cx, cy, r, WHITE, 0); if (!on) g.setLineDash([2, 2]); E.disc(g, cx, cy, r - 0.6, null, 1.1); g.setLineDash([]);
    if (on) { g.save(); g.beginPath(); g.arc(cx, cy, r - 1, 0, TAU); g.clip(); E.rule(g, cx - r, cy - r, 2 * r, 2 * r, 2.6, 0.6 + 0.6 * v.level / 100, -Math.PI / 4 + i * 0.5); g.restore(); }
    E.disc(g, cx, cy, r * 0.32, WHITE, 0.9);
  });
}
/** @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} [a] */
function pencil(g, x, y, a = 0) { g.save(); g.translate(x, y); g.rotate(a); E.path(g, 'M0 0L13 -4.6H78V4.6H13Z', WHITE, 1.3); E.path(g, 'M0 0L5 -1.8V1.8Z', INK, 0); E.path(g, 'M13 1.4H78V4.6H13Z', INK, 0); E.line(g, [[13, -1.2], [78, -1.2]], 0.8); E.box(g, 72, -4.6, 6, 9.2, INK, 1); g.restore(); }
/** @param {CanvasRenderingContext2D} g @param {DroneMachineLayout} L @param {DroneLabPlainState} _s @param {DroneLiveSnapshot | null} live @param {DroneLabState} st */
function notebook(g, L, _s, live, st) {
  const [x, y, z] = L.book, w = 68 * z, h = 104 * z, X = (/** @type {number} */ i) => x + i * w + (i > 1 ? 10 : 0), x9 = X(3) + w, x_ = api().progress(), t = st.travel, on = !!t && x_ < 1;
  E.box(g, x + 4, y + 6, x9 - x, h, INK, 0); E.box(g, x, y, x9 - x, h, WHITE, 1.7); for (const q of [2.4, 4.8]) E.line(g, [[x9 + q * 0.4, y + q], [x9 + q * 0.4, y + h]], 0.8);
  m.pages = D.STOPS.map((k, i) => {
    const px = X(i), o = st.stops[k], held = !!(m.drag && m.drag.pen && m.drag.over === k), here = !!t && t.to === k;
    if (i % 2) E.line(g, [[px, y + 8], [px, y + h - 8]], 0.6);
    g.beginPath(); for (let q = 1; q < 8; ++q) { g.moveTo(px + 7, y + 12 + q * h * 0.112); g.lineTo(px + w - 7, y + 12 + q * h * 0.112); } g.strokeStyle = INK; g.lineWidth = o ? 0.22 : 0.45; g.stroke();
    if (o) { sketch(g, o, px + w / 2, y + h * 0.52, w - 14, h * 0.56); words(g, (D.NOTES[o.root] ?? 'C') + o.oct, px + w / 2, y + h - 11, 12 * Math.sqrt(z)); }
    words(g, k, px + 13, y + 13, 15 * Math.sqrt(z), 'center', here ? '' : 'italic ');
    if (here) E.path(g, `M${px + w - 19} ${y - 5}V${y + 25}L${px + w - 14} ${y + 19}L${px + w - 9} ${y + 25}V${y - 5}Z`, INK, 0);
    if (held) ghost(() => dashed(g, () => g.rect(px + 4, y + 4, w - 8, h - 8)));
    hit(px, y, px + w, y + h, () => ({ cur: 'pointer', ...page(k) }));
    return [px + w / 2, y + h / 2];
  });
  for (let q = 0; q < 9; ++q) { const cy = y + h * (0.06 + q * 0.11); g.beginPath(); g.ellipse(X(2) - 5, cy, 8.5, 2.6, 0, 0, TAU); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); }
  // the pencil, on the desk or in the hand
  const py = y + h + 22; m.pencil = [x + 40, py];
  if (m.drag && m.drag.pen) { const penPos = m.drag.pen; ghost(() => pencil(g, penPos[0], penPos[1], -0.7)); } else pencil(g, x + 2, py);
  hit(x - 4, py - 13, x + 86, py + 13, () => ({
    cur: 'grab',
    say: () => 'The pencil. Drag it onto a page to keep the sound there as it is now',
    move: (a, b) => { if (!m.drag) return; m.drag.pen = [a, b]; const i = D.STOPS.findIndex((_, q) => a > X(q) && a < X(q) + w && b > y && b < y + h); m.drag.over = i < 0 ? null : (D.STOPS[i] ?? null); },
    drop: () => { if (m.drag && m.drag.over) keep(m.drag.over); },
  }));
  // how far a move has come, and what can be done about it
  m.ways = {};
  if (on && t) {
    const a = x + 112, b = x9 - 18, at = mix(a, b, x_);
    E.line(g, [[a, py], [b, py]], 1.2); E.line(g, [[a, py], [at, py]], 3.6); E.line(g, [[a, py - 6], [a, py + 6]], 1.4); E.disc(g, at, py, 6.5, t.hold ? INK : WHITE, 1.6);
    words(g, t.to || 'back', b + 13, py, 15, 'center', ''); words(g, D.span(Math.max(1, Math.round(t.secs * (1 - x_)))).toLowerCase() + ' left', x + 40, py + 25, 13);
    WORD_KEYS.forEach((k, i) => {
      const cx = x + 130 + i * 58;
      if (m.ways) m.ways[k] = [cx, py + 25];
      words(g, k === 'hold' && t.hold ? 'go on' : k, cx, py + 25, 16);
      E.line(g, [[cx - 17, py + 35], [cx + 17, py + 35]], 0.9);
      hit(cx - 28, py + 13, cx + 28, py + 40, () => ({ cur: 'pointer', say: () => MEANS[k], tap: WORDS[k] }));
    });
  }
  // the glass: how long a move takes
  {
    const [gx, gy, q] = L.glass, r = 17 * q, hh = 47 * q, cy = gy + hh + 6, c = quick('secs', TIME.of(st.secs)), neck = 2.2;
    const F = [-1, 1].map(k => new Path2D(`M${gx - r} ${cy + k * hh}C${gx - r} ${cy + k * hh * 0.42} ${gx - neck} ${cy + k * hh * 0.3} ${gx - neck} ${cy}H${gx + neck}C${gx + neck} ${cy + k * hh * 0.3} ${gx + r} ${cy + k * hh * 0.42} ${gx + r} ${cy + k * hh}Z`));
    const full = mix(0.25, 0.86, c / 100), left = on ? 1 - x_ : 1;
    for (const p of F) E.path(g, p, WHITE, 1.5);
    /** @param {Path2D} p @param {number} y0 @param {number} y1 */
    const sand = (p, y0, y1) => clipped(g, p, () => { g.beginPath(); g.rect(gx - r, y0, 2 * r, Math.max(0, y1 - y0)); g.clip(); E.rule(g, gx - r, y0, 2 * r, y1 - y0 + 1, 2, 1.15, -Math.PI / 4); E.line(g, [[gx - r, y0], [gx + r, y0]], 1.6); });
    if (left > 0.01 && F[0]) sand(F[0], cy - hh * full * Math.sqrt(left), cy);
    if (left < 0.995 && F[1]) { sand(F[1], cy + hh - hh * full * 0.62 * (1 - left), cy + hh); if (live && !(t && t.hold)) { g.setLineDash([1.5, 2]); g.lineDashOffset = -m.turned * 14; E.line(g, [[gx, cy], [gx, cy + hh - 3]], 1.3); g.setLineDash([]); g.lineDashOffset = 0; } }
    for (const p of F) clipped(g, p, () => E.line(g, [[gx + r - 2.6, cy - hh], [gx + r - 2.6, cy + hh]], 1.6));
    for (const k of [-1, 1]) { E.box(g, gx - r - 6, cy + k * (hh + 3) - 3, 2 * r + 12, 6, WHITE, 1.5); E.line(g, [[gx - r - 5, cy + k * (hh + 3) + 1.6], [gx + r + 5, cy + k * (hh + 3) + 1.6]], 1.5); }
    for (const k of [-1, 1]) E.line(g, [[gx + k * (r + 3), cy - hh], [gx + k * (r + 3), cy + hh]], 1.6);
    words(g, D.span(st.secs).toLowerCase(), gx, cy + hh + 19, 14); m.glass = [gx, cy];
    hit(gx - r - 10, gy - 6, gx + r + 10, cy + hh + 28, (_, y0) => { const c0 = TIME.of(api().st().secs); return { cur: 'ns-resize', say: () => 'The glass: a move from page to page takes ' + D.span(api().st().secs).toLowerCase() + '. Up for more sand', move: (__, qy) => { api().st().secs = TIME.to(clamp(c0 + (y0 - qy) * 0.8, 0, 100)); api().push(); } }; });
  }
}
/** @type {DroneDeskInstance['draw']} */
const draw = (g, L, s, live, st) => { board(g, L, s, live, st); ending(g, L, s, live, st); dashpot(g, L, s, live, st); notebook(g, L, s, live, st); };
/** a slider or a button for each, for the keyboard @type {DroneDeskInstance['keys']} */
function keys(add, ctl) {
  const st = () => api().st();
  ctl('drive', 'Drive', () => m.gauge);
  ctl('level', 'Level', () => m.valve);
  add('Glide', () => m.dash, () => ({ lo: 0, hi: 100, get: () => GLIDE.of(st().glide), set: v => { st().glide = GLIDE.to(v); api().push(); }, text: () => D.span(st().glide) }));
  for (let k = 0; k < 4; ++k) {
    const id = 'v' + (k + 1);
    /** @param {'on' | 'solo' | 'pan' | 'fine'} q */
    const at = q => () => m.board?.[k]?.[q];
    /** @type {readonly ['mute' | 'solo', string, 'on' | 'solo'][]} */
    const btns = [['mute', 'on', 'on'], ['solo', 'solo', 'solo']];
    for (const [key, name, q] of btns) {
      add(NAME(k) + ', ' + name, at(q), () => ({
        lo: 0, hi: 1, get: () => 0,
        press: () => { const v = st().voices[k]; if (v) { v[key] = v[key] ? 0 : 1; api().push(); } },
        text: () => { const v = st().voices[k]; return v && (key === 'mute') !== !!v[key] ? 'on' : 'off'; },
      }), 'button');
    }
    ctl(id + '.noise', NAME(k) + ', noise', () => { const b = m.board?.[k]; return b ? [b.grit[0], b.grit[1] + 24] : undefined; });
    ctl(id + '.color', NAME(k) + ', colour of its noise', () => { const b = m.board?.[k]; return b ? [b.grit[0], b.grit[1] + 84] : undefined; });
    ctl(id + '.pan', NAME(k) + ', left to right', at('pan'));
    ctl(id + '.fine', NAME(k) + ', fine tuning', at('fine'));
  }
  D.STOPS.forEach((k, i) => {
    add('Page ' + k, () => m.pages?.[i], () => ({ lo: 0, hi: 1, get: () => 0, press: page(k).tap, text: page(k).say }), 'button');
    add('Keep the sound on page ' + k, () => { const p = m.pages?.[i]; return p ? [p[0], p[1] + 30] : undefined; }, () => ({ lo: 0, hi: 1, get: () => 0, press: () => keep(k), text: () => 'as it is now' }), 'button');
  });
  add('Time a move takes', () => m.glass, () => ({ lo: 0, hi: 100, get: () => TIME.of(st().secs), set: v => { st().secs = TIME.to(v); api().push(); }, text: () => D.span(st().secs) }));
  for (const k of WORD_KEYS) {
    add(one(k), () => m.ways?.[k] || m.pencil, () => ({ lo: 0, hi: 1, get: () => 0, press: WORDS[k], text: () => (st().travel ? MEANS[k] : 'nothing is on its way') }), 'button');
  }
}
return { draw, keys };
};
})(typeof window !== 'undefined' ? window : globalThis);
