// Lost stops: "dream" without its D, "but" heard as "uht", "stream" as "swheem".
//   node tools/sing/tests/stops.mjs FILE.wav PLAN.json [--all] [--json | --measure]
// A stop is a silence and then a burst. For each P T K B D G that opens a syllable, the plan says where it should
// be, and three things are measured there, 1 ms at a time:
//   closed    ms of silence before the burst. After a voice: from 700 Hz to 2 kHz, 20 dB under the vowels beside
//             it (a voice may hum on under that). After a hiss: over 2 kHz, 10 dB under the hiss,
//             or 40 dB under the vowels, for a TH may be hardly louder than a silence
//   burst     dB: how far the sound over 2 kHz (or from 700 Hz to 2 kHz, if that rises more) jumps up within 4 ms,
//             before the voice is back
//   loud      dB: how far under the vowels the loudest of the burst is. Quieter, and nobody hears it.
// PLAN.json needs only "phones": [{ph, t0, t1, part, word}], so a labelled recording can be measured too.
import { fileURLToPath } from 'node:url';
import { loadAudio, loadPlan, loadThresholds, isVowelPh, stripStress } from './common.mjs';
import { fft } from '../../wind_measure.mjs';

const STOPS = new Set(['P', 'T', 'K', 'B', 'D', 'G']);
const HISSES = new Set(['S', 'SH', 'Z', 'ZH', 'F', 'TH', 'CH', 'JH']);
const BANDS = [[80, 600], [700, 2000], [2000, 7400]];
const WINDOW = 0.006, SLACK = 0.03;

/** [low, mid, high] in dB, one each ms from t0 to t1. */
function levels({ x, sr }, t0, t1) {
  const n = Math.round(WINDOW * sr), size = 2 ** Math.ceil(Math.log2(n * 2));
  const w = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));
  const out = BANDS.map(() => []);
  for (let t = t0; t < t1; t += 0.001) {
    const re = new Float64Array(size), im = new Float64Array(size), from = Math.round(t * sr - n / 2);
    for (let i = 0; i < n; i++) re[i] = (x[from + i] ?? 0) * w[i];
    fft(re, im);
    BANDS.forEach(([lo, hi], b) => {
      let p = 0;
      for (let k = Math.ceil(lo * size / sr); k < hi * size / sr; k++) p += re[k] ** 2 + im[k] ** 2;
      out[b].push(10 * Math.log10(p / (n * n / 4) + 1e-11));
    });
  }
  return out;
}

const mean = (a, i, j) => {
  const s = a.slice(Math.max(0, i), Math.max(1, j));
  return s.reduce((p, q) => p + q, 0) / s.length;
};
const loudest = a => a.length ? a.slice().sort((p, q) => q - p)[Math.floor(a.length / 5)] : -120;

/** The vowels' levels, in each band, just before and after a stop. */
function beside(audio, phones, i) {
  const near = [];
  for (const step of [-1, 1]) {
    let j = i + step;
    while (phones[j] && phones[j].ph !== 'PAU' && !isVowelPh(phones[j].ph)) j += step;
    if (!phones[j] || !isVowelPh(phones[j].ph)) continue;
    const { t0, t1 } = phones[j], long = Math.min(0.1, t1 - t0);
    near.push(step < 0 ? levels(audio, t1 - long, t1) : levels(audio, t0, t0 + long));
  }
  return BANDS.map((_, b) => Math.max(...near.map(l => loudest(l[b]))));
}

export function measureStop(audio, phones, i) {
  const p = phones[i], vowel = beside(audio, phones, i);
  const from = p.t0 - SLACK;
  const [low, mid, high] = levels(audio, from, p.t1 + SLACK);
  const upper = mid.map((m, k) => 10 * Math.log10(10 ** (m / 10) + 10 ** (high[k] / 10)));
  const full = 10 * Math.log10(10 ** (vowel[1] / 10) + 10 ** (vowel[2] / 10));
  // the burst: the widest sudden rise before the voice is back
  let burst = 0, at = -1, loud = -120;
  for (let k = 12; k < upper.length - 4; k++) {
    // P, T and K burst well before the voice; what comes with the voice is the voice
    const voice = Math.max(...low.slice(k, k + ('PTK'.includes(p.ph) ? 12 : 4))) > vowel[0] - 10;
    if (voice) continue;
    for (const [band, b] of [[mid, 1], [high, 2]]) {
      const rise = Math.max(...band.slice(k, k + 5)) - mean(band, k - 10, k - 2);
      if (rise > burst) [burst, at] = [rise, k];
    }
  }
  if (at >= 0) loud = Math.max(...upper.slice(at, at + 8)) - full;
  // the silence: the longest quiet stretch that ends by the burst, or anywhere if there is none
  const hissed = HISSES.has(phones[i - 1]?.ph);
  const hiss = hissed ? loudest(levels(audio, phones[i - 1].t0, phones[i - 1].t1)[2]) : 0;
  let closed = 0, run = 0;
  upper.forEach((_, k) => {
    const quiet = hissed ? high[k] < Math.max(hiss - 10, vowel[2] - 40) : mid[k] < vowel[1] - 20;
    run = quiet && (at < 0 || k <= at + 2) ? run + 1 : 0;
    closed = Math.max(closed, run);
  });
  const r = v => Math.round(v * 10) / 10;
  return { ph: p.ph, word: p.word ?? '', t: r(p.t0 * 100) / 100, planned: Math.round((p.t1 - p.t0) * 1000),
    after: phones[i - 1]?.ph ?? '', before: phones[i + 1]?.ph ?? '', closed, burst: r(burst), loud: r(loud) };
}

export function measureStops(audio, plan) {
  const phones = plan.phones.map(p => ({ ...p, ph: stripStress(p.ph) }));
  return phones.map((p, i) => STOPS.has(p.ph) && (p.part ?? 'onset') === 'onset' && phones[i + 1]?.ph !== 'PAU'
    ? measureStop(audio, phones, i) : null).filter(Boolean);
}

export function testStops(audio, { plan, thresholds }) {
  if (!plan) return { name: 'stops', pass: null, reasons: ['no plan'] };
  const { closedMin, burstMin, loudMin } = (thresholds ?? loadThresholds()).stops;
  const stops = measureStops(audio, plan).map(s => ({ ...s, lost: [
    s.closed < closedMin[s.ph] && `closed ${s.closed} ms (needs ${closedMin[s.ph]})`,
    s.burst < burstMin && `burst ${s.burst} dB (needs ${burstMin})`,
    s.loud < loudMin && `${s.loud} dB against the vowel (needs ${loudMin})`].filter(Boolean) }));
  const lost = stops.filter(s => s.lost.length);
  return { name: 'stops', pass: stops.length ? !lost.length : null, stops,
    reasons: lost.map(s => `${s.ph} of "${s.word}" at ${s.t} s: ${s.lost.join(', ')}`) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), [wav, planPath] = args.filter(a => !a.startsWith('--'));
  if (!planPath) {
    console.error('usage: node tools/sing/tests/stops.mjs FILE.wav PLAN.json [--all] [--json]');
    process.exit(2);
  }
  const audio = loadAudio(wav), plan = loadPlan(planPath);
  if (args.includes('--measure')) {
    console.log(JSON.stringify(measureStops(audio, plan)));
    process.exit(0);
  }
  const out = testStops(audio, { plan });
  if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
  else {
    console.log(`${out.pass ? 'PASS' : 'FAIL'}  ${out.stops.length} stops, ${out.reasons.length} lost  ${wav}`);
    for (const s of out.stops) {
      if (args.includes('--all') || s.lost.length) {
        console.log(`  ${s.lost.length ? 'LOST' : 'ok  '} ${s.ph} of "${s.word}" (${s.after} _ ${s.before}) at ${s.t} s, `
          + `planned ${s.planned} ms: closed ${s.closed} ms, burst ${s.burst} dB, ${s.loud} dB against the vowel`);
      }
    }
  }
  process.exit(out.pass ? 0 : 1);
}
