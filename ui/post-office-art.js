// The picture of the post office (docs/POST-OFFICE.md): cut paper, as on the posters that asked people to post early. Flat
// shapes with no lines round them, each casting a little shadow on the one below. A letter's place on the wall is when it is
// heard: Len is the time now, and walks along the holes. The page (ui/post-office.js) hands in one scene a frame:
//   const art = S88PostOfficeArt.make(canvas, { still })     still: nothing moves but what the sound moves
//   art.size(w, h, scale); art.draw(scene, seconds)
//   art.at(x, y) -> { id: 'hole'|'letter'|'snail'|'len'|'bell', row, col, letter }     what is under a finger
//   art.where(id, row, col) -> { x, y, w, h }                    where a thing is, in the canvas's own pixels
// scene: { now, hole, letters: [{ id, due, row, weight, times, eaten, flags }], snail: { row, col, size, out }, ate,
//   frith: { do, since, for }, len: { do, since, for }, shut, weighed: { id, at, weight }, rung, held, focus, sign,
//   counts: what is written over the eight holes, quiet: sixteenths since a note came in (his bus is there at 16) }
(function (root) {
'use strict';
const Ink = root.S88GoodnightInk, { clamp, mix, hash, smooth, blend, spline, tube, TAU } = Ink;
const C = {
  wall: '#8fb0ab', wallDark: '#7a9d99', manila: '#e2bd80', kraft: '#c9985a', deep: '#5a3a26', deeper: '#472c1c',
  red: '#cf3a27', redDark: '#a92b1d', navy: '#1e2d48', blue: '#3c5f8c', cream: '#f8edd3', paper: '#fffaf0',
  air: '#bcd6de', brass: '#dba637', brassDark: '#b07f22', skin: '#f0c79c', skinDark: '#dda878', hair: '#59646e',
  ginger: '#c8692b', sack: '#a7a48f', sackDark: '#87846f', floor: '#5f7f7c', slug: '#c6cf9a', shell: '#ee9c84',
  ink: '#2a2230', lamp: '#87593a', slat: '#a9bab4', slatDark: '#8fa39c',
};
const COLS = 8, ROWS = 4, LEN_TALL = 168;
const wrap = (v, n) => ((v % n) + n) % n;
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** up at once and slowly down: 0 before it starts and after it has gone */
const knock = t => (t < 0 || t > 1 ? 0 : t < 0.15 ? t / 0.15 : 1 - smooth((t - 0.15) / 0.85));

function make(canvas, o = {}) {
  const g = canvas.getContext('2d'), still = !!o.still;
  let W = 0, H = 0, u = 1, scale = 1, w = 0, h = 0, L = null;
  let snail = null, cap = 1, last = null, seconds = 0, was = 0, bus = 0, gone = 0;
  const known = new Map(), taken = [];

  // ------------------------------------------------------------------ paper
  const trace = p => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; ++i) g.lineTo(p[i][0], p[i][1]); g.closePath(); };
  /** a piece of paper. up: how far it stands off what is under it */
  function cut(p, color, up = 1) {
    trace(p);
    if (up) { g.save(); g.shadowColor = 'rgb(38 22 12 / 34%)'; g.shadowBlur = up * 1.6 * u * scale; g.shadowOffsetX = up * 0.7 * u * scale; g.shadowOffsetY = up * 1.1 * u * scale; g.fillStyle = color; g.fill(); g.restore(); }
    else { g.fillStyle = color; g.fill(); }
  }
  const soft = (p, color, up) => cut(spline(p, true, 7), color, up);
  const disc = (x, y, r, color, up = 0, ry = r) => cut(Ink.oval(x, y, r, ry, 0, 26), color, up);
  const limb = (p, a, b, color, up = 1) => cut(tube(p, a, b), color, up);
  const at = (x, y, turn, go, sx = 1, sy = sx) => { g.save(); g.translate(x, y); if (turn) g.rotate(turn); if (sx !== 1 || sy !== 1) g.scale(sx, sy); go(); g.restore(); };
  /** a line of ink, for the few things that are a line: string, a spectacle, the spiral of a shell */
  function stroke(p, width, color) { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; ++i) g.lineTo(p[i][0], p[i][1]); g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color; g.stroke(); }

  // ------------------------------------------------------------------ where things are
  function size(W1, H1, scale1 = 1) {
    W = W1; H = H1; scale = scale1; canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    u = Math.min(W / 390, H / 470); w = W / u; h = H / u;
    const door = w < 520 ? 29 : 74, wallW = Math.min(w - 2 * door - 8, COLS * 96), x0 = (w - wallW) / 2, sign = 27;
    const front = clamp(h * 0.17, 74, 120), counter = h - front, foot = counter - 98, top = sign + 21;
    L = { door, x0, wallW, cw: wallW / COLS, top, foot, rh: (foot - top) / ROWS, counter, front, sign, floor: counter - 30, cx: w / 2 };
    snail = null; known.clear(); taken.length = 0;
  }
  const cell = (row, col) => ({ x: L.x0 + col * L.cw, y: L.top + row * L.rh, w: L.cw, h: L.rh });
  const colOf = (due, hole) => wrap(Math.floor(due / hole + 1e-6), COLS);
  /** where a letter stands in its hole. Two in one hole lean apart */
  function stand(l, hole) {
    const q = cell(l.row, colOf(l.due, hole)), k = hash(l.id, 3);
    return { x: q.x + q.w * (0.5 + (k - 0.5) * 0.12), y: q.y + q.h - 5, turn: (hash(l.id, 5) - 0.5) * 0.16 };
  }
  const paperSize = (weight, flags = 0) => {
    const wide = L.cw > 60, a = wide ? Math.min(L.cw * 0.68, 60) : L.cw * 0.66, b = wide ? Math.min(L.rh * 0.62, 42) : Math.min(L.rh * 0.62, 46);
    const k = flags & 8 ? 1.2 : 0.84 + 0.2 * weight;
    return [a * k, b * k];
  };

  // ------------------------------------------------------------------ a letter, its foot at 0, 0
  function letter(l, a, b, up = 1.4) {
    const rings = l.flags & 8, heavy = !rings && l.weight > 0.66, light = !rings && l.weight < 0.34, turned = l.flags & 1, sawn = l.flags & 2, flat = a > b;
    const color = rings ? C.red : heavy ? C.kraft : light ? C.air : C.paper;
    let p = box(-a / 2, -b, a, b);
    if (sawn) { p = [[-a / 2, -b * 0.62], [a / 2, -b * 0.62], [a / 2, 0]]; for (let i = 0; i <= 8; ++i) p.push([a / 2 - a * i / 8, i & 1 ? -2.6 : 0]); }
    if (l.eaten > 0.04) { // (bitten from the top corner in, a mouthful at a time)
      const n = 1 + Math.floor(l.eaten * 5), top = p[0][1], bite = Math.min(a, b) * 0.17, edge = [];
      for (let i = n; i >= 0; --i) { const x = a / 2 - i * bite * 1.25, y = top + (n - i) * bite * 0.75; edge.push([x - bite * 0.6, y], [x - bite * 0.45, y + bite * 0.9], [x + bite * 0.35, y + bite * 0.95]); }
      p = [p[0], ...edge.filter(q => q[0] > -a / 2 && q[0] < a / 2), [a / 2, top + (n + 1) * bite * 0.75], ...p.slice(2)];
    }
    cut(p, color, up);
    g.save(); trace(p); g.clip();
    const top = sawn ? -b * 0.62 : -b, tall = -top;
    if (turned) { // (its back: the flap)
      cut([[-a / 2, top], [a / 2, top], [0, top + tall * 0.55]], blend(color, C.kraft, 0.35), 0.8);
    } else if (rings) { // (the bell, posted: nothing else on the wall is red, or has a bell on it)
      at(0, top + tall * 0.66, 0, () => brass(Math.min(a, tall) / 38));
    } else if (heavy) {
      g.fillStyle = C.deep; g.fillRect(-0.7, top, 1.4, tall); g.fillRect(-a / 2, top + tall * 0.5 - 0.7, a, 1.4);
      disc(0, top + tall * 0.5, 2.1, C.deep);
    } else {
      if (light) for (let i = 0; i < 12; ++i) { g.fillStyle = i & 1 ? C.red : C.blue; const x = -a / 2 + i * a / 11; g.fillRect(x, top, a / 22, 2.2); g.fillRect(x, -2.2, a / 22, 2.2); }
      g.fillStyle = blend(color, C.navy, 0.62); // (the address: a sound, as it is drawn)
      const y = top + tall * (flat ? 0.64 : 0.62), n = flat ? 9 : 7, d = a * 0.68 / n;
      for (let i = 0; i < n; ++i) { const v = Math.max(2, tall * 0.44 * Math.exp(-i * 0.3) * (0.55 + 0.45 * hash(l.id, i + 9))); g.fillRect(-a * 0.36 + i * d, y - v / 2, d * 0.52, v); }
    }
    if (!turned && !rings) { const s = Math.min(a, b) * 0.27; g.fillStyle = heavy ? C.cream : C.red; g.fillRect(a / 2 - s - 3, top + 3.5, s, s * 1.2); }
    // (one ring for each time it has been out)
    g.lineWidth = 1.1; g.strokeStyle = 'rgb(30 45 72 / 78%)';
    for (let i = 0; i < Math.min(5, l.times); ++i) { const r = Math.min(a, b) * 0.17; g.beginPath(); g.arc(a * (0.2 - 0.17 * i) + (hash(l.id, i) - 0.5) * 3, top + tall * (0.24 + 0.12 * hash(i, l.id)), r, 0, TAU); g.stroke(); }
    g.restore();
  }

  /** a counter bell, its foot at 0, 0 */
  const brass = k => at(0, 0, 0, () => {
    cut(Array.from({ length: 15 }, (_, i) => { const a = Math.PI + Math.PI * i / 14; return [Math.cos(a) * 12, -2 + Math.sin(a) * 13]; }), C.brass, 0.8);
    cut(box(-14, -2, 28, 3.4), C.navy, 0); disc(0, -17, 2.8, C.cream);
  }, k);
  /** what a bell gives off, k from 1 to nothing */
  function rays(k, r0) {
    for (const s of [-1, 1]) for (let i = 0; i < 3; ++i) { const a = -Math.PI / 2 + s * (0.5 + i * 0.42), r = r0 + (1 - k) * 9; stroke([[Math.cos(a) * r, -10 + Math.sin(a) * r], [Math.cos(a) * (r + 7), -10 + Math.sin(a) * (r + 7)]], 2.6 * k, C.cream); }
  }

  // ------------------------------------------------------------------ the room
  function room(s) {
    g.fillStyle = C.wall; g.fillRect(0, 0, w, h);
    const { door, x0, wallW, top, foot, sign, floor } = L, base = floor - 22;
    g.fillStyle = C.floor; g.fillRect(0, base, w, h - base);
    for (const x of [x0 - door, x0 + wallW]) cut(box(x, top - 2, door, base - top + 2), C.ink, 0);
    const out = x0 + wallW, leaf = door * 0.3; // (the two doors stand open: in on the left, out on the right)
    cut([[x0 - door, top - 2], [x0 - door + leaf, top + 9], [x0 - door + leaf, base + 6], [x0 - door, base]], C.red, 1.4);
    cut([[out + door, top - 2], [out + door - leaf, top + 9], [out + door - leaf, base + 6], [out + door, base]], C.red, 1.4);
    disc(x0 - door + leaf - 2.6, (top + base) / 2, 1.8, C.brass); disc(out + door - leaf + 2.6, (top + base) / 2, 1.8, C.brass);
    // the wall of holes
    cut(box(x0 - 3, top - 18, wallW + 6, foot - top + 23), C.manila, 2.4);
    const here = s.shut ? -1 : Math.floor(wrap(s.now / s.hole, COLS));
    for (let r = 0; r < ROWS; ++r) for (let c = 0; c < COLS; ++c) {
      const q = cell(r, c), hot = s.focus && s.focus.row === r && s.focus.col === c;
      cut(box(q.x + 2.2, q.y + 2, q.w - 4.4, q.h - 5), hot ? C.redDark : c === here ? C.lamp : C.deep, 0);
      g.fillStyle = c === here ? C.deep : C.deeper; g.fillRect(q.x + 2.2, q.y + 2, q.w - 4.4, Math.min(9, q.h * 0.14)); g.fillRect(q.x + 2.2, q.y + 2, 2.6, q.h - 5);
    }
    // (when each hole is: its beat, or the part of one. The hole he is at is lit)
    g.textAlign = 'center'; g.textBaseline = 'middle';
    (s.counts || []).forEach((text, c) => { const beat = /\d/.test(text); g.font = (beat ? '700 14px' : '600 12px') + ' "Gill Sans", "Gill Sans MT", Cabin, Futura, sans-serif'; g.fillStyle = c === here ? C.redDark : C.deep; g.fillText(text, x0 + (c + 0.5) * L.cw, top - 8); });
    cut(box(0, 0, w, sign), C.red, 2);
    if (s.sign) { g.fillStyle = C.cream; g.font = '700 16px "Gill Sans", "Gill Sans MT", Cabin, Futura, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = '5px'; g.fillText(s.sign, L.cx + 2.5, sign / 2 + 1); if ('letterSpacing' in g) g.letterSpacing = '0px'; }
  }

  /** the street, through the low window under the wall, and the 88. It nears as the quiet goes on, and is at the stop when
   *  the last collection is due; a note sends it back the way it came. With Len on it, it leaves */
  function street(s, dt) {
    const { x0, wallW, foot, floor } = L, y0 = foot + 11, y1 = floor - 27, tall = y1 - y0, long = 74, stop = x0 + wallW - 58;
    const near = s.shut ? 1 : clamp((s.quiet || 0) / 16), k = still ? 1 : Math.min(1, dt * (near < bus ? 3 : 6));
    bus += (near - bus) * k; gone = s.shut && cap > 0.97 ? (still ? 1 : Math.min(1, gone + dt / 2.2)) : 0;
    cut(box(x0 + 2, y0 - 3, wallW - 4, tall + 6), C.manila, 1.2); cut(box(x0 + 5, y0, wallW - 10, tall), C.air, 0);
    g.save(); g.beginPath(); g.rect(x0 + 5, y0, wallW - 10, tall); g.clip();
    g.fillStyle = C.sack; g.fillRect(x0, y1 - 5, wallW, 6);
    stroke([[stop + 12, y1 - 4], [stop + 12, y0 + 8]], 2, C.navy); disc(stop + 12, y0 + 9, 6, C.red); g.fillStyle = C.cream; g.fillRect(stop + 5, y0 + 7.5, 14, 3);
    const x = mix(x0 - long, stop - long - 2, bus) + gone * gone * (long + 80), jolt = still || (bus > 0.99 && !gone) ? 0 : Math.abs(Math.sin(seconds * 9)) * 0.9;
    if (x > x0 - long + 2) at(x, y1 - 4 - jolt, 0, () => {
      soft([[0, -tall + 9], [3, -tall + 6], [long - 5, -tall + 6], [long, -tall + 11], [long, -3], [0, -3]], C.red, 1);
      for (let i = 0; i < 4; ++i) { cut(box(5 + i * 13.5, -tall + 10, 10.5, 8), C.cream, 0); }
      if (gone) { disc(10.4 + 27, -tall + 15, 3.2, C.skin); g.fillStyle = C.navy; g.fillRect(33, -tall + 10, 8.4, 3); } // (he caught it)
      cut(box(long - 13, -tall + 9, 11, 9), C.navy, 0); g.fillStyle = C.cream; g.font = '700 8px "Gill Sans", "Gill Sans MT", Cabin, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('88', long - 7.5, -tall + 14);
      disc(14, -2, 4.4, C.ink); disc(long - 15, -2, 4.4, C.ink); disc(14, -2, 1.5, C.sack); disc(long - 15, -2, 1.5, C.sack);
    });
    g.restore();
  }

  function shutter() {
    if (cap < 0.01) return;
    const { x0, wallW, top, foot } = L, y = mix(top - 4, foot + 5, cap);
    g.save(); g.beginPath(); g.rect(x0 - 4, top - 2, wallW + 8, foot - top + 11); g.clip();
    cut(box(x0 - 3, top - 8, wallW + 6, y - top + 8), C.slat, 2);
    for (let k = y - 13; k > top - 5; k -= 13) { g.fillStyle = C.slatDark; g.fillRect(x0 - 3, k, wallW + 6, 2.2); }
    cut(box(x0 - 3, y - 7, wallW + 6, 7), C.navy, 1.2); cut(box(L.cx - 13, y - 5, 26, 3), C.brass, 0);
    g.restore();
  }

  // ------------------------------------------------------------------ the snail. It faces the way it is going
  function theSnail(s, dt) {
    const q = cell(s.snail.row, s.snail.col), size = mix(0.62, 1.5, clamp(s.snail.size)) * Math.min(1.15, Math.max(0.86, L.cw / 46));
    const to = { x: q.x + q.w * 0.5, y: q.y + q.h - 4 };
    if (s.held?.id === 'snail') { to.x = s.held.x / u; to.y = s.held.y / u + 10; }
    if (!snail || still || s.held?.id === 'snail') snail = { x: to.x, y: to.y, way: snail?.way || 1, out: 1 };
    const dx = to.x - snail.x, dy = to.y - snail.y, far = Math.hypot(dx, dy), step = Math.min(far, dt * Math.max(26, far * 1.4));
    if (far > 0.5) { snail.x += dx / far * step; snail.y += dy / far * step; if (Math.abs(dx) > 1) snail.way = Math.sign(dx); }
    if (!s.snail.out) { snail.x = L.x0 - L.door; snail.y = L.foot - 4; return; }
    const shy = s.shut || s.frith.do === 'SNAIL'; snail.out += ((shy ? 0 : 1) - snail.out) * Math.min(1, dt * 5 + (still ? 1 : 0));
    const climbs = !still && Math.abs(dy) > 2 && Math.abs(dy) > Math.abs(dx), eats = s.letters.some(l => l.row === s.snail.row && colOf(l.due, s.hole) === s.snail.col);
    at(snail.x, snail.y, climbs ? Math.sign(dy) * snail.way * 1.2 : 0, () => {
      const reach = snail.out, slide = still ? 0 : Math.sin(seconds * 3) * 0.8, bob = eats && !still ? Math.abs(Math.sin(seconds * 7)) * 1.6 : 0;
      soft([[-15 - slide, 0], [-8, -4], [4, -5], [11 + 4 * reach, -5 - 8 * reach + bob], [15 + 4 * reach, -8 * reach - 2 + bob], [13 + 3 * reach, 0]], C.slug, 1);
      if (reach > 0.2) for (const k of [0, 5]) { const x = 13 + 3 * reach + k * 0.8, y = -11 * reach + bob; stroke([[x, y], [x + 2.5 + k * 0.4, y - 7 * reach]], 1.4, C.slug); disc(x + 2.6 + k * 0.4, y - 7.4 * reach, 1.7, C.ink); }
      disc(-3, -12, 11.5, C.shell, 1.2);
      const spiral = []; for (let a = 0; a < 13; a += 0.35) spiral.push([-3 + Math.cos(a) * a * 0.68, -12 + Math.sin(a) * a * 0.68]); stroke(spiral, 1.7, C.redDark);
      const marks = Math.min(5, Math.floor(s.ate / 8)); // (what it could not digest)
      for (let i = 0; i < marks; ++i) at(-3 + Math.cos(i * 2.2 + 3.6) * 7, -12 + Math.sin(i * 2.2 + 3.6) * 7, i * 0.9, () => { cut(box(-2, -2.5, 4, 5), i & 1 ? C.cream : C.red, 0.5); });
    }, size * snail.way, size);
  }

  // ------------------------------------------------------------------ Len, seen from the side, his feet at x, floor
  function theLen(s, x, reach) {
    const beat = s.now / 2, cycle = still ? 0.25 : beat % 1, foot = Math.floor(beat) & 1, bus = s.len.do === 'CLOSING';
    const stride = s.shut ? 0 : bus ? 17 : 11, hop = still ? 0 : Math.sin(cycle * Math.PI) * (bus ? 4 : 2);
    const legs = [0, 1].map(k => { const forward = k === foot; return { x: mix(forward ? -stride : stride, forward ? stride : -stride, smooth(cycle)), y: forward ? Math.sin(cycle * Math.PI) * 8 : 0 }; });
    const empty = !s.letters.length;
    at(x, L.floor, 0, () => {
      const hip = -72 - hop, neck = -128 - hop;
      const leg = (q, color) => { limb([[0, hip], [q.x * 0.5 + 5, hip * 0.5 - q.y * 0.6], [q.x, -7 - q.y]], 15, 10, color, 0.8); soft([[q.x - 6, -9 - q.y], [q.x + 5, -9 - q.y], [q.x + 15, -4 - q.y], [q.x + 14, -q.y], [q.x - 6, -q.y]], C.ink, 0.6); };
      leg(legs[1], blend(C.navy, C.ink, 0.45));
      const full = clamp(s.bag ?? 0), swing = still ? 0 : Math.sin(beat * Math.PI) * 0.05; // (the bag he would like to be empty)
      at(-13, neck + 26, swing, () => {
        soft([[-9, 0], [6, 0], [10 + full * 2, 30], [7, 47 + full * 6], [-13 - full * 9, 46 + full * 6], [-15 - full * 9, 26]], C.sack, 1.5);
        cut(box(-12 - full * 4, 8, 18 + full * 4, 4), C.sackDark, 0.6);
      });
      leg(legs[0], C.navy);
      soft([[-14, neck + 5], [0, neck - 1], [13, neck + 6], [16, hip - 12], [17, hip + 8], [-17, hip + 8], [-16, hip - 14]], C.blue, 1.4); // the coat
      cut([[5, neck + 4], [9, neck + 5], [13, hip + 7], [9, hip + 7]], C.red, 0); // its piping
      limb([[-14, neck + 30], [2, neck + 14], [12, neck + 6]], 4, 4, C.sackDark, 0.6); // the strap
      const nod = still ? 0 : Math.sin(beat * TAU) * 0.03, looks = empty && !s.shut && !still && (s.now % 32) > 24;
      at(1, neck + 1, nod + (looks ? 0.32 : reach.length ? -0.14 : 0), () => { // his head
        limb([[-1, 4], [0, -8]], 12, 12, C.skinDark, 0);
        soft([[-11, -12], [-10, -28], [2, -33], [11, -27], [12, -21], [21, -16], [19, -11], [12, -11], [11, -4], [3, 0], [-6, -3]], C.skin, 1); // (all nose)
        disc(-3, -16, 3.6, C.skinDark);
        soft([[7, -11], [15, -12], [20, -8], [14, -6], [6, -5]], C.ginger, 0.6);
        soft([[-11, -14], [-12, -25], [-6, -25], [-6, -17]], C.ginger, 0);
        disc(9, -20, 1.6, C.ink); stroke([[6, -25.5], [12, -25 + (bus ? 2.5 : 0)]], 1.8, C.ginger);
        soft([[-13, -25], [-13, -36], [-1, -41], [11, -37], [12, -27], [0, -25]], C.navy, 1); cut([[-13, -29], [12, -30], [12, -26], [-13, -25]], C.red, 0); cut([[9, -28], [22, -25], [21, -22], [9, -25]], C.ink, 0.6);
      });
      const shoulder = [4, neck + 12], arm = (to, color = C.blue) => {
        const mid = [(shoulder[0] + to[0]) / 2 + 9, (shoulder[1] + to[1]) / 2 + 5]; limb([shoulder, mid, to], 12, 8.5, blend(color, C.navy, 0.18), 1.6);
        cut(Ink.oval(to[0], to[1], 6, 5.4, 0, 16), C.skin, 0.8);
      };
      if (reach.length) for (const r of reach.slice(0, 2)) arm([r.x - x, r.y - L.floor]);
      else if (looks) { arm([15, neck + 17]); disc(12.5, neck + 19.5, 2.6, C.brass); } // (the time)
      else { const a = still ? 0 : Math.cos(beat * Math.PI) * 12; arm([5 + a, hip - 6]); }
    });
  }

  // ------------------------------------------------------------------ the counter and what is on it
  const places = () => ({ bell: L.cx - 154, frith: L.cx - 70, pad: L.cx + 24, scales: L.cx + 118 });
  function scalesOf(s) {
    const { scales: x } = places(), since = s.now - s.weighed.at, on = since >= 0 && since < 3, m = on ? s.weighed.weight : 0;
    const down = s.frith.do === 'SNAIL' ? 17 : on ? 5 + 13 * m * (still ? 1 : 1 - Math.exp(-since * 3) * Math.cos(since * 9)) : 0;
    at(x, L.counter + 3, 0, () => {
      soft([[-27, 0], [-20, -9], [20, -9], [27, 0]], C.navy, 1.4); cut([[-4, -8], [4, -8], [3, -45], [-3, -45]], C.brassDark, 0.8);
      const tip = down / 26; at(0, -43, tip * 0.5, () => { limb([[-30, 0], [0, -2], [30, 0]], 4, 4, C.brass, 1); }); disc(0, -44, 5, C.brass, 0.8);
      for (const k of [-1, 1]) { const px = k * 29, py = -43 + k * down * 0.62; stroke([[px - 11, py + 19], [px, py], [px + 11, py + 19]], 1, C.brassDark); soft([[px - 15, py + 18], [px, py + 19], [px + 15, py + 18], [px + 8, py + 24], [px - 8, py + 24]], C.brass, 1); if (k < 0) { cut(box(px - 5, py + 9, 10, 10), C.brassDark, 0.5); } }
      const px = 29, py = -43 + down * 0.62 + 19;
      if (s.frith.do === 'SNAIL') at(px, py, 0, () => { disc(0, -9, 9.5, C.shell, 1); const q = []; for (let a = 0; a < 12; a += 0.4) q.push([Math.cos(a) * a * 0.6, -9 + Math.sin(a) * a * 0.6]); stroke(q, 1.5, C.redDark); });
      else if (on && since < 1.6) at(px, py, 0, () => letter({ id: s.weighed.id, weight: m, times: 0, eaten: 0, flags: Math.abs(s.weighed.at - s.rung) < 1.5 ? 8 : 0 }, 24, 17, 0.8));
    });
  }
  function bell(s) {
    const since = (s.now - s.rung) / 6, ring = since >= 0 && since < 1 ? (1 - since) : 0, { bell: x } = places();
    at(x, L.counter + 3, still ? 0 : Math.sin(since * 60) * 0.06 * ring, () => {
      soft([[-21, 0], [-19, -6], [19, -6], [21, 0]], C.navy, 1.4);
      cut(Array.from({ length: 21 }, (_, i) => { const a = Math.PI + Math.PI * i / 20; return [Math.cos(a) * 17, -6 + Math.sin(a) * 20]; }), C.brass, 1.2);
      cut(Array.from({ length: 12 }, (_, i) => { const a = Math.PI * (1.1 + 0.32 * i / 11); return [Math.cos(a) * 14, -6 + Math.sin(a) * 17]; }).concat([[-8, -14]]), blend(C.brass, C.cream, 0.55), 0);
      disc(0, -28 + (ring > 0.8 ? 3 : 0), 4.4, C.red, 0.8);
      if (ring) rays(ring, 31);
    });
  }

  /** Miss Frith, from the counter up. She is never in a hurry */
  function frith(s) {
    const P = places(), x = P.frith, y = L.counter + 4, what = s.frith.do, since = s.now - s.frith.since, part = clamp(since / Math.max(1, s.frith.for));
    const next = s.letters.reduce((m, l) => (l.times > 0 && l.due > s.now - 0.5 && l.due < m ? l.due : m), Infinity) - s.now; // (what is stamped, she stamps as it goes)
    const blow = Math.min(next, last?.blow ?? 9), hit = !what && !s.shut && next < 1.1;
    const weighs = !what && s.now - s.weighed.at < 2.4 && s.now >= s.weighed.at;
    const look = what === 'SNAIL' ? [3, 0] : what ? [1.5, 2] : weighs ? [3.2, 1] : hit ? [2, 2.4] : [Math.sin(Math.floor(seconds / 5) * 2.4) * 2, 0.4];
    const breath = still ? 0 : Math.sin(seconds * 1.3) * 0.7;
    at(x, y, 0, () => {
      soft([[-51, 6], [-49, -26], [-31, -45 - breath], [-10, -51 - breath], [10, -51 - breath], [31, -45 - breath], [49, -26], [51, 6]], C.navy, 2);
      cut([[-11, -51 - breath], [11, -51 - breath], [0, -18]], C.cream, 0); limb([[0, -46], [0, -62]], 15, 13, C.skinDark, 0);
      cut([[-12, -52 - breath], [-1, -41], [-13, -34]], C.paper, 0.8); cut([[12, -52 - breath], [1, -41], [13, -34]], C.paper, 0.8); disc(0, -39, 3.6, C.red, 0.6);
      at(0, -62 - breath, (weighs ? 0.09 : what ? 0.06 : 0) + (still ? 0 : Math.sin(seconds * 0.7) * 0.015), () => {
        disc(0, -43, 11, C.hair, 1, 9.5); at(0, -45, -0.5, () => { cut(box(-17, -1.5, 34, 3), C.red, 0.7); cut([[17, -1.5], [22, 0], [17, 1.5]], C.cream, 0); }); // (a bun, a pencil)
        soft([[-22, -8], [-24, -25], [-13, -39], [0, -41], [13, -39], [24, -25], [22, -8], [12, -1], [-12, -1]], C.hair, 1);
        soft([[-17, -15], [-14, -29], [-2, -31], [13, -30], [17, -16], [13, -2], [0, 5], [-13, -2]], C.skin, 0.8);
        soft([[-18, -14], [-17, -31], [0, -38], [18, -31], [18, -14], [12, -27], [0, -28.5], [-10, -28]], C.hair, 0.6); // (the parting)
        const lid = !still && (seconds % 4.3) < 0.13 ? 0.15 : 1;
        for (const k of [-1, 1]) {
          disc(k * 7.6, -13.5, 6.4, C.paper, 0.5); disc(k * 7.6 + look[0] * 0.75, -13 + look[1] * 0.8, 2.1, C.ink, 0, 2.3 * lid);
          stroke(Array.from({ length: 21 }, (_, i) => [k * 7.6 + Math.cos(i / 20 * TAU) * 6.4, -13.5 + Math.sin(i / 20 * TAU) * 6.4]), 1.3, C.navy);
          const lift = what === 'RETURN' || what === 'SAW' ? 1.5 : weighs && k > 0 ? 3 : 0; stroke([[k * 3.5, -23 - lift], [k * 8, -25 - lift], [k * 12.5, -22.4 - lift]], 1.9, C.hair);
        }
        cut([[-1, -11], [2.6, -3.6], [-2, -3.4]], C.skinDark, 0); stroke([[-3.6, 0.2], [3.8, what || weighs ? 0.2 : -0.2]], 1.9, C.red);
      });
      // ---- her hands, and what is in them
      const sleeve = (from, mid, to) => { limb([from, mid, to], 17, 11, blend(C.navy, C.blue, 0.32), 1.2); limb([[mix(mid[0], to[0], 0.74), mix(mid[1], to[1], 0.74)], to], 11.5, 11.5, C.cream, 0); disc(to[0] + Math.sign(to[0] - mid[0]) * 5, to[1], 6.3, C.skin, 0.8, 5.4); };
      const wave = still ? 0 : Math.sin(since * 6);
      const hold = (hx, hy) => disc(hx, hy, 6.3, C.skin, 0.9, 5.4);
      if (what === 'SAW') { // ----------- the letter is too long for the hole
        const px = 92, long = 92, tall = 21, down = wrap(part * 3.6, 1) * 17, k = Math.min(2, Math.floor(part * 3.6)), sx = px + (k - 1) * long / 4;
        sleeve([-38, -34], [-34, -8], [px - long / 2 + 3, -8]);
        at(px, -1, 0, () => {
          cut(box(-long / 2, -tall, long, tall), C.kraft, 1.6); g.fillStyle = C.deep; g.fillRect(-long / 2, -tall / 2 - 0.7, long, 1.4);
          g.fillStyle = C.cream; g.fillRect(long / 2 - 11, -tall + 3, 8, 10);
          for (let i = 0; i < k; ++i) { g.fillStyle = C.floor; g.fillRect((i - 1) * long / 4 - 1.4, -tall - 1, 2.8, tall + 1); }
          g.fillRect(sx - px - 1, -tall - 1, 2, down);
        });
        const slide = wave * 7, hx = sx + 25 + slide * 0.72, hy = -tall - 27 + down - slide * 0.72;
        sleeve([39, -33], [66, -62], [hx + 2, hy + 1]);
        at(sx, -tall + down, -0.8, () => {
          const teeth = [[-26 + slide, -6], [27 + slide, -14], [30 + slide, 2]];
          for (let i = 0; i <= 14; ++i) teeth.push([28 + slide - i * 3.9, i & 1 ? 0 : 3.4]);
          cut(teeth, '#e6eae8', 1.4);
          soft([[27 + slide, -16], [41 + slide, -14], [43 + slide, 2], [29 + slide, 5]], C.redDark, 1);
        });
        hold(hx + 1, hy - 2);
        for (let i = 0; i < 9; ++i) { const f = (since * 0.4 + i / 9) % 1; disc(sx + (hash(i) - 0.5) * 34 * f, -tall + down + f * f * (tall - down) - 1, 1.5, C.manila); }
      } else if (what === 'RETURN' || what === 'LOST') { // it is turned round; or it is found
        const lost = what === 'LOST', turn = lost ? 1 : Math.cos(smooth(part * 1.6) * Math.PI), wide = Math.max(0.08, Math.abs(turn)), px = 78, py = -13, half = 32 * wide;
        sleeve([-38, -34], [-30, -10], [px - half, py - 9]); sleeve([39, -33], [66, -12], [px + half - 6, py - 7]);
        at(px, py, lost ? 0.03 : -0.05, () => {
          letter({ id: 7, weight: lost ? 0.9 : 0.5, times: lost ? 1 : 0, eaten: 0, flags: turn < 0 ? 1 : 0 }, 66, 45, 2.4);
          if (lost) { // (64 bars of dust, and somebody's web)
            g.fillStyle = 'rgb(196 188 168 / 62%)'; g.fillRect(-33, -45, 66, 9);
            for (const [a, b] of [[8, 0], [14, 9], [22, 20], [33, 31]]) stroke([[33 - a, -45], [33 - a * 0.42, -45 + a * 0.42], [33, -45 + a]], 0.9, C.paper);
            stroke([[33, -45], [15, -27]], 0.9, C.paper);
          }
        }, wide * Math.sign(turn), 1);
        hold(px - half - 1, py - 10); hold(px + half + 1, py - 9);
      } else if (hit || what === 'SNAIL') { // the rubber stamp
        const t = what === 'SNAIL' ? wrap(since, 4) / 4 : 0, lift = what === 'SNAIL' ? (t < 0.75 ? smooth(t / 0.6) : 1 - (t - 0.75) * 4) : hit ? smooth(clamp(next + 0.15)) : 0;
        const px = P.pad - x, py = -9 - lift * 34; sleeve([-38, -34], [-34, -8], [-4, -7]);
        at(px + 5, py, 0.1 * lift, () => { cut([[-3, -20], [3, -20], [5, -7], [-5, -7]], C.redDark, 0.8); disc(0, -21, 5.4, C.red, 0.8); cut(box(-10, -8, 20, 8), C.kraft, 1); cut(box(-10, -2, 20, 2.6), C.ink, 0); });
        sleeve([39, -33], [52, -30 - lift * 14], [px - 3, py - 15]);
      } else {
        const reach = weighs ? smooth(clamp((s.now - s.weighed.at) * 1.4)) * (1 - smooth(clamp((s.now - s.weighed.at - 1.4)))) : 0;
        sleeve([-38, -34], [-35, -8], [-5, -7]); sleeve([39, -33], [mix(36, 72, reach), mix(-7, -26, reach)], [mix(6, 122, reach), mix(-7, -17, reach)]);
        at(P.pad - x + 5, -1, 0, () => { cut([[-3, -20], [3, -20], [5, -7], [-5, -7]], C.redDark, 0.8); disc(0, -21, 5.4, C.red, 0.8); cut(box(-10, -8, 20, 8), C.kraft, 1); });
      }
    });
    return blow;
  }
  function counterTop() {
    cut(box(-4, L.counter, w + 8, 9), C.manila, 2.2); g.fillStyle = C.redDark; g.fillRect(0, L.counter + 9, w, L.front);
    const n = Math.max(3, Math.round(w / 128)), pw = w / n;
    for (let i = 0; i < n; ++i) cut(box(i * pw + 7, L.counter + 17, pw - 14, L.front - 25), C.red, 1);
  }

  // ------------------------------------------------------------------ all of it
  function draw(s, secs) {
    if (!L) return;
    const dt = clamp(secs - was, 0, 0.2); was = secs; seconds = secs;
    g.setTransform(u * scale, 0, 0, u * scale, 0, 0); g.clearRect(0, 0, w, h);
    cap += ((s.shut ? 1 : 0) - cap) * (still ? 1 : Math.min(1, dt * 4)); if (last == null) cap = s.shut ? 1 : 0;
    const phase = wrap(s.now / s.hole, COLS), P = places(), lenAt = L.x0 + phase * L.cw;
    // what has gone from the wall since the last frame is in his hand, and what is new comes over from the counter
    const now = new Set();
    for (const l of s.letters) {
      if (!still && l.due <= s.now && !(l.flags & 1)) continue; // (his by now, whatever was last heard of it: it goes as it sounds)
      now.add(l.id); const old = known.get(l.id), to = stand(l, s.hole);
      if (!old) known.set(l.id, { l: { ...l }, at: secs, slow: l.flags & 8 && !l.times ? 0.62 : 0.34, from: l.times ? { x: P.pad, y: L.counter - 6 } : l.flags & 8 ? { x: P.bell, y: L.counter - 8 } : { x: P.scales + 28, y: L.counter - 24 }, x: to.x, y: to.y });
      else {
        if (l.times > old.l.times) { taken.push({ l: { ...old.l }, x: old.x, y: old.y, at: secs }); old.at = secs + 0.25; old.from = { x: P.pad, y: L.counter - 6 }; }
        else if (l.due !== old.l.due || l.row !== old.l.row) { old.at = secs; old.from = { x: old.x, y: old.y }; }
        old.l = { ...l }; old.x = to.x; old.y = to.y;
      }
    }
    for (const [id, old] of known) if (!now.has(id)) { taken.push({ l: old.l, x: old.x, y: old.y, at: secs, door: !!(old.l.flags & 4), rings: !!(old.l.flags & 8) }); known.delete(id); }
    while (taken.length && secs - taken[0].at > (taken[0].rings ? 0.9 : 0.62)) taken.shift();
    s.bag = clamp((s.bag0 ?? 0) + taken.length * 0.2 + phase / 16);

    room(s); street(s, dt);
    const flying = [];
    for (const l of s.letters) {
      const k = known.get(l.id); if (!k || !now.has(l.id)) continue;
      const t = still ? 1 : clamp((secs - k.at) / (k.slow || 0.34)), to = stand(l, s.hole), [a, b] = paperSize(l.weight, l.flags);
      if (s.held?.id === 'letter' && s.held.letter === l.id) { flying.push(() => at(s.held.x / u, s.held.y / u + b / 2, -0.12, () => letter(l, a * 1.15, b * 1.15, 4))); continue; }
      if (t >= 1) { const q = cell(l.row, colOf(l.due, s.hole)); g.save(); g.beginPath(); g.rect(q.x + 2.2, q.y + 2, q.w - 4.4, q.h - 5); g.clip(); at(to.x, to.y, to.turn, () => letter(l, a, b)); g.restore(); }
      else if (t > 0) { const f = smooth(t); flying.push(() => at(mix(k.from.x, to.x, f), mix(k.from.y, to.y, f) - Math.sin(f * Math.PI) * 30, (1 - f) * 1.2 + to.turn, () => { const big = k.slow > 0.5 ? 1 + 0.7 * Math.sin(f * Math.PI) : 1; letter(l, a * big, b * big, 3); })); }
    }
    theSnail(s, dt);
    // ---- Len: out at one door as he comes in at the other
    const near = s.letters.filter(l => l.due - s.now < 0.7 && l.due - s.now > -1).map(l => stand(l, s.hole)).concat(taken.filter(q => secs - q.at < 0.16));
    const reach = near.map(q => ({ x: q.x - 2, y: q.y - 14 })).sort((a, b) => Math.abs(a.x - lenAt) - Math.abs(b.x - lenAt));
    if (cap < 0.98) {
      g.save(); g.beginPath(); g.rect(L.x0 - L.door, 0, L.wallW + 2 * L.door, h); g.clip();
      const whole = L.wallW, home = L.x0 + whole + L.door + 60;
      const him = (s.shut || cap > 0.02 ? [mix(lenAt, home, cap)] : [lenAt, lenAt - whole, lenAt + whole]).filter(x => x > L.x0 - L.door - 30 && x < L.x0 + whole + L.door + 30);
      const mine = (q, x) => him.every(y => Math.abs(q.x - x) <= Math.abs(q.x - y)); // (while there are two of him, each takes what is by him)
      for (const x of him) theLen(s, x, reach.filter(q => mine(q, x)));
      g.restore();
    }
    shutter(); if (cap > 0.5) { const q = s.snail; if (q.out) theSnail(s, 0); }
    for (const q of taken) {
      const f = smooth((secs - q.at) / 0.6), to = q.door ? { x: L.x0 + L.wallW + L.door * 0.6, y: L.floor - 12 } : { x: lenAt - 18, y: L.floor - 78 }, [a, b] = paperSize(q.l.weight, q.l.flags), k = mix(1, 0.45, f);
      if (q.rings) { // (what was in it, out again: the bell, in the hole it was in)
        const ring = clamp(1 - (secs - q.at) / 0.9);
        flying.push(() => at(q.x, q.y - 6, still ? 0 : Math.sin((secs - q.at) * 50) * 0.12 * ring, () => { brass(1.25); rays(ring, 27); }));
      }
      if (!still && f < 1) at(mix(q.x, to.x, f), mix(q.y, to.y, f) - Math.sin(f * Math.PI) * 16, f * -1.1, () => letter(q.l, a * k, b * k, 2));
    }
    const blow = frith(s); counterTop(); scalesOf(s); bell(s);
    for (const f of flying) f();
    last = { s, lenAt, blow };
  }

  function where(id, row = 0, col = 0) {
    if (!L) return null;
    const P = places(), q = id === 'hole' ? cell(row, col) : id === 'snail' ? { x: (snail?.x ?? 0) - 22, y: (snail?.y ?? 0) - 34, w: 44, h: 44 }
      : id === 'len' ? { x: (last?.lenAt ?? 0) - 22, y: L.floor - LEN_TALL, w: 44, h: LEN_TALL } : id === 'bell' ? { x: P.bell - 24, y: L.counter - 40, w: 48, h: 48 }
      : id === 'card' ? { x: 0, y: L.counter + 9, w, h: L.front - 9 } : id === 'frith' ? { x: P.frith - 50, y: L.counter - 110, w: 100, h: 110 } : null;
    return q && { x: q.x * u, y: q.y * u, w: q.w * u, h: q.h * u };
  }
  function find(px, py) {
    if (!L || !last) return null;
    const inside = (id, pad = 0) => { const q = where(id); return px > q.x - pad && px < q.x + q.w + pad && py > q.y - pad && py < q.y + q.h + pad; };
    if (inside('bell', 4)) return { id: 'bell' };
    if (last.s.snail.out && inside('snail')) return { id: 'snail' };
    const col = Math.floor((px / u - L.x0) / L.cw), row = Math.floor((py / u - L.top) / L.rh);
    if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
      const l = last.s.letters.filter(q => q.row === row && colOf(q.due, last.s.hole) === col).pop();
      return l ? { id: 'letter', letter: l.id, row, col } : { id: 'hole', row, col };
    }
    if (py > (L.foot + 6) * u && py < L.counter * u && inside('len', 6)) return { id: 'len' };
    return null;
  }
  return { size, draw, where, at: find, colOf: due => colOf(due, last?.s.hole || 2), get unit() { return u; } };
}

root.S88PostOfficeArt = { make, C, COLS, ROWS };
})(window);
