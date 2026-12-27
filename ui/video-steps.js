// THE STEPS OF FILM AND GLITCH: what is done to a thing's picture by hand on film (a second strip, a slip, a scratch, a burn, the
// gate) and by a broken signal (torn rows, frozen blocks, a bend). They stand in a thing's fx beside the other effects of the song's
// video (ui/os/app/film-cut.js names them all and their knobs), so they are seen in the Video room and in what is exported too.
// Each is worked out from the moment alone, and asks for the picture as it was where it needs an earlier one: a film begun anywhere
// comes out the same. Defines window.S88VideoSteps: { has(type), draw(f, k, io), INKS }
//   k: how strongly, 0 to 1. io: { g the canvas to draw on, W, H its size, pic the picture, sec, beat, per: seconds a beat,
//   past(beats) the picture that long ago, other(thing) another picture (null: not here yet), fault: the engine's broken rows }
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hash = n => { const f = Math.sin(n * 91.17 + 13.7) * 43758.5; return f - Math.floor(f); };
const INKS = { SCRATCH: '#fff4db', INK: '#060504', CARMINE: '#ee4323', PUNCH: '#fff' };
const HOW = { 'Double exposure': 'screen', Contact: 'multiply', Difference: 'difference', 'Add light': 'lighter' };
const RATE = 24; // frames of film a second

/** a place in what goes round every so many beats, 0 to 1, and which round it is */
const round = (beat, every) => { const n = beat / Math.max(.125, every); return [n - Math.floor(n), Math.floor(n)]; };

const STEPS = {
  STRIPS(f, k, io) {
    const { g, W, H, pic } = io, s = f.set, b = f.with ? io.other(f.with, s.late) : io.past(s.late);
    if (!b) return false;
    const size = s.size / 100, w = W * size, h = H * size, x = (W - w) / 2 + s.across / 100 * W, y = (H - h) / 2, down = ((s.down / 100 * h) % h + h) % h;
    g.drawImage(pic, 0, 0, W, H);
    g.globalCompositeOperation = HOW[s.how] || 'screen'; g.globalAlpha = k;
    g.beginPath(); g.rect(x, 0, w, H); g.clip();
    // (a strip goes on above and below: the frame before it, and the one after)
    for (let at = y + down - h * Math.ceil((y + down) / h); at < H; at += h) g.drawImage(b, x, at, w, h);
    return true;
  },
  SLIP(f, k, io) {
    const { g, W, H, pic } = io, s = f.set, [part, n] = round(io.beat, s.every);
    // it jumps, and is pulled back into its place
    const jump = part < s.hold / 100 ? 1 : Math.max(0, 1 - (part - s.hold / 100) * 8), y = Math.round(H * k * jump * (f.seed > 1 && hash(n * 7 + f.seed) < .5 ? -1 : 1)), bar = H * .035;
    g.fillStyle = '#050505'; g.fillRect(0, 0, W, H);
    for (const d of [0, y > 0 ? -1 : 1]) g.drawImage(pic, 0, y + d * (H + bar), W, H);
    return true;
  },
  SCRATCH(f, k, io) {
    const { g, W, H, pic } = io, s = f.set, seed = f.seed || 1, n = Math.floor(io.sec * RATE), [part] = round(io.beat, s.every);
    g.drawImage(pic, 0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < Math.round(s.lines / 100 * 14); i++) {
      // a scratch lasts some frames, wanders, and is gone
      const life = 8 + Math.floor(hash(i + seed) * 40), turn = Math.floor((n + i * 11) / life), key = turn * 31 + i * 7 + seed;
      if (hash(key) > .35 + k * .6) continue;
      const x = hash(key + 1) * W + Math.sin(n * .7 + i) * 1.5;
      g.globalAlpha = k * (.35 + .65 * hash(n * 3 + key)); g.strokeStyle = hash(key + 2) > .25 ? INKS.SCRATCH : INKS.INK; g.lineWidth = .4 + hash(key + 3) * 1.2;
      g.beginPath(); g.moveTo(x, -2); g.lineTo(x + (hash(key + 4) - .5) * 5, H + 2); g.stroke();
    }
    for (let i = 0; i < Math.round(s.dust / 100 * 46); i++) {
      const key = n * 53 + i * 17 + seed, x = hash(key) * W, y = hash(key + 1) * H, r = .4 + hash(key + 2) ** 4 * 4;
      g.globalAlpha = k * (.4 + .6 * hash(key + 3)); g.fillStyle = g.strokeStyle = hash(key + 4) > .5 ? INKS.SCRATCH : INKS.INK; g.lineWidth = .7;
      g.beginPath();
      if (hash(key + 5) > .82) { g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 10 + 20 * hash(key + 6), x + 16 * hash(key + 7), y + 12); g.stroke(); }
      else { g.ellipse(x, y, r, r * .7, key, 0, 7); g.fill(); }
    }
    // what a hand scratched, each on its own place of the strip, with the unsteadiness of a hand on every frame
    for (const m of Array.isArray(f.marks) ? f.marks : []) {
      const at = (part - (m?.at || 0) + 1) % 1; if (s.hold < 100 && at > s.hold / 100) continue;
      // (a song from a file can have anything here: only a place that is said both across and down is drawn)
      const l = Array.isArray(m?.x) && Array.isArray(m.y) ? m.x.map((x, i) => [x, m.y[i]]).filter(p => p.every(Number.isFinite)) : []; if (!l.length) continue;
      const wx = (hash(n * 5 + l[0][0]) - .5) * 1.6, wy = (hash(n * 9 + l[0][1]) - .5) * 1.6;
      g.globalAlpha = k; g.strokeStyle = INKS[m.tool] || INKS.SCRATCH; g.lineWidth = m.wide;
      g.beginPath(); g.moveTo(l[0][0] * W / 100 + wx - .01, l[0][1] * H / 100 + wy);
      for (const [x, y] of l) g.lineTo(x * W / 100 + wx, y * H / 100 + wy);
      g.stroke();
    }
    return true;
  },
  BURN(f, k, io) {
    const { g, W, H, pic } = io, s = f.set, seed = f.seed || 1, n = Math.floor(io.sec * 12), r = k * W * .62, x = s.across / 100 * W, y = s.down / 100 * H;
    const edge = (more, rough) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, j = i % 48, wob = 1 + rough * ((hash(j * 3 + seed) - .5) * .5 + Math.sin(j / 48 * Math.PI * 2 * 5 + seed) * .12 + (hash(j + n * 7) - .5) * .06), q = Math.max(0, r * wob + more); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .9); } g.closePath(); };
    g.drawImage(pic, 0, 0, W, H);
    // brown, then the glow, then the light of the lamp through the hole
    const heat = g.createRadialGradient(x, y, r * .7, x, y, r * 1.7 + 1);
    heat.addColorStop(0, 'rgba(60,16,0,.95)'); heat.addColorStop(.35, 'rgba(150,52,6,.75)'); heat.addColorStop(1, 'rgba(120,40,0,0)');
    g.fillStyle = heat; g.fillRect(0, 0, W, H);
    edge(r * .14, 1); g.fillStyle = '#190700'; g.fill();
    edge(r * .06, 1); g.fillStyle = '#ff7a18'; g.fill();
    edge(0, 1); g.fillStyle = s.through === 'Black' ? '#030202' : '#fff6d8'; g.fill();
    return true;
  },
  GATE(f, k, io) {
    const { g, W, H } = io, s = f.set, seed = f.seed || 1, n = Math.floor(io.sec * s.rate + 1e-6), late = Math.max(0, io.sec - n / s.rate) / io.per;
    const held = late > 1e-3 && s.rate < 30 ? io.past(late) : io.pic; if (!held) return false;
    const by = s.weave / 100 * k * 9, x = (hash(n * 3 + seed) - .5) * by, y = (hash(n * 5 + seed) - .5) * by * 1.4, over = by / 2;
    g.fillStyle = '#050403'; g.fillRect(0, 0, W, H);
    g.drawImage(held, x - over, y - over, W + over * 2, H + over * 2);
    const dark = s.flicker / 100 * k * hash(n * 7 + seed) * .75;
    if (dark > .004) { g.globalAlpha = dark; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (s.edge > 0) {
      const e = s.edge / 100 * k, m = 13 * e, c = g.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, W * .62);
      c.addColorStop(0, 'rgba(10,5,0,0)'); c.addColorStop(1, `rgba(10,5,0,${.85 * e})`); g.fillStyle = c; g.fillRect(0, 0, W, H);
      g.fillStyle = '#050403'; g.beginPath(); g.rect(0, 0, W, H); g.roundRect(m, m, W - m * 2, H - m * 2, 12 * e); g.fill('evenodd');
    }
    return true;
  },
  TEAR(f, k, io) {
    const { g, pic } = io, s = f.set, n = Math.floor(io.sec * s.rate + 1e-6) + (f.seed || 1) * 97;
    // (the rows of a change between two scenes, held halfway, from a picture to itself)
    io.fault(g, pic, pic, s.how === 'Smear' ? 'SIGNAL SMEAR' : 'ROW TEAR', .5, k, n / 12);
    return true;
  },
  FREEZE(f, k, io) {
    const { g, pic } = io, s = f.set, [part, n] = round(io.beat, s.every), held = io.past(part * s.every);
    if (!held) return false;
    // (n: other blocks each time the picture is caught)
    io.fault(g, held, pic, 'BLOCK HOLD', clamp(1 - k, .001, .999), s.astray / 100, n + (f.seed || 1));
    return true;
  },
  BEND(f, k, io) {
    const { g, W, H, pic } = io, s = f.set, q = pic.width / W, across = s.way !== 'Down', long = across ? H : W, far = k * (across ? W : H) * .3, line = 1.5;
    const turn = io.sec * s.speed / 100 * Math.PI * 4;
    for (let at = 0; at < long; at += line) {
      const d = Math.sin(at / long * Math.PI * 2 * s.waves + turn) * far * (.7 + .3 * Math.sin(at / long * 9.1 - turn * .6)), t = Math.min(line + .5, long - at);
      // (what goes out at one side comes in at the other)
      if (across) for (const o of [0, d > 0 ? -W : W]) g.drawImage(pic, 0, at * q, pic.width, t * q, d + o, at, W, t);
      else for (const o of [0, d > 0 ? -H : H]) g.drawImage(pic, at * q, 0, t * q, pic.height, at, d + o, t, H);
    }
    return true;
  },
};
root.S88VideoSteps = { has: type => Object.hasOwn(STEPS, type), INKS,
  /** the picture with step F done to it, on io.g. False: something it needs has not come */
  draw(f, k, io) { const { g } = io; g.save(); try { return STEPS[f.type](f, k, io); } finally { g.restore(); } } };
})(typeof window !== 'undefined' ? window : globalThis);
