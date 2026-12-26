// 2. beat: how far each vowel's start is from its beat (with a plan), and the voice's 10 to 90 % rise.
// Runs standalone (`node tools/sing/tests/beat.mjs FILE.wav [--plan plan.json]`) or via run.mjs.
import { fileURLToPath } from 'node:url';
import {
  loadAudio, loadPlan, loadThresholds, cleanTrack, fineRms,
  plateaus, voicedRuns, median, spread, planVowels,
} from './common.mjs';

export function testBeat({ x, sr }, { fr, env, plan, thresholds } = {}) {
  fr ??= cleanTrack(x, sr);
  env ??= fineRms(x, sr);
  const thr = (thresholds ?? loadThresholds())?.beat ?? null;

  // Part A: Vowel start offset from beat (with a plan).
  // For each planned vowel nucleus (and its beat), locate the acoustic vowel start
  // after any preceding consonant dip/unvoiced segment (50% of local vowel peak RMS).
  const beatOffsetsMs = [];
  const vowels = planVowels(plan);
  if (vowels.length) {
    const beats = Array.isArray(plan.beats) && plan.beats.length ? plan.beats : vowels.map(v => v.t0);
    for (let k = 0; k < vowels.length; k++) {
      const v = vowels[k];
      const dur = v.t1 - v.t0;
      if (dur < 0.10) continue;
      // Match to nearest beat in plan.beats (or v.t0 itself)
      let beat = v.t0;
      if (beats.length) {
        let best = Infinity;
        for (const b of beats) {
          const d = Math.abs(b - v.t0);
          if (d < best) { best = d; beat = b; }
        }
        if (best > 0.15) beat = v.t0;
      }
      const seg = fr.filter(f => f.t >= beat - 0.08 && f.t <= beat + dur * 0.92);
      const vSeg = seg.filter(f => f.t >= beat && f.voiced);
      if (seg.length < 8 || !vSeg.length) continue;
      const peak = Math.max(...vSeg.map(f => f.rms));
      if (!(peak > 0)) continue;
      const pkIdx = seg.findIndex(f => f.t >= beat && f.rms >= 0.85 * peak);
      let dipIdx = -1, minRms = Infinity;
      for (let j = 0; j < Math.max(1, pkIdx); j++) {
        if (seg[j].t < beat - 0.06) continue;
        if (!seg[j].voiced) { dipIdx = j; minRms = 0; }
        else if (seg[j].rms < minRms) { minRms = seg[j].rms; dipIdx = j; }
      }
      if (dipIdx < 0 || minRms > 0.55 * peak) continue;
      let vIdx = -1;
      for (let j = dipIdx; j < seg.length; j++) {
        if (seg[j].voiced && seg[j].rms >= 0.5 * peak) { vIdx = j; break; }
      }
      if (vIdx < 0) continue;
      beatOffsetsMs.push((seg[vIdx].t - beat) * 1000);
    }
  }

  // Part B: 10 to 90 % amplitude rise on voiced phrase/note starts (10 ms RMS window).
  const risesMs = [];
  const runs = voicedRuns(fr, 0.22);
  const pl = plateaus(fr, { minS: 0.16 });
  for (const r of runs) {
    const p = pl.find(q => q.i0 >= r.i0 - 4 && q.i0 <= r.i0 + 50 && q.i1 <= r.i1 + 4);
    if (!p) continue;
    const dur = p.t1 - p.t0;
    if (dur < 0.22) continue;
    const stEnd = Math.min(p.t1 - 0.05, p.t0 + 0.65);
    const stStart = Math.min(stEnd - 0.05, p.t0 + 0.25 * dur);
    const steady = median(env.filter(e => e.t >= stStart && e.t <= stEnd).map(e => e.rms));
    if (!(steady > 0)) continue;
    const seg = env.filter(e => e.t >= Math.max(0, r.t0 - 0.08) && e.t <= Math.min(p.t1, r.t0 + 0.85));
    const i90 = seg.findIndex(e => e.rms >= 0.9 * steady);
    if (i90 > 0) {
      let i10 = i90;
      for (let i = i90; i >= 0; i--) {
        if (seg[i].rms <= 0.1 * steady) { i10 = i; break; }
        i10 = i;
      }
      risesMs.push((seg[i90].t - seg[i10].t) * 1000);
    }
  }

  const absOffsets = beatOffsetsMs.map(Math.abs);
  const res = {
    name: 'beat',
    beatOffsetMs: spread(beatOffsetsMs),
    beatAbsOffsetMs: spread(absOffsets),
    riseMs: spread(risesMs),
  };

  if (thr && res.beatOffsetMs.n > 0) {
    const reasons = [];
    if (thr.beatP90Max != null && res.beatOffsetMs.p90 > thr.beatP90Max)
      reasons.push(`beatOffsetMs.p90 ${res.beatOffsetMs.p90} > ${thr.beatP90Max}`);
    if (thr.beatMaxMax != null && res.beatOffsetMs.max > thr.beatMaxMax)
      reasons.push(`beatOffsetMs.max ${res.beatOffsetMs.max} > ${thr.beatMaxMax}`);
    res.pass = reasons.length === 0;
    res.reasons = reasons;
  } else {
    res.pass = null;
    res.reasons = vowels.length ? ['no articulated beat onsets found'] : ['no --plan given (riseMs reported only)'];
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const wav = process.argv[2];
  const pi = process.argv.indexOf('--plan');
  const plan = pi > 0 ? loadPlan(process.argv[pi + 1]) : null;
  if (!wav) { console.error('usage: node tools/sing/tests/beat.mjs FILE.wav [--plan plan.json]'); process.exit(2); }
  console.log(JSON.stringify(testBeat(loadAudio(wav), { plan }), null, 2));
}
