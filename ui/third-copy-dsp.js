// THIRD COPY's sums (docs/THIRD-COPY.md): one sheet in, one sheet out. Not SPL: an effect there hears the sound go by
// once, and a copier needs the whole page. Not C++ either: nothing here runs while the song plays.
// A sheet is { left, right, rate, lines }. lines: the scratches it already carries, in Hz.
//   copy(sheet, how)         one copy. With nothing wrong it is the same samples
//   lamp(sheet, sizes, how)  several sizes under one lamp, beginning together
//   picture(sheet, w, h, top) the dark marks: time across, Hz up to TOP, both evenly
// Runs in ui/sheets-worker.js and in node (tests/third-copy.test.mjs).
(function (root) {
'use strict';
const TAU = 2 * Math.PI, ROOT2 = Math.SQRT2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const db = p => 10 * Math.log10(p + 1e-20);
const Fft = () => (root.window || root).S88MicroFrame.makeFft;
const Clip = () => root.S88ClipAnalysis || (root.window || root).S88ClipAnalysis;

// A sheet's top edge is 12 kHz and its sides are in the proportion of A4 on its side.
const TOP = 12000, TALL = 1 / ROOT2;
const PLAIN = { size: 1, crooked: 0, contrast: 0, dirt: 0, wear: 0, jam: 0,
  jamAt: 50, line: 2349, seed: 1, step: 0 };

/** the same dice for the same sheet */
function dice(seed) {
  let s = (Math.imul(seed + 1, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mono = s => s.left.map((v, i) => (v + s.right[i]) / 2);
function power(s) {
  let e = 0;
  for (let i = 0; i < s.left.length; ++i) e += s.left[i] ** 2 + s.right[i] ** 2;
  return e / Math.max(1, 2 * s.left.length);
}
function peak(s) {
  let p = 0;
  for (const x of [s.left, s.right]) for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
}
const hann = n => Float64Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(TAU * i / n));

// ------------------------------------------------------------ enlarging
// A picture s times as large is s times as long and s times as high. So:
// stretch the sound s*s times at its own pitch, then play that s times as
// fast. Each attack is carried across whole, in its original phase. Only
// what rings after it is stretched, and every partial turns as one piece.
// Bass is looked at through a long window, which tells its notes apart, and
// higher notes through a shorter one. Noise has no partials: turned like a
// note it freezes into whistles, which is the watery sound. It is taken out
// first, and laid down again in short pieces of itself.
const BASS = 8192, REST = 4096, SHORT = 256;

/** where the sheet's attacks begin, before any of their sound */
function attacks(sheet) {
  const all = Clip().hits(mono(sheet), sheet.rate).map(h => h.at);
  return all.filter((at, k) => at > 256 && (!k || at - all[k - 1] > 256));
}

/** turn[k]: how far each bin is turned from the original, by whole peaks.
 * A partial goes on from the turn it had by what it does itself in one hop,
 * so the turn grows by the last frame's phase less the phase a hop ago. */
function turnPeaks(mag, step, turn) {
  const half = mag.length - 1, peaks = [];
  for (let k = 2; k < half - 2; ++k)
    if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > mag[k - 2] && mag[k] >= mag[k + 2]) peaks.push(k);
  if (!peaks.length) return;
  const next = new Float64Array(half + 1);
  for (let i = 0; i < peaks.length; ++i) {
    const k = peaks[i];
    const angle = turn[k] + step[k];
    let from = 0, to = half;
    if (i) for (let j = from = peaks[i - 1], low = Infinity; j <= k; ++j) if (mag[j] < low) { low = mag[j]; from = j; }
    if (i + 1 < peaks.length) for (let j = to = k, low = Infinity; j <= peaks[i + 1]; ++j) if (mag[j] < low) { low = mag[j]; to = j; }
    for (let j = from; j <= to; ++j) next[j] = angle;
  }
  turn.set(next);
}

/** the page's transform, changed by act(bin, hz, re, im, mirror) and put back */
function through(sheet, room, act) {
  const n = sheet.left.length;
  let size = 2;
  while (size < n + room) size *= 2;
  const fft = Fft()(size), re = new Float64Array(size), im = new Float64Array(size);
  re.set(sheet.left);
  im.set(sheet.right);
  fft.run(re, im, false);
  for (let k = 0; k <= size / 2; ++k) act(k, k * sheet.rate / size, re, im, (size - k) % size, size);
  fft.run(re, im, true);
  const get = x => Float32Array.from({ length: n }, (_, i) => x[i] / size);
  return { ...sheet, left: get(re), right: get(im) };
}
/** what is under about 500 Hz. The rest is the sheet less this, so the two are the sheet */
function under(sheet) {
  return through(sheet, 4096, (k, hz, re, im, m) => {
    const g = hz <= 350 ? 1 : hz >= 700 ? 0 : .5 + .5 * Math.cos(Math.PI * (hz - 350) / 350);
    re[k] *= g;
    im[k] *= g;
    if (m !== k) { re[m] *= g; im[m] *= g; }
  });
}
const less = (a, b) => ({ ...a, left: a.left.map((v, i) => v - b.left[i]), right: a.right.map((v, i) => v - b.right[i]) });
const middle = l => l.sort((a, b) => a - b)[l.length >> 1];
/** the notes in it: what stands out from its neighbours in height and goes on in time */
function notesOf(sheet) {
  const N = 2048, half = N / 2, hop = N / 4, n = sheet.left.length, cols = Math.ceil(n / hop) + 3;
  const { fft, window } = lens(N), re = new Float64Array(N), im = new Float64Array(N);
  const look = c => {
    for (let i = 0; i < N; ++i) {
      const j = c * hop - half + i;
      re[i] = (sheet.left[j] || 0) * window[i];
      im[i] = (sheet.right[j] || 0) * window[i];
    }
    fft.run(re, im, false);
  };
  const size = [];
  for (let c = 0; c < cols; ++c) {
    look(c);
    size.push(Float64Array.from({ length: half + 1 }, (_, k) => {
      const m = (N - k) % N;
      return Math.sqrt(re[k] ** 2 + im[k] ** 2 + re[m] ** 2 + im[m] ** 2);
    }));
  }
  const l = new Float64Array(n), r = new Float64Array(n), sum = new Float64Array(n), at = (c, k) => (size[c] && size[c][k]) || 0;
  for (let c = 0; c < cols; ++c) {
    look(c);
    for (let k = 0; k <= half; ++k) {
      const along = [], up = [];
      for (let j = -5; j <= 5; ++j) along.push(at(c + j, k));
      for (let j = -8; j <= 8; ++j) up.push(at(c, k + j));
      const a = middle(along) ** 2, b = (1.6 * middle(up)) ** 2, g = a * a / (a * a + b * b + 1e-30), m = (N - k) % N;
      re[k] *= g;
      im[k] *= g;
      if (m !== k) { re[m] *= g; im[m] *= g; }
    }
    fft.run(re, im, true);
    for (let i = 0; i < N; ++i) {
      const j = c * hop - half + i;
      if (j < 0 || j >= n) continue;
      l[j] += re[i] * window[i] / N;
      r[j] += im[i] * window[i] / N;
      sum[j] += window[i] ** 2;
    }
  }
  const get = x => Float32Array.from(x, (v, i) => v / Math.max(sum[i], 1e-3));
  return { ...sheet, left: get(l), right: get(r) };
}
function stretch(sheet, by) {
  const cuts = [0, ...attacks(sheet), sheet.left.length];
  const low = under(sheet), high = less(sheet, low), notes = notesOf(high), noise = less(high, notes);
  const parts = [spread(low, by, cuts, BASS), spread(notes, by, cuts, REST), spread(noise, by, cuts, 0)];
  const add = x => Float32Array.from(parts[0][x], (v, i) => v + parts[1][x][i] + parts[2][x][i]);
  return { ...sheet, left: add('left'), right: add('right') };
}
/** noise after an attack: pieces a hundredth of a second long, each from a slightly different place */
function scatter(sheet, out, { from, stop, start, end, by }) {
  const grain = 512, hop = 128, window = lens(grain).window, inside = stop - from, outside = end - start;
  const whole = Math.min(inside, outside >> 1, 960), random = dice(from), fade = start ? 64 : 0;
  const l = new Float64Array(outside), r = new Float64Array(outside), sum = new Float64Array(outside);
  const pace = (inside - whole) / Math.max(1, outside - whole);
  for (let t = whole - grain; t < outside; t += hop) {
    const mid = Math.max(whole, t + grain / 2), wide = grain;
    const place = whole + (mid - whole) * pace + (random() - .5) * wide - grain / 2;
    const at = from + Math.round(clamp(place, 0, Math.max(0, inside - grain)));
    for (let i = Math.max(0, -t); i < grain && t + i < outside; ++i) {
      const j = at + i;
      if (j >= stop) break;
      l[t + i] += sheet.left[j] * window[i];
      r[t + i] += sheet.right[j] * window[i];
      sum[t + i] += window[i] ** 2;
    }
  }
  const ease = Math.min(256, whole >> 1);
  for (let t = -fade; t < outside; ++t) {
    const i = start + t, into = t < 0 ? (t + fade + 1) / (fade + 1) : 1;
    // The original as far as the attack goes, then the pieces, as loud together as apart.
    const u = clamp((t - whole + ease) / Math.max(1, ease), 0, 1), a = Math.cos(u * Math.PI / 2), b = u ? Math.sin(u * Math.PI / 2) / Math.sqrt(Math.max(sum[t], .05)) : 0;
    for (const [x, y] of [['left', l], ['right', r]]) {
      const v = (a ? a * (sheet[x][from + t] || 0) : 0) + (b ? b * y[t] : 0);
      out[x][i] = out[x][i] * (1 - into) + v * into;
    }
  }
}
const lenses = new Map();
function lens(frame) {
  if (!lenses.has(frame)) lenses.set(frame, { fft: Fft()(frame), window: hann(frame) });
  return lenses.get(frame);
}
function spread(sheet, by, cuts, widest) {
  const n = sheet.left.length, long = Math.round(n * by);
  const out = { left: new Float64Array(long), right: new Float64Array(long) };
  for (let c = 0; c + 1 < cuts.length; ++c) {
    const from = cuts[c], stop = cuts[c + 1], start = Math.round(from * by);
    const end = c + 2 === cuts.length ? long : Math.round(stop * by);
    const place = { from, stop, start, end, by };
    if (stop <= from || end <= start) continue;
    if (widest) ring(sheet, out, place, widest);
    else scatter(sheet, out, place);
  }
  return out;
}
/** one attack and what rings after it, up to the next */
function ring(sheet, out, { from, stop, start, end, by }, widest) {
  const inside = stop - from, outside = end - start;
  let frame = widest;
  while (frame > SHORT && frame * 1.6 > Math.min(inside, outside)) frame /= 2;
  const half = frame / 2, hop = frame / 8, whole = half + hop, { fft, window } = lens(frame);
  const re = new Float64Array(frame), im = new Float64Array(frame);
  // Left goes in as the real part and right as the imaginary: one transform for both.
  const look = at => {
    for (let i = 0; i < frame; ++i) {
      const j = at - half + i, w = j >= 0 && j < stop ? window[i] : 0;
      re[i] = w ? sheet.left[j] * w : 0;
      im[i] = w ? sheet.right[j] * w : 0;
    }
    fft.run(re, im, false);
  };
  // Each side's phase, left first. The louder leads, so nothing cancels in the middle.
  const sides = () => new Float64Array(2 * (half + 1)), was = sides(), before = sides();
  const mag = new Float64Array(half + 1), step = new Float64Array(half + 1), turn = new Float64Array(half + 1);
  const lead = new Uint32Array(half + 1);
  const measure = (to, size) => {
    for (let k = 0; k <= half; ++k) {
      const m = (frame - k) % frame, other = k + half + 1;
      const lr = re[k] + re[m], li = im[k] - im[m], rr = im[k] + im[m], ri = re[m] - re[k];
      to[k] = Math.atan2(li, lr);
      to[other] = Math.atan2(ri, rr);
      if (!size) continue;
      const left = lr * lr + li * li, right = rr * rr + ri * ri;
      size[k] = left + right;
      lead[k] = left >= right ? k : other;
    }
  };
  const fade = start ? 64 : 0, base = start - fade, room = end - base;
  const l = new Float64Array(room), r = new Float64Array(room), sum = new Float64Array(room);
  const last = by === 1 ? Infinity : Math.max(whole, inside - half);
  const pace = by === 1 ? 1 : Math.max(0, last - whole) / Math.max(1, outside - whole);
  for (let t = -half; t < outside + half; t += hop) {
    const place = t <= whole ? t : Math.min(last, whole + (t - whole) * pace);
    const at = from + Math.round(place), loose = t > whole && by !== 1;
    if (loose) {
      look(at - hop);
      measure(before, null);
    }
    look(at);
    if (by !== 1) {
      if (loose) {
        const now = sides();
        measure(now, mag);
        for (let k = 0; k <= half; ++k) step[k] = was[lead[k]] - before[lead[k]];
        turnPeaks(mag, step, turn);
        for (let k = 0; k <= half; ++k) {
          const m = (frame - k) % frame, cs = Math.cos(turn[k]), sn = k && k < half ? Math.sin(turn[k]) : 0;
          const a = re[k] * cs - im[k] * sn, b = re[k] * sn + im[k] * cs;
          if (m !== k) {
            const d = re[m] * cs + im[m] * sn, e = im[m] * cs - re[m] * sn;
            re[m] = d;
            im[m] = e;
          }
          re[k] = a;
          im[k] = b;
        }
        was.set(now);
      } else measure(was, null);
    }
    fft.run(re, im, true);
    for (let i = 0; i < frame; ++i) {
      const j = t + fade - half + i;
      if (j < 0 || j >= room) continue;
      l[j] += re[i] * window[i] / frame;
      r[j] += im[i] * window[i] / frame;
      sum[j] += window[i] ** 2;
    }
  }
  // An attack takes over from the ring of the last in a millisecond, before it sounds.
  for (let j = 0; j < room; ++j) {
    const i = base + j, g = 1 / Math.max(sum[j], 1e-3), into = j < fade ? (j + 1) / (fade + 1) : 1;
    out.left[i] = out.left[i] * (1 - into) + l[j] * g * into;
    out.right[i] = out.right[i] * (1 - into) + r[j] * g * into;
  }
}

/** the sheet read at from(i), a place in samples; most: the fastest it is read */
const TAPS = 24, FINE = 512;
const kernels = new Map();
function kernel(cut) {
  const key = Math.round(cut * 1e4);
  if (kernels.has(key)) return kernels.get(key);
  const k = new Float64Array((2 * TAPS + 1) * FINE + 1);
  for (let i = 0; i < k.length; ++i) {
    const x = i / FINE - TAPS, u = clamp(x / TAPS, -1, 1);
    const w = .42 + .5 * Math.cos(Math.PI * u) + .08 * Math.cos(TAU * u);
    k[i] = (Math.abs(x) < 1e-12 ? cut : Math.sin(Math.PI * cut * x) / (Math.PI * x)) * w;
  }
  if (kernels.size > 8) kernels.clear();
  kernels.set(key, k);
  return k;
}
function read(sheet, n, from, most = 1) {
  const k = kernel(Math.min(1, .97 / most)), out = {};
  for (const side of ['left', 'right']) {
    const x = sheet[side], y = new Float32Array(n);
    for (let i = 0; i < n; ++i) {
      const p = from(i), whole = Math.floor(p), part = p - whole;
      if (part === 0 && most <= 1) { y[i] = x[whole] || 0; continue; }
      let v = 0;
      for (let j = -TAPS + 1; j <= TAPS; ++j) {
        const s = x[whole + j];
        if (!s) continue;
        const at = (TAPS + j - part) * FINE, a = at | 0;
        v += s * (k[a] + (k[a + 1] - k[a]) * (at - a));
      }
      y[i] = v;
    }
    out[side] = y;
  }
  return { ...sheet, ...out };
}
function resize(sheet, size) {
  if (size === 1) return sheet;
  const n = Math.round(sheet.left.length * size);
  const wide = stretch(sheet, size * size);
  return { ...read(wide, n, i => i * size, size), lines: sheet.lines.map(hz => hz * size) };
}

// ------------------------------------------------------------- laid crooked
// Each frequency is late by its height on the sheet, the top not at all. A
// filter that only delays: every size and phase relation in it is exact.
function crook(sheet, degrees) {
  if (!degrees) return sheet;
  const late = sheet.left.length * TALL * Math.tan(degrees * Math.PI / 180);
  let angle = 0;
  return through(sheet, late + 4096, (k, hz, re, im, m, size) => {
    if (!k || k === m) return;
    angle -= TAU * late * (1 - clamp(hz / TOP, 0, 1)) / size;
    const c = Math.cos(angle), s = Math.sin(angle);
    const a = re[k], b = im[k], d = re[m], e = im[m];
    re[k] = a * c - b * s;
    im[k] = a * s + b * c;
    re[m] = d * c + e * s;
    im[m] = e * c - d * s;
  });
}
const lateBy = (seconds, degrees) => seconds * TALL * Math.tan(degrees * Math.PI / 180);

// ---------------------------------------------------------------- the toner
// Quiet goes white and loud goes solid. What is changed is how dark a
// place is, never where it is: the phase is the original's. The light
// spreads a little, so the darkness is read through a blur. That is true of
// a copier, and it keeps the filter short enough to leave a drum its edge.
const PAGE = 1024, STEP = 256;
function blur(x, wide) {
  const n = x.length, sum = new Float64Array(n + 1), y = new Float64Array(n);
  for (let i = 0; i < n; ++i) sum[i + 1] = sum[i] + x[i];
  for (let i = 0; i < n; ++i) {
    const a = Math.max(0, i - wide), b = Math.min(n, i + wide + 1);
    y[i] = (sum[b] - sum[a]) / (b - a);
  }
  return y;
}
/** worn places, large and soft: 0 whole, 1 bare. The same place in both sides */
function patches(cols, rows, random) {
  const w = Math.ceil(cols / 14) + 3, h = Math.ceil(rows / 48) + 3;
  const net = Float64Array.from({ length: w * h }, () => Math.max(0, random() * 1.7 - .7));
  const ease = u => u * u * (3 - 2 * u);
  return (c, r) => {
    const x = c / 14, y = r / 48, a = x | 0, b = y | 0, u = ease(x - a), v = ease(y - b);
    const top = net[b * w + a] * (1 - u) + net[b * w + a + 1] * u;
    const low = net[(b + 1) * w + a] * (1 - u) + net[(b + 1) * w + a + 1] * u;
    return top * (1 - v) + low * v;
  };
}
function toner(sheet, contrast, wear, random) {
  if (!contrast && !wear) return sheet;
  const n = sheet.left.length, half = PAGE / 2, hz = sheet.rate / PAGE;
  const cols = Math.ceil(n / STEP) + 4, fft = Fft()(PAGE), window = hann(PAGE);
  const re = new Float64Array(PAGE), im = new Float64Array(PAGE);
  const look = c => {
    const at = c * STEP - half;
    for (let i = 0; i < PAGE; ++i) {
      re[i] = (sheet.left[at + i] || 0) * window[i];
      im[i] = (sheet.right[at + i] || 0) * window[i];
    }
    fft.run(re, im, false);
  };
  // How dark each place is. Treble is weaker than bass in all music, so it is weighed up.
  const dark = [];
  for (let c = 0; c < cols; ++c) {
    look(c);
    const p = new Float64Array(half + 1);
    for (let k = 0; k <= half; ++k) {
      const m = (PAGE - k) % PAGE;
      p[k] = (re[k] ** 2 + im[k] ** 2 + re[m] ** 2 + im[m] ** 2) * Math.max(k * hz, 60) / 1000;
    }
    dark.push(blur(blur(p, 4), 4));
  }
  // The darkest hundredth of the page is black.
  const all = [];
  for (const p of dark) for (let k = 2; k < half; k += 5) all.push(p[k]);
  all.sort((a, b) => a - b);
  const black = db(all[Math.floor(all.length * .99)] || 0);
  if (black < -150) return sheet;
  const much = contrast / 100, white = -62 + 34 * much, solid = -6 - 22 * much;
  const bare = patches(cols, half + 1, random);
  const l = new Float64Array(n), r = new Float64Array(n), sum = new Float64Array(n);
  for (let c = 0; c < cols; ++c) {
    look(c);
    let g = new Float64Array(half + 1);
    for (let k = 0; k <= half; ++k) {
      const d = db(dark[c][k]) - black;
      let change = 0;
      if (much) {
        if (d < white) change = Math.max(-48, (d - white) * 1.6 * much);
        if (d > solid) change = (solid - d) * .55 * much;
      }
      change -= bare(c, k) * 15 * wear / 100 * clamp(k * hz / 400, .15, 1);
      g[k] = change;
    }
    g = blur(g, 3);
    // A scratch is as black as black goes. It stays.
    for (const line of sheet.lines) {
      const k = Math.round(line / hz);
      for (let j = Math.max(0, k - 2); j <= Math.min(half, k + 2); ++j) g[j] = 0;
    }
    for (let k = 0; k <= half; ++k) {
      const v = 10 ** (g[k] / 20), m = (PAGE - k) % PAGE;
      re[k] *= v;
      im[k] *= v;
      if (m !== k) { re[m] *= v; im[m] *= v; }
    }
    fft.run(re, im, true);
    for (let i = 0; i < PAGE; ++i) {
      const j = c * STEP - half + i;
      if (j < 0 || j >= n) continue;
      l[j] += re[i] * window[i] / PAGE;
      r[j] += im[i] * window[i] / PAGE;
      sum[j] += window[i] ** 2;
    }
  }
  const get = x => Float32Array.from(x, (v, i) => v / Math.max(sum[i], 1e-3));
  return { ...sheet, left: get(l), right: get(r) };
}

// ------------------------------------------------- the paper's way through
// The rollers slip by a few ten-thousandths of a second. The whole sheet
// slips together, so what was in phase stays in phase.
function slip(sheet, wear, random) {
  if (!wear) return sheet;
  const n = sheet.left.length, every = Math.round(sheet.rate * .07), most = sheet.rate * .00032 * wear / 100;
  const spots = Float64Array.from({ length: Math.ceil(n / every) + 4 }, () => random() * 2 - 1);
  spots[0] = spots[1] = 0;
  return read(sheet, n, i => {
    const p = i / every, k = p | 0, u = p - k;
    const [a, b, c, d] = [spots[k ? k - 1 : 0], spots[k], spots[k + 1], spots[k + 2]];
    const y = b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
    return i + y * most;
  });
}
/** where a jam is, in samples: [from, long]. On the song's sixteenths when they are known */
function jamPlace(n, rate, jam, jamAt, step) {
  const grid = step > 0 ? step * rate : n / 16, steps = Math.max(1, Math.round(n / grid));
  const long = Math.min(steps, Math.max(1, Math.round(steps * (.06 + .32 * jam / 100))));
  const from = Math.round((steps - long) * clamp(jamAt, 0, 100) / 100);
  return [Math.round(from * grid), Math.round(long * grid)];
}
/** Paper folded there and back in shorter and shorter pleats, until it is let go on time. */
function pleat(sheet, jam, jamAt, step) {
  if (!jam) return sheet;
  const n = sheet.left.length, [from, long] = jamPlace(n, sheet.rate, jam, jamAt, step);
  const left = sheet.left.slice(), right = sheet.right.slice(), pleats = [4, 4, 8, 8, 16, 16, 16, 16];
  let at = from;
  for (let k = 0; k < pleats.length; ++k) {
    const size = Math.round(long / pleats[k]), end = k + 1 === pleats.length ? from + long : at + size;
    for (let i = at; i < end && i < n; ++i) {
      const p = from + (k % 2 ? Math.max(0, size - (i - at)) : i - at);
      left[i] = sheet.left[p] || 0;
      right[i] = sheet.right[p] || 0;
    }
    at = end;
  }
  // It lets go in two milliseconds, before the next beat.
  const ease = Math.min(long >> 2, Math.round(.002 * sheet.rate));
  for (let i = 0; i < ease; ++i) {
    const j = from + long - ease + i, u = (i + 1) / ease;
    if (j >= n) break;
    left[j] = left[j] * (1 - u) + sheet.left[j] * u;
    right[j] = right[j] * (1 - u) + sheet.right[j] * u;
  }
  return { ...sheet, left, right };
}
// A scratch along a drum prints one straight line down the paper: one
// frequency, from edge to edge. A line on a line is still one line.
function scratch(sheet, dirt, hz, loud, random) {
  if (!dirt || hz >= sheet.rate * .45) return sheet;
  if (sheet.lines.some(x => Math.abs(x / hz - 1) < .01)) return sheet;
  const amp = Math.sqrt(loud) * 10 ** ((-40 + 26 * dirt / 100) / 20) * ROOT2;
  const left = sheet.left.slice(), right = sheet.right.slice(), n = left.length;
  const step = TAU * hz / sheet.rate, begin = random() * TAU, edge = Math.round(.004 * sheet.rate);
  let grain = 0;
  for (let i = 0; i < n; ++i) {
    grain += ((random() * 2 - 1) * .3 - grain) * .002;
    const ends = Math.min(1, i / edge, (n - 1 - i) / edge);
    const v = amp * ends * (1 + grain) * Math.sin(begin + step * i);
    left[i] += v;
    right[i] += v;
  }
  return { ...sheet, left, right, lines: [...sheet.lines, hz] };
}

// ------------------------------------------------------------------ a copy
/** as loud as what it was made from, and no higher than full scale */
function level(sheet, loud, high) {
  const now = power(sheet), top = peak(sheet);
  if (now < 1e-16 || loud < 1e-16) return sheet;
  const g = Math.min(Math.sqrt(loud / now), Math.max(high, .98) / top);
  if (Math.abs(g - 1) < 1e-6) return sheet;
  return { ...sheet, left: sheet.left.map(v => v * g), right: sheet.right.map(v => v * g) };
}
/** @param {any} sheet @param {any} [how] a copy of it: PLAIN's settings, those that differ */
function copy(sheet, how = {}) {
  const h = { ...PLAIN, ...how }, given = { lines: [], ...sheet }, random = dice(h.seed | 0);
  const loud = power(given), high = peak(given);
  if (!given.left.length) return given;
  let s = resize(given, clamp(h.size, .25, 4));
  s = crook(s, clamp(h.crooked, 0, 12));
  s = toner(s, clamp(h.contrast, 0, 100), clamp(h.wear, 0, 100), random);
  s = slip(s, clamp(h.wear, 0, 100), random);
  s = pleat(s, clamp(h.jam, 0, 100), h.jamAt, h.step * clamp(h.size, .25, 4));
  if (s !== given) s = level(s, loud, high);
  return scratch(s, clamp(h.dirt, 0, 100), h.line, loud, random);
}
/** @param {any} sheet @param {number[]} sizes @param {any} [how] */
function lamp(sheet, sizes, how = {}) {
  const all = sizes.map(size => copy(sheet, { ...how, size: size * (how.size || 1), dirt: 0 }));
  const n = Math.max(...all.map(s => s.left.length)), g = 1 / Math.sqrt(all.length);
  const out = { ...sheet, left: new Float32Array(n), right: new Float32Array(n),
    lines: [...new Set(all.flatMap(s => s.lines || []))] };
  for (const s of all) for (const side of ['left', 'right'])
    for (let i = 0; i < s[side].length; ++i) out[side][i] += s[side][i] * g;
  return scratch(out, how.dirt || 0, how.line || PLAIN.line, power(sheet), dice(how.seed | 0));
}

/** how dark each place of the page is, 0..255, from the top left */
function picture(sheet, w, h, top = TOP) {
  const N = 2048, fft = Fft()(N), window = hann(N), out = new Uint8Array(w * h);
  const re = new Float64Array(N), im = new Float64Array(N), n = sheet.left.length;
  const page = [];
  let most = 1e-12;
  for (let c = 0; c < w; ++c) {
    const at = Math.round((c + .5) * n / w) - N / 2;
    for (let i = 0; i < N; ++i) {
      re[i] = (sheet.left[at + i] || 0) * window[i];
      im[i] = (sheet.right[at + i] || 0) * window[i];
    }
    fft.run(re, im, false);
    const col = new Float64Array(h), hz = sheet.rate / N;
    for (let r = 0; r < h; ++r) {
      const lo = Math.max(1, (h - 1 - r) / h * top / hz), hi = Math.max(lo + 1, (h - r) / h * top / hz);
      let p = 0;
      for (let k = Math.floor(lo); k < hi; ++k) p = Math.max(p, re[k] ** 2 + im[k] ** 2 + re[N - k] ** 2 + im[N - k] ** 2);
      col[r] = p * Math.max(150, lo * hz) / 1000;
      most = Math.max(most, col[r]);
    }
    page.push(col);
  }
  const black = db(most);
  for (let c = 0; c < w; ++c) for (let r = 0; r < h; ++r)
    out[r * w + c] = Math.round(255 * clamp((db(page[c][r]) - black + 58) / 52, 0, 1));
  return out;
}

root.S88ThirdCopyDsp = { PLAIN, TOP, ROOT2, copy, lamp, picture, attacks, jamPlace, lateBy, stretch, resize, dice };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ThirdCopyDsp;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
