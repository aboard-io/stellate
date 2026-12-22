// MODEL GRAND against the recorded WARM GRAND (WARM GRAND in ui/samples.wav, four dynamics, about 1.75 s a note), partial
// by partial: what the first second can compare (docs/PIANO.md 9). Not a test: a measure.
//
//   node tools/piano_compare.mjs [--keys 24,36,48] [--layers 2,3,4] [--partials 12] [--preset "Grand piano, model"] [--json OUT]
//
// The recordings' four layers are four separate strikes at unknown velocities, and their level is the recording's,
// not the engine's. So each layer is matched to the velocity that puts the model as far under its own velocity 127
// as the layer is under WARM GRAND's v4 (peak dBFS), v4 taken as 127. Then, for each partial, both are read the same
// way (tools/piano_measure.mjs analyse, the first 1.75 s): the level in dB re the strongest partial, the early decay
// (peak to 0.3 s) and the mid (0.3 to 1 s). A difference is model less recording.
import { writeFileSync } from 'node:fs';
import { analyse, fft, libraryZone, onsetAndAttack, renderNote } from './piano_measure.mjs';

// octave bands 63 Hz to 8 kHz over the first `seconds` from the onset (Hann), dB re their total: the spectrum's
// envelope, which does not hang on where one partial falls against a node or a board mode
const OCT = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
function octaves(x, rate, seconds = 0.5) {
  const { onset } = onsetAndAttack(x, rate), n = Math.min(x.length - onset, Math.round(seconds * rate));
  let m = 1; while (m < n) m <<= 1;
  const re = new Float64Array(m), im = new Float64Array(m);
  for (let i = 0; i < n; ++i) re[i] = x[onset + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));
  fft(re, im);
  const e = OCT.map(() => 0), df = rate / m;
  for (let k = 1; k < m / 2; ++k) { const f = k * df, j = OCT.findIndex(c => f >= c / Math.SQRT2 && f < c * Math.SQRT2); if (j >= 0) e[j] += re[k] * re[k] + im[k] * im[k]; }
  const tot = e.reduce((a, b) => a + b, 0);
  return e.map(v => 10 * Math.log10(Math.max(v, 1e-30) / tot));
}

const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
const KEYS = opt.keys ? String(opt.keys).split(',').map(Number) : [24, 36, 48, 58, 70, 84, 93, 105];
const LAYERS = opt.layers ? String(opt.layers).split(',').map(Number) : [2, 3, 4];
const NP = +(opt.partials ?? 12), PRESET = opt.preset ?? 'Grand piano, model', SECONDS = 1.75;
const f = (v, d = 1) => v == null || !Number.isFinite(v) ? '-' : (v > 0 ? '+' : '') + v.toFixed(d);

const cache = new Map();
async function model(key, vel) {
  const k = key + ':' + vel;
  if (!cache.has(k)) { const { x, rate } = await renderNote(PRESET, key, vel, SECONDS); cache.set(k, { ...analyse(x, rate, { key }), oct: octaves(x, rate) }); }
  return cache.get(k);
}
// the velocity whose peak sits `drop` dB under velocity 127's (bisection on the velocity; level rises with it)
async function velocityFor(key, drop) {
  if (drop <= 0.5) return 127;
  const top = (await model(key, 127)).peakDbfs;
  let lo = 1, hi = 127;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (top - (await model(key, mid)).peakDbfs > drop) lo = mid; else hi = mid; }
  return hi;
}

const out = { preset: PRESET, keys: {} }, summary = [];
for (const key of KEYS) {
  const rec = {};
  for (const layer of [...new Set([4, ...LAYERS])]) { const z = libraryZone('WARM GRAND', key, layer); rec[layer] = { ...analyse(z.x, z.rate, { f0: z.f0, key, to: SECONDS }), oct: octaves(z.x, z.rate) }; }
  out.keys[key] = [];
  for (const layer of LAYERS) {
    const r = rec[layer], drop = rec[4].peakDbfs - r.peakDbfs, vel = await velocityFor(key, drop), m = await model(key, vel);
    const rows = [];
    for (let n = 1; n <= NP; ++n) {
      const a = r.partials.find(p => p.n === n), b = m.partials.find(p => p.n === n);
      rows.push({ n, rec: a?.levelDb ?? null, model: b?.levelDb ?? null, diff: a && b ? +(b.levelDb - a.levelDb).toFixed(1) : null,
        recEarly: a?.early ?? null, modelEarly: b?.early ?? null, recMid: a?.mid ?? null, modelMid: b?.mid ?? null });
    }
    const diffs = rows.filter(q => q.diff != null && q.rec > -40).map(q => q.diff);
    const rmsDiff = diffs.length ? Math.sqrt(diffs.reduce((s, d) => s + d * d, 0) / diffs.length) : null;
    const meanDiff = diffs.length ? diffs.reduce((s, d) => s + d, 0) / diffs.length : null;
    const octDiff = OCT.map((c, i) => +(m.oct[i] - r.oct[i]).toFixed(1));
    const entry = { layer, vel, drop: +drop.toFixed(1), octaves: { hz: OCT, rec: r.oct.map(v => +v.toFixed(1)), model: m.oct.map(v => +v.toFixed(1)), diff: octDiff }, rec: { centroid: r.centroidHz, attackMs: r.attackMs, knock: r.knock?.knockDb, bands: r.bandsDb },
      model: { centroid: m.centroidHz, attackMs: m.attackMs, knock: m.knock?.knockDb, bands: m.bandsDb }, rmsDiff, meanDiff, partials: rows };
    out.keys[key].push(entry);
    console.log(`\nkey ${key} WARM GRAND v${layer} (${drop.toFixed(1)} dB under v4) against velocity ${vel}: centroid ${r.centroidHz.toFixed(0)} / ${m.centroidHz.toFixed(0)} Hz, attack ${f(r.attackMs)} / ${f(m.attackMs)} ms, knock ${f(r.knock?.knockDb)} / ${f(m.knock?.knockDb)} dB`);
    console.log('   n   rec dB  model dB   diff   rec early  model early   rec mid  model mid');
    for (const q of rows) console.log(`${String(q.n).padStart(4)} ${f(q.rec).padStart(8)} ${f(q.model).padStart(9)} ${f(q.diff).padStart(6)} ${f(q.recEarly).padStart(11)} ${f(q.modelEarly).padStart(12)} ${f(q.recMid).padStart(9)} ${f(q.modelMid).padStart(10)}`);
    console.log('   octave bands (Hz) ' + OCT.map(c => String(c).padStart(6)).join(''));
    console.log('   recording, dB     ' + r.oct.map(v => f(v).padStart(6)).join(''));
    console.log('   model, dB         ' + m.oct.map(v => f(v).padStart(6)).join(''));
    console.log('   model less rec.   ' + octDiff.map(v => f(v).padStart(6)).join(''));
    console.log(`   rms of the differences (partials over -40 dB in the recording): ${f(rmsDiff)} dB, mean ${f(meanDiff)} dB`);
    summary.push(`${String(key).padStart(3)} v${layer} vel ${String(vel).padStart(3)}: partials rms ${f(rmsDiff).padStart(5)} dB; octaves 63..8k model less rec. ${octDiff.map(v => f(v, 0).padStart(4)).join('')}; centroid ${r.centroidHz.toFixed(0)} / ${m.centroidHz.toFixed(0)}`);
  }
}
console.log('\n' + summary.join('\n'));
if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(out, null, 1));
