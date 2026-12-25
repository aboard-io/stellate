// THE FORK'S EAR: which distances suit a sound (docs/FORK.md). No page and no engine. Two tones close together, but not
// the same, rub: nothing at no distance, most at about a quarter of the ear's critical band, nothing again a band away
// (Plomp and Levelt measured it in 1965; Sethares gave it the curve used here in 1993). So a sound is laid over itself
// at every distance, and the rubbing of every pair of its partials is added up. Where the sum dips, the two are at rest.
// Defines S88ForkEar. A distance is in cents. A partial is { f: hertz, a: level }.
//   partials(x, rate, at, secs)   the strongest partials of a stretch of X, as loud as the ear has them, and { clear }: 0 to 1,
//                                 how much of the sound they are (noise has no partials worth the name)
//   rub(a, b)                     how much two partials rub
//   curve(a, b?, lo?, hi?)        the rubbing of partials A with B (or itself) moved by each cent from LO to HI
//   notes(curve, clear?)          its dips: [{ cents, depth 0..1, width, strong, near }]. near: how finely the place is known
//   scale(notes, { weak?, most? })  { cents: [...], period }: the notes as a tuning that comes round
//   share(a, b, size?)            the chord that two sounds are both at rest in: { cents: [0, ...], cost, even }
//   window(part, onset, length)   where a sound is listened to: its tap, or its ring -> [from, seconds]
(function (root) {
'use strict';
const TAU = 2 * Math.PI, TOP = 1300, MOST = 24;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** a level as the ear weighs it (the A curve), 1 at 1 kHz */
function weigh(f) {
  const q = f * f, a = q + 424.36, b = (q + 11599.29) * (q + 544496.41), c = q + 148693636;
  return 1.2589 * 148693636 * q * q / (a * Math.sqrt(b) * c);
}

// ---------------------------------------------------------------- partials
function spectrum(x, from, n) {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = (x[from + i] || 0) * (.5 - .5 * Math.cos(TAU * i / n));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j |= bit;
    if (i < j) { const v = re[i]; re[i] = re[j]; re[j] = v; }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(TAU * k / size), s = Math.sin(TAU * k / size);
      for (let a = k; a < n; a += size) {
        const b = a + half, r = re[b] * c + im[b] * s, i = im[b] * c - re[b] * s;
        re[b] = re[a] - r;
        im[b] = im[a] - i;
        re[a] += r;
        im[a] += i;
      }
    }
  }
  const out = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]) * 4 / n;
  return out;
}
function partials(x, rate, at = 0, secs = .7) {
  let n = 2048;
  while (n * 2 <= secs * rate && n < 65536) n *= 2;
  const mag = spectrum(x, Math.round(at * rate), n), hz = rate / n, heard = mag.map((v, i) => v * weigh(i * hz));
  const lo = Math.max(3, Math.ceil(35 / hz)), hi = Math.min(mag.length - 3, Math.floor(12000 / hz));
  let top = 0, all = 0;
  for (let i = lo; i < hi; i++) { top = Math.max(top, heard[i]); all += heard[i] ** 2; }
  if (top < 1e-5) return Object.assign([], { clear: 0 });
  const found = [];
  let own = 0;
  for (let i = lo; i < hi; i++) {
    if (heard[i] < top * .008 || mag[i] <= mag[i - 1] || mag[i] < mag[i + 1]) continue;
    // (a partial stands clear of what is beside it. Noise is all shoulders)
    let beside = 0, far = Math.max(6, Math.round(i * .02));
    for (let k = 4; k <= far + 4; k++) beside += (mag[i - k] || 0) + (mag[i + k] || 0);
    if (mag[i] < 5 * beside / (2 * far + 2)) continue;
    const a = Math.log(mag[i - 1] + 1e-12), b = Math.log(mag[i]), c = Math.log(mag[i + 1] + 1e-12);
    const f = (i + clamp((a - c) / (2 * (a - 2 * b + c)), -.5, .5)) * hz;
    found.push({ f, a: heard[i] });
    for (let k = -3; k <= 3; k++) own += heard[i + k] ** 2;
  }
  found.sort((p, q) => q.a - p.a);
  return Object.assign(found.slice(0, MOST).sort((p, q) => p.f - q.f).map(p => ({ f: p.f, a: p.a / top })),
    { clear: clamp(own / all, 0, 1) });
}

// ---------------------------------------------------------------- how they rub
function rub(p, q) {
  const low = Math.min(p.f, q.f), d = Math.abs(p.f - q.f) * .24 / (.021 * low + 19);
  return d > 6 ? 0 : Math.min(p.a, q.a) * (Math.exp(-3.5 * d) - Math.exp(-5.75 * d));
}
const within = a => a.reduce((s, p, i) => s + a.slice(i + 1).reduce((v, q) => v + rub(p, q), 0), 0);
function curve(a, b = a, lo = 0, hi = TOP) {
  const out = new Float64Array(hi - lo + 1), still = within(a);
  for (let c = lo; c <= hi; c++) {
    const k = 2 ** (c / 1200), moved = b.map(q => ({ f: q.f * k, a: q.a }));
    let sum = still + within(moved);
    for (const p of a) for (const q of moved) sum += rub(p, q);
    out[c - lo] = sum;
  }
  return out;
}
/** the dips of a curve, and an honest word on each: how deep it is against the whole curve, how wide its floor, how surely
 *  its place is known. One is strong when it is deep and narrow. CLEAR (of partials) takes from them all */
function notes(line, clear = 1) {
  let low = Infinity, high = 0;
  for (const v of line) { low = Math.min(low, v); high = Math.max(high, v); }
  const span = high - low, out = [];
  if (!(span > 1e-6)) return out;
  for (let c = 25; c < line.length - 1; c++) {
    const v = line[c];
    if (!(v < line[c - 1] && v <= line[c + 1])) continue;
    let l = v, r = v;
    for (let k = c - 1; k >= 0 && line[k] >= v; k--) l = Math.max(l, line[k]);
    for (let k = c + 1; k < line.length && line[k] >= v; k++) r = Math.max(r, line[k]);
    const deep = Math.min(l, r) - v, depth = deep / span * clamp(clear * 1.6, 0, 1);
    if (depth < .02) continue;
    const wide = part => {
      let a = c, b = c;
      while (a > 0 && line[a - 1] < v + deep * part) a--;
      while (b < line.length - 1 && line[b + 1] < v + deep * part) b++;
      return b - a;
    };
    const width = wide(.5), floor = wide(.1);
    out.push({ cents: c, depth, width, strong: depth >= .15 && width <= 70, near: floor <= 6 ? 1 : floor <= 12 ? 5 : floor <= 20 ? 10 : 20 });
  }
  return out;
}
/** nothing finer is said than is known */
const say = q => Math.round(q.cents / q.near) * q.near;
/** the notes as a scale. It comes round at the octave, unless the sound itself is at rest a little beside it */
function scale(list, { weak = false, most = 12 } = {}) {
  const turn = list.filter(q => q.strong && q.cents >= 1130 && q.cents <= 1290).sort((a, b) => b.depth - a.depth)[0];
  const period = turn && Math.abs(turn.cents - 1200) > 4 ? turn.cents : 1200;
  const kept = list.filter(q => (weak || q.strong) && q.cents > 25 && q.cents < period - 25)
    .sort((a, b) => b.depth - a.depth).slice(0, most).map(q => q.cents).sort((a, b) => a - b);
  return { cents: kept, period };
}

// ---------------------------------------------------------------- a chord for two
function share(a, b, size = 3) {
  const own = [curve(a), curve(b)], cross = curve(a, b, -TOP, TOP);
  const still = [within(a), within(b)];
  /** the rubbing of one distance for both sounds, and between them, without what each has by itself */
  const at = d => {
    d = Math.abs(d);
    return own[0][d] - 2 * still[0] + own[1][d] - 2 * still[1] + cross[TOP + d] + cross[TOP - d] - 2 * (still[0] + still[1]);
  };
  const line = Float64Array.from({ length: TOP + 1 }, (_, d) => at(d));
  const dips = notes(line).filter(q => q.cents >= 150 && q.cents <= 1130).sort((p, q) => q.depth - p.depth).slice(0, 14);
  let best = null;
  const grow = (chord, from) => {
    if (chord.length === size) {
      let cost = 0;
      for (let i = 0; i < chord.length; i++) for (let j = 0; j < i; j++) cost += at(chord[i] - chord[j]);
      if (!best || cost < best.cost) best = { cents: chord.slice(), cost };
      return;
    }
    for (let i = from; i < dips.length; i++)
      if (chord.every(c => Math.abs(c - dips[i].cents) >= 150)) grow(chord.concat(dips[i].cents), i + 1);
  };
  while (!best && size > 1) { grow([0], 0); size--; }
  if (!best) return null;
  best.cents.sort((p, q) => p - q);
  let even = 0;
  const near = best.cents.map(c => Math.round(c / 100) * 100);
  for (let i = 0; i < near.length; i++) for (let j = 0; j < i; j++) even += at(near[i] - near[j]);
  return { ...best, even };
}

// ---------------------------------------------------------------- when it is listened to
/** where it begins: the first moment at a tenth of its peak */
function onset(x) {
  let top = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  return Math.max(0, x.findIndex(v => Math.abs(v) >= top * .1));
}
/** the tap is the first 0.18 s. The ring is a good stretch after it, while there is still a sound to hear */
function when(part, x, rate) {
  const from = onset(x) / rate;
  if (part === 'tap') return [from, .18];
  let top = 0, last = 0;
  const step = Math.round(.02 * rate);
  for (let i = 0; i < x.length; i += step) {
    let v = 0;
    for (let k = i; k < Math.min(x.length, i + step); k++) v = Math.max(v, Math.abs(x[k]));
    top = Math.max(top, v);
    if (v > top * .02) last = i + step;
  }
  const end = last / rate, start = Math.min(from + .45, Math.max(from, end - .7));
  return [start, clamp(end - start, .09, 1.4)];
}
/** both parts of a sound: { tap, ring }, each { at, secs, partials, curve, notes } */
function hear(x, rate) {
  return Object.fromEntries(['tap', 'ring'].map(part => {
    const [at, secs] = when(part, x, rate), found = partials(x, rate, at, secs), line = curve(found);
    return [part, { at, secs, partials: found, clear: found.clear, curve: line, notes: notes(line, found.clear) }];
  }));
}

root.S88ForkEar = { TOP, partials, rub, curve, notes, say, scale, share, when, hear, weigh };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ForkEar;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
