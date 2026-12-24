// The STELLATE 88's own clips (spec 43.16): drawn here, frame by frame, and put in the clip LIBRARY beside the Prelinger
// films. Each a seamless loop of 5 1/3 seconds, 640 x 400 at 24 a second: ui/clips/<id>.mp4 and its poster, their cards at
// the head of ui/clips/index.json. A clip is drawn in units of 160 x 100, and t goes from 0 to 1 once round its loop.
//   node tools/make_factory_clips.mjs [id ...]
import { cards, encode, isOwn, writeCards } from './clip-encode.mjs';

const S = 4, W = 160, H = 100, FPS = 24, N = 128, TAU = Math.PI * 2;
/** @typedef {number[]} Rgb */
/** @typedef {(x: number, y: number) => Rgb} Paint */

let seed = 1;
/** mulberry32: the same clip each time it is made */
function rand() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a + (b - a) * k;
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
const step = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** a frame, and the shapes the reel needs, their edges smooth */
class Frame {
  constructor() {
    this.px = new Uint8ClampedArray(W * S * H * S * 4).fill(255);
  }
  /** every pixel @param {Paint} fn */
  paint(fn) {
    let i = 0;
    for (let y = 0; y < H * S; y++) {
      for (let x = 0; x < W * S; x++) {
        const c = fn((x + 0.5) / S, (y + 0.5) / S);
        this.px[i] = c[0];
        this.px[i + 1] = c[1];
        this.px[i + 2] = c[2];
        i += 4;
      }
    }
  }
  /** what is within `far` of nothing: a shape by its distance, in units; less than 0 is inside
   * @param {number[]} box x0, y0, x1, y1 @param {(x: number, y: number) => number} dist @param {Rgb | Paint} c
   * @param {number} [a] @param {number} [soft] */
  shape(box, dist, c, a = 1, soft = 1 / S) {
    const x0 = Math.max(0, Math.floor((box[0] - 1) * S)), x1 = Math.min(W * S - 1, Math.ceil((box[2] + 1) * S));
    const y0 = Math.max(0, Math.floor((box[1] - 1) * S)), y1 = Math.min(H * S - 1, Math.ceil((box[3] + 1) * S));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const u = (x + 0.5) / S, v = (y + 0.5) / S;
        const k = a * clamp(0.5 - dist(u, v) / soft);
        if (k <= 0) continue;
        const q = typeof c === 'function' ? c(u, v) : c, i = (y * W * S + x) * 4;
        for (let j = 0; j < 3; j++) this.px[i + j] = mix(this.px[i + j], q[j], k);
      }
    }
  }
  /** @param {number} x @param {number} y @param {number} r @param {Rgb | Paint} c @param {number} [a] @param {number} [soft] */
  disc(x, y, r, c, a, soft = 1 / S) {
    this.shape([x - r - soft, y - r - soft, x + r + soft, y + r + soft], (u, v) => Math.hypot(u - x, v - y) - r, c, a, soft);
  }
  /** a line with round ends @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1
   * @param {Rgb} c @param {number} [w] @param {number} [a] */
  line(x0, y0, x1, y1, c, w = 1, a = 1) {
    const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1;
    const box = [Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w];
    this.shape(box, (u, v) => {
      const k = clamp(((u - x0) * dx + (v - y0) * dy) / l);
      return Math.hypot(u - x0 - dx * k, v - y0 - dy * k) - w / 2;
    }, c, a);
  }
  /** a ring @param {number} x @param {number} y @param {number} r @param {Rgb} c @param {number} w */
  ring(x, y, r, c, w) {
    this.shape([x - r - w, y - r - w, x + r + w, y + r + w], (u, v) => Math.abs(Math.hypot(u - x, v - y) - r) - w / 2, c);
  }
  /** seven-segment digits, the reel's lettering @param {number} d @param {number} x @param {number} y
   * @param {number} s @param {Rgb} c */
  digit(d, x, y, s, c) {
    const ends = /** @type {Record<string, number[]>} */ ({ a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2],
      d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] });
    const lit = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'][d];
    for (const k of lit) {
      const q = ends[k];
      this.line(x + q[0] * s, y + q[1] * s, x + q[2] * s, y + q[3] * s, c, s / 4);
    }
  }
}

/** @param {Frame} g @param {number} t */
function clock(g, t) {
  g.paint((x, y) => [20, 24 + y / 8, 44 + y / 3]);
  g.disc(82, 53, 45, [0, 0, 0], 0.4, 10);
  g.disc(80, 50, 45, [206, 202, 188]);
  g.disc(80, 50, 42, [250, 248, 236]);
  const hand = (/** @type {number} */ a, /** @type {number} */ from, /** @type {number} */ to, /** @type {Rgb} */ c,
    /** @type {number} */ w) => g.line(80 + Math.sin(a) * from, 50 - Math.cos(a) * from, 80 + Math.sin(a) * to,
    50 - Math.cos(a) * to, c, w);
  for (let k = 0; k < 60; k++) hand(k * TAU / 60, k % 5 ? 37.5 : 33, 39.5, [30, 30, 30], k % 5 ? 0.6 : 2);
  const min = (10 + t) * TAU / 60, hour = (4 + min / TAU) * TAU / 12;
  hand(hour, -5, 21, [24, 24, 26], 3.4);
  hand(min, -6, 33, [24, 24, 26], 2.4);
  hand(t * TAU, -9, 37, [214, 34, 24], 1);
  g.disc(80, 50, 2.6, [214, 34, 24]);
}

/** a city's lights out of focus, and drops running down the glass @param {Frame} g @param {number} t */
function rain(g, t) {
  g.paint((x, y) => [9 + y / 20, 13 + y / 7, 28 + y / 4]);
  seed = 7;
  for (let k = 0; k < 46; k++) {
    const x = rand() * W, y = 26 + rand() * 62, r = 3 + rand() * 8, warm = rand();
    const c = warm < 0.7 ? [255, 150 + rand() * 90, 50 + rand() * 90] : warm < 0.85 ? [90, 170, 255] : [255, 60, 60];
    const lit = 0.17 + 0.1 * Math.sin(TAU * (t * (1 + k % 3) + rand()));
    g.disc(x, y, r, c, lit, 1.2);
    g.shape([x - r, y - r, x + r, y + r], (u, v) => Math.abs(Math.hypot(u - x, v - y) - r + 0.5) - 0.4, c, lit, 0.8);
  }
  seed = 11;
  for (let d = 0; d < 34; d++) {
    const x = rand() * W, turns = 1 + Math.floor(rand() * 2), off = rand(), r = 0.9 + rand() * 1.7;
    const p = (off + t * turns) % 1, y = p * (H + 40) - 20;
    const sway = (/** @type {number} */ v) => x + Math.sin(v / 6 + d) * 1.1;
    for (let k = 0; k < 24; k++) g.disc(sway(y - k), y - k, r * (0.55 - k * 0.018), [150, 180, 220], 0.05, 0.8);
    g.disc(sway(y), y, r, (u, v) => { const l = clamp((v - y + r) / (2 * r)); return [70 + l * 170, 90 + l * 150, 130 + l * 120]; }, 0.85);
    g.disc(sway(y) - r * 0.3, y - r * 0.35, r * 0.25, [255, 255, 255], 0.9);
  }
}

/** smooth noise whose rows come round again after `turn` of them, so that what rises through it can loop
 * @param {number} x @param {number} y @param {number} turn */
function noise(x, y, turn) {
  const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j);
  const at = (/** @type {number} */ a, /** @type {number} */ b) => {
    const h = Math.imul(a * 374761393 + (((b % turn) + turn) % turn) * 668265263, 1274126177);
    return ((h ^ (h >>> 15)) >>> 0) % 65536 / 65535;
  };
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}
/** a fire: tongues of noise going up, faster the finer, over two logs @param {Frame} g @param {number} t */
function fire(g, t) {
  g.paint((x, y) => {
    const up = (96 - y) / 96, sway = (noise(x / 40, y / 34 + t * 8, 8) - 0.5) * 34 * up, u = x + sway;
    const slow = noise(u / 13, y / 24 + t * 8, 8), quick = noise(u / 6.5, y / 13 + t * 16, 16), fine = noise(u / 3, y / 6 + t * 40, 40);
    const bed = 1 - ((x - 80) / 64) ** 2, tongues = slow * 0.95 + quick * 0.5 + fine * 0.16;
    const q = clamp((bed * 0.75 + tongues - 0.42 - up * 1.75) * 1.05) * step(-0.05, 0.3, bed);
    const glow = Math.max(0, bed) * 26 * (1 - up * 0.7);
    return [10 + glow + q * 420, 5 + glow * 0.3 + q * q * 300, 5 + q ** 4 * 190];
  });
  seed = 9;
  for (let k = 0; k < 16; k++) {
    const p = (rand() + t * (1 + k % 2)) % 1, x = 34 + rand() * 92 + Math.sin(p * 9 + k) * 5;
    g.disc(x, 84 - p * 80, 0.35, [255, 180, 70], (1 - p) * 0.9, 0.5);
  }
  for (const [x, y, l, r] of [[24, 92, 112, 7], [38, 84, 86, 6]]) {
    g.shape([x, y - r, x + l, y + r], (u, v) => {
      const e = Math.max(0, Math.abs(u - x - l / 2) - l / 2 + r);
      return Math.hypot(e, v - y) - r;
    }, (u, v) => {
      const bark = Math.sin(u * 1.7 + Math.sin(v * 2.1) * 2) * 9, glow = clamp((y - v) / r) * (70 + 50 * Math.sin(TAU * t + u / 9));
      return [38 + bark + glow, 20 + bark * 0.6 + glow * 0.35, 12 + bark * 0.3];
    });
  }
}

/** a film leader, eight to one @param {Frame} g @param {number} t */
function countdown(g, t) {
  const n = 8 - Math.floor(t * 8 + 1e-6), p = (t * 8) % 1;
  g.paint((x, y) => {
    const a = (Math.atan2(x - 80, 50 - y) + TAU) % TAU;
    return a < p * TAU ? [124, 122, 112] : [196, 194, 180];
  });
  g.line(-4, 50, W + 4, 50, [34, 32, 30], 0.8);
  g.line(80, -4, 80, H + 4, [34, 32, 30], 0.8);
  g.line(80, 50, 80 + Math.sin(p * TAU) * 100, 50 - Math.cos(p * TAU) * 100, [34, 32, 30], 0.8);
  g.ring(80, 50, 42, [34, 32, 30], 1);
  g.ring(80, 50, 38, [34, 32, 30], 1);
  g.digit(n, 69, 28, 22, [24, 22, 20]);
  seed = 40 + Math.floor(t * N / 2);
  for (let k = 0; k < 5; k++) g.disc(rand() * W, rand() * H, 0.2 + rand() * 0.6, [40, 36, 30], 0.6);
}

/** a flag of no country: a ring and an eight-pointed star on teal @param {Frame} g @param {number} t */
function flag(g, t) {
  g.paint((x, y) => [116 + y / 3, 166 + y / 5, 226 - y / 4]);
  const wave = (/** @type {number} */ x) => Math.sin(x * 0.07 - t * TAU * 2) * (x / 136) * 6 + Math.sin(x * 0.03 - t * TAU) * x / 60;
  g.shape([18, 6, 154, 96], (u, v) => {
    const x = u - 18, y = v - 16 - wave(x);
    return Math.max(-x, x - 134, -y, y - 68);
  }, (u, v) => {
    const x = u - 18, y = v - 16 - wave(x), d = Math.hypot(x - 67, y - 32), a = Math.atan2(y - 32, x - 67);
    const e = (/** @type {number} */ q) => clamp(0.5 - q * S);
    const star = e(d - 11.5 * (0.5 + 0.5 * Math.abs(Math.cos(a * 4)))), ring = e(Math.abs(d - 19.5) - 2.4), stripe = e(61 - y);
    const light = 0.78 + 0.26 * Math.cos(x * 0.07 - t * TAU * 2 + 0.5) + Math.sin(y * 9 + x * 9) * 0.01;
    return [30, 130, 140].map((c, i) => mix(mix(c, [240, 232, 210][i], Math.max(ring, stripe)), [240, 140, 40][i], star) * light);
  });
  g.line(17, 8, 17, H + 4, [96, 86, 74], 2.4);
  g.line(16.5, 8, 16.5, H + 4, [170, 158, 138], 0.6);
  g.disc(17, 8, 2.4, [214, 170, 60]);
}

/** the station's ident: rings turning round an 88 @param {Frame} g @param {number} t */
function ident(g, t) {
  g.paint((x, y) => [14 + y / 4, 2, 46 + y / 2 - Math.hypot(x - 80, y - 50) / 4]);
  for (let r = 0; r < 5; r++) {
    const tilt = r * TAU / 10 + t * TAU / 2, c = [255, 110 + r * 32, 50 + r * 42], cs = Math.cos(tilt), sn = Math.sin(tilt);
    for (const [wide, a] of [[3.6, 0.12], [1.1, 1]]) {
      g.shape([30, 0, 130, 100], (u, v) => {
        const x = (u - 80) * cs + (v - 50) * sn, y = (v - 50) * cs - (u - 80) * sn;
        const q = Math.hypot(x / 46, y / 13), slope = Math.hypot(x / 2116, y / 169) / Math.max(0.2, q);
        return Math.abs(q - 1) / slope - wide / 2;
      }, c, a, wide > 2 ? 3 : 1 / S);
    }
  }
  for (const x of [61, 84]) {
    g.digit(8, x + 0.8, 34.8, 15, [20, 0, 40]);
    g.digit(8, x, 34, 15, [255, 255, 255]);
  }
}

/** land and sea, and the rain clouds moving over them @param {Frame} g @param {number} t */
function weather(g, t) {
  const turn = t * TAU;
  const land = (/** @type {number} */ x, /** @type {number} */ y) => Math.sin(x * 0.05) + Math.sin(y * 0.07 + 1) +
    Math.sin((x + y) * 0.03 + 2) + Math.sin(x * 0.31 + y * 0.2) * 0.07 + Math.sin(x * 0.17 - y * 0.37) * 0.09 - 0.6;
  g.paint((x, y) => {
    const l = land(x, y), on = step(-0.02, 0.02, l), coast = 1 - step(0, 0.05, Math.abs(l));
    const c = Math.sin(x * 0.08 - Math.cos(turn) * 3 + Math.sin(y * 0.05)) + Math.sin(y * 0.09 + Math.sin(turn) * 2) +
      Math.sin((x - y) * 0.04 + turn);
    const cloud = step(1, 2, c) * 0.85, wet = step(1.8, 2.3, c) * 0.6;
    const base = [mix(24, 78, on) + coast * 40, mix(78, 150, on) + coast * 40, mix(150, 78, on) + coast * 30];
    return base.map((v, i) => mix(mix(v, [236, 238, 246][i], cloud), [70, 120, 220][i], wet));
  });
  for (let k = 0; k < 6; k++) {
    const x = 18 + k * 25, y = 50 + Math.sin(k * 1.9) * 30;
    g.disc(x + 0.5, y + 0.7, 6, [0, 0, 0], 0.35, 2);
    g.disc(x, y, 6, [252, 250, 240]);
    g.digit(1, x - 5, y - 3, 3, [30, 34, 50]);
    g.digit((k * 3 + 1) % 10, x, y - 3, 3, [30, 34, 50]);
  }
}

/** light on the floor of a pool @param {Frame} g @param {number} t */
function pool(g, t) {
  const turn = t * TAU;
  g.paint((x, y) => {
    let u = x * 0.075, v = y * 0.085, lit = 0;
    for (let n = 1; n < 5; n++) {
      const a = u + Math.cos(turn - v * 1.3) + Math.sin(turn + u) * 0.6;
      const b = v + Math.sin(turn - u * 1.2) + Math.cos(turn + v) * 0.6;
      u = x * 0.075 + a * 0.55 + n;
      v = y * 0.085 + b * 0.55;
      lit += 1 / Math.max(0.12, Math.hypot(Math.sin(a + n) * 2.2, Math.cos(b) * 2.2));
    }
    const k = Math.pow(clamp(lit / 9), 1.5);
    const bend = Math.sin(v * 2) * 0.7;
    const tile = Math.max(1 - step(0, 0.5, Math.abs((x + bend + 100) % 16 - 8)), 1 - step(0, 0.5, Math.abs((y + bend + 100) % 16 - 8)));
    return [18 + k * 215 - tile * 10, 118 + k * 130 - tile * 26, 164 + k * 88 - tile * 20];
  });
}

/** driving at night: the lines coming at you, the town ahead @param {Frame} g @param {number} t */
function road(g, t) {
  const hz = 42;
  seed = 5;
  const town = Array.from({ length: 54 }, () => [rand() * W, hz - 0.4 - rand() * rand() * 9, 0.25 + rand() * 0.5, rand()]);
  g.paint((x, y) => {
    if (y < hz) return [10 + y / 2.2, 8 + y / 7, 32 + y * 0.9];
    const d = (y - hz) / (H - hz), z = 1 / Math.max(0.012, d), half = 2.5 + d * 92, from = Math.abs(x - 80);
    const beam = Math.exp(-(((x - 80) / (14 + d * 60)) ** 2)) * step(0, 0.35, d) * 46;
    const e = 0.4 + d * 0.8, grain = Math.sin(Math.floor(z * 60 + t * 480) * 12.9 + Math.floor(x * 3) * 4.1) * 3 * d;
    const on = clamp((half - from) / e), side = clamp(1 - Math.abs(from - half * 0.92) / (0.3 + d * 1.6));
    const dash = clamp(1 - Math.abs(from) / (0.25 + d * 1.7)) * ((z * 1.5 + t * 12) % 2 < 1 ? 1 : 0);
    const base = [mix(10, 40, on) + beam + grain, mix(14, 40, on) + beam + grain, mix(15, 46, on) + beam * 0.85 + grain];
    const paint = Math.max(side, 0) * (0.35 + d);
    return base.map((v, i) => mix(mix(v, [225, 224, 214][i], clamp(paint)), [246, 208, 70][i], clamp(dash * (0.5 + d))));
  });
  for (const [x, y, r, k] of town) g.disc(x, y, r, [255, 190 + k * 60, 90 + k * 120], 0.75 + 0.25 * Math.sin(TAU * (t * 2 + k)), 0.7);
  for (let k = 0; k < 3; k++) {
    const d = (k / 3 + t) % 1, q = d * d * d, x = 80 - 5 - q * 100, y = hz + 0.6 + q * 40, r = 0.35 + q * 5, a = 1 - step(0.9, 1, d);
    for (const s of [-1, 1]) {
      g.disc(x + s * (0.8 + q * 13), y, r * 3.4, [255, 226, 170], 0.22 * a, r * 5);
      g.disc(x + s * (0.8 + q * 13), y, r, [255, 246, 220], a, 0.5 + r * 0.4);
    }
  }
}

/** @type {{ id: string, name: string, title: string, note: string, draw: (g: Frame, t: number) => void }[]} */
const CLIPS = [
  { id: 'f-clock', name: 'CLOCK', title: 'The studio clock', note: 'A studio clock, its second hand sweeping round (a loop of a minute, sped up)', draw: clock },
  { id: 'f-rain', name: 'RAIN ON GLASS', title: 'Rain on the window', note: 'A city\'s lights blurred through a window, drops running down it', draw: rain },
  { id: 'f-fire', name: 'FIREPLACE', title: 'The yule log', note: 'A fire in the grate, for the long nights', draw: fire },
  { id: 'f-countdown', name: 'COUNTDOWN', title: 'The countdown leader', note: 'Eight to one, a sweep round each number, as a film leader', draw: countdown },
  { id: 'f-flag', name: 'FLAG', title: 'A flag of no country', note: 'A flag waving: a ring and an eight-pointed star on teal, of no country at all', draw: flag },
  { id: 'f-ident', name: 'STATION IDENT', title: 'Channel 88', note: 'The station\'s ident: rings turning round an 88', draw: ident },
  { id: 'f-weather', name: 'WEATHER MAP', title: 'The weather', note: 'A map of land and sea, the rain clouds moving over it', draw: weather },
  { id: 'f-pool', name: 'POOL', title: 'The pool', note: 'Light on the floor of a pool, rippling', draw: pool },
  { id: 'f-road', name: 'ROAD AT NIGHT', title: 'The road at night', note: 'Driving at night: the lines coming at you, the lights of the town ahead', draw: road },
];

const want = process.argv.slice(2), was = cards();
const own = CLIPS.map((c, k) => {
  let facts = was.find(x => x.id === c.id);
  if (!facts || !facts.secs || !want.length || want.includes(c.id)) {
    const size = W * S * H * S * 4, raw = Buffer.alloc(size * N);
    for (let n = 0; n < N; n++) {
      const g = new Frame();
      c.draw(g, n / N);
      raw.set(g.px, n * size);
    }
    const from = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', W * S + 'x' + H * S, '-r', String(FPS), '-i', '-'];
    facts = encode(c.id, from, { filter: 'null', crf: 24, poster: 1 }, raw);
  }
  const { file, poster, bytes, w, h, fps, frames, secs, sound } = facts;
  return { id: c.id, name: c.name, file, poster, bytes, w, h, fps, frames, secs, sound, title: c.title, year: 1988, licence: 'Ours',
    item: 'S88-' + String(k + 1).padStart(3, '0'), source: 'STELLATE 88', note: c.note };
});
writeCards(own, was.filter(c => !isOwn(c)));
