// THE SYNTH BOOK'S EAR: one number for one thing that a record says a listener will hear. A record names a measure and which
// way it must move when a thing is taken away; the audit (tools/synthbook.mjs) plays both and asks here. No number here
// depends on how loud the sound is, so what is compared is always at matched loudness. Defines S88SynthbookEar:
//   MEASURES                  name -> { unit, least, wide, of, about }: least is the smallest change that counts as heard
//   listen(left, right, how)  a note taken apart once: how { rate, hz, held }, held the seconds the key was down
//   measure(name, note, of)   the number, or null when the note has nothing to measure
//   picture(note)             its loudness by band and moment, for apart()
//   apart(a, b)               how far two pictures are from each other, in decibels, both brought to one loudness
//   spectrum(note)            the levels that the page draws, in decibels under the strongest, at SPOTS frequencies
//   loudness(left, right, rate)   decibels, as the ear weighs them, of the parts that sound
(function (root) {
'use strict';
const TAU = 2 * Math.PI;
const db = p => 10 * Math.log10(p + 1e-20);
const mean = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---- the Fourier transform, for a power of two
const plans = new Map();
function planOf(n) {
  if (plans.has(n)) return plans.get(n);
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  const window = new Float64Array(n), flip = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; ++i) {
    cos[i] = Math.cos(TAU * i / n);
    sin[i] = Math.sin(TAU * i / n);
  }
  for (let i = 0; i < n; ++i) {
    window[i] = 0.5 - 0.5 * Math.cos(TAU * i / n);
    for (let b = 0; b < bits; ++b) if (i >> b & 1) flip[i] |= 1 << (bits - 1 - b);
  }
  const plan = { cos, sin, window, flip };
  plans.set(n, plan);
  return plan;
}
/** the power of N samples of X from AT, through a Hann window: [0] to [n / 2] */
function powers(x, at, n) {
  const { cos, sin, window, flip } = planOf(n);
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; ++i) re[flip[i]] = (x[at + i] || 0) * window[i];
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = n / size;
    for (let from = 0; from < n; from += size) for (let k = 0; k < half; ++k) {
      const c = cos[k * step], s = sin[k * step], a = from + k, b = a + half;
      const p = re[b] * c + im[b] * s, q = im[b] * c - re[b] * s;
      re[b] = re[a] - p; im[b] = im[a] - q;
      re[a] += p; im[a] += q;
    }
  }
  const out = new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; ++k) out[k] = re[k] * re[k] + im[k] * im[k];
  return out;
}
/** how much of a frequency the ear hears at an ordinary level (the A curve), as power */
function weight(f) {
  const q = f * f, low = q + 424.36, top = q + 148693636;
  const a = 148693636 * q * q / (low * Math.sqrt((q + 11599.29) * (q + 544496.41)) * top);
  return a * a * 1.585;
}

// ---- a note taken apart once
const FFT = 8192, STEP = 0.01; // (the long window parts the partials of a low note; the outline is read each 10 ms)
/** the level of each 10 ms, by what the ear hears of it */
function outline(x, rate) {
  const hop = Math.round(rate * STEP), n = Math.floor(x.length / hop), out = new Float64Array(n);
  let low = 0;
  const k = 1 - Math.exp(-TAU * 60 / rate); // (what is under 60 Hz moves a loudspeaker, not an ear)
  for (let i = 0; i < n; ++i) {
    let e = 0;
    for (let j = i * hop; j < (i + 1) * hop; ++j) {
      low += k * (x[j] - low);
      e += (x[j] - low) ** 2;
    }
    out[i] = db(e / hop);
  }
  return out;
}
/** the powers of X from FROM to TO seconds after it began, averaged */
function spanOf(note, from, to, n = FFT) {
  const { x, rate, begin } = note, first = begin + Math.round(from * rate);
  const last = Math.max(first, begin + Math.round(to * rate) - n), sum = new Float64Array(n / 2 + 1);
  let count = 0;
  for (let at = first; at <= last; at += n / 2) {
    const p = powers(x, at, n);
    for (let k = 0; k < p.length; ++k) sum[k] += p[k];
    ++count;
  }
  for (let k = 0; k < sum.length; ++k) sum[k] /= count;
  return { p: sum, width: rate / n };
}
function listen(left, right, { rate, hz, held }) {
  const x = new Float64Array(left.length);
  let side = 0, middle = 0;
  for (let i = 0; i < x.length; ++i) {
    x[i] = (left[i] + right[i]) / 2;
    middle += x[i] ** 2;
    side += ((left[i] - right[i]) / 2) ** 2;
  }
  const line = outline(x, rate), top = line.reduce((a, b) => Math.max(a, b), -200);
  if (top < -90) return null; // (nothing is heard)
  const start = line.findIndex(v => v > top - 30);
  const note = { x, rate, hz, held, line, top, level: top, start, side, middle, begin: Math.round(start * STEP * rate) };
  // the body: from when it speaks until the key is let go, or until it has died away
  let end = start;
  const off = Math.min(line.length, Math.round(held / STEP));
  while (end < off && line[end] > top - 40) ++end;
  note.from = 0.06;
  note.to = Math.max(0.24, (end - start) * STEP);
  note.body = spanOf(note, note.from, note.to);
  return note;
}
/** the power between two frequencies */
function between({ p, width }, lo, hi) {
  const a = Math.max(1, Math.round(lo / width)), b = Math.min(p.length - 1, Math.round(hi / width));
  let sum = 0;
  for (let k = a; k <= b; ++k) sum += p[k];
  return sum;
}
/** the power of the partial at RATIO times the note: a third of a tone either side, five lines at least */
function partial(note, ratio, part = note.body) {
  const f = note.hz * ratio, reach = Math.max(f * 0.02, part.width * 2.5);
  return f > note.rate * 0.45 ? 0 : between(part, f - reach, f + reach);
}
const whole = part => between(part, 40, 16000);
/** the middle of a spectrum, as the ear weighs it, in octaves over 1 Hz */
function centre({ p, width }) {
  let sum = 0, all = 0;
  for (let k = Math.ceil(40 / width); k < p.length; ++k) {
    const v = p[k] * weight(k * width);
    sum += v * Math.log2(k * width);
    all += v;
  }
  return all ? sum / all : 0;
}
/** the outline of the body in dB, its slow line taken out, so that only what moves is left */
function moving(note) {
  const from = note.start + 20, to = note.start + Math.round(note.to / STEP) - 3;
  const l = [...note.line.slice(from, to)];
  if (l.length < 24) return null;
  const wide = 25; // (a quarter of a second either way: slower than any tremble)
  return l.map((v, i) => v - mean(l.slice(Math.max(0, i - wide), i + wide + 1)));
}
/** the pitch near the note, in cents from it, in a window at AT seconds: from the lowest partials, each by its strength */
function centsAt(note, at, n = 4096) {
  const p = powers(note.x, note.begin + Math.round(at * note.rate), n), width = note.rate / n;
  let sum = 0, all = 0;
  for (let h = 1; h <= 6; ++h) {
    const f = note.hz * h;
    let best = 0, where = 0;
    for (let k = Math.max(2, Math.ceil(f * 0.94 / width)); k <= f * 1.06 / width; ++k) if (p[k] > best) { best = p[k]; where = k; }
    if (!where) continue;
    const [a, b, c] = [p[where - 1], p[where], p[where + 1]].map(v => Math.log(v + 1e-30));
    const off = (a - c) / (2 * (a - 2 * b + c) || 1);
    const cents = 1200 * Math.log2((where + clamp(off, -0.5, 0.5)) * width / f);
    sum += best * cents;
    all += best;
  }
  return all ? sum / all : null;
}

// ---- the measures. Each is a function of a note taken apart; of: what a record may add
const MEASURES = {
  bright: {
    unit: 'octaves', least: 0.12, about: 'where the middle of the spectrum lies, as the ear weighs it',
    of: note => centre(note.body)
  },
  evens: {
    unit: 'dB', least: 3, about: 'the partials 2, 4, 6 and 8 against 1, 3, 5 and 7',
    of: note => {
      const sum = l => l.reduce((a, h) => a + partial(note, h), 0);
      return db(sum([2, 4, 6, 8])) - db(sum([1, 3, 5, 7]));
    }
  },
  ground: {
    unit: 'dB', least: 2, about: 'the first partial against the whole',
    of: note => db(partial(note, 1)) - db(whole(note.body))
  },
  partial: {
    unit: 'dB', least: 3, wants: 'ratio', about: 'one partial, by its ratio to the note, against the whole',
    of: (note, ratio) => db(partial(note, ratio)) - db(whole(note.body))
  },
  band: {
    unit: 'dB', least: 2, wants: 'range', about: 'the part of the sound between two frequencies',
    of: (note, [lo, hi]) => db(between(note.body, lo, hi)) - db(whole(note.body))
  },
  strike: {
    unit: 'dB', least: 2, wants: 'range', about: 'the first 60 ms between two frequencies, against the whole of the first second',
    of: (note, [lo, hi]) => {
      const first = spanOf(note, -0.01, 0.06, 2048), after = spanOf(note, -0.01, 1, 2048);
      return db(between(first, lo, hi)) - db(whole(after));
    }
  },
  hiss: {
    unit: 'dB', least: 2, about: 'what lies between the partials, against the whole',
    of: note => {
      const { p, width } = note.body, all = whole(note.body);
      let sum = 0, n = 0, wide = 0;
      for (let k = Math.ceil(200 / width); k * width < 10000; ++k) {
        ++wide;
        const h = k * width / note.hz;
        if (Math.abs(h - Math.round(h)) * note.hz < Math.max(4.5 * width, note.hz * 0.2)) continue;
        sum += p[k];
        ++n;
      }
      return n ? db(sum * wide / n) - db(all) : null;
    }
  },
  attack: {
    unit: 'doublings', least: 0.35, about: 'how long it takes to speak, from a thirtieth of its height to seven tenths',
    of: note => {
      const { x, rate, begin } = note, hop = Math.round(rate / 1000), n = Math.min(900, Math.floor((x.length - begin) / hop));
      const line = [];
      let v = 0;
      for (let i = -20; i < n; ++i) {
        let top = 0;
        for (let j = begin + i * hop; j < begin + (i + 1) * hop; ++j) top = Math.max(top, Math.abs(x[j] || 0));
        v = Math.max(top, v * 0.93); // (the line over the wave, falling slowly enough for a low note)
        line.push(v);
      }
      const most = line.reduce((a, b) => Math.max(a, b), 0);
      const a = line.findIndex(q => q > most / 30), b = line.findIndex(q => q > most * 0.7);
      return Math.log2(Math.max(1, b - a));
    }
  },
  ring: {
    unit: 'doublings', least: 0.3, about: 'how long it rings while the key is down: the time it takes to fall 60 dB',
    of: note => {
      const at = note.line.indexOf(note.top), from = at + 6;
      const to = Math.min(note.start + Math.round((note.held - 0.03) / STEP), note.line.length);
      let end = from;
      while (end < to && note.line[end] > note.top - 45) ++end;
      const n = end - from;
      if (n < 8) return Math.log2(0.05);
      const l = [...note.line.slice(from, end)], middle = (n - 1) / 2, level = mean(l);
      let up = 0, square = 0;
      l.forEach((v, i) => { up += (i - middle) * (v - level); square += (i - middle) ** 2; });
      const fall = -up / square / STEP; // (dB a second)
      return Math.log2(clamp(60 / Math.max(fall, 0.5), 0.03, 120));
    }
  },
  after: {
    unit: 'doublings', least: 0.4, about: 'how long it goes on when the key is let go: the time it takes to fall 20 dB',
    of: note => {
      const off = Math.round(note.held / STEP), level = mean([...note.line.slice(off - 5, off)]);
      let i = off;
      while (i < note.line.length && note.line[i] > level - 20) ++i;
      return Math.log2(Math.max(1, i - off) * STEP * 1000);
    }
  },
  tremble: {
    unit: 'dB', least: 0.4, about: 'how far its loudness moves up and down while it is held',
    of: note => {
      const l = moving(note);
      return l && Math.sqrt(mean(l.map(v => v * v)));
    }
  },
  sway: {
    unit: 'cents', least: 3, about: 'how far its pitch moves about while it is held',
    of: note => {
      const l = [];
      for (let t = 0.2; t < Math.min(note.to, note.held) - 0.09; t += 0.02) l.push(centsAt(note, t));
      const some = l.filter(v => v != null), level = mean(some);
      return some.length < 8 ? null : Math.sqrt(mean(some.map(v => (v - level) ** 2)));
    }
  },
  fall: {
    unit: 'cents', least: 8, about: 'how far the pitch falls from its start to its body',
    of: note => {
      const a = centsAt(note, 0, 2048), b = centsAt(note, Math.min(0.35, note.to * 0.6), 2048);
      return a == null || b == null ? null : a - b;
    }
  },
  change: {
    unit: 'octaves', least: 0.12, about: 'how much darker it is after half a second than at its start',
    of: note => {
      const late = clamp(note.to - 0.18, 0.1, 0.6);
      return centre(spanOf(note, 0, 0.09, 4096)) - centre(spanOf(note, late, late + 0.09, 4096));
    }
  },
  swell: {
    unit: 'octaves', least: 0.12, about: 'how much brighter it is in the middle of the note than at its very start',
    of: note => {
      const mid = clamp(note.to * 0.5, 0.15, 0.5);
      return centre(spanOf(note, mid, mid + 0.09, 4096)) - centre(spanOf(note, 0, 0.043, 2048));
    }
  },
  peaks: {
    unit: 'dB', least: 2, about: 'how far the resonances stand over the valleys between them, from 150 Hz to 4 kHz',
    of: note => {
      const levels = [];
      for (let h = 1; h * note.hz < 4000; ++h) if (h * note.hz > 150) levels.push([Math.log2(h * note.hz), db(partial(note, h))]);
      if (levels.length < 5) return null;
      const mx = mean(levels.map(q => q[0])), my = mean(levels.map(q => q[1]));
      const up = levels.reduce((a, [f, v]) => a + (f - mx) * (v - my), 0) / levels.reduce((a, [f]) => a + (f - mx) ** 2, 0);
      return Math.sqrt(mean(levels.map(([f, v]) => (v - my - up * (f - mx)) ** 2)));
    }
  },
  stretch: {
    unit: 'cents', least: 4, wants: 'ratio', about: 'how sharp one partial stands of its place in the row',
    of: (note, h) => {
      const { p, width } = spanOf(note, 0.03, Math.min(note.to, 0.75), 32768);
      const peak = f => {
        let best = 0, where = 0;
        for (let k = Math.ceil(f * 0.985 / width); k <= f * 1.045 / width; ++k) if (p[k] > best) { best = p[k]; where = k; }
        return where * width;
      };
      const one = peak(note.hz), high = peak(note.hz * h);
      return one && high ? 1200 * Math.log2(high / h / one) : null;
    }
  },
  width: {
    unit: 'dB', least: 2, about: 'the difference of the two sides against what they share',
    of: note => db(note.side) - db(note.middle)
  },
  opens: {
    unit: 'octaves', least: 0.12, pair: true, about: 'how much brighter the heavy touch is than the light one',
    of: note => centre(note.body)
  }
};
const measure = (name, note, of) => (note ? MEASURES[name].of(note, of) : null);

// ---- how far two sounds are from each other
const BANDS = 32, MOMENTS = [-0.01, 0.03, 0.08, 0.16, 0.3, 0.5, 0.8, 1.2];
const erb = f => 21.4 * Math.log10(1 + 0.00437 * f), hertz = e => (10 ** (e / 21.4) - 1) / 0.00437;
const EDGES = Array.from({ length: BANDS + 1 }, (_, b) => hertz(erb(60) + (erb(14000) - erb(60)) * b / BANDS));
function picture(note) {
  if (!note) return null;
  const rows = MOMENTS.map((from, m) => {
    const part = spanOf(note, from, MOMENTS[m + 1] || from + 0.3, m < 2 ? 2048 : 4096);
    return EDGES.slice(0, BANDS).map((lo, b) => {
      const middle = (lo + EDGES[b + 1]) / 2;
      return between(part, lo, EDGES[b + 1] - part.width) * weight(middle) / part.p.length ** 2;
    });
  });
  const all = rows.reduce((a, r) => a + r.reduce((q, v) => q + v, 0), 0) / rows.length;
  return rows.map(r => r.map(v => Math.max(-60, db(v / all))));
}
const mix = list => list[0].map((r, m) => r.map((_, b) => mean(list.map(p => p[m][b]))));
const apart = (a, b) => Math.sqrt(mean(a.map((r, m) => mean(r.map((v, k) => (v - b[m][k]) ** 2)))));

// ---- what the page draws
const SPOTS = Array.from({ length: 96 }, (_, i) => 50 * (14000 / 50) ** (i / 95));
/** each spot the strongest line near it, so that a partial is a peak and not a smear */
function spectrum(note) {
  const { p, width } = note.body, near = (14000 / 50) ** (0.5 / 95);
  const l = SPOTS.map(f => {
    const a = Math.max(1, Math.floor(f / near / width)), b = Math.max(a, Math.ceil(f * near / width));
    let top = 0;
    for (let k = a; k <= b; ++k) top = Math.max(top, p[k] || 0);
    return db(top);
  });
  const most = Math.max(...l);
  return l.map(v => Math.round(Math.max(-72, v - most)));
}
/** the loudness of what sounds: the mean of the tenths of a second within 20 dB of the loudest */
function loudness(left, right, rate) {
  const n = 4096, l = [];
  for (let at = 0; at + n <= left.length; at += n) {
    let e = 0;
    for (const x of [left, right]) {
      const p = powers(x, at, n);
      for (let k = 1; k < p.length; ++k) e += p[k] * weight(k * rate / n);
    }
    l.push(e / (n * n));
  }
  const top = Math.max(...l), some = l.filter(e => e > top / 100);
  return db(mean(some));
}

const API = { MEASURES, SPOTS, listen, measure, picture, mix, apart, spectrum, loudness };
root.S88SynthbookEar = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
