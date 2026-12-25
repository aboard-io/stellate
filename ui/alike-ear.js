// WHAT A SOUND IS LIKE, IN NUMBERS: its fingerprint, measured from the sound itself. No page, no engine and no loudness: a
// sound twice as loud has the same numbers. The same file measures the library ahead of time in node (tools/make_alike.mjs)
// and a recording or a track in the page's worker (ui/alike-worker.js), so both are on one scale. Defines S88AlikeEar:
//   NAMES                              what each number is, in order
//   measure(left, right, rate, how)    { print, loud }: the numbers, and apart from them how loud it is, in decibels (its
//                                      loudest 0.4 seconds, as the ear weighs them); null for silence. how: { off, note },
//                                      when they are known: the second the key was let go, counted from the start, and the key
// Frequencies are in ERB, the ear's own step (about a third of an octave from 500 Hz up). Times are octaves of a millisecond.
(function (root) {
'use strict';
const TAU = 2 * Math.PI;
const NAMES = [
  // time: how it begins, what is left while it is held, how long it lasts, how long it rings, where its weight lies
  'attack', 'hold', 'length', 'ring', 'middle',
  // brightness: at the start, just after, in the body, late
  'bright0', 'bright1', 'bright2', 'bright3',
  // the spectrum of the body: how wide it is, its highest and lowest part, and its outline
  'spread', 'top', 'foot', 'shape1', 'shape2', 'shape3', 'shape4', 'shape5', 'shape6', 'shape7', 'shape8',
  // what it is made of: noise, a clear pitch, partials that rub, a flutter, how full, its first partial, odd and even ones
  'noise', 'harmonic', 'rough', 'flutter', 'thick', 'ground', 'odd',
  // movement, room, and where it is played
  'pulse', 'drift', 'change', 'width', 'register', 'busy',
  // a drum: four bands, each at five moments
  ...['low', 'mid', 'high', 'air'].flatMap(b => [0, 1, 2, 3, 4].map(k => b + k))
];
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const erb = f => 21.4 * Math.log10(1 + 0.00437 * f);
const db = p => 10 * Math.log10(p + 1e-20);
const octaves = ms => Math.log2(clamp(ms, 1, 8000));
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;

// ---- the Fourier transform, in place, for a power of two
const tables = new Map();
function fft(re, im) {
  const n = re.length;
  let t = tables.get(n);
  if (!t) {
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), flip = new Uint32Array(n), window = new Float64Array(n);
    for (let i = 0; i < n / 2; ++i) { cos[i] = Math.cos(TAU * i / n); sin[i] = Math.sin(TAU * i / n); }
    for (let i = 0, bits = Math.log2(n); i < n; ++i) {
      for (let b = 0; b < bits; ++b) if (i >> b & 1) flip[i] |= 1 << (bits - 1 - b);
      window[i] = 0.5 - 0.5 * Math.cos(TAU * i / n);
    }
    tables.set(n, t = { cos, sin, flip, window });
  }
  for (let i = 0; i < n; ++i) {
    const j = t.flip[i];
    if (j > i) { let v = re[i]; re[i] = re[j]; re[j] = v; v = im[i]; im[i] = im[j]; im[j] = v; }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = n / size;
    for (let from = 0; from < n; from += size) for (let k = 0; k < half; ++k) {
      const c = t.cos[k * step], s = t.sin[k * step], a = from + k, b = a + half;
      const x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
  return t;
}
/** the power of N samples from AT, through a Hann window, by frequency */
function powers(x, at, n) {
  const re = new Float64Array(n), im = new Float64Array(n);
  fft(new Float64Array(n), new Float64Array(n)); // (its tables)
  const { window } = tables.get(n);
  for (let i = 0; i < n; ++i) re[i] = (x[at + i] || 0) * window[i];
  fft(re, im);
  const out = new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; ++k) out[k] = re[k] * re[k] + im[k] * im[k];
  return out;
}
/** how much of a frequency the ear hears at an ordinary level (the A curve), as power */
function heard(f) {
  const q = f * f;
  const a = 148693636 * q * q / ((q + 424.36) * Math.sqrt((q + 11599.29) * (q + 544496.41)) * (q + 148693636));
  return a * a * 1.585;
}

// ---- the bands of the ear
const BANDS = 36, LOW = erb(30), HIGH = erb(16000), WIDE = (HIGH - LOW) / BANDS;
const middleOf = b => LOW + (b + 0.5) * WIDE;
const maps = new Map();
function bandsOf(rate, n) {
  const key = rate + '/' + n;
  if (!maps.has(key)) {
    const band = new Int16Array(n / 2 + 1), weight = new Float64Array(n / 2 + 1);
    for (let k = 0; k <= n / 2; ++k) {
      const f = k * rate / n, b = Math.floor((erb(f) - LOW) / WIDE);
      band[k] = f < 30 || b >= BANDS ? -1 : b;
      weight[k] = heard(f);
    }
    maps.set(key, { band, weight });
  }
  return maps.get(key);
}

/** the loudest of each millisecond, and where the sound begins: a thirtieth of its loudest */
function outline(x, rate) {
  const step = rate / 1000, n = Math.floor(x.length / step), out = new Float32Array(n);
  let most = 0;
  for (let k = 0; k < n; ++k) {
    let v = 0;
    for (let i = Math.floor(k * step); i < Math.floor((k + 1) * step); ++i) v = Math.max(v, Math.abs(x[i]));
    out[k] = v;
    most = Math.max(most, v);
  }
  let start = 0;
  while (start < n && out[start] < most / 30) ++start;
  return { line: out, start, most };
}
/** its pitch in Hz, and how sure it is, 0 to 1: how well the sound repeats itself */
function pitch(x, at, rate) {
  let n = 4096;
  while (n / rate < 0.08) n *= 2;
  const re = new Float64Array(n * 2), im = new Float64Array(n * 2);
  let sum = 0;
  for (let i = 0; i < n; ++i) sum += re[i] = x[at + i] || 0;
  for (let i = 0; i < n; ++i) re[i] -= sum / n;
  const squares = new Float64Array(n + 1);
  for (let i = 0; i < n; ++i) squares[i + 1] = squares[i] + re[i] * re[i];
  if (!(squares[n] > 0)) return { hz: 0, sure: 0 };
  fft(re, im);
  for (let i = 0; i < n * 2; ++i) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; }
  fft(re, im);
  const from = Math.floor(rate / 2500), to = Math.min(Math.floor(n * 0.7), Math.ceil(rate / 32));
  const like = lag => re[lag] / (n * 2) / Math.sqrt(squares[n - lag] * (squares[n] - squares[lag]) + 1e-30);
  let lag = 1, best = 0, where = 0;
  while (lag < to && like(lag) > 0) ++lag; // (past the slope of the first peak)
  for (let k = Math.max(lag, from); k <= to; ++k) if (like(k) > best) { best = like(k); where = k; }
  for (let k = Math.max(lag, from); k < where; ++k) {
    if (like(k) > best * 0.93 && like(k) >= like(k - 1) && like(k) >= like(k + 1)) { where = k; break; }
  }
  return { hz: where ? rate / where : 0, sure: clamp(best, 0, 1) };
}
/** how much the strongest partials rub against each other (Plomp and Levelt's curve, Sethares' numbers) */
function rubbing(spectrum, width) {
  const peaks = [];
  for (let k = 2; k < spectrum.length - 2; ++k) {
    const v = spectrum[k];
    if (v > spectrum[k - 1] && v >= spectrum[k + 1] && v > spectrum[k - 2] && v > spectrum[k + 2]) peaks.push([Math.sqrt(v), k * width]);
  }
  peaks.sort((a, b) => b[0] - a[0]);
  const some = peaks.slice(0, 24);
  let rub = 0, all = 0;
  for (let i = 0; i < some.length; ++i) for (let j = 0; j < i; ++j) {
    const [a, f] = some[i], [b, g] = some[j], low = Math.min(f, g);
    const s = 0.24 / (0.0207 * low + 18.96) * Math.abs(f - g);
    rub += Math.min(a, b) * (Math.exp(-3.51 * s) - Math.exp(-5.75 * s)) * 5;
  }
  for (const [a] of some) all += a;
  return all ? rub / all : 0;
}
/** the line taken out of a list: what is left is what moves */
function wobble(l) {
  const n = l.length;
  if (n < 4) return 0;
  const middle = (n - 1) / 2, level = mean(l);
  let up = 0, square = 0;
  l.forEach((v, i) => { up += (i - middle) * (v - level); square += (i - middle) ** 2; });
  return Math.sqrt(mean(l.map((v, i) => (v - level - up / square * (i - middle)) ** 2)));
}

// ---- the energy of a drum: four bands, five moments
const EDGES = [150, 700, 3500], MOMENTS = [0, 25, 70, 160, 400, 1000];
function grid(x, rate, start) {
  const at = MOMENTS.map(ms => start + Math.round(ms * rate / 1000)), out = new Float64Array(20);
  const k = EDGES.map(f => 1 - Math.exp(-TAU * f / rate)), low = EDGES.map(() => [0, 0]);
  let moment = 0;
  for (let i = start; i < at[5] && i < x.length; ++i) {
    while (i >= at[moment + 1]) ++moment;
    const under = EDGES.map((_, b) => {
      low[b][0] += k[b] * (x[i] - low[b][0]);
      return low[b][1] += k[b] * (low[b][0] - low[b][1]);
    });
    const parts = [under[0], under[1] - under[0], under[2] - under[1], x[i] - under[2]];
    for (let b = 0; b < 4; ++b) out[b * 5 + moment] += parts[b] * parts[b];
  }
  for (let b = 0; b < 4; ++b) for (let m = 0; m < 5; ++m) out[b * 5 + m] /= at[m + 1] - at[m];
  const most = Math.max(...out);
  return [...out].map(v => clamp(db(v / most), -50, 0));
}

const LONGEST = 2.75; // (seconds from its first sound, as long as a sound of the library is listened to)
function measure(left, right, rate, how = {}) {
  let first = left.length, energy = 0, together = 0, apart = 0;
  for (let i = 0; i < left.length; ++i) {
    const m = (left[i] + right[i]) / 2, s = (left[i] - right[i]) / 2;
    together += m * m; apart += s * s; energy += (left[i] ** 2 + right[i] ** 2) / 2;
    if (first === left.length && (left[i] || right[i])) first = i;
  }
  if (!(energy / Math.max(1, left.length) > 1e-10)) return null;
  // (two sides that undo each other are heard by one of them)
  const alone = together < energy * 0.1;
  const x = Float32Array.from(left, (v, i) => alone ? v : (v + right[i]) / 2);
  const { line, start, most } = outline(x, rate);
  const begin = Math.floor(start * rate / 1000), end = Math.min(x.length, begin + LONGEST * rate);
  const lasts = (end - begin) / rate * 1000;
  const off = how.off ? clamp(how.off * 1000 - start, 60, lasts) : 0; // (ms from the start, 0: nobody held it)

  // a picture of it: the bands of the ear, a hundred times a second
  let n = 1024;
  while (n * 1.5 < rate * 0.043) n *= 2;
  const hop = rate / 100, frames = [], { band, weight } = bandsOf(rate, n);
  for (let k = 0; begin + k * hop < end; ++k) {
    // (the window's middle is at the frame, and it does not reach before the sound)
    const at = Math.max(begin, Math.round(begin + k * hop - n / 2)), p = powers(x, at, n);
    const e = new Float64Array(BANDS), logs = new Float64Array(BANDS), plain = new Float64Array(BANDS), count = new Float64Array(BANDS);
    let all = 0;
    for (let q = 0; q < p.length; ++q) {
      const b = band[q];
      if (b < 0) continue;
      const v = p[q] * weight[q];
      e[b] += v; all += v; logs[b] += Math.log(p[q] + 1e-20); plain[b] += p[q]; ++count[b];
    }
    let centre = 0, flat = 0, sum = 0;
    for (let b = 0; b < BANDS; ++b) {
      centre += e[b] * middleOf(b);
      if (count[b] >= 4 && plain[b] > 0) { flat += e[b] * Math.exp(logs[b] / count[b]) / (plain[b] / count[b]); sum += e[b]; }
    }
    frames.push({ e, all, db: db(all), centre: all ? centre / all : 0, flat: sum > all * 0.05 ? flat / sum : 0 });
  }
  const top = Math.max(...frames.map(f => f.db)), peak = frames.findIndex(f => f.db === top);
  if (!Number.isFinite(top)) return null;
  const alive = frames.map(f => f.db > top - 45);
  const span = (from, to) => frames.filter((f, i) => i * 10 >= from && i * 10 < to && alive[i]);
  const level = (from, to) => { const l = frames.slice(Math.floor(from / 10), Math.ceil(to / 10)); return l.length ? db(mean(l.map(f => f.all))) : top - 60; };

  // ---- time
  // (to two thirds of the loudest, not all of it: the top of a sound that beats against itself comes late)
  let loudest = line.findIndex((v, i) => i >= start && v >= most * 0.65);
  if (loudest < 0) loudest = start;
  const tenth = line.findIndex((v, i) => i >= start && v >= most * 0.1);
  const attack = octaves(loudest - Math.max(start, tenth) + 1);
  const held = off || Math.min(lasts, peak * 10 + 400);
  const hold = clamp(level(held - 60, held) - top, -45, 0);
  const lastOver = under => { for (let i = frames.length - 1; i >= 0; --i) if (frames[i].db > top - under) return (i + 1) * 10; return 10; };
  const length = octaves(lastOver(30));
  const ring = octaves(off ? (() => {
    const from = Math.floor(off / 10), was = Math.max(level(off - 60, off), top - 45); let i = from;
    while (i < frames.length && frames[i].db > was - 20) ++i;
    return (i - from + 1) * 10;
  })() : Math.max(10, lastOver(20) - peak * 10));
  let weightAt = 0, weights = 0;
  frames.forEach((f, i) => { const v = Math.sqrt(f.all); weightAt += v * i * 10; weights += v; });
  const middle = octaves(weightAt / weights + 1);

  // ---- brightness as it goes
  const bright = [];
  for (const [from, to] of [[0, 40], [40, 200], [200, 700], [700, off || 1400]]) {
    const l = span(from, to), sum = l.reduce((a, f) => a + f.all, 0);
    bright.push(sum ? l.reduce((a, f) => a + f.centre * f.all, 0) / sum : bright.at(-1) ?? frames[peak].centre);
  }

  // ---- the body: what is heard after the first moment, while it is held
  let body = span(40, off || lasts);
  if (body.length < 3) body = frames.slice(Math.max(0, peak - 1), peak + 3);
  const e = new Float64Array(BANDS);
  for (const f of body) for (let b = 0; b < BANDS; ++b) e[b] += f.e[b] / (f.all || 1) / body.length;
  const centre = e.reduce((a, v, b) => a + v * middleOf(b), 0);
  const spread = Math.sqrt(e.reduce((a, v, b) => a + v * (middleOf(b) - centre) ** 2, 0));
  const reach = part => { let sum = 0; for (let b = 0; b < BANDS; ++b) { if (sum + e[b] >= part) return LOW + (b + (part - sum) / e[b]) * WIDE; sum += e[b]; } return HIGH; };
  const strongest = Math.max(...e), look = [...e].map(v => clamp(db(v / strongest), -50, 0));
  const shape = [1, 2, 3, 4, 5, 6, 7, 8].map(k => mean(look.map((v, b) => v * Math.cos(Math.PI * k * (b + 0.5) / BANDS))));
  const full = Math.exp(-e.reduce((a, v) => a + (v > 0 ? v * Math.log(v) : 0), 0));

  // ---- its pitch, read at three moments of the body
  const from = begin + Math.round(0.06 * rate), to = begin + Math.round((off || Math.min(lasts, lastOver(25))) / 1000 * rate);
  const reads = [0.05, 0.35, 0.7].map(p => pitch(x, Math.round(from + Math.max(0, to - from) * p), rate)).sort((a, b) => a.sure - b.sure);
  const sure = mean(reads.map(r => r.sure));
  const hz = how.note != null ? 440 * 2 ** ((how.note - 69) / 12) : reads[1].sure > 0.6 ? reads[1].hz : 0;
  let big = 4096;
  while (big / rate < 0.15) big *= 2;
  const fine = powers(x, Math.round(from + Math.max(0, to - from) * 0.2), big), width = rate / big;
  let total = 0, one = 0, odds = 0, evens = 0;
  for (let k = 1; k < fine.length; ++k) {
    total += fine[k];
    if (!hz) continue;
    const f = k * width / hz, h = Math.round(f);
    if (h < 1 || h > 24 || Math.abs(f - h) > 0.25) continue;
    if (h === 1) one += fine[k];
    else if (h % 2) odds += fine[k];
    else evens += fine[k];
  }
  const ground = hz ? clamp(db(one / (total + 1e-20)), -40, 0) : -12;
  const odd = hz && odds + evens > total * 1e-4 ? clamp(db(odds + 1e-12) - db(evens + 1e-12), -20, 20) : 0;

  // ---- movement
  const steady = body.filter(f => f.db > top - 35);
  const pulse = Math.min(12, wobble(steady.map(f => f.db)));
  const drift = Math.min(8, wobble(steady.map(f => f.centre)));
  let change = 0, pairs = 0;
  for (let i = 5; i < steady.length; ++i, ++pairs) for (let b = 0; b < BANDS; ++b)
    change += Math.abs(steady[i].e[b] / steady[i].all - steady[i - 5].e[b] / steady[i - 5].all) / 2;
  // (a flutter is 12 to 45 times a second: the line less its slow part, over that part)
  let slow = 0, quick = 0, flutter = 0, parts = 0;
  const last = Math.min(line.length, start + (off || lasts));
  for (let i = start; i < last; ++i) {
    quick += 0.25 * (line[i] - quick); slow += 0.07 * (line[i] - slow);
    if (i > start + 80 && slow > most * 0.03) { flutter += ((quick - slow) / slow) ** 2; ++parts; }
  }
  let hits = 0, before = 1e9;
  for (let i = 3; i < frames.length; ++i) {
    const rise = frames[i].db - Math.min(frames[i - 2].db, frames[i - 3].db);
    if (rise > 9 && frames[i].db > top - 24 && i - before > 6) ++hits;
    if (rise > 9) before = i; else if (before === 1e9) before = -9;
  }
  const strongAt = [...e].indexOf(strongest);
  let loud = 0;
  for (let i = 0, sum = 0; i < Math.max(40, frames.length); ++i) {
    sum += (frames[i]?.all || 0) - (frames[i - 40]?.all || 0);
    loud = Math.max(loud, sum / 40);
  }
  const print = [
    attack, hold, length, ring, middle,
    ...bright, spread, reach(0.95), reach(0.05), ...shape,
    db(mean(body.map(f => f.flat)) + 1e-4), sure, Math.sqrt(rubbing(fine, width)), Math.sqrt(parts ? flutter / parts : 0),
    Math.log2(full), ground, odd,
    Math.sqrt(pulse), Math.sqrt(drift), Math.sqrt(pairs ? change / pairs : 0),
    clamp(db(apart) - db(together), -40, 6), hz ? erb(hz) : middleOf(strongAt), Math.log2(1 + hits / (lasts / 1000)),
    ...grid(x, rate, begin)
  ];
  return { print, loud: db(loud) - 20 * Math.log10(n / 4) };
}

const API = { NAMES, measure, erb };
root.S88AlikeEar = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
