// THE FOURTH HAND, drawn (docs/FOURTH-HAND.md): the plate from above, lit from the upper left, and the strip, the rim of what is
// in hand opened out flat. Every wheel is put where the engine has it (or, at rest, where the teeth say), and its teeth are the
// ones it is reckoned with (ui/fourth-hand-teeth.js), so what is seen to touch is what touches.
// What stands still is drawn once (ground). The light does not turn with the wheels: brass brushed in circles keeps its two
// bright cones, and each flank of a tooth shines as it comes round to the light.
// Blue is what can be moved, and nothing else is. Lengths are mm on the plate; the page gives the scale.
// Defines window.S88FourthArt { C, look(state), ground(...), draw(...), strip(...), drawStrip(...), part(...), geometry }.
(function (/** @type {any} */ root) {
'use strict';
const TAU = Math.PI * 2, T = root.S88FourthTeeth, Pl = root.S88FourthPlate, { SIZE, DISC, ARM } = Pl, LIGHT = -Math.PI * 0.72, TONGUES = 25;
const C = { ink: '#1c1e21', soft: '#555a60', faint: '#a9b0b2', paper: '#f3f4f3', move: '#1f6bff', pale: '#8fb4ff', hot: '#ff5a2a', felt: '#7d8a5c' };
const FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif', OUTER = 14.6, LANE = 0.36;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), mix = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ f) => a.map((v, i) => Math.round(v + (b[i] - v) * f)), rgb = (/** @type {number[]} */ c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
/** a metal: in shade, plain, lit, and where the light is thrown straight back */
/** @type {Record<string, number[][]>} */
const METAL = { brass: [[74, 49, 18], [176, 131, 58], [232, 193, 112], [255, 243, 206]], steel: [[42, 47, 54], [128, 137, 146], [205, 213, 219], [255, 255, 255]], rose: [[82, 40, 24], [186, 112, 78], [236, 172, 134], [255, 234, 218]], bronze: [[62, 40, 12], [168, 112, 34], [240, 190, 88], [255, 242, 196]], dark: [[20, 22, 26], [58, 63, 71], [98, 105, 115], [170, 178, 188]] };
const tone = (/** @type {string} */ m, /** @type {number} */ v) => { const k = METAL[m], x = clamp(v, 0, 0.999) * 3, i = Math.floor(x); return mix(k[i], k[i + 1], x - i); };

// ---------------------------------------------------------------- the shapes, each made once
const shapes = new Map();
const once = (/** @type {string} */ key, /** @type {() => any} */ make) => { if (!shapes.has(key)) shapes.set(key, make()); return shapes.get(key); };
/** a gear of N teeth: its outline, the windows between its arms, and its edges by the way they face @param {number} n @param {boolean} solid */
const gear = (n, solid) => once('g' + n + solid, () => {
  const p = new Path2D(), pts = T.outline(n), r = n / 2, inner = r - 3.1, hub = Math.max(2, r * 0.17); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath();
  const arms = r < 18 ? 5 : 6, holes = new Path2D(), open = !solid && inner - hub > 3.2; if (open) for (let k = 0; k < arms; ++k) window_(holes, hub, inner, k / arms * TAU, TAU / arms, 1.15 + r * 0.03);
  p.addPath(holes);
  // (the edges, in eight-and-twenty ways to face: a path for each)
  const WAYS = 28, ways = Array.from({ length: WAYS }, () => new Path2D()), seg = (/** @type {number[]} */ a, /** @type {number[]} */ b, s = 1) => { const at = Math.atan2(-(b[0] - a[0]) * s, (b[1] - a[1]) * s), k = Math.round((at / TAU + 1) * WAYS) % WAYS; ways[k].moveTo(a[0], a[1]); ways[k].lineTo(b[0], b[1]); };
  pts.forEach((a, i) => seg(a, pts[(i + 1) % pts.length]));
  if (open) for (let k = 0; k < 72; ++k) { const a = k / 72 * TAU, b = (k + 1) / 72 * TAU; seg([inner * Math.cos(b), inner * Math.sin(b)], [inner * Math.cos(a), inner * Math.sin(a)]); }
  return { p, ways, r, inner, hub, open, arms };
});
/** one opening between two arms of a wheel */
function window_(/** @type {Path2D} */ g, /** @type {number} */ hub, /** @type {number} */ rim, /** @type {number} */ at, /** @type {number} */ wide, /** @type {number} */ arm) {
  const a0 = hub + 0.9, a = Math.asin(Math.min(0.9, arm / 2 / a0)), b = Math.asin(Math.min(0.9, arm / 2 / rim)); if (wide / 2 - a < 0.05) return;
  g.moveTo(rim * Math.cos(at + b), rim * Math.sin(at + b)); g.arc(0, 0, rim, at + b, at + wide - b); g.lineTo(a0 * Math.cos(at + wide - a), a0 * Math.sin(at + wide - a)); g.arc(0, 0, a0, at + wide - a, at + a, true); g.closePath();
}
/** a cam: how far out its edge is, by how much of the turn since its start has gone. It climbs to each step and drops @param {any} p */
const camEdge = p => {
  const f = p.falls.map((/** @type {any} */ x) => ({ at: Pl.mod(x.turn - p.start, 1), high: x.high })).sort((/** @type {any} */ a, /** @type {any} */ b) => a.at - b.at);
  return (/** @type {number} */ u) => { if (!f.length) return 5; u = Pl.mod(u, 1); let i = f.findIndex((/** @type {any} */ x) => x.at >= u - 1e-9); const to = f[i < 0 ? 0 : i], from = f[((i < 0 ? 0 : i) + f.length - 1) % f.length], wide = Pl.mod(to.at - from.at, 1) || 1, x = Pl.mod(u - from.at, 1) / wide; return 5 + to.high * 11 * Math.min(1, x) ** 2; };
};
const camShape = (/** @type {any} */ p) => once('c' + JSON.stringify([p.falls, p.start]), () => { const r = camEdge(p), g = new Path2D(), n = 240; for (let i = 0; i <= n; ++i) { const u = i / n, a = -u * TAU; g.lineTo(r(u) * Math.cos(a), r(u) * Math.sin(a)); } g.closePath(); return g; });
const snailEdge = (/** @type {any} */ p) => (/** @type {number} */ u) => { const n = p.stairs.length, i = Math.min(n - 1, Math.floor(Pl.mod(u, 1) * n + 1e-6)); return 6.4 + p.stairs[i] * 0.27; };
const snailShape = (/** @type {any} */ p) => once('s' + p.stairs, () => { const g = new Path2D(), n = p.stairs.length, r = snailEdge(p); for (let i = 0; i < n; ++i) for (let k = 0; k <= 16; ++k) { const u = (i + (k ? k / 16 - 1e-4 : 1e-4)) / n, a = -u * TAU; g.lineTo(r(u) * Math.cos(a), r(u) * Math.sin(a)); } g.closePath(); return g; });
/** the star of a cross: slots the crank's pin runs in, and between them hollows that lock on its hub */
const starShape = (/** @type {number} */ n) => once('x' + n, () => {
  const own = Math.PI / n, R = ARM * Math.cos(own), crank = ARM * Math.sin(own), lock = crank - 1.3, g = new Path2D(), w = 0.62, deep = ARM - crank - 0.9;
  for (let k = 0; k < n; ++k) {
    const a = k / n * TAU, b = a + own, at = (/** @type {number} */ x, /** @type {number} */ y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    g.lineTo(...at(R, -w)); g.lineTo(...at(deep, -w)); g.arc(...at(deep, 0), w, a - Math.PI / 2, a + Math.PI / 2, true); g.lineTo(...at(R, w));
    const cx = ARM * Math.cos(b), cy = ARM * Math.sin(b), from = Math.atan2(R * Math.sin(a + 0.16) - cy, R * Math.cos(a + 0.16) - cx), to = Math.atan2(R * Math.sin(b + own - 0.16) - cy, R * Math.cos(b + own - 0.16) - cx); g.arc(cx, cy, lock, from, to, true);
  }
  g.closePath(); return { p: g, R, crank, lock };
});

// ---------------------------------------------------------------- the pen
/** @typedef {CanvasRenderingContext2D} G */
const dot = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, line = (/** @type {G} */ g, /** @type {number[][]} */ ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
/** metal turned on a lathe: two bright cones that stay where the light is. For a pen that is turned by TURN */
const brushed = (/** @type {G} */ g, /** @type {string} */ m, turn = 0, lift = 0) => { const c = g.createConicGradient(LIGHT - turn, 0, 0), put = (/** @type {number} */ at, /** @type {number} */ v) => c.addColorStop(at, rgb(tone(m, v + lift))); for (const [at, v] of [[0, 0.8], [0.045, 0.66], [0.13, 0.4], [0.25, 0.27], [0.38, 0.36], [0.455, 0.54], [0.5, 0.63], [0.545, 0.54], [0.62, 0.36], [0.75, 0.27], [0.87, 0.4], [0.955, 0.66], [1, 0.8]]) put(at, v); return c; };
/** the shade of something round, Z layers up: down and to the right, softer the higher it is */
const shade = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, z = 0, dark = 0.55) => { const off = 0.9 + z * 0.75, soft = 1.6 + z * 0.9, cx = x + off * 0.8, cy = y + off * 1.15, c = g.createRadialGradient(cx, cy, Math.max(0, r - soft), cx, cy, r + soft); c.addColorStop(0, `rgba(3,5,8,${dark})`); c.addColorStop(0.55, `rgba(3,5,8,${dark * 0.5})`); c.addColorStop(1, 'rgba(3,5,8,0)'); g.fillStyle = c; dot(g, cx, cy, r + soft); g.fill(); };
/** a ruby in its setting, and the pivot that turns in it */
const jewel = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 1.35, set = true) => {
  if (set) { const c = g.createLinearGradient(x - r, y - r, x + r, y + r); c.addColorStop(0, rgb(METAL.brass[3])); c.addColorStop(0.5, rgb(METAL.brass[1])); c.addColorStop(1, rgb(METAL.brass[0])); g.fillStyle = c; dot(g, x, y, r * 1.42); g.fill(); }
  const c = g.createRadialGradient(x + r * 0.35, y + r * 0.45, r * 0.05, x, y, r); c.addColorStop(0, '#ff6f86'); c.addColorStop(0.45, '#d0163f'); c.addColorStop(1, '#5c0519'); g.fillStyle = c; dot(g, x, y, r); g.fill();
  g.fillStyle = '#d9dfe4'; dot(g, x, y, r * 0.3); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; dot(g, x - r * 0.42, y - r * 0.46, r * 0.2); g.fill();
};
/** what a hand can take: blue, with a light rim */
const cap = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 1.6, on = false) => { g.fillStyle = 'rgba(3,5,8,.5)'; dot(g, x + 0.35, y + 0.5, r + 0.3); g.fill(); g.fillStyle = on ? '#fff' : '#e9f0ff'; dot(g, x, y, r + 0.28); g.fill(); g.fillStyle = C.move; dot(g, x, y, r); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; dot(g, x - r * 0.3, y - r * 0.35, r * 0.34); g.fill(); };
const screw = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 1.3, at = 0.6) => { g.fillStyle = 'rgba(0,0,0,.45)'; dot(g, x, y, r * 1.3); g.fill(); g.save(); g.translate(x, y); g.fillStyle = brushed(g, 'steel'); dot(g, 0, 0, r); g.fill(); g.strokeStyle = '#1a1d21'; g.lineWidth = r * 0.32; line(g, [-r * 0.8 * Math.cos(at), -r * 0.8 * Math.sin(at)], [r * 0.8 * Math.cos(at), r * 0.8 * Math.sin(at)]); g.restore(); };
/** warm light where something has just sounded */
const glow = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ v, c = [255, 214, 140]) => { if (v <= 0.01) return; g.save(); g.globalCompositeOperation = 'lighter'; const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, rgb(c, 0.85 * v)); k.addColorStop(0.35, rgb(c, 0.35 * v)); k.addColorStop(1, rgb(c, 0)); g.fillStyle = k; dot(g, x, y, r); g.fill(); g.restore(); };
/** a gear, turned by A, Z layers up. HOT: how much of all there is its teeth carry, 0 to 1, where it stands under too much */
function wheel(/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ n, /** @type {number} */ a, z = 0, m = 'brass', solid = false, hot = 0, px = 5) {
  const k = gear(n, solid); shade(g, x, y, k.r + 0.6, z, 0.5); g.save(); g.translate(x, y);
  // (its thickness, seen past its edge)
  g.save(); g.translate(0.22, 0.34); g.rotate(a); g.fillStyle = rgb(tone(m, 0.06)); g.fill(k.p, 'evenodd'); g.restore();
  g.rotate(a); g.fillStyle = brushed(g, m, a, z * 0.03); g.fill(k.p, 'evenodd');
  // (each edge by the way it faces, where one is wide enough to be seen)
  g.lineWidth = Math.max(0.16, 0.8 / px); const W = k.ways.length; k.ways.forEach((/** @type {Path2D} */ p, /** @type {number} */ i) => { const c = Math.cos(i / W * TAU + a - LIGHT); g.strokeStyle = c > 0 ? rgb(METAL[m][3], 0.12 + 0.88 * c ** 3) : rgb(METAL[m][0], 0.2 + 0.6 * -c); g.stroke(p); });
  g.rotate(-a);
  const rr = k.r - 1.9; g.lineWidth = 0.16; g.strokeStyle = 'rgba(0,0,0,.28)'; dot(g, 0, 0, rr); g.stroke(); g.strokeStyle = rgb(METAL[m][3], 0.35); dot(g, 0.1, 0.14, rr); g.stroke();
  if (hot > 0.02) { g.globalAlpha = hot; g.strokeStyle = C.hot; g.lineWidth = 1.5; dot(g, 0, 0, k.r - 0.2); g.stroke(); }
  g.restore(); return k;
}

// ---------------------------------------------------------------- where things are, that the plate does not say
/** the way a disc's comb lies, a snail's lever: where the least is under it. From the plate's first look, so they do not jump about */
const looks = new WeakMap();
function look(/** @type {any} */ s, /** @type {any} */ P) {
  if (looks.has(P)) return looks.get(P); const comb = new Map(), lever = new Map(), taken = P.all.map((/** @type {any} */ o) => ({ x: o.x, y: o.y, r: o.r, z: o.z, id: o.id }));
  const free = (/** @type {any} */ v, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ z) => { let best = 0, least = 1e9; for (let k = 0; k < 16; ++k) { const a = (k * 5 % 16) / 16 * TAU - 0.3; let bad = 0; for (let d = from; d <= to; d += 3) { const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d; if (x < 3 || y < 3 || x > SIZE - 3 || y > SIZE - 3) bad += 6; for (const o of taken) if (o.id !== v.id && o.z >= z) bad += Math.max(0, o.r + 3 - Math.hypot(x - o.x, y - o.y)); for (const f of Pl.FIXED) bad += Math.max(0, f.r + 3 - Math.hypot(x - f.x, y - f.y)); } if (bad < least - 0.01) { least = bad; best = a; } } return best; };
  for (const v of P.order) { if (v.kind === 'pins') comb.set(v.id, free(v, 6, 21, v.top)); if (v.kind === 'snail') lever.set(v.id, free(v, 8, 17, v.top)); }
  const out = { comb, lever }; looks.set(P, out); return out;
}
const laneR = (/** @type {number} */ tongue) => OUTER - LANE * tongue;
/** an arbor's turn on the picture, radians */
const angle = (/** @type {any} */ P, /** @type {number[]} */ at, /** @type {number} */ i) => P.arbors[i].dir * at[i] * TAU;
/** where a pin of V is: [x, y] @param {any} P @param {number[]} at @param {any} v @param {number} way @param {any} p */
const pinAt = (P, at, v, way, p) => { const a = way + P.arbors[v.arbor].dir * (at[v.arbor] - Pl.mod(p.turn - v.p.start, 1)) * TAU, r = laneR(p.tongue); return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r]; };
/** the turn a pin has when it is put at an angle A of the picture */
const pinTurn = (/** @type {any} */ P, /** @type {number[]} */ at, /** @type {any} */ v, /** @type {number} */ way, /** @type {number} */ a) => Pl.mod(at[v.arbor] - P.arbors[v.arbor].dir * (a - way) / TAU + v.p.start, 1);
/** the rocker between a cam and what it strikes: its pivot, its roller's end and its hammer's, RISE mm of cam under the roller */
const rocker = (/** @type {any} */ v, /** @type {number} */ rise) => {
  const to = (v.p.to || 0) * Math.PI / 180, put = (/** @type {number} */ d, /** @type {number} */ s) => [v.x + Math.cos(to) * d - Math.sin(to) * s, v.y + Math.sin(to) * d + Math.cos(to) * s], bend = 0.66, r = 6.1 + rise, pivot = [12.6, -0.6];
  const roll = [Math.cos(bend) * r, Math.sin(bend) * r], a0 = Math.atan2(Math.sin(bend) * 6.1 - pivot[1], Math.cos(bend) * 6.1 - pivot[0]), a1 = Math.atan2(roll[1] - pivot[1], roll[0] - pivot[0]), by = a1 - a0, h = [15.3 - pivot[0], -4.2 - pivot[1]], c = Math.cos(by * 1.25), s = Math.sin(by * 1.25);
  return { pivot: put(pivot[0], pivot[1]), roll: put(roll[0], roll[1]), head: put(pivot[0] + h[0] * c - h[1] * s, pivot[1] + h[0] * s + h[1] * c), to, bend };
};

// ---------------------------------------------------------------- what stands still: the plate, its light, what is let into it
/** @param {any} P @param {any} s @param {number} px of the canvas to a mm */
function ground(P, s, px) {
  const c = root.document.createElement('canvas'), g = /** @type {G} */ (c.getContext('2d')); c.width = c.height = Math.round(SIZE * px); g.scale(px, px);
  const base = g.createLinearGradient(8, 0, SIZE, SIZE); base.addColorStop(0, '#5d646d'); base.addColorStop(0.35, '#3b4048'); base.addColorStop(1, '#16181c'); g.fillStyle = base; g.fillRect(0, 0, SIZE, SIZE);
  // (perlage: small overlapping rounds, each brushed)
  const ring = root.document.createElement('canvas'), q = /** @type {G} */ (ring.getContext('2d')), R = 2.6; ring.width = ring.height = Math.ceil(R * 2 * px); q.scale(px, px); q.translate(R, R); const pc = q.createConicGradient(LIGHT, 0, 0); for (const [at, v] of [[0, 0.11], [0.12, 0.02], [0.3, 0], [0.5, 0.065], [0.7, 0], [0.88, 0.02], [1, 0.11]]) pc.addColorStop(at, `rgba(235,242,250,${v})`); q.fillStyle = pc; dot(q, 0, 0, R - 0.1); q.fill(); q.strokeStyle = 'rgba(0,0,0,.11)'; q.lineWidth = 0.18; q.stroke();
  for (let y = 0; y < SIZE + 3; y += 3.1) for (let x = (Math.round(y / 3.1) % 2) * 1.8; x < SIZE + 3; x += 3.6) g.drawImage(ring, x - R, y - R, R * 2, R * 2);
  const lamp = g.createRadialGradient(18, 8, 4, 30, 24, 120); lamp.addColorStop(0, 'rgba(255,246,226,.26)'); lamp.addColorStop(0.4, 'rgba(255,246,226,.05)'); lamp.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = lamp; g.fillRect(0, 0, SIZE, SIZE);
  // (each wheel turns in a recess cut for it)
  const sunk = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => { const k = g.createRadialGradient(x, y, r * 0.2, x, y, r); k.addColorStop(0, 'rgba(8,9,11,.5)'); k.addColorStop(0.93, 'rgba(8,9,11,.62)'); k.addColorStop(1, 'rgba(8,9,11,.3)'); g.fillStyle = k; dot(g, x, y, r); g.fill(); g.lineWidth = 0.22; g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x, y, r, Math.PI * 0.8, Math.PI * 1.75); g.stroke(); g.strokeStyle = 'rgba(220,230,240,.28)'; g.beginPath(); g.arc(x, y, r, -Math.PI * 0.2, Math.PI * 0.72); g.stroke(); };
  for (const o of P.all) if (o.what === 'gear' && o.z === 0) sunk(o.x, o.y, o.r + 2); sunk(47, 11.5, 9.9);
  // (the slot that the weight hangs in)
  const slot = g.createLinearGradient(4, 0, 12.4, 0); slot.addColorStop(0, 'rgba(0,0,0,.75)'); slot.addColorStop(1, 'rgba(12,13,16,.55)'); g.fillStyle = slot; g.beginPath(); g.roundRect(3.6, 30, 8.8, 76, 4.4); g.fill(); g.strokeStyle = 'rgba(220,230,240,.2)'; g.lineWidth = 0.2; g.stroke();
  for (const [x, y] of [[4, 4], [SIZE - 4, 4], [SIZE - 4, SIZE - 4], [20, SIZE - 4]]) screw(g, x, y, 1.5, x * 0.7 + y);
  return c;
}

// ---------------------------------------------------------------- the plate as it is now
/** @param {G} g scaled to mm @param {any} s @param {any} P @param {any} d
 * d: { px, at: [turns of each arbor], shaft, comb, slid, hammer: [], ring: [], struck: [], hot: [], load: [], lit(part, pin) => 0..1, ghost, chosen, over, hand, time, going, quiet } */
function draw(g, s, P, d) {
  const L = look(s, P), layers = /** @type {any[][]} */ ([]), put = (/** @type {number} */ z, /** @type {() => void} */ f) => { (layers[Math.round(z * 2)] ||= []).push(f); }, turn = (/** @type {number} */ i) => angle(P, d.at, i), hot = (/** @type {number} */ i) => (d.hot && d.hot[i]) || 0, link = (/** @type {number} */ i) => P.links.find((/** @type {any} */ l) => l.to === i);
  const first = P.first, fly = s.drive.fly;
  // the flywheel, under the first wheel: heavier, broader
  put(-0.5, () => { g.save(); g.translate(first.x, first.y); const w = 0.8 + fly / 100 * 2.4, r = 11.2; g.rotate(turn(0)); g.strokeStyle = brushed(g, 'dark', turn(0), 0.12); g.lineWidth = w; dot(g, 0, 0, r - w / 2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 0.18; dot(g, 0, 0, r); g.stroke(); for (let k = 0; k < 6; ++k) { const a = k / 6 * TAU; g.fillStyle = rgb(tone('steel', 0.5 + 0.35 * Math.cos(a + turn(0) - LIGHT))); dot(g, Math.cos(a) * (r - w / 2), Math.sin(a) * (r - w / 2), Math.min(0.9, w * 0.38)); g.fill(); } g.restore(); });
  put(0, () => { chainDown(g, s, d); wheel(g, first.x, first.y, 16, turn(0), 0, 'brass', false, hot(0), d.px); });
  put(1, () => escapement(g, s, first, turn(0), d));
  for (const v of P.order) {
    const base = v.kind === 'adder' ? 'rose' : v.kind === 'cross' || v.kind === 'snail' ? 'steel' : 'brass';
    put(v.z, () => wheel(g, v.x, v.y, v.teeth, v.gear.turn + turn(v.arbor), v.z, base, false, hot(v.arbor), d.px));
    if (v.kind === 'pins') { put(v.top, () => glass(g, v, P, d, L.comb.get(v.id))); put(v.top + 0.5, () => combs(g, s, v, P, d, L.comb.get(v.id))); }
    else if (v.kind === 'cam') { put(v.top, () => cam(g, v, P, d)); }
    else if (v.kind === 'snail') put(v.top, () => snail(g, v, P, d, L.lever.get(v.id)));
    else if (v.kind === 'cross') { put(v.z + 1, () => wheel(g, v.ox, v.oy, v.p.out, turn(v.out), v.z + 1, 'steel', false, hot(v.out), d.px)); put(v.top, () => cross(g, v, P, d)); }
    else if (v.kind === 'adder') { put(v.z + 1, () => wheel(g, v.x, v.y, v.p.teeth2, v.second != null ? turn(v.second) : 0, v.z + 1, 'steel', false, v.second != null ? hot(v.second) : 0, d.px)); put(v.z + 2, () => adder(g, v, P, d, hot(v.out))); const l = P.links.find((/** @type {any} */ q) => q.kind === 'chain' && q.part === v.id); if (l) put(v.z + 0.5, () => chain(g, l, P, d)); }
  }
  // (what is above everything: the light where teeth carry something, the jewels, what a hand can take)
  for (const z of Object.keys(layers).map(Number).sort((a, b) => a - b)) for (const f of layers[z]) f();
  for (const l of P.links) if (l.kind === 'teeth' && d.load) { const w = clamp(d.load[l.to] || 0, 0, 1.2), v = P.parts.get(l.part), under = P.all.some((/** @type {any} */ o) => o.z > l.z && Math.hypot(o.x - l.x, o.y - l.y) < o.r && !['disc'].includes(o.what)); if (v && !under) glow(g, l.x, l.y, 1.2 + w * 2.6, w * 0.8, w > 0.75 ? [255, 120, 60] : [255, 226, 170]); }
  jewel(g, first.x, first.y, 1.3); jewel(g, 47, 11.5, 1.1);
  for (const v of P.order) { const on = d.chosen === v.id || d.over === v.id; if (v.ox != null) jewel(g, v.ox, v.oy, 1.05); cap(g, v.x, v.y, 1.75, on); if (on) { g.strokeStyle = '#fff'; g.lineWidth = 0.35; dot(g, v.x, v.y, 3); g.stroke(); } }
  if (d.ghost) ghost(g, d.ghost, d);
  if (d.finger) glow(g, d.finger[0], d.finger[1], 5, 0.5, [255, 255, 255]);
}
/** what is in the hand: where it will go, where it is */
function ghost(/** @type {G} */ g, /** @type {any} */ q, /** @type {any} */ d) {
  g.save(); g.setLineDash([1.4, 1]); g.lineWidth = 0.5; g.strokeStyle = q.ok ? '#fff' : C.hot; for (const o of q.shapes) { dot(g, o.x, o.y, o.r + (o.what === 'gear' ? 1 : 0)); g.stroke(); } g.setLineDash([]);
  if (q.by) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.7; dot(g, q.by.x, q.by.y, q.by.r + 1.6); g.stroke(); }
  if (q.meet) { g.strokeStyle = '#fff'; g.lineWidth = 0.7; dot(g, q.meet[0], q.meet[1], 1.6 + 0.5 * Math.sin((d.time || 0) / 120)); g.stroke(); } g.restore();
}
/** the weight on its chain, off the first wheel's drum */
function chainDown(/** @type {G} */ g, /** @type {any} */ s, /** @type {any} */ d) {
  const w = weightAt(s, d.wound), run = (d.at[0] * 2) % 1.4; g.save(); g.strokeStyle = rgb(tone('steel', 0.55)); g.lineWidth = 0.5; g.setLineDash([0.9, 0.5]); g.lineDashOffset = -run; line(g, [w.x, 26], [w.x, w.y - w.h / 2 - 1]); g.setLineDash([]);
  g.fillStyle = 'rgba(3,5,8,.55)'; g.beginPath(); g.roundRect(w.x - w.w / 2 + 0.7, w.y - w.h / 2 + 1, w.w, w.h, 0.8); g.fill(); const c = g.createLinearGradient(w.x - w.w / 2, 0, w.x + w.w / 2, 0); for (const [at, v] of [[0, 0.3], [0.25, 0.95], [0.5, 0.5], [1, 0.08]]) c.addColorStop(at, rgb(tone('bronze', v))); g.fillStyle = c; g.beginPath(); g.roundRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h, 0.8); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 0.2; for (const k of [0.16, 0.84]) line(g, [w.x - w.w / 2, w.y - w.h / 2 + w.h * k], [w.x + w.w / 2, w.y - w.h / 2 + w.h * k]);
  cap(g, w.x, w.y, 1.75, d.over === 'weight'); g.restore();
}
/** heavier is larger; WOUND, 0 to 1, is how far it has been drawn up */
const weightAt = (/** @type {any} */ s, wound = 0) => { const f = Math.log(s.drive.weight / 0.2) / Math.log(20); return { x: 8, y: 89 - wound * 42, w: 4.4 + f * 3, h: 7 + f * 9 }; };
const windFrom = (/** @type {number} */ y) => clamp((89 - y) / 42, 0, 1);
const flyAt = (/** @type {any} */ s) => { const a = Math.PI * (0.82 - 0.5 * s.drive.fly / 100); return { x: 17 + Math.cos(a) * 11.2, y: 25 + Math.sin(a) * 11.2 }; }, flyFrom = (/** @type {number} */ x, /** @type {number} */ y) => clamp((0.82 - Math.atan2(y - 25, x - 17) / Math.PI) / 0.5, 0, 1) * 100;
const studAt = (/** @type {any} */ s) => { const a = -Math.PI * (0.15 - 0.42 * s.drive.error / 190); return { x: 47 + Math.cos(a) * 9.6, y: 11.5 + Math.sin(a) * 9.6 }; }, studFrom = (/** @type {number} */ x, /** @type {number} */ y) => clamp((0.15 + Math.atan2(y - 11.5, x - 47) / Math.PI) / 0.42, 0, 1) * 190;
/** the escape wheel jumps a tooth each sixteenth, and a spring between it and the first wheel hands that on evenly. The balance says when */
function escapement(/** @type {G} */ g, /** @type {any} */ s, /** @type {any} */ f, /** @type {number} */ a, /** @type {any} */ d) {
  const jump = (d.pos + d.shaft) / 16 * TAU, x = f.x, y = f.y; shade(g, x, y, 6.6, 1, 0.45); g.save(); g.translate(x, y); g.rotate(jump);
  const k = once('escape', () => { const p = new Path2D(); for (let i = 0; i < 16; ++i) { const u = i / 16 * TAU, at = (/** @type {number} */ r, /** @type {number} */ o) => [r * Math.cos(u + o), r * Math.sin(u + o)]; p.lineTo(...at(5.3, -0.15)); p.lineTo(...at(6.9, 0.05)); p.lineTo(...at(6.9, 0.11)); p.lineTo(...at(5.3, 0.1)); } p.closePath(); const h = new Path2D(); for (let i = 0; i < 4; ++i) window_(h, 1.6, 4.5, i / 4 * TAU, TAU / 4, 0.8); p.addPath(h); return p; });
  g.fillStyle = brushed(g, 'steel', jump, 0.12); g.fill(k, 'evenodd'); g.lineWidth = 0.14; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke(k); g.restore();
  // (the spring between them, wound as far as one is before the other)
  g.save(); g.translate(x, y); g.strokeStyle = rgb(tone('steel', 0.8)); g.lineWidth = 0.22; g.beginPath(); const wind = clamp(jump - a, -0.6, 0.6); for (let i = 0; i <= 90; ++i) { const u = i / 90, r = 1.5 + 2.7 * u, q = a + u * TAU * 2.6 + wind * u; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke(); g.restore();
  // the balance: a swing each release, the fork over at each; its stud sets how unevenly
  const late = s.drive.error / 190, phase = d.pos * Math.PI, swing = d.going ? Math.sin(phase) : 0, bx = 47, by = 11.5, side = d.going ? Math.sign(Math.cos(phase + 0.35)) || 1 : 1;
  g.save(); g.translate(30.8, 16.4); g.rotate(-0.29 + side * 0.09); g.fillStyle = 'rgba(3,5,8,.4)'; g.fillRect(-1.5, 0.3, 11, 0.9); g.fillStyle = rgb(tone('steel', 0.72)); g.beginPath(); g.roundRect(-1, -0.5, 10.4, 1, 0.4); g.fill(); g.lineWidth = 0.9; g.strokeStyle = rgb(tone('steel', 0.66)); g.beginPath(); g.moveTo(-6.4, 5.2); g.quadraticCurveTo(-1.6, 2.6, -0.4, 0); g.quadraticCurveTo(-1.8, -3.4, -6.8, -3.4); g.stroke(); g.fillStyle = '#d0163f'; g.fillRect(-7.5, 4.6, 1.7, 1); g.fillRect(-8, -3.9, 1.7, 1); g.restore(); jewel(g, 30.8, 16.4, 0.8);
  shade(g, bx, by, 8.4, 1, 0.45); g.save(); g.translate(bx, by); g.rotate(swing * 2.4); g.strokeStyle = brushed(g, 'brass', swing * 2.4, 0.1); g.lineWidth = 1.3; dot(g, 0, 0, 7.8); g.stroke(); g.lineWidth = 0.9; line(g, [-7.4, 0], [7.4, 0]); for (let i = 0; i < 8; ++i) { const u = (i + 0.5) / 8 * TAU; g.fillStyle = rgb(tone('steel', 0.8)); dot(g, Math.cos(u) * 7.8, Math.sin(u) * 7.8, 0.42); g.fill(); } g.restore();
  g.save(); g.translate(bx, by); g.strokeStyle = 'rgba(214,226,238,.8)'; g.lineWidth = 0.18; g.beginPath(); for (let i = 0; i <= 140; ++i) { const u = i / 140, r = 1.3 + 4 * u, q = u * TAU * 5 + swing * 2.2 * (1 - u) + late * 0.6 * u; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke(); g.restore();
  // (the way that each stud goes, and how far)
  const way = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ b) => { for (const [w, c] of /** @type {[number, string][]} */ ([[1.1, 'rgba(3,5,8,.45)'], [0.42, 'rgba(255,255,255,.62)']])) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, r, a, b); g.stroke(); g.lineCap = 'butt'; } for (const e of [a, b]) { g.fillStyle = 'rgba(255,255,255,.8)'; dot(g, cx + Math.cos(e) * r, cy + Math.sin(e) * r, 0.5); g.fill(); } };
  way(f.x, f.y, 11.2, Math.PI * 0.32, Math.PI * 0.82); way(47, 11.5, 9.6, -Math.PI * 0.15, Math.PI * 0.27);
  const u = flyAt(s), t = studAt(s); cap(g, u.x, u.y, 1.3, d.over === 'fly'); cap(g, t.x, t.y, 1.3, d.over === 'error');
}
/** the disc of pins: glass, so that the wheel under it is seen */
function glass(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ way) {
  shade(g, v.x, v.y, DISC - 0.6, v.z, 0.22); g.save(); g.translate(v.x, v.y);
  const c = g.createLinearGradient(-DISC, -DISC, DISC, DISC); c.addColorStop(0, 'rgba(226,240,250,.30)'); c.addColorStop(0.42, 'rgba(200,220,235,.08)'); c.addColorStop(0.58, 'rgba(200,220,235,.05)'); c.addColorStop(1, 'rgba(8,14,20,.30)'); g.fillStyle = c; dot(g, 0, 0, DISC); g.fill();
  g.lineWidth = 0.1; for (let k = 0; k < TONGUES; k += 6) { g.strokeStyle = 'rgba(230,240,248,.17)'; dot(g, 0, 0, laneR(k)); g.stroke(); }
  const e = g.createConicGradient(LIGHT, 0, 0); for (const [at, a] of [[0, 0.95], [0.1, 0.4], [0.25, 0.16], [0.5, 0.5], [0.75, 0.16], [0.9, 0.4], [1, 0.95]]) e.addColorStop(at, `rgba(236,246,255,${a})`); g.strokeStyle = e; g.lineWidth = 0.55; dot(g, 0, 0, DISC - 0.3); g.stroke(); g.restore();
  const big = d.px > 4.4 ? 1 : 1.25; for (const p of v.p.pins) { const [x, y] = pinAt(P, d.at, v, way, p), r = (0.42 + p.high * 1.25) * big, l = d.lit(v.id, p.id); g.fillStyle = 'rgba(3,5,8,.5)'; dot(g, x + 0.3, y + 0.42, r); g.fill(); g.fillStyle = l > 0 ? rgb(mix([31, 107, 255], [255, 240, 205], l)) : C.move; dot(g, x, y, r); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; dot(g, x - r * 0.3, y - r * 0.35, r * 0.32); g.fill(); if (d.pin && d.pin.part === v.id && d.pin.id === p.id) { g.strokeStyle = '#fff'; g.lineWidth = 0.32; dot(g, x, y, r + 0.6); g.stroke(); } if (l) glow(g, x, y, 3.4, l); }
}
/** the comb over it: the tongues lie along the rings, their tips on one line from the middle out. It rises when they are lifted, and slides with the snail */
function combs(/** @type {G} */ g, /** @type {any} */ s, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ way) {
  const dir = P.arbors[v.arbor].dir, q = P.order.filter((/** @type {any} */ x) => x.kind === 'pins').indexOf(v), ring = d.ring || []; g.save(); g.translate(v.x, v.y); g.rotate(way); g.scale(1, dir); g.translate(d.slid * LANE * -1, 0);
  const lift = clamp(d.comb, -0.05, 0.3), top = laneR(TONGUES - 1) - 0.4, wide = OUTER - top + 0.6, long = (/** @type {number} */ i) => 6.6 + (TONGUES - 1 - i) * 0.13, foot = 10.2;
  g.fillStyle = 'rgba(3,5,8,.38)'; g.fillRect(top + 0.6 + lift * 2, 1.2, wide, foot + 1.2);
  for (let i = 0; i < TONGUES; ++i) { const x = laneR(i), l = clamp((ring[q * TONGUES + i] || 0) / 255 * 2.2, 0, 1), shake = l * 0.16 * Math.sin((d.time || 0) * (0.05 + i * 0.004)); g.fillStyle = l > 0.02 ? rgb(mix(tone('steel', 0.55 + (i % 2) * 0.1), [255, 226, 160], l * 0.9)) : rgb(tone('steel', 0.55 + (i % 2) * 0.12)); g.beginPath(); g.moveTo(x - 0.14 + shake, 0); g.lineTo(x + 0.14 + shake, 0); g.lineTo(x + 0.15, foot); g.lineTo(x - 0.15, foot); g.fill(); if (long(i) < foot) { g.fillStyle = 'rgba(20,24,30,.25)'; g.fillRect(x - 0.15, long(i), 0.3, foot - long(i)); } }
  // (its foot, screwed to a cock that stands off the plate: clamped or on its springs)
  const c = g.createLinearGradient(top, foot, OUTER, foot + 3.6); c.addColorStop(0, rgb(tone('steel', 0.9))); c.addColorStop(0.5, rgb(tone('steel', 0.5))); c.addColorStop(1, rgb(tone('steel', 0.24))); g.fillStyle = c; g.beginPath(); g.roundRect(top, foot - 0.4, wide, 3.6, 0.7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.15; g.stroke();
  for (const x of [top + 1.7, OUTER - 1.3]) { g.fillStyle = '#23272c'; dot(g, x, foot + 1.4, 0.8); g.fill(); if (s.comb.held) { g.fillStyle = rgb(tone('brass', 0.8)); dot(g, x, foot + 1.4, 0.62); g.fill(); } }
  g.restore();
}
function cam(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const p = v.p, i = P.order.filter((/** @type {any} */ x) => x.kind === 'cam').indexOf(v), rise = clamp((d.hammer[i] || 0) / 8 * 11, 0, 5), k = rocker(v, rise), dir = P.arbors[v.arbor].dir, hit = clamp((d.struck[i] || 0) * 1.6, 0, 1), o = v.sounder, lit = d.sound(v.id);
  // what it strikes
  shade(g, o.x, o.y, o.r - 0.4, 1, 0.5); g.save(); g.translate(o.x + lit * 0.25 * Math.sin((d.time || 0) * 0.09), o.y);
  if (p.what === 'drum') { g.fillStyle = brushed(g, 'rose', 0, 0.05); dot(g, 0, 0, o.r); g.fill(); const c = g.createRadialGradient(-2.6, -3, 0.5, 0, 0, o.r - 1); c.addColorStop(0, '#fff6e4'); c.addColorStop(0.6, '#e4d2ae'); c.addColorStop(1, '#a98f63'); g.fillStyle = c; dot(g, 0, 0, o.r - 1.2); g.fill(); g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 0.2; dot(g, 0, 0, o.r - 2.4); g.stroke(); for (let n = 0; n < 8; ++n) { g.fillStyle = rgb(tone('steel', 0.75)); dot(g, Math.cos(n / 8 * TAU + 0.2) * (o.r - 0.6), Math.sin(n / 8 * TAU + 0.2) * (o.r - 0.6), 0.34); g.fill(); } }
  else if (p.what === 'bell') { const small = clamp(1.12 - p.hz / 4000, 0.62, 1) * o.r; for (const [r, m, l] of [[small, 'bronze', 0.02], [small * 0.8, 'bronze', 0.1], [small * 0.5, 'bronze', 0.2]]) { g.fillStyle = brushed(g, m, 0, l); dot(g, 0, 0, r); g.fill(); g.strokeStyle = 'rgba(60,34,6,.45)'; g.lineWidth = 0.16; g.stroke(); } screw(g, 0, 0, 1, 0.4); }
  else { g.rotate(k.to + Math.PI / 2); const w = o.r * 1.75, h = clamp(1.3 - p.hz / 2200, 0.55, 1.1) * o.r * 1.05; g.fillStyle = 'rgba(3,5,8,.4)'; g.beginPath(); g.roundRect(-w / 2 + 0.5, -h / 2 + 0.7, w, h, 1); g.fill(); const c = g.createLinearGradient(-w / 2, -h, w / 2, h); c.addColorStop(0, '#d79a5c'); c.addColorStop(0.5, '#a9692f'); c.addColorStop(1, '#5d3413'); g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 1); g.fill(); g.strokeStyle = 'rgba(60,28,8,.3)'; g.lineWidth = 0.16; for (let n = 1; n < 6; ++n) { g.beginPath(); g.moveTo(-w / 2 + 0.5, -h / 2 + h * n / 6); g.quadraticCurveTo(0, -h / 2 + h * (n + (n % 2 ? 0.5 : -0.4)) / 6, w / 2 - 0.5, -h / 2 + h * n / 6); g.stroke(); } g.fillStyle = '#3a200c'; g.fillRect(-w * 0.34, -0.45, w * 0.68, 0.9); }
  g.restore(); glow(g, o.x, o.y, o.r * 1.5, Math.max(lit, hit * 0.6)); if (d.over === 'to' + v.id || d.chosen === v.id) cap(g, o.x, o.y, 1.3, d.over === 'to' + v.id);
  // the cam, and its rocker
  const a = k.to + k.bend + dir * d.at[v.arbor] * TAU; shade(g, v.x, v.y, 6.4, 1, 0.5); g.save(); g.translate(v.x, v.y); const shape = camShape(p); g.save(); g.translate(0.24, 0.36); g.rotate(a); g.scale(1, dir); g.fillStyle = rgb(tone('steel', 0.08)); g.fill(shape); g.restore(); g.rotate(a); g.fillStyle = brushed(g, 'steel', a, 0.08); g.save(); g.scale(1, dir); g.fill(shape); g.lineWidth = 0.2; g.strokeStyle = 'rgba(255,255,255,.65)'; g.stroke(shape); g.restore(); g.restore();
  g.lineCap = 'round'; g.lineJoin = 'round'; for (const [off, w, c] of /** @type {[number, number, string][]} */ ([[0.55, 1.5, 'rgba(3,5,8,.45)'], [0, 1.5, rgb(tone('steel', 0.4))], [-0.12, 0.75, rgb(tone('steel', 0.85))]])) { g.strokeStyle = c; g.lineWidth = w; line(g, [k.roll[0] + off, k.roll[1] + off], [k.pivot[0] + off, k.pivot[1] + off], [k.head[0] + off, k.head[1] + off]); } g.lineCap = 'butt';
  jewel(g, k.roll[0], k.roll[1], 0.95, false); screw(g, k.pivot[0], k.pivot[1], 1); g.fillStyle = p.what === 'drum' ? '#efe7d6' : rgb(tone('brass', 0.7)); dot(g, k.head[0], k.head[1], 1.35); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 0.18; g.stroke();
}
function snail(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ way) {
  const dir = P.arbors[v.arbor].dir, a = way + dir * (d.at[v.arbor] + Pl.stood(P, v)) * TAU, shape = snailShape(v.p), here = snailEdge(v.p)(d.at[v.arbor] + Pl.stood(P, v) + 1e-4), n = v.p.stairs.length; shade(g, v.x, v.y, 7, v.z, 0.45);
  g.save(); g.translate(v.x, v.y); g.save(); g.translate(0.24, 0.36); g.rotate(a); g.scale(1, dir); g.fillStyle = rgb(tone('steel', 0.08)); g.fill(shape); g.restore(); g.rotate(a); g.fillStyle = brushed(g, 'brass', a, 0.12); g.save(); g.scale(1, dir); g.fill(shape); g.lineWidth = 0.22; g.strokeStyle = 'rgba(255,248,226,.8)'; g.stroke(shape); g.restore();
  g.rotate(-a); g.font = `700 2.6px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < n; ++i) { const u = a - dir * (i + 0.5) / n * TAU, r = 4.4; g.fillStyle = 'rgba(40,24,6,.85)'; g.fillText((v.p.stairs[i] > 0 ? '+' : '') + String(v.p.stairs[i]).replace('-', '−'), Math.cos(u) * r, Math.sin(u) * r); } g.restore();
  // (the lever that feels it, and carries the combs)
  const x = v.x + Math.cos(way) * (here + 0.8), y = v.y + Math.sin(way) * (here + 0.8), ox = v.x + Math.cos(way + 0.5) * 15.5, oy = v.y + Math.sin(way + 0.5) * 15.5; g.lineCap = 'round'; g.strokeStyle = 'rgba(3,5,8,.45)'; g.lineWidth = 1.3; line(g, [x + 0.5, y + 0.6], [ox + 0.5, oy + 0.6]); g.strokeStyle = rgb(tone('steel', 0.7)); g.lineWidth = 1.1; line(g, [x, y], [ox, oy]); g.lineCap = 'butt'; jewel(g, x, y, 0.8, false); screw(g, ox, oy, 1.2);
}
function cross(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const n = v.p.slots, k = starShape(n), to = (v.p.to || 0) * Math.PI / 180, dir = P.arbors[v.arbor].dir, crank = to + dir * (d.at[v.arbor] - v.p.when) * TAU, zero = P.arbors[v.out].cross.zero, star = to + Math.PI - dir * (d.at[v.out] + zero) * TAU;
  shade(g, v.ox, v.oy, k.R - 0.5, v.z + 1, 0.45); g.save(); g.translate(v.ox, v.oy); g.save(); g.translate(0.24, 0.36); g.rotate(star); g.fillStyle = rgb(tone('steel', 0.08)); g.fill(k.p); g.restore(); g.rotate(star); g.fillStyle = brushed(g, 'steel', star, 0.16); g.fill(k.p); g.lineWidth = 0.22; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke(k.p); g.restore();
  g.save(); g.translate(v.x, v.y); g.rotate(crank); shade(g, 0, 0, k.lock, 1, 0.3); g.fillStyle = brushed(g, 'brass', crank, 0.1); g.beginPath(); g.arc(0, 0, k.lock, Math.PI / 2 - Math.PI / n + 0.1, TAU - Math.PI / 2 + Math.PI / n - 0.1); g.closePath(); g.fill(); g.lineWidth = 0.18; g.strokeStyle = 'rgba(255,248,226,.7)'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = rgb(tone('brass', 0.6)); g.lineCap = 'round'; line(g, [0, 0], [k.crank, 0]); g.lineCap = 'butt'; g.restore(); jewel(g, v.x + Math.cos(crank) * k.crank, v.y + Math.sin(crank) * k.crank, 0.62, false);
  if (d.chosen === v.id || d.over === 'to' + v.id) cap(g, v.ox, v.oy, 1.3, d.over === 'to' + v.id);
}
/** the adder: two wheels face each other, small ones roll between, and what carries those has half of each */
function adder(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ hot) {
  const a = angle(P, d.at, v.out), k = wheel(g, v.x, v.y, v.p.out, a, v.z + 2, 'rose', false, hot, d.px), own = angle(P, d.at, v.arbor) - a; g.save(); g.translate(v.x, v.y); g.rotate(a);
  for (let i = 0; i < 3; ++i) { g.save(); g.rotate(i / 3 * TAU + 0.35); g.translate(k.r * 0.52, 0); const w = 2.1, h = 1.35; g.fillStyle = 'rgba(3,5,8,.4)'; g.fillRect(-h / 2 + 0.3, -w / 2 + 0.4, h, w); g.fillStyle = rgb(tone('steel', 0.72)); g.fillRect(-h / 2, -w / 2, h, w); g.strokeStyle = 'rgba(16,18,22,.7)'; g.lineWidth = 0.17; for (let q = 0; q < 5; ++q) { const y = -w / 2 + w * Pl.mod(q / 5 + own * 0.8, 1); line(g, [-h / 2, y], [h / 2, y]); } g.restore(); } g.restore();
}
function chain(/** @type {G} */ g, /** @type {any} */ l, /** @type {any} */ P, /** @type {any} */ d) {
  const far = Math.hypot(l.x2 - l.x, l.y2 - l.y), a = Math.atan2(l.y2 - l.y, l.x2 - l.x), ra = 3.4, rb = Math.min(l.rb, 7) * ra / 8 + 1.2, slope = Math.asin(clamp((ra - rb) / Math.max(1, far), -1, 1)); if (far < 1) return;
  const run = Pl.mod(angle(P, d.at, l.a) * ra, 1.3), at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ u) => [x + Math.cos(u) * r, y + Math.sin(u) * r];
  for (const [w, c, dash] of /** @type {[number, string, number[]][]} */ ([[1.1, 'rgba(3,5,8,.5)', []], [0.85, rgb(tone('steel', 0.32)), []], [0.62, rgb(tone('steel', 0.85)), [0.8, 0.5]]])) { g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash); g.lineDashOffset = -run; g.beginPath(); const s = a - Math.PI / 2 + slope, e = a + Math.PI / 2 - slope; g.moveTo(...at(l.x, l.y, ra, s)); g.lineTo(...at(l.x2, l.y2, rb, s)); g.arc(l.x2, l.y2, rb, s, e); g.lineTo(...at(l.x, l.y, ra, e)); g.arc(l.x, l.y, ra, e, s + TAU); g.stroke(); } g.setLineDash([]);
  const h = hookAt(l); cap(g, h.x, h.y, 1.3, d.over === 'hook' + l.part);
}
/** the end of a chain that a hand takes: beside the arbor it is on */
const hookAt = (/** @type {any} */ l) => { const a = Math.atan2(l.y2 - l.y, l.x2 - l.x); return { x: l.x + Math.cos(a) * 5.6, y: l.y + Math.sin(a) * 5.6 }; };

// ---------------------------------------------------------------- a part as a small picture, for the tray
/** @param {HTMLCanvasElement} c @param {string} kind @param {number} size css px @param {number} dpr */
function part(c, kind, size, dpr, F = root.S88Fourth) {
  const g = /** @type {G} */ (c.getContext('2d')), wide = /** @type {Record<string, number>} */ ({ gear: 21, pins: 36, cam: 37, cross: 34, snail: 24, adder: 21 })[kind], px = size * dpr / wide; c.width = c.height = Math.round(size * dpr);
  const s = F.read({ parts: [{ ...F.part(kind, 2, kind === 'pins' ? { pins: Array.from({ length: 14 }, (_, i) => ({ id: i + 1, turn: i / 14, high: 0.14 + (i % 3) * 0.09, tongue: (i * 7) % 21 })) } : kind === 'cam' ? { what: 'bell', falls: [{ turn: 0, high: 0.32 }, { turn: 0.4, high: 0.2 }, { turn: 0.7, high: 0.3 }] } : {}), x: 50, y: 60 }] }), P = Pl.plate(s), v = P.parts.get(2);
  const mid = kind === 'cam' ? 11.5 : kind === 'cross' ? 7 : 0; g.setTransform(px, 0, 0, px, (wide / 2 - 50 - mid) * px, (wide / 2 - 60) * px);
  const at = P.arbors.map(() => 0.06), d = { px, at, slid: 0, comb: 0, hammer: [0.6], struck: [], ring: [], lit: () => 0, sound: () => 0, time: 0 }, base = kind === 'adder' ? 'rose' : kind === 'cross' || kind === 'snail' ? 'steel' : 'brass';
  wheel(g, v.x, v.y, v.teeth, 0.1, 0, base, false, 0, px); if (kind === 'pins') { glass(g, v, P, d, 0.4); combs(g, s, v, P, d, 0.4); } else if (kind === 'cam') cam(g, v, P, d); else if (kind === 'snail') snail(g, v, P, d, -0.6); else if (kind === 'cross') { wheel(g, v.ox, v.oy, v.p.out, 0, 1, 'steel', false, 0, px); cross(g, v, P, d); } else if (kind === 'adder') adder(g, v, P, d, 0);
}

// ---------------------------------------------------------------- the strip: a turn of what is in hand, opened out
/** @param {number} W @param {number} H @param {any} p the part */
function strip(W, H, p) {
  const left = 38, top = 10, right = 12, h = H - top - 24, w = W - left - right, rows = p.kind === 'pins' ? TONGUES : 1, row = h / rows, n = p.kind === 'snail' ? p.stairs.length : 0;
  return { W, H, left, top, w, h, row, n, kind: p.kind, x: (/** @type {number} */ u) => left + 5 + u * (w - 5), at: (/** @type {number} */ x) => (x - left - 5) / (w - 5),
    y: (/** @type {any} */ q) => (p.kind === 'pins' ? top + (TONGUES - 0.5 - q.tongue) * row : top + h - 6 - (q.high / 0.4) * (h - 14)), lane: (/** @type {number} */ y) => clamp(Math.round(TONGUES - 0.5 - (y - top) / row), 0, TONGUES - 1), high: (/** @type {number} */ y) => clamp((top + h - 6 - y) / (h - 14) * 0.4, 0.04, 0.4), stair: (/** @type {number} */ y) => clamp(Math.round((top + h / 2 - y) / (h / 25)), -12, 12) };
}
/** @param {G} g @param {any} S @param {any} p the part @param {any} d { here: 0..1 | null, beats: how many sixteenths a turn, name(tongue), how(id), lit(id), pin, slid } */
function drawStrip(g, S, p, d) {
  g.font = `600 12px ${FONT}`; g.textBaseline = 'middle'; const b = d.beats, every = b > 64 ? 16 : b > 34 ? 4 : b > 0 ? 1 : 0;
  if (S.kind !== 'snail' && every) for (let k = 0; k < b - 1e-6; k += every) { const x = S.x(k / b), bar = Math.abs(k / 4 - Math.round(k / 4)) < 1e-6; g.strokeStyle = bar ? '#b4bcbd' : '#dde1e1'; g.lineWidth = 1; line(g, [Math.round(x) + 0.5, S.top], [Math.round(x) + 0.5, S.top + S.h]); if (bar || b < 9) { g.fillStyle = C.soft; g.textAlign = 'center'; g.fillText(String(Math.round(k) + 1), x, S.top + S.h + 13); } }
  if (S.kind === 'pins') {
    /** @type {[string, number, boolean][]} */ const said = [];
    for (let i = 0; i < TONGUES; ++i) { const y = S.top + (TONGUES - 0.5 - i) * S.row, name = d.name(i), root_ = i === 0 || name.startsWith(d.name(0).replace(/-?\d+$/, '')) && /^[A-G]#?-?\d+$/.test(name) && name.replace(/-?\d+$/, '') === d.name(0).replace(/-?\d+$/, ''); if (root_) { g.fillStyle = 'rgba(28,30,33,.05)'; g.fillRect(S.left, y - S.row / 2, S.w, S.row); } if (root_ || i % 4 === 2 && S.row > 7) said.push([name, y, root_]); g.strokeStyle = '#eceeee'; line(g, [S.left, Math.round(y + S.row / 2) + 0.5], [S.left + S.w, Math.round(y + S.row / 2) + 0.5]); }
    // (the names of the scale's first note, and others where there is room between them)
    g.textAlign = 'right'; for (const [name, y, root_] of said) if (root_ || said.every(q => !q[2] || Math.abs(q[1] - y) > 13)) { g.fillStyle = root_ ? C.ink : C.soft; g.fillText(name, S.left - 5, y); }
    for (const q of p.pins) { const x = S.x(Pl.mod(q.turn - p.start, 1)), y = S.y(q), r = 3.4 + q.high * 13, miss = d.how(q.id), l = d.lit(q.id); g.fillStyle = miss ? '#fff' : l > 0 ? rgb(mix([31, 107, 255], [255, 122, 40], l)) : C.move; dot(g, x, y, r); g.fill(); if (miss) { g.strokeStyle = C.move; g.lineWidth = 1.6; g.stroke(); line(g, [x - r * 0.6, y + r * 0.6], [x + r * 0.6, y - r * 0.6]); } if (d.pin === q.id) { g.strokeStyle = C.ink; g.lineWidth = 2; dot(g, x, y, r + 3); g.stroke(); } }
  } else if (S.kind === 'cam') {
    const edge = camEdge(p), y = (/** @type {number} */ r) => S.top + S.h - 6 - (r - 5) / 11 / 0.4 * (S.h - 14); g.beginPath(); g.moveTo(S.x(0), S.top + S.h); for (let i = 0; i <= 400; ++i) g.lineTo(S.x(i / 400), y(edge(i / 400 * 0.99999))); g.lineTo(S.x(1), S.top + S.h); g.closePath(); const c = g.createLinearGradient(0, S.top, 0, S.top + S.h); c.addColorStop(0, '#c9d0d4'); c.addColorStop(1, '#8e979d'); g.fillStyle = c; g.fill(); g.strokeStyle = C.soft; g.lineWidth = 1; g.stroke();
    for (const q of p.falls) { const x = S.x(Pl.mod(q.turn - p.start, 1)), Y = S.y(q), l = d.lit(q.id); g.fillStyle = l > 0 ? rgb(mix([31, 107, 255], [255, 122, 40], l)) : C.move; dot(g, x, Y, 7); g.fill(); if (d.pin === q.id) { g.strokeStyle = C.ink; g.lineWidth = 2; dot(g, x, Y, 10); g.stroke(); } }
  } else if (S.kind === 'snail') {
    const w = S.w / S.n, mid = S.top + S.h / 2, u = S.h / 25; g.strokeStyle = '#b4bcbd'; g.lineWidth = 1; line(g, [S.left, Math.round(mid) + 0.5], [S.left + S.w, Math.round(mid) + 0.5]);
    p.stairs.forEach((/** @type {number} */ v, /** @type {number} */ i) => { const x = S.left + i * w, y = mid - v * u, now = d.stair === i; g.fillStyle = now ? 'rgba(255,122,40,.35)' : 'rgba(140,150,156,.35)'; g.fillRect(x + 3, Math.min(mid, y), w - 6, Math.max(2, Math.abs(y - mid))); g.fillStyle = C.move; g.beginPath(); g.roundRect(x + 3, y - 4, w - 6, 8, 4); g.fill(); if (d.pin === i) { g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); } g.fillStyle = C.ink; g.textAlign = 'center'; g.fillText((v > 0 ? '+' : '') + String(v).replace('-', '−'), x + w / 2, y > S.top + 24 ? y - 14 : y + 16); });
  }
  if (d.here != null && S.kind !== 'snail') { const x = S.x(Pl.mod(d.here, 1)); g.strokeStyle = C.hot; g.lineWidth = 2; line(g, [x, S.top - 4], [x, S.top + S.h]); }
}
root.S88FourthArt = { C, SIZE, look, ground, draw, part, strip, drawStrip, pinAt, pinTurn, laneR, weightAt, windFrom, flyAt, flyFrom, studAt, studFrom, hookAt, rocker, camEdge, OUTER, LANE };
})(window);
