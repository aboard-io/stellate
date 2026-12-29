// WHAT MACHINE BUILDER'S HAMMERS FALL ON, drawn from above as it would lie on the plate: skins in their hoops, cymbals on their
// stems, a cowbell, a block, a bell, a tambourine. Each answers a blow as hard as it was struck: a skin gives where the hammer
// lands and its waves run out, a cymbal tips and sways until it has rung out, jingles shake.
// Defines window.S88MachineStruck { draw(g, what, r, o) }: about the pen's place, R mm large.
//   o: { to: the way the hammer comes from is behind it, radians; blow: 0 to 1, how hard; since: s since it; hz, pad }
(function (/** @type {any} */ root) {
'use strict';
const K = root.S88MachineMetal, { TAU, LIGHT, METAL, clamp, rgb, lit, disc, ring, line, brushed, shade, screw } = K;
/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{ to: number, blow: number, since: number, hz: number, pad: number }} O */

/** how far it is from rest, -1 to 1: W swings a second, gone in LASTS seconds */
const sway = (/** @type {O} */ o, /** @type {number} */ w, /** @type {number} */ lasts) => (o.since < lasts * 5 ? o.blow * Math.exp(-o.since / lasts) * Math.cos(o.since * w * TAU) : 0);
/** where the hammer lands, a little in from the edge that is nearest to it */
const hit = (/** @type {O} */ o, /** @type {number} */ far) => [-Math.cos(o.to) * far, -Math.sin(o.to) * far];

// ---------------------------------------------------------------- skins
/** a drum: its shell and hoop, MANY lugs on it, its skin, and what the last blow does to that */
function drum(/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o, /** @type {string} */ shell, /** @type {string} */ hoop, /** @type {number} */ many, /** @type {string[]} */ skin) {
  shade(g, 0, 0, r - 0.3, 2, 0.55);
  for (let n = 0; n < many; ++n) {
    const a = (n + 0.5) / many * TAU;
    g.save(); g.rotate(a); g.fillStyle = lit('steel', 0.35 + 0.4 * Math.max(0, Math.cos(a - LIGHT)));
    g.beginPath(); g.roundRect(r - 1.1, -0.7, 1.3, 1.4, 0.35); g.fill(); g.restore();
  }
  disc(g, 0, 0, r - 0.35, brushed(g, shell, 0, 0.02));
  disc(g, 0, 0, r - 0.9, brushed(g, hoop, 0, 0.12)); ring(g, 0, 0, r - 0.9, 'rgba(255,255,255,.35)', 0.12);
  const R = r - 1.9, c = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
  c.addColorStop(0, skin[0]); c.addColorStop(0.65, skin[1]); c.addColorStop(1, skin[2]);
  disc(g, 0, 0, R, c); ring(g, 0, 0, R, 'rgba(0,0,0,.4)', 0.22);
  // (it is hollow where the hammer lands, and the wave runs out from there)
  g.save(); K.dot(g, 0, 0, R); g.clip();
  const [x, y] = hit(o, R * 0.42), deep = clamp(o.blow * Math.exp(-o.since / 0.09), 0, 1);
  if (deep > 0.01) {
    const d = g.createRadialGradient(x, y, 0, x, y, R * 0.95);
    d.addColorStop(0, `rgba(40,22,6,${0.62 * deep})`); d.addColorStop(0.5, `rgba(60,36,10,${0.25 * deep})`); d.addColorStop(1, 'rgba(60,36,10,0)');
    disc(g, x, y, R, d);
  }
  for (const k of [0, 0.05, 0.1]) {
    const t = o.since - k, v = o.blow * (1 - t / 0.34);
    if (t > 0 && v > 0) { ring(g, x + 0.12, y + 0.16, t * R * 6, `rgba(70,40,10,${0.35 * v})`, 0.42); ring(g, x, y, t * R * 6, `rgba(255,255,255,${0.75 * v})`, 0.3); }
  }
  g.restore(); return R;
}
const CREAM = ['#fff8e8', '#ead9b6', '#b99f70'], WHITE = ['#ffffff', '#e6e8e6', '#aeb4b4'];
const skin = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const R = drum(g, r, o, 'red', 'wood', 8, CREAM);
  disc(g, 0, 0, R * 0.34, 'rgba(70,58,44,.55)'); ring(g, 0, 0, R * 0.34, 'rgba(40,30,20,.35)', 0.16); ring(g, 0, 0, R * 0.78, 'rgba(120,90,50,.22)', 0.2);
};
const tom = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const R = drum(g, r, o, 'green', 'steel', 6, CREAM);
  ring(g, 0, 0, R * 0.62, 'rgba(120,90,50,.32)', 0.24);
};
/** the snare's wires are seen through its skin; they shake after a blow. Its lever is at the side */
const snare = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  g.save(); g.rotate(o.to + 0.9); g.fillStyle = lit('steel', 0.3); g.beginPath(); g.roundRect(r - 0.9, -1.3, 1.7, 2.6, 0.5); g.fill();
  g.fillStyle = lit('steel', 0.85); g.beginPath(); g.roundRect(r - 0.7, -0.9, 1.1, 1.2, 0.3); g.fill(); g.restore();
  const R = drum(g, r, o, 'steel', 'steel', 10, WHITE), shake = o.since < 0.3 ? o.blow * (1 - o.since / 0.3) * 0.16 * Math.sin(o.since * 400) : 0;
  g.save(); g.rotate(o.to + 0.9); g.lineWidth = 0.14;
  for (let k = -4; k <= 4; ++k) { g.strokeStyle = k % 2 ? 'rgba(80,92,100,.42)' : 'rgba(80,92,100,.3)'; line(g, [-R * 0.82, k * 0.42 + shake * k], [R * 0.82, k * 0.42 - shake * k]); }
  g.restore();
};

// ---------------------------------------------------------------- cymbals
/** one, tipped by TIP radians on its stem away from the hammer. CUP: how large its bell is; THIN lines turned on it */
function plate(/** @type {G} */ g, /** @type {number} */ r, /** @type {number} */ to, /** @type {number} */ tip, /** @type {string} */ m, /** @type {number} */ cup, /** @type {number} */ up, lines = 5) {
  const flat = Math.cos(clamp(tip, -1, 1));
  g.save(); g.translate(up * 0.45, up * 0.65); g.rotate(to); g.scale(flat, 1); shade(g, 0, 0, r - 0.5, up, 0.5); g.restore();
  g.save(); g.rotate(to); g.scale(flat, 1); g.rotate(-to);
  // (as it tips, the bright cones run round it)
  const turn = -tip * 2.2;
  disc(g, 0.16, 0.24, r, lit(m, 0.08)); disc(g, 0, 0, r, brushed(g, m, turn, 0.14 + tip * 0.25));
  for (let k = 0; k < lines; ++k) { const q = r * (0.42 + 0.52 * k / lines); ring(g, 0, 0, q, `rgba(60,36,4,${0.16 + 0.08 * (k % 2)})`, 0.16); ring(g, 0.08, 0.1, q + 0.16, 'rgba(255,250,220,.26)', 0.12); }
  ring(g, 0, 0, r - 0.12, rgb(METAL[m][3], 0.65), 0.22);
  // (its cup stands up in the middle)
  const c = g.createRadialGradient(-cup * 0.35, -cup * 0.42, cup * 0.05, 0, 0, cup);
  c.addColorStop(0, rgb(METAL[m][3])); c.addColorStop(0.45, lit(m, 0.62)); c.addColorStop(1, lit(m, 0.2));
  disc(g, 0.25, 0.35, cup + 0.25, 'rgba(50,28,0,.35)'); disc(g, 0, 0, cup, c); g.restore();
  // (the felt and the nut on its stem)
  disc(g, 0, 0, 1.05, '#4a2430'); disc(g, 0, 0, 0.72, lit('steel', 0.75)); disc(g, -0.2, -0.22, 0.22, '#fff');
}
const crash = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => plate(g, r, o.to, sway(o, 1.7, 0.9) * 0.62, 'gold', r * 0.2, 2.4, 7);
const ride = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const tip = sway(o, 1.2, 0.7) * 0.3; plate(g, r, o.to, tip, 'bronze', r * 0.3, 2, 4);
  // (it is beaten by hand: the marks of it)
  g.save(); g.rotate(o.to); g.scale(Math.cos(tip), 1);
  for (let k = 0; k < 46; ++k) { const q = r * (0.42 + 0.5 * ((k * 0.7549) % 1)), a = k * 2.4; disc(g, Math.cos(a) * q, Math.sin(a) * q, 0.42, 'rgba(52,28,4,.2)'); disc(g, Math.cos(a) * q - 0.12, Math.sin(a) * q - 0.14, 0.2, 'rgba(255,240,200,.24)'); }
  g.restore();
};
/** two, one over the other: shut they lie close; open, the upper one stands off and sways */
const hats = (/** @type {number} */ gap) => (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const tip = sway(o, gap > 1 ? 2.6 : 5, gap > 1 ? 0.55 : 0.07) * (gap > 1 ? 0.5 : 0.16);
  plate(g, r, o.to, 0, 'bronze', r * 0.24, 1.2, 3);
  g.save(); g.translate(-gap * 0.55, -gap * 0.8); plate(g, r - (gap > 1 ? 0.2 : 0), o.to, tip, 'gold', r * 0.28, 0.6 + gap, 4); g.restore();
};

// ---------------------------------------------------------------- the rest
/** seen from above: its mouth turned from the hammer, and it nods */
const cowbell = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const nod = sway(o, 6, 0.12) * 0.1, w = r * 0.62, n = r * 0.42;
  g.save(); g.rotate(o.to + nod);
  const body = new Path2D(); body.moveTo(-r * 0.86, -n); body.lineTo(r * 0.8, -w); body.quadraticCurveTo(r * 0.98, 0, r * 0.8, w); body.lineTo(-r * 0.86, n); body.quadraticCurveTo(-r, 0, -r * 0.86, -n); body.closePath();
  g.save(); g.translate(0.9, 1.2); g.fillStyle = 'rgba(3,5,8,.5)'; g.fill(body); g.restore();
  const c = g.createLinearGradient(0, -w, 0, w), up = Math.cos(o.to) >= 0;
  for (const [at, v] of [[0, 0.62], [0.2, 0.95], [0.45, 0.5], [0.8, 0.28], [1, 0.1]]) c.addColorStop(up ? at : 1 - at, lit('rose', v));
  g.fillStyle = c; g.fill(body); g.strokeStyle = rgb(METAL.rose[3], 0.6); g.lineWidth = 0.2; g.stroke(body);
  g.fillStyle = '#26110a'; g.beginPath(); g.ellipse(r * 0.83, 0, r * 0.13, w * 0.88, 0, 0, TAU); g.fill();
  g.strokeStyle = lit('rose', 0.9); g.lineWidth = 0.3; g.stroke();
  g.strokeStyle = 'rgba(60,20,8,.4)'; g.lineWidth = 0.18; line(g, [-r * 0.6, -n * 0.98], [-r * 0.6, n * 0.98]);
  g.restore(); screw(g, -Math.cos(o.to) * r * 0.62, -Math.sin(o.to) * r * 0.62, 0.95, o.to);
};
/** a block of hard wood with its slot: the lower, the larger */
const block = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const w = r * 1.8, h = clamp(1.3 - o.hz / 2200, 0.6, 1.1) * r * 1.05, jump = sway(o, 9, 0.05) * 0.3;
  g.save(); g.rotate(o.to + Math.PI / 2); g.translate(0, jump);
  const slab = (/** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(-w / 2 + x, -h / 2 + y, w, h, 1); g.fill(); };
  slab(0.8, 1, 'rgba(3,5,8,.45)');
  const c = g.createLinearGradient(-w / 2, -h, w / 2, h); c.addColorStop(0, '#e0a566'); c.addColorStop(0.5, '#a9692f'); c.addColorStop(1, '#5d3413'); slab(0, 0, c);
  g.strokeStyle = 'rgba(60,28,8,.3)'; g.lineWidth = 0.16;
  for (let n = 1; n < 6; ++n) { const y = -h / 2 + h * n / 6; g.beginPath(); g.moveTo(-w / 2 + 0.5, y); g.quadraticCurveTo(0, y + h * (n % 2 ? 0.08 : -0.07), w / 2 - 0.5, y); g.stroke(); }
  g.fillStyle = '#2c1708'; g.fillRect(-w * 0.36, -0.5, w * 0.72, 1); g.fillStyle = 'rgba(255,226,180,.4)'; g.fillRect(-w * 0.36, 0.5, w * 0.72, 0.16);
  g.restore();
};
/** a dome of nickel on its foot, with the button on top */
const bell = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const R = clamp(1.12 - o.hz / 4000, 0.66, 1) * r, x = sway(o, 7, 0.5) * 0.35, h = R * 0.86;
  shade(g, 0, 0, R - 0.3, 3, 0.5); disc(g, 0, 0, R, brushed(g, 'dark', 0, 0.1)); ring(g, 0, 0, R - 0.1, 'rgba(255,255,255,.3)', 0.16);
  g.save(); g.translate(Math.cos(o.to) * x, Math.sin(o.to) * x);
  const c = g.createRadialGradient(-h * 0.4, -h * 0.46, h * 0.04, -h * 0.08, -h * 0.1, h * 1.05);
  for (const [at, v] of [[0, 1], [0.16, 0.92], [0.42, 0.62], [0.7, 0.3], [0.86, 0.5], [1, 0.12]]) c.addColorStop(at, lit('steel', v));
  disc(g, 0, 0, h, c); ring(g, 0, 0, h, 'rgba(10,14,18,.6)', 0.2); ring(g, 0, 0, h * 0.8, 'rgba(255,255,255,.16)', 0.3);
  disc(g, 0.2, 0.3, 1.5, 'rgba(0,0,0,.4)'); disc(g, 0, 0, 1.35, brushed(g, 'gold', 0, 0.12)); ring(g, 0, 0, 1.35, 'rgba(60,36,0,.6)', 0.14); g.restore();
};
/** a hoop with six pairs of jingles, which shake each in its own time */
const tambourine = (/** @type {G} */ g, /** @type {number} */ r, /** @type {O} */ o) => {
  const live = o.since < 0.6 ? o.blow * (1 - o.since / 0.6) : 0, R = r - 1.3;
  ring(g, 0.9, 1.2, R, 'rgba(3,5,8,.45)', 2.2); ring(g, 0, 0, R, lit('wood', 0.3), 2.3); ring(g, -0.1, -0.12, R, lit('wood', 0.62), 1.5); ring(g, 0, 0, R + 0.95, lit('wood', 0.85), 0.16);
  for (let n = 0; n < 6; ++n) {
    const a = (n + 0.5) / 6 * TAU + o.to, s = live * Math.sin(o.since * (90 + n * 13)) * 0.7;
    g.save(); g.rotate(a); g.translate(R, 0); g.fillStyle = '#20140b'; g.beginPath(); g.roundRect(-1.15, -2, 2.3, 4, 0.5); g.fill(); g.restore();
    for (const [d, m] of /** @type {[number, string][]} */ ([[0.35, 'dark'], [-0.2, 'gold']])) {
      const x = Math.cos(a) * (R + d + s), y = Math.sin(a) * (R + d + s);
      g.save(); g.translate(x, y); disc(g, 0, 0, 1.55, brushed(g, m, s, 0.15)); ring(g, 0, 0, 1.55, 'rgba(40,24,0,.4)', 0.14); disc(g, 0, 0, 0.35, lit('steel', 0.9)); g.restore();
    }
  }
};
/** @type {Record<string, (g: G, r: number, o: O) => void>} */
const DRAW = { skin, tom, snare, hat: hats(0.25), openhat: hats(1.9), crash, ride, cowbell, block, bell, tambourine };
const draw = (/** @type {G} */ g, /** @type {string} */ what, /** @type {number} */ r, /** @type {Partial<O>} */ o = {}) => {
  g.save(); (DRAW[what] || skin)(g, r, { to: 0, blow: 0, hz: 400, pad: 20, ...o, since: Math.min(999, o.since ?? 999) }); g.restore();
};
root.S88MachineStruck = { draw };
})(window);
