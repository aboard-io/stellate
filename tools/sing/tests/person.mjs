// 3. person: spectral change across each JOIN between notes on the same vowel (worst tenth, pitch-independent);
//    and non-corner vowels (AE IH AH UH ER) at four pitches.
// Runs standalone (`node tools/sing/tests/person.mjs FILE.wav [--plan plan.json]`) or via run.mjs.
import { fileURLToPath } from 'node:url';
import {
  loadAudio, loadPlan, loadThresholds, cleanTrack, plateaus, voicedRuns,
  erbEnvelope, meanEnvelope, envDistance, median, spread, planVowels, NON_CORNER_VOWELS,
} from './common.mjs';

function sampleNoteEnvelope(x, sr, fr, t0, t1) {
  const es = [];
  for (let t = t0; t <= t1; t += 0.025) {
    const q = fr[Math.round(t / 0.005)];
    if (q?.voiced) {
      const e = erbEnvelope(x, sr, t, q.f0, { N: 4096, floorDb: -35, smoothHalf: 2 });
      if (e) es.push(e);
    }
  }
  return meanEnvelope(es);
}

/**
 * Evaluate vowel distinctness vs pitch stability across a map { vowel: [envAtPitch0, ...] }.
 * Used both inside testPerson (when plan holds multi-vowel / non-corner pitches) and in qualification.
 */
export function evaluateVowelGrid(envByVowel) {
  const vowels = Object.keys(envByVowel).filter(v => envByVowel[v].filter(Boolean).length >= 2);
  if (vowels.length < 2) return null;
  const within = [];
  for (const v of vowels) {
    const list = envByVowel[v].filter(Boolean);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const d = envDistance(list[i], list[j]);
        if (d) within.push(d.rmsNoTilt);
      }
    }
  }
  const betweenPairs = [];
  let minPair = Infinity, closestPair = '';
  for (let a = 0; a < vowels.length; a++) {
    for (let b = a + 1; b < vowels.length; b++) {
      const A = envByVowel[vowels[a]], B = envByVowel[vowels[b]];
      const nP = Math.min(A.length, B.length);
      const ds = [];
      for (let p = 0; p < nP; p++) {
        const d = envDistance(A[p], B[p]);
        if (d) ds.push(d.rmsNoTilt);
      }
      if (!ds.length) continue;
      const m = median(ds);
      betweenPairs.push(m);
      if (m < minPair) { minPair = m; closestPair = `${vowels[a]}-${vowels[b]}`; }
    }
  }
  const medWithin = median(within);
  const r2 = v => Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  return {
    vowels,
    withinPitchDb: spread(within),
    betweenVowelDb: spread(betweenPairs),
    minBetweenDb: Number.isFinite(minPair) ? r2(minPair) : null,
    closestPair,
    sepRatio: Number.isFinite(minPair) && medWithin > 0 ? r2(minPair / medWithin) : null,
  };
}

export function testPerson({ x, sr }, { fr, plan, thresholds } = {}) {
  fr ??= cleanTrack(x, sr);
  const thr = (thresholds ?? loadThresholds())?.person ?? null;
  const vowels = planVowels(plan);

  const joinRms = [], joinNoTilt = [], joinMaxBand = [];
  let nonCorner = null;

  if (vowels.length) {
    // Plan mode: measure joins between consecutive notes on the SAME vowel.
    const noteEnvs = vowels.map(v => {
      const dur = v.t1 - v.t0;
      if (dur < 0.16) return null;
      const ePre = sampleNoteEnvelope(x, sr, fr, v.t0 + 0.35 * dur, v.t1 - 0.04);
      const ePost = sampleNoteEnvelope(x, sr, fr, v.t0 + 0.04, v.t0 + 0.65 * dur);
      const eMid = sampleNoteEnvelope(x, sr, fr, v.t0 + 0.25 * dur, v.t1 - 0.20 * dur);
      return { v, ePre, ePost, eMid };
    });
    for (let k = 1; k < noteEnvs.length; k++) {
      const A = noteEnvs[k - 1], B = noteEnvs[k];
      if (!A || !B || A.v.basePh !== B.v.basePh) continue;
      if (Math.abs((B.v.note - A.v.note) * 100) < 80) continue;
      if (B.v.t0 - A.v.t1 > 0.35) continue;
      const d = envDistance(A.ePre, B.ePost);
      if (d) { joinRms.push(d.rms); joinNoTilt.push(d.rmsNoTilt); joinMaxBand.push(d.maxNoTilt); }
    }
    // Check if plan contains non-corner vowels (AE IH AH UH ER) across multiple pitches.
    const byV = {};
    for (const item of noteEnvs) {
      if (!item || !item.eMid || !NON_CORNER_VOWELS.includes(item.v.basePh)) continue;
      (byV[item.v.basePh] ??= []).push({ note: item.v.note, e: item.eMid });
    }
    const grid = {};
    for (const [v, list] of Object.entries(byV)) {
      list.sort((a, b) => a.note - b.note);
      grid[v] = list.map(q => q.e);
    }
    nonCorner = evaluateVowelGrid(grid);
  } else {
    // Standalone WAV mode: only treat adjacent plateaus as same-vowel joins on single-vowel scales
    // (1..4 continuous voiced runs). Multi-word songs (5+ consonant-separated runs) need --plan to
    // identify which joins share the same vowel.
    const runs = voicedRuns(fr, 0.08);
    if (runs.length <= 4) {
      const pl = plateaus(fr, { minS: 0.16 });
      for (let k = 1; k < pl.length; k++) {
        const A = pl[k - 1], B = pl[k];
        const iv = Math.abs(B.cents - A.cents);
        if (iv < 80 || iv > 400 || B.t0 - A.t1 > 0.35) continue;
        const eA = sampleNoteEnvelope(x, sr, fr, A.t0 + 0.35 * (A.t1 - A.t0), A.t1 - 0.04);
        const eB = sampleNoteEnvelope(x, sr, fr, B.t0 + 0.04, B.t0 + 0.65 * (B.t1 - B.t0));
        const d = envDistance(eA, eB);
        if (d) { joinRms.push(d.rms); joinNoTilt.push(d.rmsNoTilt); joinMaxBand.push(d.maxNoTilt); }
      }
    }
  }

  const res = {
    name: 'person',
    joinRmsDb: spread(joinRms),
    joinNoTiltDb: spread(joinNoTilt),
    joinMaxBandDb: spread(joinMaxBand),
    nonCorner,
  };

  const hasData = res.joinMaxBandDb.n > 0 || nonCorner != null;
  if (thr && hasData) {
    const reasons = [];
    if (res.joinMaxBandDb.n > 0 && thr.joinMaxBandWorstTenthMax != null && res.joinMaxBandDb.worstTenth > thr.joinMaxBandWorstTenthMax)
      reasons.push(`joinMaxBandDb.worstTenth ${res.joinMaxBandDb.worstTenth} > ${thr.joinMaxBandWorstTenthMax}`);
    if (nonCorner) {
      // Qualified gate: sepRatio (minBetweenDb / withinPitchDb.med) puts all 3 present presets (0.30..0.61)
      // strictly below all 5 real singers (0.71..1.30).
      if (thr.nonCornerSepRatioMin != null && nonCorner.sepRatio < thr.nonCornerSepRatioMin)
        reasons.push(`nonCorner.sepRatio ${nonCorner.sepRatio} < ${thr.nonCornerSepRatioMin}`);
    }
    res.pass = reasons.length === 0;
    res.reasons = reasons;
  } else {
    res.pass = null;
    res.reasons = hasData ? [] : [vowels.length ? 'no same-vowel note joins found' : 'multi-word audio without --plan (need vowel labels for same-vowel joins)'];
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const wav = process.argv[2];
  const pi = process.argv.indexOf('--plan');
  const plan = pi > 0 ? loadPlan(process.argv[pi + 1]) : null;
  if (!wav) { console.error('usage: node tools/sing/tests/person.mjs FILE.wav [--plan plan.json]'); process.exit(2); }
  console.log(JSON.stringify(testPerson(loadAudio(wav), { plan }), null, 2));
}
