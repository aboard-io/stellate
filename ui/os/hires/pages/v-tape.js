(() => {
'use strict';
// THE TAPE STUDIO drawn (the room surface "tape"; its tape and its lesson: os/app/tape.js). Along the top, the machine:
// two reels turning with the speed, and between them the tape running past the heads, close (PLAY in the middle, REC
// upstream of it, dragged along the tape for the echo's delay), its waveform going by. Under it the whole tape laid
// flat on the splicing block: its pieces, the cuts, the loop with its ends joined, the head going along. A click
// cuts it, a drag moves a piece, lifts one off, or picks a loop, as the tool says (CUT, MOVE, LOOP). A second tape
// below it when the step has one, and the two loops' drift. Then the big controls: SPEED, REVERSE, FEEDBACK, WEAR,
// RECORD, those the step is about lit. The lesson's words above, its buttons below (V.roomTop, V.roomButtons).
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U;
const TAPE = /** @type {Colour} */ ('mNl'), WAVE = /** @type {Colour} */ ('mNh'), WAVE_B = /** @type {Colour} */ ('mCh'), LOOP = /** @type {Colour} */ ('mN');
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
/** the speed's place along its bar (0..1): a log scale, so half and double sit either side of 1 */
const spAt = (/** @type {number} */ v) => Math.log(v / A.tape.SPEED_MIN) / Math.log(A.tape.SPEED_MAX / A.tape.SPEED_MIN);
const spOf = (/** @type {number} */ f) => A.tape.SPEED_MIN * Math.pow(A.tape.SPEED_MAX / A.tape.SPEED_MIN, clamp(f, 0, 1));
/** what is being dragged on the tape: a piece (lifted or moved), a loop being picked, a reel, the REC head */
let drag = /** @type {{ kind: string, k: number, i: number, x0: number, y0: number, x: number, y: number, a0: number, turn: number } | null} */ (null);
let spin = 0, spun = 0; // (the reels' angle, and when it was last moved on)

/** a reel: its flange, the tape wound on it (FILL: how full, 0..1), three holes turning @param {string} id @param {number} cx @param {number} cy @param {number} R @param {number} fill @param {boolean} live */
function reel(id, cx, cy, R, fill, live) {
  G.disc(cx, cy, R, 'g3'); G.disc(cx, cy, R - 3, 'g2');
  G.disc(cx, cy, R * (0.3 + 0.62 * fill), TAPE);
  for (let k = 0; k < 3; ++k) { const a = spin + k * Math.PI * 2 / 3; G.disc(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2, R * 0.09, 'g1'); }
  G.disc(cx, cy, R * 0.07, 'g8');
  if (!live) return;
  K.region(cx - R, cy - R, 2 * R, 2 * R, { id, cursor: 'grab', cmd: 'tape.reel', tip: 'Turn the reel by hand. The other way round plays the tape backwards',
    down: (x, y) => { drag = { kind: 'reel', k: 0, i: 0, x0: x, y0: y, x, y, a0: Math.atan2(y - cy, x - cx), turn: 0 }; },
    move: (x, y) => { if (!drag || drag.kind !== 'reel') return; const a = Math.atan2(y - cy, x - cx); let d = a - drag.a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; drag.turn += d; drag.a0 = a;
      if (Math.abs(drag.turn) > 0.6) { C.exec('tape.reel', { dir: drag.turn > 0 ? 1 : -1 }); drag.turn = 0; } },
    up: () => { drag = null; } });
}

/** the tape close, running past the heads: right to left, PLAY in the middle, REC upstream (to its right) at the gap
 * @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} live */
function heads(x, y, w, h, live) {
  const st = A.tape.state(), s = A.tape.strip(0), RATE = A.tape.RATE, window = 1.0, pps = (w / 2) / window, cx = x + Math.round(w / 2), ty = y + 14, th = h - 24, mid = ty + th / 2;
  G.fill(x, ty, w, th, TAPE);
  const [a, b] = s.loop || [0, s.len], L = Math.max(1, b - a), here = s.pos;
  const wrap = (/** @type {number} */ p) => a + (((p - a) % L) + L) % L;
  for (let px = 0; px < w; px += 2) {
    const p = wrap(here + (px - w / 2) / pps * RATE), v = (s.peaks[Math.floor(p / s.len * s.peaks.length)] || 0) * (th / 2 - 3);
    if (v > 0.5) G.fill(x + px, mid - v, 2, v * 2, WAVE);
  }
  // the splices and the loop's join, where they pass (a slant, as the blade cuts)
  for (const c of [...s.cuts, ...(s.loop ? [a] : [])]) for (let k = -3; k <= 3; ++k) { const px = cx + ((c + k * L - here) / RATE) * pps; if (px > x + 4 && px < x + w - 4 && (k === 0 || s.loop)) G.line(px - 4, ty + th, px + 4, ty, c === a && s.loop ? 'amber' : 'rec', 2); }
  // the heads: PLAY in the middle, REC upstream, the tape between them the echo's delay
  const rx = Math.round(cx + st.gap * pps);
  G.fill(cx - 7, ty - 8, 14, th + 16, 'mM'); G.fill(cx - 1, ty, 2, th, 'white'); K.elide('tape.h.play', cx - 30, y + 6, 60, 'PLAY', 'g12', 'small', 'center');
  G.fill(rx - 7, ty - 8, 14, th + 16, drag && drag.kind === 'gap' ? 'amber' : st.fb > 0 ? 'rec' : 'recDk'); // (dim while nothing goes back to it) K.elide('tape.h.rec', rx - 30, y + 6, 60, 'REC', 'rec', 'small', 'center');
  if (st.fb > 0) { const gy = ty + th + 8; G.fill(cx, gy, rx - cx, 2, 'amber'); K.elide('tape.h.gap', cx, gy + 6, rx - cx, (st.gap / Math.max(0.1, st.speed)).toFixed(2) + ' S', 'amber', 'small', 'center'); }
  if (live) K.region(rx - 14, ty - 10, 28, th + 20, { id: 'tape.rechead', cursor: 'ew', cmd: 'tape.gap', kind: 'slider', tip: 'Drag the REC head along the tape. The gap to PLAY is the echo\'s delay',
    get: () => A.tape.state().gap, set: v => C.exec('tape.gap', { value: v }), min: A.tape.GAP_MIN, max: A.tape.GAP_MAX, def: 0.3, step: 0.01,
    down: () => { drag = { kind: 'gap', k: 0, i: 0, x0: 0, y0: 0, x: 0, y: 0, a0: 0, turn: 0 }; },
    move: (qx) => C.exec('tape.gap', { value: clamp((qx - cx) / pps, A.tape.GAP_MIN, A.tape.GAP_MAX) }), up: () => { drag = null; } });
}

/** a tape laid flat, the whole of it: its pieces, cuts, loop and head; a drag or a click on it as the tool says
 * @param {number} k the strip @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} live */
function flat(k, id, x, y, w, h, live) {
  const s = A.tape.strip(k), st = A.tape.state(), tool = k === 1 ? 'loop' : st.tool, fx = (/** @type {number} */ p) => x + p / s.len * w, wave = k ? WAVE_B : WAVE;
  G.fill(x, y, w, h, 'g1');
  const ty = y + 6, th = h - 12, mid = ty + th / 2, lifted = drag && drag.kind === 'piece' && drag.k === k && Math.abs(drag.y - drag.y0) > 24 && tool === 'cut';
  const moving = drag && drag.kind === 'piece' && drag.k === k && tool === 'move' && Math.abs(drag.x - drag.x0) > 4;
  s.pieces.forEach(([p0, p1], i) => {
    const away = (lifted || moving) && drag && drag.i === i, px0 = fx(p0), pw = fx(p1) - px0, dx = away && drag ? drag.x - drag.x0 : 0, dy = away && drag && lifted ? drag.y - drag.y0 : 0;
    if (away) G.fill(px0, ty, pw, th, 'g2'); // (where it came from)
    const bx = px0 + dx, by = ty + dy;
    G.fill(bx, by, pw, th, i % 2 ? TAPE : 'mNl');
    if (s.pieces.length > 1 && i % 2) { G.fill(bx, by, pw, 2, 'mN'); G.fill(bx, by + th - 2, pw, 2, 'mN'); } // (every other piece edged: where one ends and the next begins)
    const n = s.peaks.length;
    for (let q = 0; q < pw; q += 1) { const j = Math.floor((p0 / s.len + q / w) * n), v = (s.peaks[j] || 0) * (th / 2 - 2), o = s.over ? (s.over[j] || 0) * (th / 2 - 2) : 0;
      if (v > 0.5) G.fill(bx + q, by + th / 2 - v, 1, v * 2, wave); if (o > 0.5) G.fill(bx + q, by + th / 2 - o, 1, Math.max(1, o * 0.25), 'mOh'); }
    if (away) G.frame(bx - 1, by - 1, pw + 2, th + 2, 'amber', 2);
  });
  // the cuts: a slant where the blade went
  for (const c of s.cuts) { const cx = fx(c); G.line(cx - 5, ty + th, cx + 5, ty, 'rec', 2); }
  // where it will go: a drop between the pieces
  if (moving && drag) { const to = dropAt(s, x, w, drag); const at = to <= drag.i ? s.pieces[to][0] : s.pieces[to][1]; G.fill(fx(at) - 2, y, 4, h, 'amber'); }
  // the loop: its stretch lit, its ends joined over the top
  const lp = drag && drag.kind === 'loop' && drag.k === k ? [Math.min(drag.x0, drag.x), Math.max(drag.x0, drag.x)] : s.loop ? [fx(s.loop[0]), fx(s.loop[1])] : null;
  if (lp) { G.frame(lp[0], ty - 2, lp[1] - lp[0], th + 4, 'amber', 2); G.fill(lp[0], y, lp[1] - lp[0], 3, 'amber'); // (its ends joined: a band over the top, end to end)
    if (s.loop && !(drag && drag.kind === 'loop')) K.elide(id + '.secs', lp[0], y + h - 4, lp[1] - lp[0], ((s.loop[1] - s.loop[0]) / A.tape.RATE).toFixed(2) + ' S', 'amber', 'small', 'center'); }
  // the head going along
  if (s.on && (k === 0 || s.loop)) G.fill(fx(s.pos) - 1, y, 2, h, 'white');
  if (k === 1 && !s.loop && !(drag && drag.kind === 'loop')) K.elide(id + '.empty', x, mid, w, 'DRAG ALONG THIS TAPE FOR A SECOND LOOP', 'g10', 'ui', 'center');
  if (!live) return;
  const fOf = (/** @type {number} */ qx) => clamp((qx - x) / w, 0, 1), pieceAt = (/** @type {number} */ qx) => Math.max(0, s.pieces.findIndex(([p0, p1]) => qx >= fx(p0) && qx < fx(p1)));
  K.region(x, y, w, h, { id, cursor: tool === 'loop' ? 'ew' : tool === 'move' ? 'grab' : 'finger', cmds: k === 1 ? ['tape.loop'] : ['tape.cut', 'tape.out', 'tape.move', 'tape.loop'],
    tip: tool === 'loop' ? 'Drag along the tape to make a loop of that stretch' : tool === 'move' ? 'Drag a piece along the tape to splice it in elsewhere' : 'Click to cut the tape, drag a piece off to take it out',
    down: (qx, qy) => { drag = { kind: tool === 'loop' ? 'loop' : 'piece', k, i: pieceAt(qx), x0: qx, y0: qy, x: qx, y: qy, a0: 0, turn: 0 }; },
    move: (qx, qy) => { if (drag) { drag.x = qx; drag.y = qy; } },
    up: (qx, qy, d) => {
      const g = drag; drag = null; if (!g) return;
      if (g.kind === 'loop') { if (d && d.moved) C.exec('tape.loop', { strip: k, from: fOf(g.x0), to: fOf(qx) }); else C.exec('tape.loop', { strip: k, from: 0, to: 1 }); return; }
      if (tool === 'move') { if (d && d.moved) C.exec('tape.move', { strip: k, i: g.i, to: dropAt(s, x, w, Object.assign(g, { x: qx })) }); return; }
      if (d && d.moved && Math.abs(qy - g.y0) > 30 && s.pieces.length > 1) { C.exec('tape.out', { strip: k, i: g.i }); return; }
      if (!d || !d.moved) C.exec('tape.cut', { strip: k, at: fOf(qx) });
    } });
}
/** where a piece dragged would go: the place whose middle the drag has passed @param {any} s @param {number} x @param {number} w @param {{ i: number, x: number, x0: number }} g */
function dropAt(s, x, w, g) {
  const p = s.pieces[g.i], centre = x + ((p[0] + p[1]) / 2) / s.len * w + (g.x - g.x0);
  let to = 0; s.pieces.forEach((/** @type {number[]} */ q, /** @type {number} */ j) => { if (j !== g.i && centre > x + ((q[0] + q[1]) / 2) / s.len * w) to = j < g.i ? j + 1 : j; });
  return g.x > g.x0 ? Math.max(to, g.i) : Math.min(to, g.i);
}

/** the two loops' drift: each loop's starts as ticks along the coming seconds, and where they start together
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function drifting(x, y, w, h) {
  const d = A.tape.drift(), st = A.tape.state(), RATE = A.tape.RATE;
  G.fill(x, y, w, h, 'g1');
  if (!A.tape.strip(1).loop) return;
  const secs = clamp(d.meet ? d.meet * 1.15 : 12, 6, 40), pps = w / secs, rh = (h - 4) / 2;
  /** the next start of strip K's loop, in seconds from now @param {number} k */
  const next = k => { const s = A.tape.strip(k), [a, b] = s.loop || [0, s.len], f = (s.pos - a) / Math.max(1, b - a); return (st.rev ? f : 1 - f) * (b - a) / RATE / Math.max(0.01, st.speed); };
  const t0 = [next(0), next(1)], len = [d.la, d.lb];
  for (let k = 0; k < 2; ++k) for (let t = t0[k]; t < secs; t += len[k]) G.fill(x + t * pps, y + 2 + k * rh, 2, rh - 1, k ? WAVE_B : WAVE);
  for (let t = t0[0]; t < secs; t += d.la) { const r = ((t - t0[1]) % d.lb + d.lb) % d.lb; if (r < 0.03 || d.lb - r < 0.03) { G.fill(x + t * pps - 2, y, 5, h, 'amber'); } }
  K.elide('tape.drift', x + 6, y + h / 2, w - 12, 'A ' + d.la.toFixed(2) + ' S · B ' + d.lb.toFixed(2) + ' S' + (d.meet ? ' · TOGETHER EVERY ' + d.meet.toFixed(1) + ' S' : ' · NEVER QUITE TOGETHER'), 'white', 'small', 'right');
}

/** a big bar: a label over it, a value on it, dragged along @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {{ cmd: string, label: string, text: string, at: number, set: (f: number) => void, lit: boolean, marks?: [number, string][], get: () => number, min: number, max: number, def: number, step: number, tip: string }} o */
function bar(id, x, y, w, h, o) {
  K.elide(id + '.l', x, y + 6, w, o.label, o.lit ? 'amber' : 'g10', 'title'); K.elide(id + '.v', x, y + 6, w, o.text, 'white', 'title', 'right');
  const by = y + 16, bh = h - 16;
  G.fill(x, by, w, bh, 'g2'); G.fill(x, by, Math.round(w * clamp(o.at, 0, 1)), bh, o.lit ? 'mOl' : 'g4');
  for (const [f, t] of o.marks || []) { G.fill(x + Math.round(w * f), by, 1, bh, 'g6'); K.elide(id + '.m' + t, x + Math.round(w * f) + 3, by + bh - 7, 40, t, 'g8', 'small'); }
  G.fill(x + Math.round(w * clamp(o.at, 0, 1)) - 3, by - 2, 6, bh + 4, o.lit ? 'amber' : 'paper');
  if (o.lit) G.frame(x - 2, by - 2, w + 4, bh + 4, 'amber', 1);
  const f = (/** @type {number} */ qx) => clamp((qx - x) / w, 0, 1);
  K.region(x, by - 4, w, bh + 8, { id, kind: 'slider', cursor: 'ew', cmd: o.cmd, tip: o.tip, get: o.get, set: v => C.exec(o.cmd, { value: v }), min: o.min, max: o.max, def: o.def, step: o.step,
    down: (qx) => o.set(f(qx)), move: (qx) => o.set(f(qx)) });
}

/** the big controls along the bottom, those the step is about lit @param {string[]} lit @param {number} x @param {number} y @param {number} w @param {number} h */
function controls(lit, x, y, w, h) {
  const st = A.tape.state(), on = (/** @type {string} */ c) => lit.includes(c);
  const cs = K.cols(x, w, [on('speed') ? '5fr' : '3fr', 120, on('feedback') ? '3fr' : '2fr', on('wear') ? '3fr' : '2fr', 120], 16);
  bar('tape.speed', cs[0][0], y, cs[0][1], h, { cmd: 'tape.speed', label: 'SPEED', text: st.speed === 1 ? 'AS RECORDED' : '× ' + st.speed.toFixed(2), at: spAt(st.speed), set: f => C.exec('tape.speed', { value: spOf(f) }), lit: on('speed'),
    marks: [[spAt(0.5), '½'], [spAt(1), '1'], [spAt(2), '2']], get: () => A.tape.state().speed, min: A.tape.SPEED_MIN, max: A.tape.SPEED_MAX, def: 1, step: 0.01, tip: 'Drag left to slow the tape down, right to speed it up' });
  K.elide('tape.rev.l', cs[1][0], y + 6, cs[1][1], 'WAY', on('reverse') ? 'amber' : 'g10', 'title');
  K.button('tape.rev', cs[1][0], y + 16, cs[1][1], h - 16, { cmd: 'tape.reverse', label: st.rev ? 'BACKWARDS' : 'REVERSE', icon: null, font: 'ui', on: st.rev, primary: on('reverse') && !st.rev });
  bar('tape.fb', cs[2][0], y, cs[2][1], h, { cmd: 'tape.feedback', label: 'FEEDBACK', text: Math.round(st.fb * 100) + '%', at: st.fb / A.tape.FB_MAX, set: f => C.exec('tape.feedback', { value: f * A.tape.FB_MAX }), lit: on('feedback'),
    marks: [[1 / A.tape.FB_MAX, '!']], get: () => A.tape.state().fb, min: 0, max: A.tape.FB_MAX, def: 0, step: 0.01, tip: 'How much of the playback goes back to the record head' });
  bar('tape.wear', cs[3][0], y, cs[3][1], h, { cmd: 'tape.wear', label: 'WEAR', text: Math.round(st.wear * 100) + '%', at: st.wear, set: f => C.exec('tape.wear', { value: f }), lit: on('wear'),
    marks: [[0.25, ''], [0.9, '']], get: () => A.tape.state().wear, min: 0, max: 1, def: 0, step: 0.01, tip: 'Saturation, wow and flutter, and hiss: a tired old machine' });
  K.elide('tape.rec.l', cs[4][0], y + 6, cs[4][1], 'OVER IT', on('record') ? 'amber' : 'g10', 'title');
  K.button('tape.record', cs[4][0], y + 16, cs[4][1], h - 16, { cmd: 'tape.record', label: 'RECORD', icon: 'rec', font: 'ui', primary: on('record') });
}

/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function room(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const r = A.roomTape(), st = A.tape.state(), live = U.room.phase !== 'show', fin = !!U.room.finished;
  const t = K.now() / 1000; if (st.playing) spin += (t - (spun || t)) * st.speed * (st.rev ? -1 : 1) * 2.2; spun = t; // (the reels turn with the tape: faster, slower, the other way)
  const ty = V.roomTop(spec, x, y, w);
  const by = V.roomButtons(spec, x, y, w, h, [{ id: 'tape.playBtn', cmd: 'tape.play', label: st.playing ? 'STOP' : 'PLAY', icon: st.playing ? 'stop' : 'play' }]);
  const two = A.tape.strip(1).on, top = ty + 6, ctlH = 52, ctlY = by - 16 - ctlH, rowY = ctlY - 34, end = rowY - 8; // (rowY: the tools and the line saying what next)
  const free = end - top, machineH = two ? clamp(free - 3 * 36 - 18, 40, 80) : clamp(Math.round(free * 0.5), 60, 112), R = Math.round(machineH / 2) - 2;
  // the machine: a reel each side, the tape past the heads between them
  const s = A.tape.strip(0), f = clamp(s.pos / Math.max(1, s.len), 0, 1);
  reel('tape.reelL', x + 20 + R, top + machineH / 2, R, f, live);
  reel('tape.reelR', x + w - 20 - R, top + machineH / 2, R, 1 - f, live);
  heads(x + 28 + 2 * R, top, w - 56 - 4 * R, machineH, live);
  // the whole tape, flat, the width of the room; a second tape under it, with the two loops' drift
  const tools = r.controls.includes('tools') || ['cut', 'move', 'loop'].includes(st.tool), lw = two ? 64 : 0;
  const fy = top + machineH + 8, fh = two ? Math.max(34, Math.round((end - fy - 12) * 0.36)) : end - fy;
  if (two) K.elide('tape.a.l', x + 20, fy + fh / 2, lw - 6, 'A', 'mNh', 'big');
  flat(0, 'tape.strip', x + 20 + lw, fy, w - 40 - lw, Math.max(36, fh), live && tools); // (no tool, as a step that only listens or turns a knob: the tape is to look at)
  if (two) {
    const by2 = fy + fh + 6, bh2 = fh;
    K.elide('tape.b.l', x + 20, by2 + bh2 / 2, lw - 6, 'B', 'mCh', 'big');
    flat(1, 'tape.stripB', x + 20 + lw, by2, w - 40 - lw, bh2, live);
    drifting(x + 20 + lw, by2 + bh2 + 4, w - 40 - lw, end - (by2 + bh2 + 4));
  }
  // the tools for the tape, and what to do next, in a line; then the controls
  let hx = x + 20;
  if (tools) { [['cut', 'CUT'], ['move', 'MOVE'], ['loop', 'LOOP']].forEach(([k, label]) => { K.button('tape.tool.' + k, hx, rowY + 2, 92, 24, { cmd: 'tape.tool', args: { tool: k }, label, icon: null, font: 'ui', on: st.tool === k }); hx += 98; });
    K.button('tape.fresh', hx, rowY + 2, 92, 24, { cmd: 'tape.fresh', label: 'NEW TAPE', icon: null, font: 'small' }); hx += 104; }
  if (live && !fin && r.hint) K.elide('tape.hint', hx, rowY + 14, x + w - 20 - hx, r.hint, r.ok ? 'plus' : 'amber', 'title', 'center');
  controls(r.controls, x + 20, ctlY, w - 40, ctlH);
}
V.roomViews.tape = room;
/** @type {any} */ (V).tapeFlat = flat; /** @type {any} */ (V).tapeHeads = heads; // (LO-RES draws the same tape: lo-tape.js)
})();
