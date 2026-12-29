// MACHINE BUILDER, drawn (docs/FOURTH-HAND.md): the plate from above. Every wheel is put where the engine has it (or, at rest,
// where the teeth say), and its teeth are the ones it is reckoned with (ui/machine-builder-teeth.js), so what is seen to touch is
// what touches. The pens and the metal are ui/machine-builder-metal.js, the drums and cymbals ui/machine-builder-struck.js.
// What stands still is drawn once (ground). Blue is what can be moved, and nothing else is. Lengths are mm on the plate.
// Defines window.S88MachineArt { ground, draw, part, and where things are: weightAt, flyAt, studAt, hookAt, sideAt }.
(function (/** @type {any} */ root) {
'use strict';
const K = root.S88MachineMetal, Pl = root.S88MachinePlate, { W, H, DISC, ARM, FIRST } = Pl;
const { TAU, LIGHT, C, METAL, clamp, rgb, tone, mix, lit, once, dot, disc, ring, line, bar, brushed, shade, jewel, cap, screw, glow, plateOf, window_, wheel } = K;
/** @typedef {CanvasRenderingContext2D} G */
const TONGUES = 49, OUTER = 25, LANE = 0.36, BALANCE = { x: 47, y: 11.5 }, FLY = 11.2, STUD = 9.6;
const rad = (/** @type {number} */ d) => d * Math.PI / 180;
const laneR = (/** @type {number} */ lane) => OUTER - LANE * lane;
/** an arbor's turn on the picture, radians */
const angle = (/** @type {any} */ P, /** @type {number[]} */ at, /** @type {number} */ i) => P.arbors[i].dir * at[i] * TAU;

// ---------------------------------------------------------------- where things are, that the plate does not say
/** the way a disc's comb lies: where the least is under it. From the plate's first look, so that it does not jump about */
const looks = new WeakMap();
function look(/** @type {any} */ P) {
  if (looks.has(P)) return looks.get(P);
  const comb = new Map();
  for (const v of P.order) if (v.kind === 'box') {
    let least = 1e9;
    for (let k = 0; k < 16; ++k) {
      const a = (k * 5 % 16) / 16 * TAU - 0.3; let bad = 0;
      for (let d = 8; d <= DISC + 4; d += 3) {
        const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d;
        if (x < 4 || y < 4 || x > W - 4 || y > H - 4) bad += 6;
        for (const o of P.all) if (o.id !== v.id && o.z >= v.top) bad += Math.max(0, o.r + 3 - Math.hypot(x - o.x, y - o.y));
        for (const f of Pl.FIXED) bad += Math.max(0, f.r + 3 - Math.hypot(x - f.x, y - f.y));
      }
      if (bad < least - 0.01) { least = bad; comb.set(v.id, a); }
    }
  }
  looks.set(P, comb); return comb;
}
/** (where it hangs and how far it goes, mm: low, and still in a phone's first view) */
const HANGS = 86, RISES = 40;
/** heavier is larger; WOUND, 0 to 1, is how far it has been drawn up */
const weightAt = (/** @type {any} */ s, wound = 0) => { const f = Math.log(s.drive.weight / 0.2) / Math.log(40); return { x: 8, y: HANGS - wound * RISES, w: 4.6 + f * 3.4, h: 8 + f * 11 }; };
const windFrom = (/** @type {number} */ y) => clamp((HANGS - y) / RISES, 0, 1);
const flyAt = (/** @type {any} */ s) => { const a = Math.PI * (0.82 - 0.5 * s.drive.fly / 100); return { x: FIRST.x + Math.cos(a) * FLY, y: FIRST.y + Math.sin(a) * FLY }; };
const flyFrom = (/** @type {number} */ x, /** @type {number} */ y) => clamp((0.82 - Math.atan2(y - FIRST.y, x - FIRST.x) / Math.PI) / 0.5, 0, 1) * 100;
const studAt = (/** @type {any} */ s) => { const a = -Math.PI * (0.15 - 0.42 * s.drive.error / 190); return { x: BALANCE.x + Math.cos(a) * STUD, y: BALANCE.y + Math.sin(a) * STUD }; };
const studFrom = (/** @type {number} */ x, /** @type {number} */ y) => clamp((0.15 + Math.atan2(y - BALANCE.y, x - BALANCE.x) / Math.PI) / 0.42, 0, 1) * 190;
/** the end of an adder's chain that a hand takes: beside the arbor it is on */
const hookAt = (/** @type {any} */ l) => { const a = Math.atan2(l.y2 - l.y, l.x2 - l.x); return { x: l.x + Math.cos(a) * 5.6, y: l.y + Math.sin(a) * 5.6 }; };
/** what a part has beside it can be swung round it, by this; or null */
const sideAt = (/** @type {any} */ v) => (v.sounder ? { x: v.sounder.x, y: v.sounder.y } : ['cross', 'oval', 'chain'].includes(v.kind) ? { x: v.ox, y: v.oy } : null);

// ---------------------------------------------------------------- what stands still: the plate, its light, what is let into it
/** the bare plate: small overlapping rounds, each brushed */
const plates = new Map();
function bed(/** @type {number} */ px) {
  if (plates.has(px)) return plates.get(px);
  const c = root.document.createElement('canvas'), g = /** @type {G} */ (c.getContext('2d'));
  c.width = Math.round(W * px); c.height = Math.round(H * px); g.scale(px, px);
  const base = g.createLinearGradient(8, 0, W * 0.8, H * 1.3);
  base.addColorStop(0, '#666e78'); base.addColorStop(0.4, '#434952'); base.addColorStop(1, '#22262b'); g.fillStyle = base; g.fillRect(0, 0, W, H);
  const one = root.document.createElement('canvas'), q = /** @type {G} */ (one.getContext('2d')), R = 2.6;
  one.width = one.height = Math.ceil(R * 2 * px); q.scale(px, px); q.translate(R, R);
  const pc = q.createConicGradient(LIGHT, 0, 0);
  for (const [at, v] of [[0, 0.11], [0.12, 0.02], [0.3, 0], [0.5, 0.065], [0.7, 0], [0.88, 0.02], [1, 0.11]]) pc.addColorStop(at, `rgba(235,242,250,${v})`);
  disc(q, 0, 0, R - 0.1, pc); ring(q, 0, 0, R - 0.1, 'rgba(0,0,0,.11)', 0.18);
  for (let y = 0; y < H + 3; y += 3.1) for (let x = (Math.round(y / 3.1) % 2) * 1.8; x < W + 3; x += 3.6) g.drawImage(one, x - R, y - R, R * 2, R * 2);
  const lamp = g.createRadialGradient(40, 0, 4, 70, 20, 230);
  lamp.addColorStop(0, 'rgba(255,246,226,.24)'); lamp.addColorStop(0.45, 'rgba(255,246,226,.05)'); lamp.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = lamp; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(230,238,246,.35)'; g.lineWidth = 0.35; g.strokeRect(0.6, 0.6, W - 1.2, H - 1.2);
  if (plates.size > 2) plates.delete(plates.keys().next().value);
  plates.set(px, c); return c;
}
/** each wheel turns in a recess cut for it */
const sunk = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => {
  const k = g.createRadialGradient(x, y, r * 0.2, x, y, r);
  k.addColorStop(0, 'rgba(8,9,11,.5)'); k.addColorStop(0.93, 'rgba(8,9,11,.6)'); k.addColorStop(1, 'rgba(8,9,11,.3)'); disc(g, x, y, r, k);
  g.lineWidth = 0.22; g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x, y, r, Math.PI * 0.8, Math.PI * 1.75); g.stroke();
  g.strokeStyle = 'rgba(220,230,240,.28)'; g.beginPath(); g.arc(x, y, r, -Math.PI * 0.2, Math.PI * 0.72); g.stroke();
};
/** @param {any} P @param {number} px of the canvas to a mm */
function ground(P, px) {
  const c = root.document.createElement('canvas'), g = /** @type {G} */ (c.getContext('2d')), plain = bed(px);
  c.width = plain.width; c.height = plain.height; g.drawImage(plain, 0, 0); g.scale(px, px);
  for (const o of P.all) if (o.what === 'gear' && o.z === 0) sunk(g, o.x, o.y, o.r + 2);
  sunk(g, BALANCE.x, BALANCE.y, 9.9);
  // (the slot that the weight hangs in)
  const slot = g.createLinearGradient(4, 0, 12.4, 0); slot.addColorStop(0, 'rgba(0,0,0,.75)'); slot.addColorStop(1, 'rgba(12,13,16,.55)');
  g.fillStyle = slot; g.beginPath(); g.roundRect(3.4, 34, 9.2, 66, 4.6); g.fill(); g.strokeStyle = 'rgba(220,230,240,.2)'; g.lineWidth = 0.2; g.stroke();
  for (const [x, y] of [[4, 4], [W - 4, 4], [W - 4, H - 4], [4, H - 4], [W / 2, 4], [W / 2, H - 4]]) screw(g, x, y, 1.5, x * 0.7 + y);
  return c;
}

// ---------------------------------------------------------------- the movement: what turns the first wheel
/** the weight on its chain, off the first wheel's drum */
function weight(/** @type {G} */ g, /** @type {any} */ s, /** @type {any} */ d) {
  const w = weightAt(s, d.wound), run = (d.at[0] * 2) % 1.4, x = w.x - w.w / 2, y = w.y - w.h / 2;
  g.save(); g.strokeStyle = lit('steel', 0.55); g.lineWidth = 0.5; g.setLineDash([0.9, 0.5]); g.lineDashOffset = -run;
  line(g, [w.x, 26], [w.x, y - 1]); g.setLineDash([]);
  g.fillStyle = 'rgba(3,5,8,.55)'; g.beginPath(); g.roundRect(x + 0.7, y + 1, w.w, w.h, 0.8); g.fill();
  const c = g.createLinearGradient(x, 0, x + w.w, 0); for (const [at, v] of [[0, 0.3], [0.25, 0.95], [0.5, 0.5], [1, 0.08]]) c.addColorStop(at, lit('bronze', v));
  g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w.w, w.h, 0.8); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 0.2; for (const k of [0.16, 0.84]) line(g, [x, y + w.h * k], [x + w.w, y + w.h * k]);
  cap(g, w.x, w.y, 1.75, d.over === 'weight'); g.restore();
}
/** the flywheel, under the first wheel: heavier, broader */
function flywheel(/** @type {G} */ g, /** @type {any} */ s, /** @type {number} */ a) {
  const w = 0.8 + s.drive.fly / 100 * 2.4, r = FLY - w / 2;
  g.save(); g.translate(FIRST.x, FIRST.y); g.rotate(a); ring(g, 0, 0, r, brushed(g, 'dark', a, 0.12), w); ring(g, 0, 0, FLY, 'rgba(255,255,255,.22)', 0.18);
  for (let k = 0; k < 6; ++k) { const b = k / 6 * TAU; disc(g, Math.cos(b) * r, Math.sin(b) * r, Math.min(0.9, w * 0.38), lit('steel', 0.5 + 0.35 * Math.cos(b + a - LIGHT))); }
  g.restore();
}
const escapeWheel = () => once('escape', () => {
  const p = new Path2D(), n = 16;
  for (let i = 0; i < n; ++i) for (const [r, o] of [[5.3, -0.15], [6.9, 0.05], [6.9, 0.11], [5.3, 0.1]]) p.lineTo(r * Math.cos(i / n * TAU + o), r * Math.sin(i / n * TAU + o));
  p.closePath(); for (let i = 0; i < 4; ++i) window_(p, 1.6, 4.5, i / 4 * TAU, TAU / 4, 0.8); return p;
});
const coil = (/** @type {G} */ g, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ turns, /** @type {(u: number) => number} */ way) => {
  g.beginPath(); for (let i = 0; i <= 120; ++i) { const u = i / 120, r = from + (to - from) * u, q = u * TAU * turns + way(u); g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke();
};
/** the way that a stud goes, and how far */
const track = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ b) => {
  g.save(); g.lineCap = 'round';
  for (const [w, c] of /** @type {[number, string][]} */ ([[1.1, 'rgba(3,5,8,.45)'], [0.42, 'rgba(255,255,255,.62)']])) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }
  for (const e of [a, b]) disc(g, x + Math.cos(e) * r, y + Math.sin(e) * r, 0.5, 'rgba(255,255,255,.8)');
  g.restore();
};
/** the escape wheel jumps a tooth each sixteenth, and a spring between it and the first wheel hands that on evenly. The balance says when */
function escapement(/** @type {G} */ g, /** @type {any} */ s, /** @type {number} */ a, /** @type {any} */ d) {
  const jump = (d.pos + d.shaft) / 16 * TAU, wind = clamp(jump - a, -0.6, 0.6), { x: bx, y: by } = BALANCE;
  shade(g, FIRST.x, FIRST.y, 6.6, 1, 0.45); g.save(); g.translate(FIRST.x, FIRST.y); plateOf(g, escapeWheel(), 'steel', jump);
  g.strokeStyle = lit('steel', 0.8); g.lineWidth = 0.22; coil(g, 1.5, 4.2, 2.6, u => a + wind * u); g.restore();
  // the balance: a swing each release, the fork over at each; its stud sets how unevenly
  const phase = d.pos * Math.PI, swing = d.going ? Math.sin(phase) : 0, side = d.going ? Math.sign(Math.cos(phase + 0.35)) || 1 : 1;
  g.save(); g.translate(30.8, 16.4); g.rotate(-0.29 + side * 0.09);
  g.fillStyle = 'rgba(3,5,8,.4)'; g.fillRect(-1.5, 0.3, 11, 0.9); g.fillStyle = lit('steel', 0.72); g.beginPath(); g.roundRect(-1, -0.5, 10.4, 1, 0.4); g.fill();
  g.lineWidth = 0.9; g.strokeStyle = lit('steel', 0.66); g.beginPath(); g.moveTo(-6.4, 5.2); g.quadraticCurveTo(-1.6, 2.6, -0.4, 0); g.quadraticCurveTo(-1.8, -3.4, -6.8, -3.4); g.stroke();
  g.fillStyle = '#d0163f'; g.fillRect(-7.5, 4.6, 1.7, 1); g.fillRect(-8, -3.9, 1.7, 1); g.restore(); jewel(g, 30.8, 16.4, 0.8);
  shade(g, bx, by, 8.4, 1, 0.45); g.save(); g.translate(bx, by); g.save(); g.rotate(swing * 2.4);
  ring(g, 0, 0, 7.8, brushed(g, 'brass', swing * 2.4, 0.1), 1.3); g.lineWidth = 0.9; line(g, [-7.4, 0], [7.4, 0]);
  for (let i = 0; i < 8; ++i) { const u = (i + 0.5) / 8 * TAU; disc(g, Math.cos(u) * 7.8, Math.sin(u) * 7.8, 0.42, lit('steel', 0.8)); }
  g.restore(); g.strokeStyle = 'rgba(214,226,238,.8)'; g.lineWidth = 0.18; coil(g, 1.3, 5.3, 5, u => swing * 2.2 * (1 - u) + s.drive.error / 190 * 0.6 * u); g.restore();
  track(g, FIRST.x, FIRST.y, FLY, Math.PI * 0.32, Math.PI * 0.82); track(g, bx, by, STUD, -Math.PI * 0.15, Math.PI * 0.27);
  const u = flyAt(s), t = studAt(s); cap(g, u.x, u.y, 1.3, d.over === 'fly'); cap(g, t.x, t.y, 1.3, d.over === 'error');
}

// ---------------------------------------------------------------- the music box
/** the disc of pins: glass, so that the wheel under it is seen */
function glass(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ way) {
  const low = v.p.low, dir = P.arbors[v.arbor].dir;
  shade(g, v.x, v.y, DISC - 0.6, v.z, 0.2); g.save(); g.translate(v.x, v.y);
  const c = g.createLinearGradient(-DISC, -DISC, DISC, DISC); for (const [at, k] of /** @type {[number, string][]} */ ([[0, 'rgba(226,240,250,.30)'], [0.42, 'rgba(200,220,235,.08)'], [0.58, 'rgba(200,220,235,.05)'], [1, 'rgba(8,14,20,.30)']])) c.addColorStop(at, k);
  disc(g, 0, 0, DISC, c);
  for (let k = 0; k < TONGUES; k += 12) ring(g, 0, 0, laneR(k), 'rgba(230,240,248,.2)', 0.12);
  // (the beats of its turn)
  g.save(); g.rotate(way + dir * d.at[v.arbor] * TAU); g.lineWidth = 0.12; g.strokeStyle = 'rgba(230,240,248,.16)';
  for (let k = 0; k < v.p.len; k += 4) { const a = -dir * k / v.p.len * TAU; line(g, [Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * (DISC - 1), Math.sin(a) * (DISC - 1)]); }
  g.restore();
  const e = g.createConicGradient(LIGHT, 0, 0); for (const [at, a] of [[0, 0.95], [0.1, 0.4], [0.25, 0.16], [0.5, 0.5], [0.75, 0.16], [0.9, 0.4], [1, 0.95]]) e.addColorStop(at, `rgba(236,246,255,${a})`);
  ring(g, 0, 0, DISC - 0.3, e, 0.55); g.restore();
  v.p.notes.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    let k = n.n - low; while (k < 0) k += 12; while (k > 48) k -= 12;
    const a = way + dir * (d.at[v.arbor] - Pl.mod((n.s + (n.o || 0) / 100) / v.p.len, 1)) * TAU, r = laneR(k), x = v.x + Math.cos(a) * r, y = v.y + Math.sin(a) * r;
    const size = (0.4 + Pl.high(n.v) * 1.3) * (d.px > 5 ? 1 : 1.3), l = d.lit(v.id, i);
    disc(g, x + 0.3, y + 0.42, size, 'rgba(3,5,8,.5)'); disc(g, x, y, size, rgb(mix(tone('gold', 0.72), [255, 255, 255], l))); disc(g, x - size * 0.3, y - size * 0.35, size * 0.34, 'rgba(255,255,255,.75)');
    if (l) glow(g, x, y, 3.4, l);
  });
}
/** the comb over it: the tongues lie along the rings, their tips on one line from the middle out. It rises when they are lifted */
function comb(/** @type {G} */ g, /** @type {any} */ s, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ way) {
  const heard = d.ring || [], lift = clamp(d.comb, -0.05, 0.3), top = laneR(TONGUES - 1) - 0.4, wide = OUTER - top + 0.6, foot = 13.4;
  g.save(); g.translate(v.x, v.y); g.rotate(way); g.scale(1, P.arbors[v.arbor].dir);
  g.fillStyle = 'rgba(3,5,8,.34)'; g.fillRect(top + 0.6 + lift * 2, 1.2, wide, foot + 1.4);
  for (let i = 0; i < TONGUES; ++i) {
    const x = laneR(i), l = clamp((heard[i] || 0) / 255 * 2.2, 0, 1), shake = l * 0.16 * Math.sin((d.time || 0) * (0.05 + i * 0.002)), long = 7.4 + (TONGUES - 1 - i) * 0.12;
    g.fillStyle = l > 0.02 ? rgb(mix(tone('steel', 0.6), [255, 226, 160], l * 0.9)) : lit('steel', i % 2 ? 0.67 : 0.55);
    g.beginPath(); g.moveTo(x - 0.13 + shake, 0); g.lineTo(x + 0.13 + shake, 0); g.lineTo(x + 0.15, foot); g.lineTo(x - 0.15, foot); g.fill();
    if (long < foot) { g.fillStyle = 'rgba(20,24,30,.25)'; g.fillRect(x - 0.15, long, 0.3, foot - long); }
  }
  // (its foot, screwed to a cock that stands off the plate: clamped, or on its springs)
  const c = g.createLinearGradient(top, foot, OUTER, foot + 3.8); c.addColorStop(0, lit('steel', 0.9)); c.addColorStop(0.5, lit('steel', 0.5)); c.addColorStop(1, lit('steel', 0.24));
  g.fillStyle = c; g.beginPath(); g.roundRect(top, foot - 0.4, wide, 3.8, 0.7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.15; g.stroke();
  for (const x of [top + 1.9, (top + OUTER) / 2, OUTER - 1.5]) { disc(g, x, foot + 1.5, 0.95, '#23272c'); if (s.comb.held) disc(g, x, foot + 1.5, 0.72, lit('gold', 0.8)); }
  g.restore();
}

// ---------------------------------------------------------------- cams, and what they lift
/** how far out a cam's edge is, by how much of the turn has gone. A hammer's climbs to each step and drops; a bellows' stays up */
const edge = (/** @type {any} */ p) => {
  const f = p.notes.map((/** @type {any} */ n) => ({ at: n.s / p.len, high: Pl.high(n.v), l: n.l / p.len })), mod = Pl.mod;
  if (!f.length) return () => 5;
  if (p.kind === 'bellows') return (/** @type {number} */ u) => {
    let up = 0; for (const x of f) { const t = mod(u - x.at + 0.02, 1); up = Math.max(up, t < x.l ? x.high * Math.min(1, t / 0.04, (x.l - t) / 0.03) : 0); } return 5 + up * 11;
  };
  return (/** @type {number} */ u) => {
    u = mod(u, 1); let i = f.findIndex((/** @type {any} */ x) => x.at >= u - 1e-9); if (i < 0) i = 0;
    const to = f[i], from = f[(i + f.length - 1) % f.length], wide = mod(to.at - from.at, 1) || 1;
    return 5 + to.high * 11 * Math.min(1, mod(u - from.at, 1) / wide) ** 2;
  };
};
const camShape = (/** @type {any} */ p) => once('c' + JSON.stringify([p.kind, p.notes, p.len]), () => {
  const r = edge(p), g = new Path2D(), n = 240; for (let i = 0; i <= n; ++i) { const u = i / n; g.lineTo(r(u) * Math.cos(-u * TAU), r(u) * Math.sin(-u * TAU)); } g.closePath(); return g;
});
/** where a point D along and S across the way to what V has beside it is */
const beside = (/** @type {any} */ v, /** @type {number} */ d, /** @type {number} */ s) => { const a = rad(v.p.to || 0); return [v.x + Math.cos(a) * d - Math.sin(a) * s, v.y + Math.sin(a) * d + Math.cos(a) * s]; };
const BEND = 0.66;
/** the cam of V, its highest under the roller at each step */
function cam(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, m = 'steel') {
  const dir = P.arbors[v.arbor].dir, a = rad(v.p.to || 0) + BEND + dir * d.at[v.arbor] * TAU;
  shade(g, v.x, v.y, 6.4, 1, 0.5); g.save(); g.translate(v.x, v.y); plateOf(g, camShape(v.p), m, a, dir, 0.08); g.restore();
}
/** the rocker between a hammer's cam and what it strikes, RISE mm of cam under the roller */
const rocker = (/** @type {any} */ v, /** @type {number} */ rise) => {
  const r = 6.1 + rise, pivot = [12.6, -0.6], roll = [Math.cos(BEND) * r, Math.sin(BEND) * r];
  const from = Math.atan2(Math.sin(BEND) * 6.1 - pivot[1], Math.cos(BEND) * 6.1 - pivot[0]), by = (Math.atan2(roll[1] - pivot[1], roll[0] - pivot[0]) - from) * 1.25;
  const h = [15.3 - pivot[0], -4.2 - pivot[1]], c = Math.cos(by), s = Math.sin(by);
  return { pivot: beside(v, pivot[0], pivot[1]), roll: beside(v, roll[0], roll[1]), head: beside(v, pivot[0] + h[0] * c - h[1] * s, pivot[1] + h[0] * s + h[1] * c) };
};
function hammer(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const p = v.p, i = P.order.filter((/** @type {any} */ x) => x.kind === 'hammer').indexOf(v), k = rocker(v, clamp((d.hammer[i] || 0) / 8 * 11, 0, 5)), o = v.sounder, last = d.blow(v.id);
  g.save(); g.translate(o.x, o.y); root.S88MachineStruck.draw(g, p.what, o.r, { to: rad(p.to), hz: p.hz, pad: p.pad, ...last }); g.restore();
  glow(g, o.x, o.y, o.r * 1.4, last.blow * Math.max(0, 1 - last.since / 0.4) * 0.6);
  cam(g, v, P, d);
  bar(g, [k.roll, k.pivot, k.head], 1.5, 'dark'); jewel(g, k.roll[0], k.roll[1], 0.95, false); screw(g, k.pivot[0], k.pivot[1], 1);
  const soft = ['skin', 'tom', 'crash'].includes(p.what); disc(g, k.head[0], k.head[1], 1.4, soft ? '#efe7d6' : lit('wood', 0.7)); ring(g, k.head[0], k.head[1], 1.4, 'rgba(0,0,0,.4)', 0.18);
}
/** a board that a cam lifts, on a leather bag: the higher it is the wider its folds stand */
function bellows(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const i = P.order.filter((/** @type {any} */ x) => x.kind === 'bellows').indexOf(v), up = clamp((d.air[i] || 0) / 0.4, 0, 1), o = v.sounder, a = rad(v.p.to || 0), w = 7.4, far = 8.2;
  shade(g, o.x, o.y, o.r - 1, 1 + up, 0.5); g.save(); g.translate(o.x, o.y); g.rotate(a);
  g.fillStyle = '#2a0f0c'; g.beginPath(); g.roundRect(-far, -w, far * 2, w * 2, 1.6); g.fill();
  // (its folds, from the hinge outwards)
  for (let k = 0; k < 6; ++k) {
    const x = -far + 1.6 + k * (1.5 + up * 0.95), high = w - 0.5 - k * 0.12;
    g.fillStyle = lit('red', 0.3 + 0.12 * (k % 2) + up * 0.22); g.beginPath(); g.moveTo(x, -high); g.lineTo(x + 1 + up * 0.6, -high + 1); g.lineTo(x + 1 + up * 0.6, high - 1); g.lineTo(x, high); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,200,180,.25)'; g.lineWidth = 0.14; line(g, [x, -high], [x, high]);
  }
  // (the board: it comes nearer as it rises)
  const x = 1.4 + up * 2.6, wide = far - x + 0.2 + up * 0.8, tall = w + up * 0.7, c = g.createLinearGradient(x, -tall, x + wide, tall);
  c.addColorStop(0, lit('wood', 0.95)); c.addColorStop(0.5, lit('wood', 0.62)); c.addColorStop(1, lit('wood', 0.3));
  g.fillStyle = 'rgba(3,5,8,.4)'; g.beginPath(); g.roundRect(x + 0.6, -tall + 0.8, wide, tall * 2, 0.9); g.fill();
  g.fillStyle = c; g.beginPath(); g.roundRect(x, -tall, wide, tall * 2, 0.9); g.fill(); g.strokeStyle = 'rgba(255,230,190,.5)'; g.lineWidth = 0.16; g.stroke();
  for (let k = -3; k < 4; ++k) disc(g, x + wide / 2, k * 1.9, 0.42, up > 0.05 ? rgb([255, 214, 140], 0.35 + up * 0.6) : 'rgba(40,18,6,.7)');
  g.restore(); glow(g, o.x, o.y, o.r * 1.3, up * 0.22);
  cam(g, v, P, d, 'brass');
  const r = 6.1 + up * 4.4, roll = beside(v, Math.cos(BEND) * r, Math.sin(BEND) * r), end = beside(v, 17.4, 1.5 + up * 0.8);
  bar(g, [roll, beside(v, 11.8, 1.6), end], 1.3); jewel(g, roll[0], roll[1], 0.95, false); screw(g, ...pair(beside(v, 11.8, 1.6)), 0.9);
}
const pair = (/** @type {number[]} */ p) => /** @type {[number, number]} */ ([p[0], p[1]]);
/** a crank, its rod, and a block that goes to and fro on two rails: 4 mm each way */
function rod(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const a = rad(v.p.to || 0), dir = P.arbors[v.arbor].dir, u = dir * (d.at[v.arbor] - v.p.when) * TAU, x = Pl.CAM + 11 + 4 * Math.cos(u);
  shade(g, v.x, v.y, 7, 1, 0.45); g.save(); g.translate(v.x, v.y); disc(g, 0, 0, 7, brushed(g, 'steel', 0, 0.12)); ring(g, 0, 0, 6.8, 'rgba(255,255,255,.6)', 0.2);
  g.rotate(a); for (let k = 0; k < 16; ++k) { const q = k / 16 * TAU, r = k % 4 ? 6 : 5.4; g.strokeStyle = 'rgba(20,24,28,.5)'; g.lineWidth = 0.16; line(g, [Math.cos(q) * r, Math.sin(q) * r], [Math.cos(q) * 6.5, Math.sin(q) * 6.5]); }
  g.fillStyle = 'rgba(3,5,8,.5)'; g.beginPath(); g.roundRect(14.4, -3.6, 13.4, 7.2, 1.4); g.fill();
  for (const y of [-2.5, 2.5]) { g.fillStyle = lit('steel', 0.8); g.fillRect(14.8, y - 0.35, 12.6, 0.7); }
  const pin = [Math.cos(u) * 4, Math.sin(u) * 4]; g.restore();
  const at = (/** @type {number} */ px, /** @type {number} */ py) => beside(v, px, py), hand = at(x, 0);
  g.save(); g.translate(hand[0], hand[1]); g.rotate(a); g.fillStyle = 'rgba(3,5,8,.4)'; g.beginPath(); g.roundRect(-2, -2.4, 4.8, 5.8, 0.8); g.fill();
  const c = g.createLinearGradient(-2.4, -3, 2.4, 3); c.addColorStop(0, lit('gold', 0.95)); c.addColorStop(1, lit('gold', 0.3)); g.fillStyle = c; g.beginPath(); g.roundRect(-2.4, -3, 4.8, 6, 0.8); g.fill();
  g.strokeStyle = 'rgba(80,50,0,.5)'; g.lineWidth = 0.22; for (const q of [-1, 0, 1]) line(g, [q, -1.9], [q, 1.9]); g.restore();
  bar(g, [at(pin[0], pin[1]), hand], 1.2, 'brass'); jewel(g, ...pair(at(pin[0], pin[1])), 0.9); jewel(g, hand[0], hand[1], 0.8, false);
}

// ---------------------------------------------------------------- what changes a turn on its way
/** the star of a cross: slots the crank's pin runs in, and between them hollows that lock on its hub */
const starShape = (/** @type {number} */ n) => once('x' + n, () => {
  const own = Math.PI / n, R = ARM * Math.cos(own), crank = ARM * Math.sin(own), lock = crank - 1.3, g = new Path2D(), w = 0.62, deep = ARM - crank - 0.9;
  for (let k = 0; k < n; ++k) {
    const a = k / n * TAU, b = a + own, at = (/** @type {number} */ x, /** @type {number} */ y) => pair([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
    g.lineTo(...at(R, -w)); g.lineTo(...at(deep, -w)); g.arc(...at(deep, 0), w, a - Math.PI / 2, a + Math.PI / 2, true); g.lineTo(...at(R, w));
    const cx = ARM * Math.cos(b), cy = ARM * Math.sin(b), to = (/** @type {number} */ q) => Math.atan2(R * Math.sin(q) - cy, R * Math.cos(q) - cx);
    g.arc(cx, cy, lock, to(a + 0.16), to(b + own - 0.16), true);
  }
  g.closePath(); return { p: g, R, crank, lock };
});
function cross(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const n = v.p.slots, k = starShape(n), to = rad(v.p.to || 0), dir = P.arbors[v.arbor].dir, crank = to + dir * (d.at[v.arbor] - v.p.when) * TAU;
  const star = to + Math.PI - dir * (d.at[v.out] + Pl.star(-v.p.when, n)) * TAU;
  shade(g, v.ox, v.oy, k.R - 0.5, v.z + 1, 0.45); g.save(); g.translate(v.ox, v.oy); plateOf(g, k.p, 'steel', star, 1, 0.16); g.restore();
  g.save(); g.translate(v.x, v.y); g.rotate(crank); shade(g, 0, 0, k.lock, 1, 0.3); g.fillStyle = brushed(g, 'brass', crank, 0.1);
  g.beginPath(); g.arc(0, 0, k.lock, Math.PI / 2 - Math.PI / n + 0.1, TAU - Math.PI / 2 + Math.PI / n - 0.1); g.closePath(); g.fill(); g.lineWidth = 0.18; g.strokeStyle = 'rgba(255,248,226,.7)'; g.stroke();
  g.lineWidth = 1.5; g.strokeStyle = lit('brass', 0.6); g.lineCap = 'round'; line(g, [0, 0], [k.crank, 0]); g.restore();
  jewel(g, v.x + Math.cos(crank) * k.crank, v.y + Math.sin(crank) * k.crank, 0.62, false);
}
/** AN OVAL GEAR about the point LEAN off its middle: 22 teeth, evenly along its edge, so that two of them are always in each other.
 * Its long side points along x. HALF: its teeth are half a tooth on */
const ovalShape = (/** @type {number} */ lean, /** @type {boolean} */ half) => once('o' + lean + half, () => {
  const a = Pl.OVAL, b = a * Math.sqrt(1 - lean * lean), n = 22, N = 1440, g = new Path2D(), at = (/** @type {number} */ t) => [a * Math.cos(t) + lean * a, b * Math.sin(t)];
  /** @type {number[]} */ const far = [0]; for (let i = 1; i <= N; ++i) { const p = at((i - 1) / N * TAU), q = at(i / N * TAU); far.push(far[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  for (let i = 0; i < N; i += 2) {
    const t = i / N * TAU, [x, y] = at(t), nx = b * Math.cos(t), ny = a * Math.sin(t), l = Math.hypot(nx, ny), h = clamp(Math.cos((far[i] / far[N] * n + (half ? 0.5 : 0)) * TAU) * 2.4, -1, 1) * 0.62;
    g.lineTo(x + nx / l * h, y + ny / l * h);
  }
  g.closePath(); g.moveTo(1.1, 0); g.arc(0, 0, 1.1, 0, TAU); g.moveTo(lean * a * 2 + 0.9, 0); if (lean > 0.12) g.arc(lean * a * 2, 0, 0.9, 0, TAU); return g;
});
function oval(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const lean = v.p.lean / 100, to = rad(v.p.to || 0), dir = P.arbors[v.arbor].dir, a = to + dir * (d.at[v.arbor] - v.p.when) * TAU, b = to - dir * (d.at[v.out] + Pl.oval(-v.p.when, lean)) * TAU;
  shade(g, v.ox, v.oy, 6, v.z + 1, 0.45); shade(g, v.x, v.y, 6, v.z + 1, 0.45);
  g.save(); g.translate(v.ox, v.oy); plateOf(g, ovalShape(lean, true), 'steel', b, 1, 0.16); g.restore();
  g.save(); g.translate(v.x, v.y); plateOf(g, ovalShape(lean, false), 'gold', a, 1, 0.06); g.restore();
}
/** a chain round two sprockets, RA and RB mm, from X, Y to X2, Y2; it has gone FAR mm */
function links(/** @type {G} */ g, /** @type {any} */ l, /** @type {number} */ ra, /** @type {number} */ rb, /** @type {number} */ far) {
  const long = Math.hypot(l.x2 - l.x, l.y2 - l.y), a = Math.atan2(l.y2 - l.y, l.x2 - l.x), slope = Math.asin(clamp((ra - rb) / Math.max(1, long), -1, 1)); if (long < 1) return;
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ u) => pair([x + Math.cos(u) * r, y + Math.sin(u) * r]), s = a - Math.PI / 2 + slope, e = a + Math.PI / 2 - slope;
  const way = new Path2D(); way.moveTo(...at(l.x, l.y, ra, s)); way.lineTo(...at(l.x2, l.y2, rb, s)); way.arc(l.x2, l.y2, rb, s, e); way.lineTo(...at(l.x, l.y, ra, e)); way.arc(l.x, l.y, ra, e, s + TAU);
  g.save(); g.save(); g.translate(0.6, 0.9); g.lineWidth = 1.3; g.strokeStyle = 'rgba(3,5,8,.45)'; g.stroke(way); g.restore();
  g.lineDashOffset = -Pl.mod(far, 1.6);
  for (const [w, c, dash] of /** @type {[number, string, number[]][]} */ ([[1.2, lit('dark', 0.35), []], [1.2, lit('steel', 0.62), [0.95, 0.65]], [0.5, lit('steel', 0.98), [0.95, 0.65]]])) { g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash); g.stroke(way); }
  g.restore();
}
function chain(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {(i: number) => number} */ hot) {
  const a = angle(P, d.at, v.arbor), r = Pl.SPROCKET - 0.2;
  wheel(g, v.x, v.y, 10, a, v.top, 'steel', 0, d.px); wheel(g, v.ox, v.oy, 10, angle(P, d.at, v.out), v.top, 'steel', hot(v.out), d.px);
  links(g, { x: v.x, y: v.y, x2: v.ox, y2: v.oy }, r, r, a * r);
}
/** the clutch's lamps: as many as it counts turns, lit where it lets one through, and a pointer at the turn it is in.
 * Round them its face: a pin that goes with what drives it, a notch in what it drives. They stand apart, and the face glows, while it slips */
function clutch(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d) {
  const n = v.p.of, t = d.at[v.arbor] - v.p.from, now = Pl.mod(t, n), holds = now < v.p.hold, wide = TAU / n;
  g.save(); g.translate(v.x, v.y); const R = 5.4; disc(g, 0.2, 0.3, R + 0.6, 'rgba(3,5,8,.5)'); disc(g, 0, 0, R + 0.4, brushed(g, 'dark', 0, 0.05));
  for (let k = 0; k < n; ++k) {
    // (the first turn of all is at the top)
    const a = -Math.PI / 2 + (k + v.p.from) * wide, on = k < v.p.hold; g.beginPath(); g.arc(0, 0, R - 0.3, a + 0.07, a + wide - 0.07); g.arc(0, 0, 3, a + wide - 0.12, a + 0.12, true); g.closePath();
    g.fillStyle = on ? (holds && Math.floor(now) === k ? '#fff2c4' : lit('gold', 0.62)) : lit('dark', 0.5); g.fill();
  }
  const a = -Math.PI / 2 + (now + v.p.from) * wide; g.rotate(a); g.fillStyle = holds ? '#fff' : lit('steel', 0.75); g.beginPath(); g.moveTo(R - 0.2, 0); g.lineTo(1.6, -0.75); g.lineTo(1.6, 0.75); g.fill(); g.restore();
  const off = Pl.mod(Pl.way(P.arbors[v.out].way, d.at[v.arbor]) - d.at[v.out] + 0.5, 1) - 0.5, rubs = holds ? Math.min(1, Math.max(0, Math.abs(off) - 0.002) * 60) : 0;
  const dir = P.arbors[v.out].dir, notch = -Math.PI / 2 + dir * d.at[v.out] * TAU, face = R + 1.15;
  g.save(); g.translate(v.x, v.y); g.lineWidth = 1.1; g.strokeStyle = lit('dark', 0.6); g.beginPath(); g.arc(0, 0, face, notch + 0.16, notch + TAU - 0.16); g.stroke();
  if (rubs) { g.globalAlpha = rubs; g.lineWidth = 0.7; g.strokeStyle = '#ff8a3c'; g.beginPath(); g.arc(0, 0, face, notch + 0.16, notch + TAU - 0.16); g.stroke(); g.globalAlpha = 1; }
  const at = holds ? notch + dir * off * TAU : -Math.PI / 2 + dir * t * TAU, out = holds ? 0 : 1; g.fillStyle = holds ? '#fff2c4' : lit('steel', 0.7); g.beginPath(); g.arc(Math.cos(at) * (face + out), Math.sin(at) * (face + out), 0.6, 0, TAU); g.fill(); g.restore();
  if (holds) glow(g, v.x, v.y, 8, 0.3 + 0.4 * rubs);
}
/** the adder: two wheels face each other, small ones roll between, and what carries those has half of each */
function adder(/** @type {G} */ g, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {number} */ hot) {
  const a = angle(P, d.at, v.out), k = wheel(g, v.x, v.y, v.p.out, a, v.z + 2, 'rose', hot, d.px), own = angle(P, d.at, v.arbor) - a, w = 2.1, h = 1.35;
  g.save(); g.translate(v.x, v.y); g.rotate(a);
  for (let i = 0; i < 3; ++i) {
    g.save(); g.rotate(i / 3 * TAU + 0.35); g.translate(k.r * 0.52, 0); g.fillStyle = 'rgba(3,5,8,.4)'; g.fillRect(-h / 2 + 0.3, -w / 2 + 0.4, h, w); g.fillStyle = lit('steel', 0.72); g.fillRect(-h / 2, -w / 2, h, w);
    g.strokeStyle = 'rgba(16,18,22,.7)'; g.lineWidth = 0.17; for (let q = 0; q < 5; ++q) { const y = -w / 2 + w * Pl.mod(q / 5 + own * 0.8, 1); line(g, [-h / 2, y], [h / 2, y]); } g.restore();
  }
  g.restore();
}

// ---------------------------------------------------------------- one part, by its layers: PUT(z, what draws it)
function piece(/** @type {G} */ g, /** @type {any} */ s, /** @type {any} */ v, /** @type {any} */ P, /** @type {any} */ d, /** @type {(z: number, f: () => void) => void} */ put, /** @type {(i: number) => number} */ hot) {
  const turn = (/** @type {number} */ i) => angle(P, d.at, i), base = { adder: 'rose', cross: 'steel', oval: 'steel', clutch: 'steel' }[/** @type {'adder'} */ (v.kind)] || 'brass', way = look(P).get(v.id);
  put(v.z, () => wheel(g, v.x, v.y, v.teeth, v.gear.turn + turn(v.arbor), v.z, base, hot(v.arbor), d.px));
  const out = (/** @type {number} */ z, m = 'steel') => put(z, () => wheel(g, v.ox, v.oy, v.p.out, turn(v.out), z, m, hot(v.out), d.px));
  if (v.kind === 'box') { put(v.top, () => glass(g, v, P, d, way)); put(v.top + 0.5, () => comb(g, s, v, P, d, way)); }
  else if (v.kind === 'hammer') put(v.top, () => hammer(g, v, P, d));
  else if (v.kind === 'bellows') put(v.top, () => bellows(g, v, P, d));
  else if (v.kind === 'rod') put(v.top, () => rod(g, v, P, d));
  else if (v.kind === 'cross') { out(v.z + 1); put(v.top, () => cross(g, v, P, d)); }
  else if (v.kind === 'oval') { out(v.z + 1, 'brass'); put(v.top, () => oval(g, v, P, d)); }
  else if (v.kind === 'chain') { out(v.z, 'brass'); put(v.top, () => chain(g, v, P, d, hot)); }
  else if (v.kind === 'clutch') { out(v.z + 2, 'brass'); put(v.z + 2.5, () => clutch(g, v, P, d)); }
  else if (v.kind === 'adder') {
    const l = P.links.find((/** @type {any} */ q) => q.kind === 'chain' && q.part === v.id), b = v.second;
    put(v.z + 1, () => wheel(g, v.x, v.y, v.p.teeth2, b != null ? turn(b) : 0, v.z + 1, 'steel', b != null ? hot(b) : 0, d.px)); put(v.z + 2, () => adder(g, v, P, d, hot(v.out)));
    if (l) put(v.z + 1.5, () => links(g, l, 3.4, Math.min(l.rb, 7) * 0.425 + 1.2, turn(l.a) * 3.4));
  }
}
const layers = () => {
  /** @type {any[][]} */ const all = [];
  return { put: (/** @type {number} */ z, /** @type {() => void} */ f) => { (all[Math.round(z * 2) + 1] ||= []).push(f); }, go: () => { for (const l of all) if (l) for (const f of l) f(); } };
};

/** THE PLATE AS IT IS NOW. @param {G} g scaled to mm @param {any} s @param {any} P @param {any} d
 * d: { px, at: [turns of each arbor], pos, shaft, comb, hammer: [mm], air: [mm], ring: [], load, hot: [], lit(part, note) => 0..1,
 *      blow(part) => { blow, since }, ghost, chosen, over, finger, time, going, wound, see: [x, y, w, h] what of it is in sight } */
function draw(g, s, P, d) {
  const L = layers(), hot = (/** @type {number} */ i) => (d.hot && d.hot[i]) || 0, a0 = angle(P, d.at, 0), near = d.see || [0, 0, W, H];
  const seen = (/** @type {any} */ v) => v.shapes.some((/** @type {any} */ q) => q.x + q.r + 6 > near[0] && q.x - q.r - 6 < near[0] + near[2] && q.y + q.r + 6 > near[1] && q.y - q.r - 6 < near[1] + near[3]) || v.kind === 'chain' || v.kind === 'adder';
  L.put(-0.5, () => flywheel(g, s, a0));
  L.put(0, () => { weight(g, s, d); wheel(g, FIRST.x, FIRST.y, 16, a0, 0, 'brass', hot(0), d.px); });
  L.put(1, () => escapement(g, s, a0, d));
  for (const v of P.order) if (seen(v)) piece(g, s, v, P, d, L.put, hot);
  L.go();
  // (what is above everything: the light where teeth carry something, the jewels, what a hand can take)
  if (d.load) for (const l of P.links) if (l.kind === 'teeth') {
    const w = clamp(d.load[l.to] || 0, 0, 1.2);
    if (!P.all.some((/** @type {any} */ o) => o.z > l.z && o.what !== 'disc' && Math.hypot(o.x - l.x, o.y - l.y) < o.r)) glow(g, l.x, l.y, 1.2 + w * 2.6, w * 0.8, w > 0.75 ? [255, 120, 60] : [255, 226, 170]);
  }
  jewel(g, FIRST.x, FIRST.y, 1.3); jewel(g, BALANCE.x, BALANCE.y, 1.1);
  for (const v of P.order) if (seen(v)) {
    const on = d.chosen === v.id || d.over === v.id, side = sideAt(v), hook = v.kind === 'adder' && P.links.find((/** @type {any} */ q) => q.kind === 'chain' && q.part === v.id);
    if (v.ox != null && side) jewel(g, v.ox, v.oy, 1.05);
    cap(g, v.x, v.y, 1.75, on); if (on) ring(g, v.x, v.y, 3, '#fff', 0.35);
    if (side && (d.chosen === v.id || v.kind === 'chain')) cap(g, side.x, side.y, 1.5, d.over === 'to' + v.id);
    if (hook) { const q = hookAt(hook); cap(g, q.x, q.y, 1.3, d.over === 'hook' + v.id); }
  }
  if (d.ghost) ghost(g, d.ghost, d);
  if (d.finger) glow(g, d.finger[0], d.finger[1], 5, 0.5, [255, 255, 255]);
}
/** what is in the hand: where it will go, where it is */
function ghost(/** @type {G} */ g, /** @type {any} */ q, /** @type {any} */ d) {
  g.save(); g.setLineDash([1.4, 1]); for (const o of q.shapes) ring(g, o.x, o.y, o.r + (o.what === 'gear' ? 1 : 0), q.ok ? '#fff' : C.hot, 0.5);
  g.setLineDash([]); if (q.by) ring(g, q.by.x, q.by.y, q.by.r + 1.6, 'rgba(255,255,255,.75)', 0.7);
  if (q.meet) ring(g, q.meet[0], q.meet[1], 1.6 + 0.5 * Math.sin((d.time || 0) / 120), '#fff', 0.7);
  g.restore();
}

// ---------------------------------------------------------------- a part as a small picture, for the palette
/** what each shows in its picture */
/** @type {Record<string, any>} */
const SHOWN = {
  box: { notes: Array.from({ length: 16 }, (_, i) => ({ s: i, n: 48 + (i * 17) % 47, v: 60 + (i * 23) % 60 })) }, hammer: { what: 'snare', to: 0, notes: [{ s: 0, v: 110 }, { s: 6, v: 70 }, { s: 11, v: 90 }] },
  bellows: { to: 0 }, rod: { to: 0, when: 0.1 }, chain: { teeth: 14, far: 24, out: 14, to: 0 }, oval: { lean: 42, out: 12, teeth: 12, to: 0 }, cross: { out: 12, teeth: 12, to: 0 }, gear: { teeth: 18 }, adder: { teeth: 18, teeth2: 14, out: 16 }, clutch: { teeth: 22 },
};
/** @param {HTMLCanvasElement} c @param {string} kind @param {number} size css px @param {number} dpr */
function part(c, kind, size, dpr) {
  const F = root.S88MachineBuilder, g = /** @type {G} */ (c.getContext('2d')), s = F.read({ parts: [{ ...F.part(kind, 2, SHOWN[kind]), x: W / 2, y: H / 2, chain: undefined }] }), P = Pl.plate(s), v = P.parts.get(2);
  let x0 = 1e9, x1 = -1e9, y1 = 0; for (const q of v.shapes) { x0 = Math.min(x0, q.x - q.r); x1 = Math.max(x1, q.x + q.r); y1 = Math.max(y1, q.r); }
  const wide = Math.max(x1 - x0, y1 * 2) + 5, px = size * dpr / wide; c.width = c.height = Math.round(size * dpr);
  g.setTransform(px, 0, 0, px, (wide / 2 - (x0 + x1) / 2) * px, (wide / 2 - H / 2) * px);
  const at = P.arbors.map(() => 0.06), L = layers(); looks.set(P, new Map([[2, 0.4]]));
  piece(g, s, v, P, { px, at, comb: 0, hammer: [0.6], air: [0.26], ring: [], lit: () => 0, blow: () => ({ blow: 0, since: Infinity }), time: 0 }, L.put, () => 0); L.go();
}
/** what a hammer falls on, by itself */
function body(/** @type {HTMLCanvasElement} */ c, /** @type {string} */ what, /** @type {number} */ size, /** @type {number} */ dpr) {
  const g = /** @type {G} */ (c.getContext('2d')), r = Pl.BODY[what], px = size * dpr / (r * 2.5 + 2); c.width = c.height = Math.round(size * dpr);
  g.setTransform(px, 0, 0, px, c.width / 2, c.height / 2); root.S88MachineStruck.draw(g, what, r, { to: 0, hz: root.S88MachineBuilder.SOUNDS[what][0] });
}
root.S88MachineArt = { C, W, H, ground, draw, part, body, weightAt, windFrom, flyAt, flyFrom, studAt, studFrom, hookAt, sideAt };
})(window);
