// Qualification harness for tools/sing/tests/*.mjs.
// Runs every test on ALL real singers in build/sing/real (5 people: scales + 3 songs)
// and on the present singer presets ("Lead singer, sung", "Contralto, sung", "Soprano, sung"),
// prints the full spread of real singers vs present singer, and optionally writes frozen
// thresholds to tools/sing/tests/thresholds.json (--freeze).
//
// Usage: node tools/sing/tests/qualify.mjs [--freeze]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { sing } from '../../voice_measure.mjs';
import {
  loadAudio, cleanTrack, fineRms, erbEnvelope, meanEnvelope,
  plateaus, voicedRuns, median, spread, THRESHOLDS_PATH,
} from './common.mjs';
import { testArrival } from './arrival.mjs';
import { testBeat } from './beat.mjs';
import { testPerson, evaluateVowelGrid } from './person.mjs';
import { testAlive } from './alive.mjs';
import { testSeams } from './seams.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REAL_DIR = 'build/sing/real';

// "Row, row, row your boat" score (matching build/sing/run.mjs)
const ROW_SCORE = [
  ['R OW1', 0, 6], ['R OW1', 0, 6], ['R OW1', 0, 4], ['Y AO1 R', 2, 2], ['B OW1 T', 4, 6],
  ['JH EH1 N T', 4, 4], ['L IY0', 2, 2], ['D AW1 N', 4, 4], ['DH AH0', 5, 2], ['S T R IY1 M', 7, 12],
  ['M EH1', 12, 2], ['R AH0', 12, 2], ['L IY0', 12, 2], ['M EH1', 7, 2], ['R AH0', 7, 2], ['L IY0', 7, 2],
  ['M EH1', 4, 2], ['R AH0', 4, 2], ['L IY0', 4, 2], ['M EH1', 0, 2], ['R AH0', 0, 2], ['L IY0', 0, 2],
  ['L AY1 F', 7, 4], ['IH1 Z', 5, 2], ['B AH1 T', 4, 4], ['AH0', 2, 2], ['D R IY1 M', 0, 10],
];
const ROW_STEP = 0.125;

const PRESETS = [
  { name: 'Lead singer, sung', base: 48, heldKey: 55, fourPitches: [48, 52, 55, 60] },
  { name: 'Contralto, sung',        base: 57, heldKey: 60, fourPitches: [55, 59, 62, 67] },
  { name: 'Soprano, sung',     base: 62, heldKey: 67, fourPitches: [60, 64, 67, 72] },
];

function buildRowPlan(base) {
  let t = 0;
  const phones = [], beats = [];
  for (const [phStr, k, l] of ROW_SCORE) {
    const dur = l * ROW_STEP;
    const parts = phStr.split(' ');
    const vIdx = parts.findIndex(p => /^[AEIOU]/.test(p));
    const onset = parts.slice(0, vIdx);
    const coda = parts.slice(vIdx + 1);
    beats.push(t);
    // In a proper plan, onset consonants precede beat t, nucleus begins on beat t.
    let ot = Math.max(0, t - onset.length * 0.04);
    for (const c of onset) {
      phones.push({ ph: c, stress: 0, t0: ot, t1: ot + 0.04, note: base + k, word: phStr, part: 'onset' });
      ot += 0.04;
    }
    const cDur = Math.min(dur * 0.25, coda.length * 0.04);
    phones.push({ ph: parts[vIdx], stress: 1, t0: t, t1: t + dur - cDur, note: base + k, word: phStr, part: 'nucleus' });
    let ct = t + dur - cDur;
    for (const c of coda) {
      phones.push({ ph: c, stress: 0, t0: ct, t1: ct + cDur / coda.length, note: base + k, word: phStr, part: 'coda' });
      ct += cDur / coda.length;
    }
    t += dur;
  }
  return { hop: 0.005, phones, beats };
}

/** Measure real singer's strong-beat vowel timing on "Row, row, row your boat" opening phrase:
 *  beats [0, 3, 4, 5, 6] = Row, boat, gent-, down, stream (3-consonant onset STR!). */
function measureRealRowBeat(x, sr, fr, env) {
  const runs = voicedRuns(fr, 0.08);
  const starts = runs.map(r => {
    const pk = Math.max(...env.filter(e => e.t >= r.t0 && e.t <= Math.min(r.t1, r.t0 + 0.35)).map(e => e.rms));
    const e50 = env.find(e => e.t >= r.t0 && e.rms >= 0.5 * pk);
    return e50 ? e50.t : r.t0;
  });
  const estT = (starts[1] - starts[0]) / 3;
  const beats = [0, 3, 4, 5, 6];
  const obs = beats.map(b => {
    const pred = starts[0] + b * estT;
    return starts.reduce((best, t) => Math.abs(t - pred) < Math.abs(best - pred) ? t : best, starts[0]);
  });
  const mb = beats.reduce((a, b) => a + b, 0) / beats.length;
  const mt = obs.reduce((a, b) => a + b, 0) / obs.length;
  let sbb = 0, sbt = 0;
  for (let i = 0; i < beats.length; i++) { sbb += (beats[i] - mb) ** 2; sbt += (beats[i] - mb) * (obs[i] - mt); }
  const T = sbt / sbb, phi = mt - T * mb;
  const errs = beats.map((b, i) => Math.abs(obs[i] - (phi + T * b)) * 1000);
  return { T: Math.round(T * 1000) / 1000, absErrMs: spread(errs) };
}

/** Extract 4 pitch envelopes from a VocalSet scale WAV (notes 0, 2, 4, 7 of the scale). */
function extractFourPitches(x, sr, fr) {
  const pl = plateaus(fr, { minS: 0.16 });
  return [0, 2, 4, 7].filter(k => k < pl.length).map(k => {
    const p = pl[k], dur = p.t1 - p.t0, es = [];
    for (let t = p.t0 + 0.25 * dur; t <= p.t1 - 0.25 * dur; t += 0.025) {
      const q = fr[Math.round(t / 0.005)];
      if (q?.voiced) {
        const e = erbEnvelope(x, sr, t, q.f0, { N: 4096, floorDb: -35, smoothHalf: 2 });
        if (e) es.push(e);
      }
    }
    return meanEnvelope(es);
  });
}

function analyseRealFile(item) {
  const audio = loadAudio(item.path);
  const fr = cleanTrack(audio.x, audio.sr);
  const env = fineRms(audio.x, audio.sr);
  const ctx = { fr, env, plan: null, thresholds: null };
  const arrival = testArrival(audio, ctx);
  const beat = testBeat(audio, ctx);
  const person = item.isScale ? testPerson(audio, ctx) : null;
  const alive = testAlive(audio, ctx);
  const seams = testSeams(audio, ctx);
  const fourPitches = item.isScale ? extractFourPitches(audio.x, audio.sr, fr) : null;
  const rowBeat = item.isRow ? measureRealRowBeat(audio.x, audio.sr, fr, env) : null;
  return { ...item, arrival, beat, person, alive, seams, fourPitches, rowBeat };
}

if (!isMainThread && workerData?.qualifyWorker) {
  parentPort.on('message', ({ k, item }) => {
    try { parentPort.postMessage({ k, result: analyseRealFile(item) }); }
    catch (e) { parentPort.postMessage({ k, error: String(e?.stack || e) }); }
  });
}

async function runRealParallel(items) {
  const jobs = Math.min(items.length, Math.max(1, availableParallelism() - 1));
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: jobs }, () => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { qualifyWorker: true } });
    const feed = () => {
      if (next >= items.length) { w.terminate().then(res); return; }
      const k = next++;
      w.postMessage({ k, item: items[k] });
    };
    w.on('message', ({ k, result, error }) => {
      if (error) { rej(new Error(error)); return; }
      out[k] = result;
      feed();
    });
    w.on('error', rej);
    feed();
  })));
  return out;
}

async function qualifyPresentPreset(p) {
  // 1) 5 corner vowel scales (1.5-octave major scale up & down, matching VocalSet pitch range)
  const scaleResults = [];
  const scalePattern = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 14, 12, 11, 9, 7, 5, 4, 2, 0];
  for (const ph of ['AA1', 'EH1', 'IY1', 'AO1', 'UW1']) {
    const notes = scalePattern.map(k => ({ key: p.base + k, dur: 0.45, w: 'a', ph }));
    const w = await sing({ preset: p.name, seq: true, bpm: 120, notes });
    const audio = { x: Float32Array.from(w.data), sr: w.sr };
    const fr = cleanTrack(audio.x, audio.sr);
    scaleResults.push({
      ph,
      person: testPerson(audio, { fr, thresholds: null }),
      seams: testSeams(audio, { fr, thresholds: null }),
      arrival: testArrival(audio, { fr, thresholds: null }),
    });
  }

  // 2) Non-corner vowels (AE IH AH UH ER) at four pitches in one continuous WAV + plan
  const ncNotes = [];
  const ncPhones = [], ncBeats = [];
  let t = 0;
  for (const ph of ['AE1', 'IH1', 'AH1', 'UH1', 'ER1']) {
    for (const key of p.fourPitches) {
      ncNotes.push({ key, dur: 0.65, w: 'a', ph });
      ncPhones.push({ ph, stress: 1, t0: t, t1: t + 0.65, note: key, word: ph, part: 'nucleus' });
      ncBeats.push(t);
      t += 0.65;
    }
    ncNotes.push({ key: null, dur: 0.35 });
    ncPhones.push({ ph: 'PAU', stress: 0, t0: t, t1: t + 0.35, note: 0, word: '', part: 'coda' });
    t += 0.35;
  }
  const ncW = await sing({ preset: p.name, seq: true, bpm: 120, vib: 0, notes: ncNotes });
  const ncPlan = { hop: 0.005, phones: ncPhones, beats: ncBeats };
  const ncAudio = { x: Float32Array.from(ncW.data), sr: ncW.sr };
  const ncPerson = testPerson(ncAudio, { plan: ncPlan, thresholds: null });

  // 3) "Row, row, row your boat" with plan.json
  const rowNotes = ROW_SCORE.map(([ph, k, l]) => ({ key: p.base + k, dur: l * ROW_STEP, w: 'x', ph }));
  const rowW = await sing({ preset: p.name, seq: true, bpm: 60 / ROW_STEP / 4, notes: rowNotes });
  const rowPlan = buildRowPlan(p.base);
  const rowAudio = { x: Float32Array.from(rowW.data), sr: rowW.sr };
  const rowFr = cleanTrack(rowAudio.x, rowAudio.sr);
  const rowEnv = fineRms(rowAudio.x, rowAudio.sr);
  const rowArrivalPlan = testArrival(rowAudio, { fr: rowFr, env: rowEnv, plan: rowPlan, thresholds: null });
  const rowArrivalAudio = testArrival(rowAudio, { fr: rowFr, env: rowEnv, plan: null, thresholds: null });
  const rowBeat = testBeat(rowAudio, { fr: rowFr, env: rowEnv, plan: rowPlan, thresholds: null });
  const rowSeams = testSeams(rowAudio, { fr: rowFr, plan: rowPlan, thresholds: null });
  const rowSeamsNoPlan = testSeams(rowAudio, { fr: rowFr, plan: null, thresholds: null });

  // 4) 8 fresh articulated notes (with 0.8 s rests between them) for clean onset arrival & rise
  const freshNotes = [];
  for (const k of [0, 2, 4, 5, 7, 9, 7, 4]) {
    freshNotes.push({ key: p.base + k, dur: 1.0, w: 'ah', ph: 'AA1' });
    freshNotes.push({ key: null, dur: 0.8 });
  }
  const freshW = await sing({ preset: p.name, seq: true, bpm: 120, notes: freshNotes });
  const freshAudio = { x: Float32Array.from(freshW.data), sr: freshW.sr };
  const freshFr = cleanTrack(freshAudio.x, freshAudio.sr);
  const freshEnv = fineRms(freshAudio.x, freshAudio.sr);
  const freshArrival = testArrival(freshAudio, { fr: freshFr, env: freshEnv, thresholds: null });
  const freshBeat = testBeat(freshAudio, { fr: freshFr, env: freshEnv, thresholds: null });

  // 5) 5 held vowels (1.8 s each) for alive
  const aliveItems = [];
  for (const ph of ['AA1', 'EH1', 'IY1', 'AO1', 'UW1']) {
    const hw = await sing({ preset: p.name, seq: true, bpm: 120, notes: [{ key: p.heldKey, dur: 1.8, w: 'a', ph }] });
    const ha = { x: Float32Array.from(hw.data), sr: hw.sr };
    aliveItems.push(testAlive(ha, { thresholds: null }));
  }

  return {
    name: p.name,
    scaleResults,
    ncPerson,
    rowArrivalPlan,
    rowArrivalAudio,
    rowBeat,
    rowSeams,
    rowSeamsNoPlan,
    freshArrival,
    freshBeat,
    aliveItems,
  };
}

/** Synthetic sanity checks for alive (looping buffer and fast fluttering). */
function syntheticAliveChecks() {
  const sr = 44100;
  // Build a 1.8 s looped vowel by repeating a 0.35 s chunk of female1's held vowel
  const realW = loadAudio('build/sing/real/female1/f1_row_straight.wav');
  const fr = cleanTrack(realW.x, realW.sr);
  const longest = plateaus(fr, { minS: 0.8 }).sort((a, b) => (b.t1 - b.t0) - (a.t1 - a.t0))[0];
  const s0 = Math.round((longest.t0 + 0.3) * realW.sr);
  const chunkLen = Math.round(0.35 * realW.sr);
  const looped = new Float32Array(Math.round(2.0 * realW.sr));
  for (let i = 0; i < looped.length; i++) looped[i] = realW.x[s0 + (i % chunkLen)];
  const loopRes = testAlive({ x: looped, sr: realW.sr }, { thresholds: null });

  // Build a fluttering harmonic tone (random formant/spectral modulation every 15 ms)
  const flut = new Float32Array(Math.round(1.8 * sr));
  const f0 = 220;
  let rng = 12345;
  const rand = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
  const hop = Math.round(0.015 * sr);
  let g1 = 1, g2 = 1, g3 = 1;
  for (let i = 0; i < flut.length; i++) {
    if (i % hop === 0) { g1 = 0.2 + 1.8 * rand(); g2 = 0.1 + 1.9 * rand(); g3 = 0.1 + 1.9 * rand(); }
    const t = i / sr;
    flut[i] = 0.25 * (
      Math.sin(2 * Math.PI * f0 * t)
      + g1 * 0.7 * Math.sin(2 * Math.PI * 3 * f0 * t)
      + g2 * 0.6 * Math.sin(2 * Math.PI * 6 * f0 * t)
      + g3 * 0.5 * Math.sin(2 * Math.PI * 10 * f0 * t)
    );
  }
  const flutRes = testAlive({ x: flut, sr }, { thresholds: null });
  return { loopRes, flutRes };
}

function fmtS(s, u = '') {
  return `${s.min}..${s.max}${u} (p10=${s.p10} med=${s.med} p90=${s.p90})`;
}

async function main() {
  const doFreeze = process.argv.includes('--freeze');

  // Enumerate all unique real WAV files (deduplicating f2_scales_straight_u(1).wav)
  const realItems = [];
  for (const singer of readdirSync(REAL_DIR).sort()) {
    const dir = join(REAL_DIR, singer);
    for (const f of readdirSync(dir).sort()) {
      if (!f.endsWith('.wav') || f.includes('(1)')) continue;
      const isScale = f.includes('_scales_');
      const vowelMatch = f.match(/_([aeiou])\.wav$/);
      realItems.push({
        singer,
        file: f,
        path: join(dir, f),
        isScale,
        vowel: vowelMatch ? vowelMatch[1] : null,
        isRow: f.includes('_row_'),
      });
    }
  }

  console.log(`Running qualification on ${realItems.length} unique real recordings (5 singers) + 3 present presets...`);
  const realResults = await runRealParallel(realItems);

  // Aggregate real singers per-singer and overall
  const singers = [...new Set(realItems.map(i => i.singer))].sort();
  const realSummary = {
    perSinger: {},
    allScaleJoinMaxW10: [],
    allScaleJoinNoTiltW10: [],
    allScaleSeamsP99: [],
    allScaleSeamsRatio: [],
    allSongSeamsP99: [],
    allSongSeamsRatio: [],
    allAliveLoop: [],
    allAliveStep: [],
    allAliveTimb: [],
    allAliveFlutRatio: [],
    allRowBeatP90: [],
    allRowBeatMed: [],
  };

  for (const s of singers) {
    const mine = realResults.filter(r => r.singer === s);
    const scales = mine.filter(r => r.isScale);
    const songs = mine.filter(r => !r.isScale);

    // Arrival: pool per-file medians or pool all vowel events? Pool all vowel events per singer (5 singer medians)!
    const artSettleMeds = mine.filter(r => r.arrival.settleMs.n > 0).map(r => r.arrival.settleMs.med);
    const artOffMeds = mine.filter(r => r.arrival.startOffCents.n > 0).map(r => r.arrival.startOffCents.med);
    const artWrongMeds = mine.filter(r => r.arrival.wrongWayCents.n > 0).map(r => r.arrival.wrongWayCents.med);
    const legWrongMeds = scales.filter(r => r.arrival.legatoWrongWayCents.n > 0).map(r => r.arrival.legatoWrongWayCents.med);
    const legWrongP90s = scales.filter(r => r.arrival.legatoWrongWayCents.n > 0).map(r => r.arrival.legatoWrongWayCents.p90);
    const riseMeds = mine.filter(r => r.beat.riseMs.n > 0).map(r => r.beat.riseMs.med);

    // Person joins
    const joinMaxW10s = scales.map(r => r.person.joinMaxBandDb.worstTenth).filter(Number.isFinite);
    const joinNTW10s = scales.map(r => r.person.joinNoTiltDb.worstTenth).filter(Number.isFinite);
    realSummary.allScaleJoinMaxW10.push(...joinMaxW10s);
    realSummary.allScaleJoinNoTiltW10.push(...joinNTW10s);

    // Person 5-vowel x 4-pitch grid
    const vGrid = {};
    for (const sc of scales) if (sc.vowel && sc.fourPitches) vGrid[sc.vowel] = sc.fourPitches;
    const vowelGrid = evaluateVowelGrid(vGrid);

    // Alive
    const aliveTimbMeds = mine.filter(r => r.alive.timbMoveDb.n > 0).map(r => r.alive.timbMoveDb.med);
    const aliveStepMeds = mine.filter(r => r.alive.step15msDb.n > 0).map(r => r.alive.step15msDb.med);
    const aliveFlutMeds = mine.filter(r => r.alive.flutterRatio.n > 0).map(r => r.alive.flutterRatio.med);
    const aliveLoopMaxs = mine.filter(r => r.alive.loopCorr.n > 0).map(r => r.alive.loopCorr.max);
    realSummary.allAliveTimb.push(...aliveTimbMeds);
    realSummary.allAliveStep.push(...aliveStepMeds);
    realSummary.allAliveFlutRatio.push(...aliveFlutMeds);
    realSummary.allAliveLoop.push(...aliveLoopMaxs);

    // Seams
    const scP99 = scales.map(r => r.seams.jump30msDb.p99).filter(Number.isFinite);
    const scRat = scales.map(r => r.seams.spikeRatio).filter(Number.isFinite);
    const sgP99 = songs.map(r => r.seams.jump30msDb.p99).filter(Number.isFinite);
    const sgRat = songs.map(r => r.seams.spikeRatio).filter(Number.isFinite);
    realSummary.allScaleSeamsP99.push(...scP99);
    realSummary.allScaleSeamsRatio.push(...scRat);
    realSummary.allSongSeamsP99.push(...sgP99);
    realSummary.allSongSeamsRatio.push(...sgRat);

    // Row beat
    const row = mine.find(r => r.isRow);
    if (row?.rowBeat) {
      realSummary.allRowBeatMed.push(row.rowBeat.absErrMs.med);
      realSummary.allRowBeatP90.push(row.rowBeat.absErrMs.p90);
    }

    realSummary.perSinger[s] = {
      arrivalSettleMed: median(artSettleMeds),
      arrivalOffMed: median(artOffMeds),
      arrivalWrongMed: median(artWrongMeds),
      legWrongMed: median(legWrongMeds),
      legWrongP90: median(legWrongP90s),
      riseMed: median(riseMeds),
      rowBeatMed: row?.rowBeat?.absErrMs.med ?? null,
      rowBeatP90: row?.rowBeat?.absErrMs.p90 ?? null,
      joinMaxW10Max: Math.max(...joinMaxW10s),
      joinMaxW10Med: median(joinMaxW10s),
      vowelMinBetween: vowelGrid?.minBetweenDb ?? null,
      vowelSepRatio: vowelGrid?.sepRatio ?? null,
      aliveTimbMed: median(aliveTimbMeds),
      aliveStepMed: median(aliveStepMeds),
      aliveFlutRatioMed: median(aliveFlutMeds),
      aliveLoopMax: aliveLoopMaxs.length ? Math.max(...aliveLoopMaxs) : null,
      seamsScaleP99Max: Math.max(...scP99),
      seamsScaleRatMax: Math.max(...scRat),
      seamsSongP99Max: Math.max(...sgP99),
      seamsSongRatMax: Math.max(...sgRat),
    };
  }

  // Run present singer presets
  const engResults = [];
  for (const p of PRESETS) engResults.push(await qualifyPresentPreset(p));
  const synth = syntheticAliveChecks();

  // Print detailed qualification report
  console.log('\n================ PER-SINGER REAL SUMMARY ================');
  console.table(realSummary.perSinger);

  const psVals = key => singers.map(s => realSummary.perSinger[s][key]).filter(Number.isFinite);
  console.log('\n================ REAL SPREAD (ALL 5 SINGERS / 40 FILES) ================');
  console.log('1. arrival.settleMs (per-singer med):      ', fmtS(spread(psVals('arrivalSettleMed')), ' ms'));
  console.log('1. arrival.startOffCents (per-singer med): ', fmtS(spread(psVals('arrivalOffMed')), ' c'));
  console.log('1. arrival.wrongWay (legato med):          ', fmtS(spread(psVals('legWrongMed')), ' c'));
  console.log('1. arrival.wrongWay (legato p90):          ', fmtS(spread(psVals('legWrongP90')), ' c'));
  console.log('2. beat.rowBeatErr (6/8 fit med):          ', fmtS(spread(realSummary.allRowBeatMed), ' ms'));
  console.log('2. beat.rowBeatErr (6/8 fit p90):          ', fmtS(spread(realSummary.allRowBeatP90), ' ms'));
  console.log('2. beat.riseMs (per-singer med):           ', fmtS(spread(psVals('riseMed')), ' ms'));
  console.log('3. person.joinMaxBandW10 (25 scales):      ', fmtS(spread(realSummary.allScaleJoinMaxW10), ' dB'));
  console.log('3. person.joinMaxBandW10 (per-singer max): ', fmtS(spread(psVals('joinMaxW10Max')), ' dB'));
  console.log('3. person.vowelGrid minBetweenDb (5 sgr):  ', fmtS(spread(psVals('vowelMinBetween')), ' dB'));
  console.log('3. person.vowelGrid sepRatio (5 sgr):      ', fmtS(spread(psVals('vowelSepRatio'))));
  console.log('4. alive.timbMoveDb (per-singer med):      ', fmtS(spread(psVals('aliveTimbMed')), ' dB'));
  console.log('4. alive.timbMoveDb (all 40 file meds):    ', fmtS(spread(realSummary.allAliveTimb), ' dB'));
  console.log('4. alive.step15msDb (all 40 file meds):    ', fmtS(spread(realSummary.allAliveStep), ' dB'));
  console.log('4. alive.flutterRatio (per-singer med):    ', fmtS(spread(psVals('aliveFlutRatioMed'))));
  console.log('4. alive.flutterRatio (all 40 file meds):  ', fmtS(spread(realSummary.allAliveFlutRatio)));
  console.log('4. alive.loopCorr (max per long file):     ', fmtS(spread(realSummary.allAliveLoop)));
  console.log('5. seams.jump30ms p99 (25 scales):         ', fmtS(spread(realSummary.allScaleSeamsP99), ' dB'));
  console.log('5. seams.spikeRatio (25 scales):           ', fmtS(spread(realSummary.allScaleSeamsRatio)));
  console.log('5. seams.jump30ms p99 (15 songs):          ', fmtS(spread(realSummary.allSongSeamsP99), ' dB'));
  console.log('5. seams.spikeRatio (15 songs):            ', fmtS(spread(realSummary.allSongSeamsRatio)));

  console.log('\n================ PRESENT SINGER (3 PRESETS) ================');
  for (const e of engResults) {
    const scMaxW10 = Math.max(...e.scaleResults.map(r => r.person.joinMaxBandDb.worstTenth));
    const scSeamP99 = Math.max(...e.scaleResults.map(r => r.seams.jump30msDb.p99));
    const scSeamRat = Math.max(...e.scaleResults.map(r => r.seams.spikeRatio));
    const legWrgMed = median(e.scaleResults.map(r => r.arrival.legatoWrongWayCents.med).filter(Number.isFinite));
    const legWrgP90 = median(e.scaleResults.map(r => r.arrival.legatoWrongWayCents.p90).filter(Number.isFinite));
    const alTimb = median(e.aliveItems.map(a => a.timbMoveDb.med));
    const alStep = median(e.aliveItems.map(a => a.step15msDb.med));
    const alFlut = median(e.aliveItems.map(a => a.flutterRatio.med));
    const alLoop = Math.max(...e.aliveItems.map(a => a.loopCorr.max).filter(Number.isFinite));
    console.log(`\n--- ${e.name} ---`);
    console.log(`  1. arrival (fresh 8):   settleMed=${e.freshArrival.settleMs.med} ms (p90=${e.freshArrival.settleMs.p90}), startOffMed=${e.freshArrival.startOffCents.med} c (p90=${e.freshArrival.startOffCents.p90}), wrongMed=${e.freshArrival.wrongWayCents.med} c`);
    console.log(`  1. arrival (row plan):  settleMed=${e.rowArrivalPlan.settleMs.med} ms (p90=${e.rowArrivalPlan.settleMs.p90}), startOffMed=${e.rowArrivalPlan.startOffCents.med} c (p90=${e.rowArrivalPlan.startOffCents.p90}), wrongMed=${e.rowArrivalPlan.wrongWayCents.med} c`);
    console.log(`  1. arrival (leg scales):wrongMed=${legWrgMed?.toFixed(1)} c, wrongP90=${legWrgP90?.toFixed(1)} c`);
    console.log(`  2. beat (row plan):     offset med=${e.rowBeat.beatOffsetMs.med} ms, p90=${e.rowBeat.beatOffsetMs.p90} ms, max=${e.rowBeat.beatOffsetMs.max} ms`);
    console.log(`  2. beat (rise fresh/row): fresh med=${e.freshBeat.riseMs.med} ms (p90=${e.freshBeat.riseMs.p90}), row med=${e.rowBeat.riseMs.med} ms`);
    console.log(`  3. person (5 scales):   max joinMaxBandW10=${scMaxW10} dB [${e.scaleResults.map(r => r.ph + ':' + r.person.joinMaxBandDb.worstTenth).join(', ')}]`);
    console.log(`  3. person (non-corner): minBetween=${e.ncPerson.nonCorner?.minBetweenDb} dB (${e.ncPerson.nonCorner?.closestPair}), withinMed=${e.ncPerson.nonCorner?.withinPitchDb.med} dB, sepRatio=${e.ncPerson.nonCorner?.sepRatio}`);
    console.log(`  4. alive (5 held):      timbMove=${alTimb.toFixed(2)} dB, step15ms=${alStep.toFixed(2)} dB, flutterRatio=${alFlut.toFixed(2)}, loopMax=${alLoop.toFixed(2)}`);
    console.log(`  5. seams (5 scales):    max p99=${scSeamP99} dB, max spikeRatio=${scSeamRat} [${e.scaleResults.map(r => r.ph + ':' + r.seams.spikeRatio).join(', ')}]`);
    console.log(`  5. seams (row plan/no): plan p99=${e.rowSeams.jump30msDb.p99} dB (rat=${e.rowSeams.spikeRatio}) | noPlan p99=${e.rowSeamsNoPlan.jump30msDb.p99} dB (rat=${e.rowSeamsNoPlan.spikeRatio})`);
  }

  console.log('\n================ SYNTHETIC ALIVE SANITY CHECKS ================');
  console.log(`  looped 0.35 s real vowel: loopCorr.max=${synth.loopRes.loopCorr.max} (timb=${synth.loopRes.timbMoveDb.med}, flutRat=${synth.loopRes.flutterRatio.med})`);
  console.log(`  fluttering synth tone:    step15ms=${synth.flutRes.step15msDb.med} dB, flutterRatio=${synth.flutRes.flutterRatio.med} (timb=${synth.flutRes.timbMoveDb.med})`);

  if (doFreeze) {
    // Freeze thresholds strictly from the real singers' spread (never fitted to any new voice).
    const r2 = v => Math.round(v * 100) / 100;
    const realSettleMax = Math.max(...psVals('arrivalSettleMed'));
    const realRowBeatP90Max = Math.max(...realSummary.allRowBeatP90);
    const realJoinMax = Math.max(...realSummary.allScaleJoinMaxW10);
    const realVowelSepMin = Math.min(...psVals('vowelSepRatio'));
    const realAliveTimbMin = Math.min(...psVals('aliveTimbMed'));
    const realAliveTimbMax = Math.max(...realSummary.allAliveTimb);
    const realAliveStepMax = Math.max(...realSummary.allAliveStep);
    const realAliveFlutMax = Math.max(...realSummary.allAliveFlutRatio);
    const realAliveLoopMax = Math.max(...realSummary.allAliveLoop);
    const realSeamsAllRat = [...realSummary.allScaleSeamsRatio, ...realSummary.allSongSeamsRatio];
    const realSeamsRatMax = Math.max(...realSeamsAllRat);

    const frozen = {
      frozenFrom: 'build/sing/real (VocalSet: female1, female2, female9, male2, male3; 40 unique WAVs)',
      arrival: {
        settleMedMax: r2(realSettleMax * 1.10),
        dropped: [
          'startOffCents: present presets (35..48 c med) overlap real VocalSet singers (26..57 c med)',
          'wrongWayCents: Lead (7.1 c) and Alto (7.5 c) sit inside real VocalSet legato range (3.6..11.8 c); only Soprano fails',
        ],
      },
      beat: {
        beatP90Max: r2(realRowBeatP90Max * 1.10),
        beatMaxMax: r2(realRowBeatP90Max * 1.40),
        dropped: [
          'riseMs: Lead singer, sung (POP preset, 53 ms med) sits inside real singers (55..248 ms med); VocalSet classical swells overlap Alto/Soprano',
        ],
      },
      person: {
        joinMaxBandWorstTenthMax: r2(realJoinMax * 1.05),
        nonCornerSepRatioMin: r2(realVowelSepMin * 0.92),
      },
      alive: {
        timbMoveMedMin: r2(realAliveTimbMin * 0.80),
        timbMoveMedMax: r2(realAliveTimbMax * 1.15),
        step15msMedMax: r2(realAliveStepMax * 1.25),
        flutterRatioMedMax: r2(realAliveFlutMax * 1.20),
        loopCorrMax: r2(Math.min(0.92, realAliveLoopMax + 0.05)),
      },
      seams: {
        spikeRatioMax: r2(realSeamsRatMax * 1.05),
        p99MinForSpike: 2.5,
        dropped: [
          'raw jump30msDb.p99 alone: overlapped expressive real songs (up to 5.51 dB); replaced by spikeRatio = p99/med with 2.5 dB floor',
        ],
      },
    };
    writeFileSync(THRESHOLDS_PATH, JSON.stringify(frozen, null, 2) + '\n');
    console.log(`\nWrote frozen thresholds to ${THRESHOLDS_PATH}`);
  }
}

if (isMainThread) await main();
