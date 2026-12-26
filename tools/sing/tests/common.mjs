// Shared signal-processing and statistics primitives for tools/sing/tests/*.mjs.
// Uses only Node built-ins plus tools/voice_measure.mjs and tools/wind_measure.mjs.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readWav, track, plateaus, voicedRuns, median } from '../../voice_measure.mjs';
import { fft } from '../../wind_measure.mjs';

export { readWav, plateaus, voicedRuns, median };

const HERE = dirname(fileURLToPath(import.meta.url));
export const THRESHOLDS_PATH = join(HERE, 'thresholds.json');

export const VOWEL_RE = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)/;
export const NON_CORNER_VOWELS = ['AE', 'IH', 'AH', 'UH', 'ER'];
export const stripStress = ph => String(ph || '').replace(/[012]$/, '').toUpperCase();
export const isVowelPh = ph => VOWEL_RE.test(stripStress(ph));

export const erbOf = f => 21.4 * Math.log10(1 + 0.00437 * f);
export const hzOfErb = e => (10 ** (e / 21.4) - 1) / 0.00437;

export const NGRID = 32;
export const ERB_GRID = Array.from(
  { length: NGRID },
  (_, i) => hzOfErb(erbOf(250) + (erbOf(4500) - erbOf(250)) * i / (NGRID - 1)),
);
export const LOG2_GRID = ERB_GRID.map(f => Math.log2(f));

const BH_CACHE = new Map();
function blackman(N) {
  let w = BH_CACHE.get(N);
  if (!w) {
    w = Float64Array.from({ length: N }, (_, i) =>
      0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N));
    BH_CACHE.set(N, w);
  }
  return w;
}

export function loadAudio(wavPath) {
  const w = readWav(readFileSync(wavPath));
  return { x: Float32Array.from(w.data), sr: w.sr };
}

export function loadPlan(planPath) {
  if (!planPath) return null;
  return JSON.parse(readFileSync(planPath, 'utf8'));
}

export function loadThresholds() {
  return existsSync(THRESHOLDS_PATH) ? JSON.parse(readFileSync(THRESHOLDS_PATH, 'utf8')) : null;
}

/**
 * Raw 5 ms YIN pitch track (unsmoothed), folding isolated global octave errors
 * against the singer's median f0 and local voiced neighbours.
 */
export function cleanTrack(x, sr, opt = {}) {
  const fr = track(x, sr, opt);
  const vf = fr.filter(f => f.voiced).map(f => f.f0);
  if (vf.length < 10) return fr;
  const gmed = median(vf);
  for (let i = 0; i < fr.length; i++) {
    if (!fr[i].voiced) continue;
    let f0 = fr[i].f0;
    if (f0 > gmed * 1.9 && f0 / 2 > 60) {
      const nb = fr.slice(Math.max(0, i - 10), Math.min(fr.length, i + 11))
        .filter(q => q.voiced && q.f0 < gmed * 1.9).map(q => q.f0);
      const ref = nb.length ? median(nb) : gmed;
      if (Math.abs(Math.log2(f0 / 2 / ref)) < Math.abs(Math.log2(f0 / ref))) f0 /= 2;
    } else if (f0 < gmed * 0.53 && f0 * 2 < 1500) {
      const nb = fr.slice(Math.max(0, i - 10), Math.min(fr.length, i + 11))
        .filter(q => q.voiced && q.f0 > gmed * 0.53).map(q => q.f0);
      const ref = nb.length ? median(nb) : gmed;
      if (Math.abs(Math.log2(f0 * 2 / ref)) < Math.abs(Math.log2(f0 / ref))) f0 *= 2;
    }
    fr[i].f0 = f0;
    fr[i].cents = 1200 * Math.log2(f0 / 440);
  }
  return fr;
}

/** Fast 2 ms-hop, 10 ms-window RMS envelope so attacks are not smeared by YIN's 93 ms window. */
export function fineRms(x, sr, hopS = 0.002, winS = 0.010) {
  const hop = Math.max(1, Math.round(sr * hopS));
  const win = Math.max(1, Math.round(sr * winS));
  const out = [];
  for (let i = 0; i + win <= x.length; i += hop) {
    let s = 0;
    for (let j = 0; j < win; j++) s += x[i + j] * x[i + j];
    out.push({ t: (i + win / 2) / sr, rms: Math.sqrt(s / win) });
  }
  return out;
}

/**
 * Pitch-independent harmonic spectral envelope at time t (s) and pitch f0 (Hz),
 * read onto ERB_GRID (250..4500 Hz) only for bins >= f0, normalized to the frame's
 * harmonic peak with a floor (default -35 dB) and smoothed on the ERB grid.
 */
export function erbEnvelope(x, sr, t, f0, { N = 4096, floorDb = -35, smoothHalf = 2 } = {}) {
  if (!(f0 > 50 && f0 < 1600)) return null;
  const re = new Float64Array(N), im = new Float64Array(N);
  const w = blackman(N);
  const s = Math.round(t * sr) - (N >> 1);
  for (let i = 0; i < N; i++) re[i] = (x[s + i] || 0) * w[i];
  fft(re, im);
  const H = [];
  for (let k = 1; k * f0 < 5200; k++) {
    const c = k * f0 * N / sr;
    const r = Math.max(1, Math.floor(0.28 * f0 * N / sr));
    const lo = Math.max(1, Math.round(c) - r);
    const hi = Math.min(N / 2 - 1, Math.round(c) + r);
    let m = 1e-24;
    for (let i = lo; i <= hi; i++) {
      const p = re[i] * re[i] + im[i] * im[i];
      if (p > m) m = p;
    }
    H.push([k * f0, 10 * Math.log10(m)]);
  }
  if (H.length < 3) return null;
  let peak = -Infinity;
  for (const h of H) if (h[1] > peak) peak = h[1];
  const Hc = H.map(([f, d]) => [f, Math.max(d - peak, floorDb)]);
  const raw = ERB_GRID.map(f => {
    if (f < Hc[0][0]) return NaN;
    let j = Hc.findIndex(h => h[0] >= f);
    if (j <= 0) j = 1;
    const [a, p] = Hc[j - 1], [b, q] = Hc[Math.min(j, Hc.length - 1)];
    return b === a ? p : p + (q - p) * (Math.log(f / a) / Math.log(b / a));
  });
  if (smoothHalf <= 0) return raw;
  return raw.map((_, i) => {
    let acc = 0, wt = 0;
    for (let j = Math.max(0, i - smoothHalf); j <= Math.min(raw.length - 1, i + smoothHalf); j++) {
      if (Number.isFinite(raw[j])) {
        const g = smoothHalf + 1 - Math.abs(i - j);
        acc += raw[j] * g;
        wt += g;
      }
    }
    return wt > 0 ? acc / wt : NaN;
  });
}

/** Average an array of ERB envelopes bin-by-bin (skipping NaN). */
export function meanEnvelope(envs) {
  if (!envs.length) return null;
  return ERB_GRID.map((_, b) => {
    let s = 0, n = 0;
    for (const e of envs) if (Number.isFinite(e[b])) { s += e[b]; n++; }
    return n > 0 ? s / n : NaN;
  });
}

/**
 * Compare two ERB envelopes over shared valid bins (>= max(f0_a, f0_b)):
 *   rms       - RMS dB difference with mean removed
 *   rmsNoTilt - RMS dB difference with mean and linear log-freq tilt removed
 *   maxNoTilt - worst single-band dB deviation after mean + linear tilt removal
 */
export function envDistance(a, b) {
  if (!a || !b) return null;
  const xs = [], ys = [];
  for (let i = 0; i < a.length; i++) {
    if (Number.isFinite(a[i]) && Number.isFinite(b[i])) {
      xs.push(LOG2_GRID[i]);
      ys.push(a[i] - b[i]);
    }
  }
  if (xs.length < 8) return null;
  const n = xs.length;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  let sxx = 0, sxy = 0, ss0 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    sxx += dx * dx; sxy += dx * dy; ss0 += dy * dy;
  }
  const slope = sxx > 0 ? sxy / sxx : 0;
  let sst = 0, maxT = 0;
  for (let i = 0; i < n; i++) {
    const r = (ys[i] - my) - slope * (xs[i] - mx);
    sst += r * r;
    const ar = Math.abs(r);
    if (ar > maxT) maxT = ar;
  }
  return { rms: Math.sqrt(ss0 / n), rmsNoTilt: Math.sqrt(sst / n), maxNoTilt: maxT, n };
}

/** Full distribution summary (never only a median). */
export function spread(arr) {
  const s = arr.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return { n: 0, min: null, p10: null, med: null, p90: null, max: null, worstTenth: null };
  const q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  const topStart = Math.min(s.length - 1, Math.floor(s.length * 0.9));
  const top = s.slice(topStart);
  const wt = top.reduce((a, b) => a + b, 0) / top.length;
  const r2 = v => Math.round(v * 100) / 100;
  return {
    n: s.length,
    min: r2(s[0]),
    p10: r2(q(0.1)),
    med: r2(median(s)),
    p90: r2(q(0.9)),
    max: r2(s[s.length - 1]),
    worstTenth: r2(wt),
  };
}

/**
 * Extract vowel nucleus entries from a plan.json (works with `part: "nucleus"` or vowel ARPAbet).
 * Their `note` is a MIDI pitch. In a plan with `notes` it is a number in that list (docs/SINGER.md).
 */
export function planVowels(plan) {
  if (!plan || !Array.isArray(plan.phones)) return [];
  return plan.phones
    .filter(p => p.part === 'nucleus' || (!p.part && isVowelPh(p.ph)))
    .map(p => ({ ...p, note: plan.notes ? plan.notes[p.note] : p.note, basePh: stripStress(p.ph) }));
}
