// Runner for the singing decision tests:
//   node tools/sing/tests/run.mjs FILE.wav [--plan plan.json] [--json]
import { fileURLToPath } from 'node:url';
import { loadAudio, loadPlan, loadThresholds, cleanTrack, fineRms } from './common.mjs';
import { testArrival } from './arrival.mjs';
import { testBeat } from './beat.mjs';
import { testPerson } from './person.mjs';
import { testAlive } from './alive.mjs';
import { testSeams } from './seams.mjs';
import { testStops } from './stops.mjs';

export function runAll(audio, { plan = null, thresholds = null } = {}) {
  const fr = cleanTrack(audio.x, audio.sr);
  const env = fineRms(audio.x, audio.sr);
  const thr = thresholds ?? loadThresholds();
  const ctx = { fr, env, plan, thresholds: thr };
  const tests = [
    testArrival(audio, ctx),
    testBeat(audio, ctx),
    testPerson(audio, ctx),
    testAlive(audio, ctx),
    testSeams(audio, ctx),
    testStops(audio, ctx),
  ];
  const decided = tests.filter(t => t.pass !== null);
  const pass = decided.length > 0 && decided.every(t => t.pass);
  return { pass, tests };
}

function fmtSpread(s, unit = '') {
  if (!s || !s.n) return 'n=0';
  return `n=${s.n} ${s.min}..${s.max}${unit} (p10=${s.p10} med=${s.med} p90=${s.p90})`;
}

function printReport(wavPath, out) {
  console.log(`=== ${wavPath} : ${out.pass ? 'PASS' : 'FAIL'} ===`);
  for (const t of out.tests) {
    const tag = t.pass === true ? 'PASS' : t.pass === false ? 'FAIL' : 'SKIP';
    console.log(`[${tag}] ${t.name}${t.reasons?.length ? ' — ' + t.reasons.join('; ') : ''}`);
    if (t.name === 'arrival') {
      console.log(`       settleMs:      ${fmtSpread(t.settleMs, ' ms')}`);
      console.log(`       startOffCents: ${fmtSpread(t.startOffCents, ' c')} (diagnostic)`);
      console.log(`       wrongWayCents: ${fmtSpread(t.wrongWayCents, ' c')} (diagnostic; legato ${fmtSpread(t.legatoWrongWayCents, ' c')})`);
    } else if (t.name === 'beat') {
      console.log(`       beatOffsetMs:  ${fmtSpread(t.beatOffsetMs, ' ms')}`);
      console.log(`       riseMs:        ${fmtSpread(t.riseMs, ' ms')} (diagnostic)`);
    } else if (t.name === 'person') {
      console.log(`       joinMaxBandDb: ${fmtSpread(t.joinMaxBandDb, ' dB')} (worst10th=${t.joinMaxBandDb.worstTenth} dB)`);
      console.log(`       joinNoTiltDb:  ${fmtSpread(t.joinNoTiltDb, ' dB')} (worst10th=${t.joinNoTiltDb.worstTenth} dB)`);
      if (t.nonCorner) {
        console.log(`       nonCorner:     minBetween=${t.nonCorner.minBetweenDb} dB (${t.nonCorner.closestPair}), withinPitch med=${t.nonCorner.withinPitchDb.med} dB, sepRatio=${t.nonCorner.sepRatio}`);
      }
    } else if (t.name === 'alive') {
      console.log(`       timbMoveDb:    ${fmtSpread(t.timbMoveDb, ' dB')}`);
      console.log(`       step15msDb:    ${fmtSpread(t.step15msDb, ' dB')}`);
      console.log(`       flutterRatio:  ${fmtSpread(t.flutterRatio)}`);
      console.log(`       loopCorr:      ${fmtSpread(t.loopCorr)}`);
    } else if (t.name === 'seams') {
      console.log(`       jump30msDb:    ${fmtSpread(t.jump30msDb, ' dB')} (p99=${t.jump30msDb.p99} dB)`);
      console.log(`       spikeRatio:    ${t.spikeRatio} (p99/med)`);
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const wav = argv.find(a => !a.startsWith('--'));
  const pi = argv.indexOf('--plan');
  const planPath = pi >= 0 ? argv[pi + 1] : null;
  const asJson = argv.includes('--json');
  if (!wav) {
    console.error('usage: node tools/sing/tests/run.mjs FILE.wav [--plan plan.json] [--json]');
    process.exit(2);
  }
  const out = runAll(loadAudio(wav), { plan: loadPlan(planPath) });
  if (asJson) console.log(JSON.stringify(out, null, 2));
  else printReport(wav, out);
  process.exit(out.pass ? 0 : 1);
}
