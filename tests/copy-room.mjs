// What the tests of Third Copy and Advance Notice share: drums and a chord made here, and the rulers.
globalThis.window = globalThis;
await import('../ui/os/core/micro-frame.js');
await import('../ui/clip-analysis.js');
await import('../ui/third-copy-dsp.js');
await import('../ui/advance-notice-dsp.js');
export const Copier = globalThis.S88ThirdCopyDsp, Notice = globalThis.S88AdvanceNoticeDsp;
export const RATE = 48000;
const TAU = 2 * Math.PI;
const db = p => 10 * Math.log10(p + 1e-20);
export const noise = seed => { const roll = Copier.dice(seed); return () => roll() * 2 - 1; };
export const sheet = (left, right = left.slice()) => ({ left, right, rate: RATE, lines: [], bpm: 120 });

/** a bar at 120 of kick, snare and hat; starts: where each was laid */
export function drums() {
  const n = 2 * RATE, x = new Float32Array(n), hiss = noise(5), starts = [];
  const put = (step, hit) => {
    const at = 480 + step * 6000;
    starts.push(at);
    for (let i = 0; at + i < n && i < 24000; ++i) x[at + i] += hit(i / RATE);
  };
  const kick = t => .8 * Math.exp(-t * 9) * Math.sin(TAU * (50 * t + 6 * (1 - Math.exp(-t * 40))))
    + .2 * Math.exp(-t * 600) * hiss();
  const snare = t => .5 * Math.exp(-t * 18) * hiss() + .3 * Math.exp(-t * 14) * Math.sin(TAU * 190 * t);
  let last = 0;
  const hat = t => { const v = hiss(), y = v - last; last = v; return .18 * Math.exp(-t * 50) * y; };
  for (let k = 0; k < 16; ++k) {
    if (k === 0 || k === 8 || k === 10) put(k, kick);
    if (k % 8 === 4) put(k, snare);
    if (k % 4 === 2) put(k, hat);
  }
  return { ...sheet(x), starts: [...new Set(starts)] };
}
/** four notes held, ten partials each */
export function chord(seconds = 2) {
  const n = seconds * RATE, x = new Float32Array(n), y = new Float32Array(n);
  [110, 164.8, 220, 277.2].forEach((root, note) => {
    for (let h = 1; h <= 10; ++h) for (let i = 0; i < n; ++i) {
      const v = Math.sin(TAU * root * h * i / RATE + h * h) / h * .08 * Math.min(1, i / 240);
      x[i] += v * (note % 2 ? 1 : .6);
      y[i] += v * (note % 2 ? .6 : 1);
    }
  });
  return sheet(x, y);
}
/** one hit of noise after a second of nothing */
export function rimshot(at = RATE, seconds = 2) {
  const x = new Float32Array(seconds * RATE), hiss = noise(9);
  for (let i = 0; i < 9000; ++i) x[at + i] = .7 * Math.exp(-i / 700) * hiss();
  return sheet(x);
}
export const energy = (x, from, to) => {
  let e = 0;
  for (let i = Math.max(0, from); i < Math.min(x.length, to); ++i) e += x[i] ** 2;
  return db(e / (to - from));
};
export const loudest = (x, from = 0, to = x.length) => {
  let p = 0;
  for (let i = from; i < to; ++i) p = Math.max(p, Math.abs(x[i]));
  return p;
};
/** how much louder the 5 ms after a place are than the 5 ms before, highs only */
export function rise(x, at, long = 240) {
  const high = Float64Array.from({ length: 2 * long }, (_, i) => (x[at - long + i] || 0) - (x[at - long + i - 1] || 0));
  return energy(high, long, 2 * long) - Math.max(-90, energy(high, 0, long));
}
export const crest = x => 20 * Math.log10(loudest(x)) - energy(x, 0, x.length);
/** the largest likeness (0..1) of A to B, moved by any of LAGS */
export function likeness(a, b, lags) {
  let ea = 0, eb = 0, most = 0;
  for (const v of a) ea += v * v;
  for (const v of b) eb += v * v;
  for (let lag = -lags; lag <= lags; ++lag) {
    let sum = 0;
    for (let i = Math.max(0, -lag); i < a.length && i + lag < b.length; ++i) sum += a[i] * b[i + lag];
    most = Math.max(most, Math.abs(sum));
  }
  return most / Math.sqrt(ea * eb + 1e-30);
}
/** the loudness of one partial, in dB */
export function partial(x, hz, from = 0, long = x.length) {
  let re = 0, im = 0;
  for (let i = 0; i < long; ++i) {
    const w = .5 - .5 * Math.cos(TAU * i / long), a = TAU * hz * i / RATE;
    re += w * x[from + i] * Math.cos(a);
    im += w * x[from + i] * Math.sin(a);
  }
  return 20 * Math.log10(4 * Math.hypot(re, im) / long + 1e-12);
}
/** how much a spectrum above 1 kHz is like itself 40 ms later: noise 0, a whistle 1 */
export function stillness(s) {
  const N = 1024, hop = 1920, fft = S88MicroFrame.makeFft(N), rows = [];
  for (let at = hop; at + N < s.left.length; at += hop) {
    const re = Float64Array.from({ length: N }, (_, i) => s.left[at + i] * (.5 - .5 * Math.cos(TAU * i / N)));
    const im = new Float64Array(N);
    fft.run(re, im, false);
    const m = Array.from({ length: 278 }, (_, k) => Math.log(re[k + 22] ** 2 + im[k + 22] ** 2 + 1e-9));
    rows.push(m.map((v, k) => { const near = m.slice(Math.max(0, k - 6), k + 7); return v - near.reduce((a, b) => a + b) / near.length; }));
  }
  let sum = 0;
  for (let r = 1; r < rows.length; ++r) {
    let ab = 0, aa = 0, bb = 0;
    rows[r].forEach((v, k) => { const w = rows[r - 1][k]; ab += v * w; aa += v * v; bb += w * w; });
    sum += ab / Math.sqrt(aa * bb + 1e-9);
  }
  return sum / (rows.length - 1);
}
