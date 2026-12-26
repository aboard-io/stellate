// 4. alive: whether a held vowel moves as a person's does, neither frozen nor fluttering nor looping.
// Runs standalone (`node tools/sing/tests/alive.mjs FILE.wav [--plan plan.json]`) or via run.mjs.
import { fileURLToPath } from 'node:url';
import {
  loadAudio, loadPlan, loadThresholds, cleanTrack, plateaus,
  erbEnvelope, meanEnvelope, envDistance, median, spread, planVowels, NGRID,
} from './common.mjs';

const STEP_S = 0.015; // 15 ms frame step

function measureHeldStretch(x, sr, fr, t0, t1) {
  const dur = t1 - t0;
  // Trim attack/swell (first 20% or >= 0.14 s) and release (last 15% or >= 0.10 s)
  const a = t0 + Math.max(0.14, 0.20 * dur);
  const b = t1 - Math.max(0.10, 0.15 * dur);
  if (b - a < 0.28) return null;

  const envs = [];
  for (let t = a; t <= b; t += STEP_S) {
    const q = fr[Math.round(t / 0.005)];
    if (q?.voiced) {
      const e = erbEnvelope(x, sr, t, q.f0, { N: 2048, floorDb: -35, smoothHalf: 1 });
      if (e) envs.push(e);
    }
  }
  if (envs.length < 15) return null;

  const meanE = meanEnvelope(envs);
  const dMean = envs.map(e => envDistance(e, meanE)?.rms).filter(Number.isFinite);
  if (dMean.length < 10) return null;
  const timbMoveDb = dMean.reduce((s, v) => s + v, 0) / dMean.length;

  const steps = [];
  for (let i = 1; i < envs.length; i++) {
    const d = envDistance(envs[i], envs[i - 1])?.rms;
    if (Number.isFinite(d)) steps.push(d);
  }
  const step15msDb = median(steps);
  // Ratio of fast 15 ms step to total movement: ~0.25..0.55 for slow organic human drift,
  // ~0.85..1.35 when frozen (only noise) or fluttering (uncorrelated frame-to-frame jitter).
  const flutterRatio = timbMoveDb > 1e-6 ? step15msDb / timbMoveDb : NaN;

  // Looping check: max cosine autocorrelation of demeaned envelope trajectory for lags >= 0.27 s
  // (above vibrato period ~0.16..0.22 s) up to 55% of the held span. Only computed when span >= 0.60 s.
  let loopCorr = NaN;
  const minLag = Math.round(0.27 / STEP_S);
  const maxLag = Math.floor(envs.length * 0.55);
  if (b - a >= 0.60 && maxLag > minLag + 3) {
    const dm = envs.map(e =>
      Array.from({ length: NGRID }, (_, k) =>
        Number.isFinite(e[k]) && Number.isFinite(meanE[k]) ? e[k] - meanE[k] : 0));
    let best = -1;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let dot = 0, na = 0, nb = 0;
      for (let i = 0; i + lag < dm.length; i++) {
        const u = dm[i], v = dm[i + lag];
        for (let k = 0; k < NGRID; k++) { dot += u[k] * v[k]; na += u[k] * u[k]; nb += v[k] * v[k]; }
      }
      const c = na > 1e-9 && nb > 1e-9 ? dot / Math.sqrt(na * nb) : 0;
      if (c > best) best = c;
    }
    loopCorr = best;
  }

  return { dur, timbMoveDb, step15msDb, flutterRatio, loopCorr };
}

export function testAlive({ x, sr }, { fr, plan, thresholds } = {}) {
  fr ??= cleanTrack(x, sr);
  const thr = (thresholds ?? loadThresholds())?.alive ?? null;
  const vowels = planVowels(plan);

  const stretches = vowels.length
    ? vowels.filter(v => v.t1 - v.t0 >= 0.55).map(v => ({ t0: v.t0, t1: v.t1 }))
    : plateaus(fr, { minS: 0.50 }).map(p => ({ t0: p.t0, t1: p.t1 }));

  const items = [];
  for (const s of stretches) {
    const m = measureHeldStretch(x, sr, fr, s.t0, s.t1);
    if (m) items.push(m);
  }

  const res = {
    name: 'alive',
    timbMoveDb: spread(items.map(q => q.timbMoveDb)),
    step15msDb: spread(items.map(q => q.step15msDb)),
    flutterRatio: spread(items.map(q => q.flutterRatio)),
    loopCorr: spread(items.map(q => q.loopCorr)),
  };

  if (thr && res.timbMoveDb.n > 0) {
    const reasons = [];
    if (thr.timbMoveMedMin != null && res.timbMoveDb.med < thr.timbMoveMedMin)
      reasons.push(`frozen: timbMoveDb.med ${res.timbMoveDb.med} < ${thr.timbMoveMedMin}`);
    if (thr.timbMoveMedMax != null && res.timbMoveDb.med > thr.timbMoveMedMax)
      reasons.push(`unstable: timbMoveDb.med ${res.timbMoveDb.med} > ${thr.timbMoveMedMax}`);
    if (thr.step15msMedMax != null && res.step15msDb.med > thr.step15msMedMax)
      reasons.push(`fluttering: step15msDb.med ${res.step15msDb.med} > ${thr.step15msMedMax}`);
    if (thr.flutterRatioMedMax != null && res.flutterRatio.med > thr.flutterRatioMedMax)
      reasons.push(`frozen/flutter: flutterRatio.med ${res.flutterRatio.med} > ${thr.flutterRatioMedMax}`);
    if (res.loopCorr.n > 0 && thr.loopCorrMax != null && res.loopCorr.max > thr.loopCorrMax)
      reasons.push(`looping: loopCorr.max ${res.loopCorr.max} > ${thr.loopCorrMax}`);
    res.pass = reasons.length === 0;
    res.reasons = reasons;
  } else {
    res.pass = null;
    res.reasons = res.timbMoveDb.n ? [] : ['no held vowels (>= 0.5 s) found'];
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const wav = process.argv[2];
  const pi = process.argv.indexOf('--plan');
  const plan = pi > 0 ? loadPlan(process.argv[pi + 1]) : null;
  if (!wav) { console.error('usage: node tools/sing/tests/alive.mjs FILE.wav [--plan plan.json]'); process.exit(2); }
  console.log(JSON.stringify(testAlive(loadAudio(wav), { plan }), null, 2));
}
