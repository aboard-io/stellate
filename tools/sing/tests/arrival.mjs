// 1. arrival: from a vowel's start, ms until pitch stays within 25 cents of its note;
//    movement the wrong way; the start's distance off.
// Runs standalone (`node tools/sing/tests/arrival.mjs FILE.wav [--plan plan.json]`) or via run.mjs.
import { fileURLToPath } from 'node:url';
import {
  loadAudio, loadPlan, loadThresholds, cleanTrack, fineRms,
  plateaus, voicedRuns, median, spread, planVowels,
} from './common.mjs';

const SETTLE_BAND = 25;   // cents
const HOLD_FRAMES = 8;    // 40 ms at 5 ms hop

function settleFrom(fr, iStart, iEnd, target) {
  const t0 = fr[iStart]?.t ?? 0;
  for (let i = iStart; i <= iEnd - (HOLD_FRAMES - 1); i++) {
    let ok = true;
    for (let j = 0; j < HOLD_FRAMES; j++) {
      const f = fr[i + j];
      if (!f || !f.voiced || Math.abs(f.cents - target) > SETTLE_BAND) { ok = false; break; }
    }
    if (ok) return (fr[i].t - t0) * 1000;
  }
  return ((fr[iEnd]?.t ?? t0) - t0) * 1000;
}

function wrongWayFrom(fr, iStart, iEnd, c0, target) {
  if (Math.abs(target - c0) <= 15) return 0;
  const dir = Math.sign(target - c0);
  let w = 0;
  for (let i = iStart; i <= iEnd; i++) {
    if (fr[i]?.voiced) w = Math.max(w, dir * (c0 - fr[i].cents));
  }
  return w;
}

export function testArrival({ x, sr }, { fr, env, plan, thresholds } = {}) {
  fr ??= cleanTrack(x, sr);
  env ??= fineRms(x, sr);
  const thr = (thresholds ?? loadThresholds())?.arrival ?? null;

  const settles = [], startOffs = [], wrongWays = [], legWrongWays = [];
  const vowels = planVowels(plan);

  if (vowels.length) {
    // Plan mode: evaluate from each vowel's planned start t0 against its written MIDI note.
    for (const v of vowels) {
      const dur = v.t1 - v.t0;
      if (dur < 0.14 || !Number.isFinite(v.note)) continue;
      const target = (v.note - 69) * 100;
      const i0 = Math.max(0, Math.round(v.t0 / 0.005));
      const i1 = Math.min(fr.length - 1, Math.round(v.t1 / 0.005));
      if (i1 - i0 < HOLD_FRAMES) continue;
      const firstV = fr.slice(i0, i1 + 1).find(f => f.voiced);
      if (!firstV) continue;
      const vi0 = Math.round(firstV.t / 0.005);
      const c0 = median(fr.slice(vi0, Math.min(i1 + 1, vi0 + 3)).filter(f => f.voiced).map(f => f.cents));
      if (!Number.isFinite(c0)) continue;
      const off = Math.abs(c0 - target);
      const setMs = settleFrom(fr, i0, i1, target);
      const endI = Math.min(i1, i0 + Math.round(setMs / 5) + 4);
      settles.push(setMs);
      startOffs.push(off);
      wrongWays.push(wrongWayFrom(fr, vi0, endI, c0, target));
    }
  } else {
    // Standalone WAV mode: articulated vowel starts (voiced RMS reaching 40% of initial steady level).
    const runs = voicedRuns(fr, 0.22);
    const pl = plateaus(fr, { minS: 0.16 });
    for (const r of runs) {
      const p = pl.find(q => q.i0 >= r.i0 - 4 && q.i0 <= r.i0 + 50 && q.i1 <= r.i1 + 4);
      if (!p) continue;
      const dur = p.t1 - p.t0;
      if (dur < 0.22) continue;
      const core = fr.slice(p.i0, p.i1 + 1)
        .filter(f => f.voiced && f.t >= p.t0 + 0.35 * dur && f.t <= p.t1 - 0.15 * dur);
      if (core.length < 8) continue;
      const target = median(core.map(f => f.cents));
      const stEnd = Math.min(p.t1 - 0.05, p.t0 + 0.65);
      const stStart = Math.min(stEnd - 0.05, p.t0 + 0.25 * dur);
      const steady = median(env.filter(e => e.t >= stStart && e.t <= stEnd).map(e => e.rms));
      if (!(steady > 0)) continue;
      const vFrame = fr.slice(r.i0, p.i1 + 1).find(f => {
        if (!f.voiced) return false;
        const e = env[Math.min(env.length - 1, Math.round(f.t / 0.002))];
        return e && e.rms >= 0.4 * steady;
      });
      if (!vFrame) continue;
      const vi0 = Math.round(vFrame.t / 0.005);
      const c0 = median(fr.slice(vi0, Math.min(p.i1 + 1, vi0 + 3)).filter(f => f.voiced).map(f => f.cents));
      const off = Math.abs(c0 - target);
      if (!Number.isFinite(off) || off > 350) continue;
      const setMs = settleFrom(fr, vi0, p.i1, target);
      const endI = Math.min(p.i1, vi0 + Math.round(setMs / 5) + 4);
      settles.push(setMs);
      startOffs.push(off);
      wrongWays.push(wrongWayFrom(fr, vi0, endI, c0, target));
    }
    // Also record legato preparation (wrong-way dip before pitch step) for qualification / diagnostics.
    for (let k = 1; k < pl.length; k++) {
      const A = pl[k - 1], B = pl[k], iv = B.cents - A.cents;
      if (Math.abs(iv) < 80 || Math.abs(iv) > 900 || B.t0 - A.t1 > 0.30) continue;
      if (fr.slice(A.i1, B.i0 + 1).filter(f => !f.voiced).length > 4) continue;
      const dir = Math.sign(iv);
      const aRef = median(fr.slice(Math.max(A.i0, A.i1 - 24), Math.max(A.i0 + 1, A.i1 - 6))
        .filter(f => f.voiced).map(f => f.cents));
      if (!Number.isFinite(aRef)) continue;
      let i25 = B.i0;
      for (let i = Math.max(A.i0, A.i1 - 20); i <= B.i0; i++) {
        if (fr[i].voiced && dir * (fr[i].cents - aRef) >= 0.25 * Math.abs(iv)) { i25 = i; break; }
      }
      let w = 0;
      for (let i = Math.max(A.i0, i25 - 20); i <= i25; i++) {
        if (fr[i].voiced) w = Math.max(w, dir * (aRef - fr[i].cents));
      }
      legWrongWays.push(w);
    }
  }

  const res = {
    name: 'arrival',
    mode: vowels.length ? 'plan' : 'audio',
    settleMs: spread(settles),
    startOffCents: spread(startOffs),
    wrongWayCents: spread(wrongWays),
    legatoWrongWayCents: spread(legWrongWays),
  };

  if (thr && res.settleMs.n > 0) {
    const reasons = [];
    // Qualified gate: settleMs.med separates all 3 present presets (100..155 ms) from all 5 real singers (15..85 ms).
    // startOffCents and wrongWayCents failed qualification (overlap VocalSet classical scoops/preparations) and are
    // kept as diagnostic telemetry only.
    if (thr.settleMedMax != null && res.settleMs.med > thr.settleMedMax)
      reasons.push(`settleMs.med ${res.settleMs.med} > ${thr.settleMedMax}`);
    res.pass = reasons.length === 0;
    res.reasons = reasons;
  } else {
    res.pass = null;
    res.reasons = res.settleMs.n ? [] : ['no vowels measured'];
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const wav = process.argv[2];
  const pi = process.argv.indexOf('--plan');
  const plan = pi > 0 ? loadPlan(process.argv[pi + 1]) : null;
  if (!wav) { console.error('usage: node tools/sing/tests/arrival.mjs FILE.wav [--plan plan.json]'); process.exit(2); }
  console.log(JSON.stringify(testArrival(loadAudio(wav), { plan }), null, 2));
}
