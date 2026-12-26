// 5. seams: sudden spectral jumps not explained by a consonant.
// Measures 30 ms pitch-independent ERB harmonic-envelope jumps inside solidly voiced,
// level-steady regions away from consonants (and away from planned onset/coda phones when --plan is given).
// Runs standalone (`node tools/sing/tests/seams.mjs FILE.wav [--plan plan.json]`) or via run.mjs.
import { fileURLToPath } from 'node:url';
import {
  loadAudio, loadPlan, loadThresholds, cleanTrack,
  erbEnvelope, envDistance, spread, isVowelPh,
} from './common.mjs';

export function testSeams({ x, sr }, { fr, plan, thresholds } = {}) {
  fr ??= cleanTrack(x, sr);
  const thr = (thresholds ?? loadThresholds())?.seams ?? null;

  const top = Math.max(...fr.map(f => f.level));
  // When a plan is given, build exclusion intervals around consonants and silence (+-30 ms).
  const consWindows = [];
  if (plan && Array.isArray(plan.phones)) {
    for (const p of plan.phones) {
      const isCons = p.part === 'onset' || p.part === 'coda' || (!isVowelPh(p.ph));
      if (isCons) consWindows.push([p.t0 - 0.03, p.t1 + 0.03]);
    }
  }
  const nearCons = t => consWindows.some(([a, b]) => t >= a && t <= b);

  // Sample pitch-independent ERB harmonic envelope every 15 ms inside solidly voiced, level-steady regions.
  const pts = [];
  for (let i = 8; i < fr.length - 8; i += 3) {
    const t = fr[i].t;
    if (nearCons(t)) { pts.push(null); continue; }
    let ok = true, minL = 999, maxL = -999;
    for (let j = i - 8; j <= i + 8; j++) {
      if (!fr[j].voiced || fr[j].level < top - 28) { ok = false; break; }
      if (fr[j].level < minL) minL = fr[j].level;
      if (fr[j].level > maxL) maxL = fr[j].level;
    }
    if (!ok || maxL - minL > 6) { pts.push(null); continue; }
    pts.push({ t, f0: fr[i].f0, e: erbEnvelope(x, sr, t, fr[i].f0, { N: 2048, floorDb: -35, smoothHalf: 1 }) });
  }

  // Compare frames 30 ms apart (lag = 2 * 15 ms) to catch abrupt formant/splice jumps
  // without confusing slow natural vowel motion or octave tracking errors.
  const jumps = [];
  const worstEvents = [];
  for (let i = 2; i < pts.length; i++) {
    const A = pts[i - 2], B = pts[i];
    if (!A || !B || !A.e || !B.e) continue;
    if (Math.abs(1200 * Math.log2(B.f0 / A.f0)) > 500) continue;
    const d = envDistance(A.e, B.e);
    if (!d) continue;
    jumps.push(d.rms);
    worstEvents.push({ t: Math.round(B.t * 1000) / 1000, db: Math.round(d.rms * 100) / 100 });
  }

  const sp = spread(jumps);
  const sorted = [...jumps].sort((a, b) => a - b);
  const p99 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))] : null;
  const r2 = v => Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  const spikeRatio = Number.isFinite(p99) && sp.med > 0 ? r2(p99 / Math.max(sp.med, 0.1)) : null;
  worstEvents.sort((a, b) => b.db - a.db);

  const res = {
    name: 'seams',
    jump30msDb: { ...sp, p99: r2(p99) },
    spikeRatio,
    worstEvents: worstEvents.slice(0, 5),
  };

  if (thr && sp.n > 0) {
    const reasons = [];
    // Qualified gate: spikeRatio (p99 / med) with a minimum p99 floor puts all 3 present presets
    // (10.43..15.48) cleanly outside all 40 real files (3.09..7.22), whereas raw p99 alone overlaps real songs.
    const floor = thr.p99MinForSpike ?? 2.5;
    if (thr.spikeRatioMax != null && spikeRatio > thr.spikeRatioMax && res.jump30msDb.p99 >= floor)
      reasons.push(`spikeRatio ${spikeRatio} > ${thr.spikeRatioMax} (p99=${res.jump30msDb.p99} dB)`);
    res.pass = reasons.length === 0;
    res.reasons = reasons;
  } else {
    res.pass = null;
    res.reasons = sp.n ? [] : ['no solidly voiced stretches found'];
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const wav = process.argv[2];
  const pi = process.argv.indexOf('--plan');
  const plan = pi > 0 ? loadPlan(process.argv[pi + 1]) : null;
  if (!wav) { console.error('usage: node tools/sing/tests/seams.mjs FILE.wav [--plan plan.json]'); process.exit(2); }
  console.log(JSON.stringify(testSeams(loadAudio(wav), { plan }), null, 2));
}
