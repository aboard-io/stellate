// THE FOURTH HAND, drawn (docs/FOURTH-HAND.md). Two pictures of one machine. The section: both pin wheels face on, the comb
// between them on its mounting, the hammer and its drum, the flywheel and the balance. The strip: the rim of the wheel in
// hand opened out flat, a row for each tongue. Everything that moves is put where the engine measured it; how a pin meets a
// tongue is worked out from those places by the same few lines the engine has (src/stellate88/fourth/Train.h).
// Blue is what can be moved, and nothing else is.
// Defines window.S88FourthArt { section(W, H), strip(W, wheel), lift(...), drawSection(g, ...), drawStrip(g, ...) }.
(function (root) {
'use strict';
const TAU = Math.PI * 2, SLOPE = 0.35, PITCH = 4, TONGUES = 25;
const C = { ink: '#1c1e21', soft: '#555a60', faint: '#a9b0b2', line: '#c6cccc', steel: '#d5dada', plate: '#b9c0c2', paper: '#f3f4f3', move: '#1558e8', pale: '#c9d9fb', hot: '#d2330f', felt: '#7d8a5c' };
// a pin lets the hammer go this long before its moment, in sixteenths, so that a stock blow is on it (Train.h, `early`)
const UP = 8 * SLOPE * PITCH / 0.2, DOWN = 41000, EARLY = (UP / DOWN + Math.sqrt(2 * (2 + UP * UP / DOWN / 2) / DOWN)) / 0.2;
const BACK = 1.05;                       // the hammer's feet stand this far round before the tongues, in radians
const msg = (id, a) => root.S88L10n.t(id, a), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';

// ---------------------------------------------------------------- where things stand
function section(W) {
  const R = clamp(Math.min((W - 122) / 4, (W / 2 - 14 - Math.max(84, W * 0.25) / 2) / 2.07), 48, 126), gap = clamp(W * 0.25, 84, R * 1.7), cy = R + 34, mid = W / 2;
  const low = cy + R * 1.25 + 86, small = clamp(R * 0.36, 26, 44), H = low + small + 28;
  const away = gap / 2 + R;
  return { W, H, R, gap, aside: W < 340 ? 8 : 0, teeth: cy + R * 1.13 + 31, cy, mid, low, small, x: [mid - away, mid + away], way: [1, -1],
    v: R * 0.28 * 1.5,                   // px to a mm of lift
    plate: gap * 0.22, mount: cy + clamp(R * 0.62, 40, 74), skin: low + 8, drum: clamp(gap * 0.42, 40, 74) };
}
/** the strip's rows: the highest tongue at the top, the hammer's under a space */
function strip(W, tall) {
  const row = clamp((tall - 42) / TONGUES, 8.4, 13), left = 38, top = 8, right = 12, h = TONGUES * row;
  return { W, row, left, top, w: W - left - right, h, drum: top + h + 17, H: top + h + 34,
    y(p) { return p.drum ? this.drum : top + (TONGUES - 0.5 - p.tongue) * row; }, x(at, teeth) { return left + 6 + at / teeth * (this.w - 6); },
    at(x, teeth) { return (x - left - 6) / (this.w - 6) * teeth; }, lane(y) { return y > top + h + 5 ? -1 : clamp(Math.round(TONGUES - 0.5 - (y - top) / row), 0, TONGUES - 1); } };
}
const speaks = (w, p) => (((p.turn - w.start) % 1) + 1) % 1 * w.teeth;
/** how far past the moment it speaks a pin is, in sixteenths, half a turn either way */
const past = (w, p, here) => { const d = (here - speaks(w, p)) / w.teeth; return (d - Math.round(d)) * w.teeth; };
/** where on the wheel a pin is drawn, in radians up from the comb: near it the movement is drawn larger, as the lift is */
function angle(L, w, p, here) { return lies(L, w, p, past(w, p, here + (p.drum ? EARLY : 0))); }
/** the same from how far past its moment the pin is */
function lies(L, w, p, beyond) {
  const mm = w.teeth * PITCH / TAU, a = (beyond * PITCH + (p.drum ? 0 : p.high / SLOPE)) / mm, more = L.v * SLOPE * mm / L.R - 1;
  return a + more * a * Math.exp(-((a / 0.25) ** 2)) - (p.drum ? BACK : 0);
}
/** the sixteenth a pin speaks on if it is put at an angle: the other way round */
function speaksAt(L, w, p, here, to) {
  const mid = p.drum ? -BACK : 0; to = mid + (to - mid) - Math.round((to - mid) / TAU) * TAU; let lo = -w.teeth / 2 - 1, hi = w.teeth / 2 + 1;
  for (let i = 0; i < 40; ++i) { const x = (lo + hi) / 2; if (lies(L, w, p, x) < to) lo = x; else hi = x; }
  return here + (p.drum ? EARLY : 0) - (lo + hi) / 2;
}
/** the tongues a wheel has lifted now: [{ lane, up (mm, of the tip) }] */
function lifted(w, here, gap, comb) {
  const out = new Map();
  for (const p of w.pins) {
    if (p.drum) continue; const x = past(w, p, here) * PITCH; if (x > 0 || x < -p.high / SLOPE) continue;
    const z = p.high + SLOPE * x; if (z > gap + comb) out.set(p.tongue, Math.max(out.get(p.tongue) || 0, z));
  }
  return out;
}

// ---------------------------------------------------------------- the pen
const line = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const disc = (g, x, y, r, fill, stroke) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
const text = (g, s, x, y, o = {}) => { g.font = `${o.weight || 600} ${o.size || 13}px ${FONT}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.fillStyle = o.color || C.soft; g.fillText(s, x, y); };
/** a part that is cut through */
function cut(g, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.fillStyle = '#fff'; g.fill(); g.clip(); g.strokeStyle = C.faint; g.lineWidth = 1;
  for (let i = -h; i < w; i += 5) line(g, [x + i, y + h], [x + i + h, y]);
  g.restore(); g.strokeStyle = C.ink; g.lineWidth = 1.25; g.strokeRect(x, y, w, h);
}
/** a coil between two heights */
function coil(g, x, from, to, r, turns) {
  g.beginPath(); g.moveTo(x, from); for (let i = 0; i <= turns * 2; ++i) g.lineTo(x + (i % 2 ? r : -r), from + (to - from) * (i + 0.5) / (turns * 2 + 1)); g.lineTo(x, to); g.stroke();
}

// ---------------------------------------------------------------- the section
/** s the state; v what is seen now: { here: [each wheel's place], comb, hammer, shaft, wheel (behind it), pos, ring, drum, lit(q, pin) 0-1, hand, held, pin } */
function drawSection(g, L, s, v) {
  const { R, cy } = L; g.lineJoin = g.lineCap = 'round';
  for (const q of [0, 1]) drawWheel(g, L, s, v, q);
  drawHammer(g, L, s, v); drawComb(g, L, s, v); drawDrive(g, L, s, v); drawBalance(g, L, s, v);
  for (const q of [0, 1]) drawPins(g, L, s, v, q);
  for (const q of [0, 1]) text(g, String(s.wheels[q].teeth), L.x[q] - 20 + L.aside * q, L.teeth, { color: C.move, size: 16, weight: 700 });
}
function drawWheel(g, L, s, v, q) {
  const { R, cy } = L, x = L.x[q], w = s.wheels[q], sign = L.way[q], turn = (v.here[q] / w.teeth + w.start) * TAU, mine = v.hand === q;
  const at = (a, r) => [x + sign * Math.cos(a) * r, cy - Math.sin(a) * r];
  g.lineWidth = mine ? 2 : 1.25; disc(g, x, cy, R, mine ? '#fff' : C.paper, C.ink); g.lineWidth = 1.25;
  // its gear: as many teeth as sixteenths in a turn, and it goes one at a time
  const r0 = R * 0.70, r1 = R * 0.78; g.beginPath();
  for (let i = 0; i < w.teeth; ++i) for (const [k, r] of [[-0.3, r0], [-0.16, r1], [0.16, r1], [0.3, r0]]) { const p = at(turn + (i + k) / w.teeth * TAU, r); if (i || k !== -0.3) g.lineTo(...p); else g.moveTo(...p); }
  g.closePath(); g.fillStyle = C.steel; g.fill(); g.strokeStyle = C.soft; g.stroke();
  for (let i = 0; i < 5; ++i) { const a = turn + i / 5 * TAU; g.beginPath(); const b = [at(a + 0.18, R * 0.60), at(a + TAU / 5 - 0.18, R * 0.60), at(a + TAU / 5 - 0.42, R * 0.27), at(a + 0.42, R * 0.27)]; b.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = mine ? '#fff' : C.paper; g.fill(); g.stroke(); }
  // the arbor, which it can be turned on; a mark for its first tooth
  g.lineWidth = 2; disc(g, x, cy, R * 0.15, C.pale, C.move); g.strokeStyle = C.move; line(g, at(turn, R * 0.05), at(turn, R * 0.15));
}
function drawPins(g, L, s, v, q) {
  const { R, cy } = L, x = L.x[q], w = s.wheels[q], sign = L.way[q];
  for (const p of w.pins) {
    const a = angle(L, w, p, v.here[q]), on = v.lit(q, p.id), chosen = v.pin && v.pin.q === q && v.pin.id === p.id, c = Math.cos(a), n = Math.sin(a), from = p.drum ? R * 0.86 : R, to = from + 4 + p.high * R * 0.32;
    g.strokeStyle = chosen ? C.ink : C.move; g.lineWidth = chosen ? 6 : 4; line(g, [x + sign * c * from, cy - n * from], [x + sign * c * to, cy - n * to]); if (chosen) { g.strokeStyle = C.move; g.lineWidth = 2.5; line(g, [x + sign * c * from, cy - n * from], [x + sign * c * to, cy - n * to]); }
    if (on > 0) { g.globalAlpha = on; disc(g, x + sign * c * to, cy - n * to, 4.5, C.hot); g.globalAlpha = 1; }
  }
}
function drawComb(g, L, s, v) {
  const { R, cy, mid, plate } = L, up = v.comb * L.v, y = cy - s.comb.gap * L.v - up, thick = 9, held = s.comb.held;
  // the mounting: two springs on a bracket, thicker as they are stiffer
  const stiff = clamp(Math.log(s.comb.stiff / 0.5) / Math.log(40), 0, 1), foot = L.mount;
  g.strokeStyle = C.ink; g.lineWidth = 1.2 + stiff * 2.6; for (const k of [-1, 1]) coil(g, mid + k * plate * 0.62, y + thick / 2, foot - 5, 5, 4);
  cut(g, mid - plate * 1.15, foot - 5, plate * 2.3, 9);
  // the tongues: those at rest are one behind the other; those a pin has are lifted, and what rings is a blur
  for (const q of [0, 1]) {
    const sign = L.way[q], tip = L.x[q] + sign * (R + 3), base = mid - sign * plate, rise = lifted(s.wheels[q], v.here[q], s.comb.gap, v.comb);
    const bend = (h, wide, color) => { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.moveTo(base, y); g.quadraticCurveTo(base + (tip - base) * 0.45, y, tip, y - h); g.stroke(); };
    let ringing = 0; for (let i = 0; i < TONGUES; ++i) if (!rise.has(i)) ringing = Math.max(ringing, v.ring[q * TONGUES + i] || 0);
    const blur = Math.min(5, ringing * 14); if (blur > 0.3) { g.globalAlpha = 0.28; bend(blur, 2, C.soft); bend(-blur, 2, C.soft); g.globalAlpha = 1; }
    bend(0, 3.2, C.ink); bend(0, 1.4, C.plate);
    for (const z of rise.values()) { bend((z - s.comb.gap - v.comb) * L.v, 3.2, C.ink); bend((z - s.comb.gap - v.comb) * L.v, 1.4, '#fff'); }
    if (s.felt > 1) { g.fillStyle = C.felt; const fx = base + (tip - base) * 0.3; g.fillRect(fx - 5, y + 2, 10, 2 + s.felt * 0.05); }
  }
  g.fillStyle = C.move; g.beginPath(); g.roundRect(mid - plate, y - thick / 2, plate * 2, thick, 2); g.fill();
  // a dial gauge rests on it: 0.4 mm goes round once
  const r = clamp(R * 0.27, 17, 30), gy = cy - clamp(R * 0.72, 44, 84); g.strokeStyle = C.soft; g.lineWidth = 2; line(g, [mid, gy + r], [mid, y - thick / 2]); g.lineWidth = 1.25; disc(g, mid, gy, r, '#fff', C.ink);
  for (let i = 0; i < 8; ++i) { const a = i / 8 * TAU; line(g, [mid + Math.sin(a) * r * 0.8, gy - Math.cos(a) * r * 0.8], [mid + Math.sin(a) * r * 0.93, gy - Math.cos(a) * r * 0.93]); }
  const a = clamp(v.comb / 0.4, -0.2, 1) * TAU; g.strokeStyle = C.hot; g.lineWidth = 2; line(g, [mid, gy], [mid + Math.sin(a) * r * 0.76, gy - Math.cos(a) * r * 0.76]); disc(g, mid, gy, 2, C.hot);
  if (held) for (const k of [-1, 1]) { const x = mid + k * (plate + 1); cut(g, x - 5, y - 13, 10, foot - y + 8); }
}
function drawHammer(g, L, s, v) {
  const { R, cy, mid, skin, drum } = L, rise = v.hammer * clamp(R * 0.11, 8, 13), foot = R * 0.93, fx = L.gap / 2 + R - Math.cos(BACK) * foot, fy = cy + Math.sin(BACK) * foot - rise * 0.35;
  // the yoke with a foot over each wheel, and the rod from it to the hammer's arm
  const arm = skin - 18, px = mid + drum + 16, head = [mid - drum * 0.1, arm - rise], bar = cy + R * 1.13 - rise * 0.35, rod = [mid + drum * 0.5, arm - rise * 0.55]; g.strokeStyle = C.ink; g.lineWidth = 2;
  line(g, [mid - fx, fy], [mid - fx + 9, bar], [mid + fx - 9, bar], [mid + fx, fy]); line(g, [rod[0], bar], rod);
  // the spring that throws it, on a stop that can be set
  const from = arm - 40 + (150 - s.hammer.spring) * 0.12 - 4, sx = mid + drum * 0.78; g.lineWidth = 1 + s.hammer.spring / 70; g.strokeStyle = s.hammer.spring < 1 ? C.line : C.ink; coil(g, sx, from, arm - rise * 0.32, 5, 3);
  g.fillStyle = C.move; g.beginPath(); g.roundRect(sx - 9, from - 5, 18, 6, 2); g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 4; line(g, [px, arm], head); g.lineWidth = 1.25; disc(g, px, arm, 4, '#fff', C.ink); g.fillStyle = C.ink; g.beginPath(); g.roundRect(head[0] - 7, head[1] - 4, 14, 17, 4); g.fill();
  // the drum, its skin where the blow has it
  const deep = Math.min(7, v.drum * 9), wob = Math.sin(v.time * 0.09) * deep; g.fillStyle = C.paper; g.strokeStyle = C.ink; g.beginPath(); g.moveTo(mid - drum, skin); g.lineTo(mid - drum * 0.86, skin + L.small * 0.95); g.lineTo(mid + drum * 0.86, skin + L.small * 0.95); g.lineTo(mid + drum, skin); g.fill(); g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.moveTo(mid - drum, skin); g.quadraticCurveTo(mid, skin + wob * 2, mid + drum, skin); g.stroke();
  if (s.hammer.pad > 1) { g.fillStyle = C.felt; g.fillRect(mid + drum * 0.45, skin + 2, drum * 0.35, 1 + s.hammer.pad * 0.06); }
}
/** the flywheel: the shaft's hand jumps, the wheel's follows through a spring */
function drawDrive(g, L, s, v) {
  const x = L.x[0], y = L.low, r = 14 + (L.small - 14) * (0.25 + 0.75 * s.drive.fly / 100), a = v.pos / 8 * TAU, wheel = a + v.wheel / 8 * TAU * 2.5, shaft = a + v.shaft / 8 * TAU * 2.5;
  g.strokeStyle = C.ink; g.lineWidth = 3 + s.drive.fly * 0.07; disc(g, x, y, r, '#fff', s.drive.direct ? C.line : C.ink); g.lineWidth = 1.25;
  const to = (b, k) => [x + Math.sin(b) * k, y - Math.cos(b) * k];
  if (s.drive.direct) { g.strokeStyle = C.ink; g.lineWidth = 5; line(g, to(shaft + Math.PI, r * 0.7), to(shaft, r * 0.7)); }
  else { g.strokeStyle = C.soft; g.beginPath(); for (let i = 0; i <= 60; ++i) { const k = i / 60; g.lineTo(...to(shaft + (wheel - shaft) * k + k * TAU * 2.5, 3 + k * (r - 6))); } g.stroke(); g.strokeStyle = C.ink; g.lineWidth = 2; line(g, to(wheel, r * 0.5), to(wheel, r)); }
  g.strokeStyle = C.hot; g.lineWidth = 2; line(g, [x, y], to(shaft, Math.min(9, r * 0.5))); disc(g, x, y, 3, C.ink);
}
/** the balance: it swings once each way for two releases. The stud it passes is off its middle by the beat error */
function drawBalance(g, L, s, v) {
  const x = L.x[1], y = L.low, r = L.small * 0.86, a = Math.sin(v.pos * Math.PI) * 2.1 * v.going, to = (b, k) => [x + Math.sin(b) * k, y - Math.cos(b) * k];
  g.lineWidth = 3.5; disc(g, x, y, r, '#fff', C.ink); g.lineWidth = 2; g.strokeStyle = C.ink; for (const k of [0, 1]) line(g, to(a + k * Math.PI, 3), to(a + k * Math.PI, r)); g.strokeStyle = C.soft; g.lineWidth = 1;
  g.beginPath(); for (let i = 0; i <= 80; ++i) { const k = i / 80; g.lineTo(...to(a * (1 - k) + k * TAU * 3, 4 + k * r * 0.62)); } g.stroke(); disc(g, ...to(a, r * 0.78), 3, C.hot); disc(g, x, y, 3, C.ink);
}

// ---------------------------------------------------------------- the strip
/** f: strip(); w the wheel; v: { here, how(id) => [kind, mm] or null, lit(id), pin (id), name(tongue) } */
function drawStrip(g, f, w, v) {
  const { row, left, top, h } = f, x = at => f.x(at, w.teeth), end = f.left + f.w, deep = f.drum + 11;
  g.lineWidth = 1; g.fillStyle = '#fff'; g.fillRect(left, top - 4, f.w, h + 8); g.fillRect(left, f.drum - 11, f.w, 22);
  for (let i = 0; i < TONGUES; ++i) { const y = f.y({ tongue: i }), n = v.name(i), black = n.includes('#'); if (black) { g.fillStyle = '#eceeee'; g.fillRect(left, y - row / 2, f.w, row); } if (/^[CG]-?\d/.test(n)) text(g, n, left - 6, y, { align: 'right', size: 12 }); }
  text(g, msg('fourth-drum'), left - 4, f.drum, { align: 'right', size: 12 });
  for (let i = 0; i < w.teeth; ++i) { g.strokeStyle = i % 4 ? '#e3e6e6' : C.faint; line(g, [x(i), top - 4], [x(i), top + h + 4]); line(g, [x(i), f.drum - 11], [x(i), deep]); }
  if (v.here != null) { const at = ((v.here % w.teeth) + w.teeth) % w.teeth; g.strokeStyle = C.hot; g.lineWidth = 2; line(g, [x(at), top - 4], [x(at), deep]); }
  // a pin's ring is how high it stands; what is filled of it is how far it bent its tongue the last time
  for (const p of w.pins) {
    const px = Math.min(end - 4, x(speaks(w, p))), y = f.y(p), r = 3.2 + p.high * 9, how = v.how(p.id), missed = how && how[0] === 3, on = v.lit(p.id);
    if (on > 0) { g.globalAlpha = on * 0.5; disc(g, px, y, r + 5, C.hot); g.globalAlpha = 1; }
    if (missed) g.setLineDash([2.5, 2.5]); g.lineWidth = 2; disc(g, px, y, r, missed ? '#fff' : C.pale, C.move); g.setLineDash([]);
    if (!missed) disc(g, px, y, how ? r * clamp(p.drum ? how[1] / 480 : how[1] / Math.max(0.02, p.high), 0.25, 1) : r, C.move);
    if (v.pin === p.id) { g.lineWidth = 2; disc(g, px, y, r + 4, null, C.ink); const t = tall(f, w, p); g.strokeStyle = C.move; g.lineWidth = 2; line(g, [px, t.below ? y + r + 4 : y - r - 4], [t.x, t.y]); disc(g, t.x, t.y, 7, C.move, '#fff'); }
  }
}
/** the end of the chosen pin's height, which is dragged: above it, or below where there is no room */
function tall(f, w, p) { const y = f.y(p), far = 26 + p.high * 60, below = y - far < 14; return { x: Math.min(f.left + f.w - 4, f.x(speaks(w, p), w.teeth)), y: below ? y + far : y - far, below }; }
root.S88FourthArt = { C, section, strip, speaks, past, angle, speaksAt, lifted, tall, drawSection, drawStrip };
})(window);
