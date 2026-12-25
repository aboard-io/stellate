// Streaming stereo analysis. The filter and interpolation constants are shared
// with Master.cpp and TruePeak.h. No audio device, song or page is needed.
(function (root) {
'use strict';
const db = power => 10 * Math.log10(power);
const lu = power => db(power) - 0.691;
const mean = a => a.reduce((sum, n) => sum + n, 0) / a.length;
function integrated(blocks) {
  const absolute = blocks.filter(e => lu(e) > -70);
  if (!absolute.length) return null;
  const gate = mean(absolute) / 10;
  return lu(mean(absolute.filter(e => e > gate)));
}

function stage(rate, hz, q, shelf) {
  const k = Math.tan(Math.PI * hz / rate), d = k / q, k2 = k * k;
  const a = 1 + d + k2, h = 10 ** (3.999843853973347 / 20);
  const b = h ** 0.4996667741545416 * d;
  const b0 = shelf ? (h + b + k2) / a : 1;
  const b1 = shelf ? 2 * (k2 - h) / a : -2;
  const b2 = shelf ? (h - b + k2) / a : 1;
  const a1 = 2 * (k2 - 1) / a, a2 = (1 - d + k2) / a;
  let z1 = 0, z2 = 0;
  return x => {
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    return y;
  };
}
function weight(rate) {
  const high = stage(rate, 1681.974450955533, 0.7071752369554196, true);
  const low = stage(rate, 38.13547087602444, 0.5003270373238773, false);
  return x => low(high(x));
}

// Eight phases of a Kaiser-windowed sinc, including the sample itself.
function i0(x) {
  let s = 1, t = 1;
  for (let k = 1; k < 24; ++k) {
    t *= x * x / (4 * k * k);
    s += t;
  }
  return s;
}
const taps = Array.from({ length: 7 }, (_, p) =>
  Float64Array.from({ length: 32 }, (_, j) => {
    const x = j - 15 - (p + 1) / 8, a = Math.PI * x;
    return Math.sin(a) / a * i0(4 * Math.sqrt(1 - x * x / 256)) / i0(4);
  }));
function peakLine() {
  const line = new Float64Array(64);
  let at = 0, top = 0;
  function point(p) {
    let sum = 0;
    for (let j = 0; j < 32; j++) sum += line[at + j] * taps[p][j];
    return Math.abs(sum);
  }
  return x => {
    line[at] = line[at + 32] = x;
    at = (at + 1) % 32;
    top = Math.max(top, Math.abs(x));
    let p = Math.max(Math.abs(line[at + 15]), Math.abs(line[at + 16]), point(3));
    if (p * 1.42 > top) p = Math.max(p, point(1), point(5));
    if (p * 1.09 > top) p = Math.max(p, point(0), point(2), point(4), point(6));
    return top = Math.max(top, p);
  };
}

// Same mono sum, periodic Hann and 96 logarithmic bands as Taps.cpp.
const N = 2048, hz = b => 20 * 1000 ** (b / 95);
function spectrum(rate) {
  const re = new Float64Array(N), im = new Float64Array(N);
  const hann = re.map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const power = i => (re[i] ** 2 + im[i] ** 2) / (N / 4) ** 2;
  const bin = b => Math.max(1, Math.min(N / 2 - 1, hz(b) * N / rate));
  return samples => {
    im.fill(0);
    for (let i = 0, j = 0; i < N; i++) {
      re[j] = samples[i] * hann[i];
      let bit = N >> 1;
      while (bit && (j & bit)) { j ^= bit; bit >>= 1; }
      j ^= bit;
    }
    for (let half = 1; half < N; half *= 2) {
      for (let k = 0; k < half; k++) {
        const a = -Math.PI * k / half, c = Math.cos(a), s = Math.sin(a);
        for (let i = k; i < N; i += 2 * half) {
          const j = i + half;
          const x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
          re[j] = re[i] - x;
          im[j] = im[i] - y;
          re[i] += x;
          im[i] += y;
        }
      }
    }
    return Array.from({ length: 96 }, (_, b) => {
      const lo = bin(b - 0.5), hi = bin(b + 0.5);
      let best = 1e-12;
      for (let i = Math.ceil(lo); i <= hi; i++) best = Math.max(best, power(i));
      if (Math.ceil(lo) > hi) {
        const mid = (lo + hi) / 2, i = Math.floor(mid);
        best = Math.max(best, power(i) + (power(i + 1) - power(i)) * (mid - i));
      }
      return db(best);
    });
  };
}
function average(limit = Infinity) {
  const sum = Array(96).fill(0), queue = [];
  let n = 0;
  return {
    add(bands) {
      const p = Array.from(bands, x => 10 ** (x / 10));
      if (isFinite(limit)) queue.push(p);
      const old = ++n > limit ? queue.shift() : null;
      for (let i = 0; i < sum.length; i++) sum[i] += p[i] - (old ? old[i] : 0);
    },
    read: () => n ? sum.map(x => db(Math.max(1e-12, x / Math.min(n, limit)))) : null
  };
}

function meter(rate, peaks = true) {
  const left = weight(rate), right = weight(rate), hop = Math.round(rate / 10);
  const lp = peakLine(), rp = peakLine(), fft = spectrum(rate), tone = average();
  const samples = new Float32Array(N), hops = [], blocks = [];
  let count = 0, energy = 0, filled = 0;
  return {
    push(l, r = l) {
      for (let i = 0; i < l.length; i++) {
        energy += left(l[i]) ** 2 + right(r[i]) ** 2;
        if (peaks) { lp(l[i]); rp(r[i]); }
        // Overlap by half a window so short attacks between hops count too.
        samples[filled++] = (l[i] + r[i]) / 2;
        if (filled === N) {
          tone.add(fft(samples));
          samples.copyWithin(0, N / 2);
          filled = N / 2;
        }
        if (++count !== hop) continue;
        hops.push(energy / hop);
        energy = count = 0;
        if (hops.length > 30) hops.shift();
        if (hops.length >= 4) blocks.push(mean(hops.slice(-4)));
      }
    },
    finish() {
      let peak = 0;
      if (peaks) for (let i = 0; i < 16; i++) peak = Math.max(lp(0), rp(0));
      const level = a => mean(a) > 0 ? lu(mean(a)) : null;
      return { lufsI: integrated(blocks), truePeak: peak ? 20 * Math.log10(peak) : null,
        lufsM: level(hops.slice(-4)), lufsS: level(hops), bands: tone.read() };
    }
  };
}

function match(mine, ref) {
  const difference = Number.isFinite(mine) && Number.isFinite(ref) ? ref - mine : 0;
  return [difference < 0 ? difference : 0, difference > 0 ? -difference : 0];
}
// Gaussian in log frequency, one third of an octave wide at half height.
// Average powers, then shift the entire curve by the measured loudness.
const weights = Array.from({ length: 96 }, (_, i) =>
  Array.from({ length: 96 }, (_, j) => {
    const thirds = 3 * Math.log2(hz(j) / hz(i));
    return { j, w: 2 ** (-4 * thirds ** 2) };
  }).filter(x => x.w > 0.001));
function balance(bands, loudness) {
  if (!bands || !Number.isFinite(loudness) || Math.max(...bands) < -90) return null;
  const power = Array.from(bands, v => 10 ** (v / 10));
  return weights.map(row => {
    let sum = 0, total = 0;
    for (const { j, w } of row) { sum += w * power[j]; total += w; }
    return db(sum / total) - loudness;
  });
}
const regions = [20, 60, 250, 2000, 8000, 20000];
function differences(a, b) {
  if (!a || !b) return [];
  function levels(bands) {
    const power = bands.map(x => 10 ** (x / 10));
    return regions.slice(1).map((end, k) =>
      db(mean(power.filter((_, i) => hz(i) >= regions[k] && hz(i) < end))));
  }
  const x = levels(a), y = levels(b);
  return x.map((v, k) => ({ k, delta: v - y[k] }))
    .filter(({ k, delta }) => Math.max(x[k], y[k]) > -40 && Math.abs(delta) >= 3)
    .sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta));
}
root.referenceMath = { meter, spectrum, hz, average, match, balance, differences, regions };
})(/** @type {any} */ (typeof window === "undefined" ? globalThis : window.S88App));
