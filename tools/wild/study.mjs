// WILD measured against what was studied (docs/WILD.md): tuning and level of every model over the keys, SHOUT's EFFORT and
// ROUGH against 19 singers' own belting and fry (docs/VOICE-MEASURED.md's measures, tools/voice_measure.mjs).
//   node tools/wild/study.mjs shout|tune      (needs build/s88wild)
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { measure, readWav, track, median } from '../voice_measure.mjs';
const dir = mkdtempSync(join(tmpdir(), 's88wild-')), f = join(dir, 'a.wav');
export const play = (model, set) => {
  const say = execFileSync('build/s88wild', ['play', model, f, ...Object.entries(set).map(([k, v]) => k + '=' + v)]).toString();
  const w = readWav(readFileSync(f));
  return { x: w.data, sr: w.sr, rms: +/rms ([\d.]+)/.exec(say)[1], peak: +/peak ([\d.]+)/.exec(say)[1] };
};
const pick = (o, ks) => ks.map(k => { let v = o; for (const p of k.split('.')) v = v?.[p]; return typeof v === 'number' ? v.toFixed(2) : '-'; });
const hzOf = n => 440 * 2 ** ((n - 69) / 12);
if (process.argv[2] === 'shout') {
  const first = measure(play('SHOUT', { note: 57, cons: 0, secs: 1.6, hold: 1.5, pos: 60 }).x, 48000, {});
  if (process.argv[3] === 'keys') { console.log(JSON.stringify(first, (k, v) => Array.isArray(v) && v.length > 12 ? '[..]' : v, 1)); process.exit(0); }
  const row = (name, set) => {
    const p = play('SHOUT', { cons: 0, secs: 1.6, hold: 1.5, vel: 1, ...set }), m = measure(p.x, p.sr, {}), flat = { ...m.summary.steady, f0: m.summary.f0 };
    console.log(name.padEnd(26), pick(flat, ['h1h2', 'alphaDb', 'tiltDbOct', 'centroidHz', 'singersFormantDb', 'hnrDb', 'jitterLocalPct', 'shimmerDb', 'f0']).map(s => s.padStart(9)).join(''), String(p.rms).padStart(8), String(p.peak).padStart(8));
  };
  console.log(''.padEnd(26), ['h1h2', 'alpha', 'tilt', 'centroid', 'singF', 'hnr', 'jitter', 'shimmer', 'f0', 'rms', 'peak'].map(s => s.padStart(9)).join(''));
  for (const [who, posY, note] of [['man', 54, 55], ['woman', 76, 64]]) {
    for (const e of [0, 32, 50, 64, 80, 96, 112, 127]) row(`${who} EFFORT ${e}`, { posY, note, pos: e, posZ: 0 });
    for (const r of [0, 16, 32, 48, 64, 80, 96, 127]) row(`${who} ROUGH ${r}`, { posY, note, pos: 100, posZ: r });
  }
}
if (process.argv[2] === 'tune') {
  const M = { SHOUT: { cons: 0, posZ: 0 }, ANSWER: { cons: 0, posZ: 0 }, SYRINX: { cons: 0, pos: 110, posZ: 0, dens: 60, snap: 20, damp: 20 }, GEARS: { dens: 40, posZ: 0, snap: 0, cons: 0, pos: 60 }, PRESS: { dens: 0, damp: 90, posZ: 0, breath: 0 }, STEAM: { dens: 0, pos: 0, posZ: 127, breath: 0 }, BRAKE: { posY: 0, posZ: 0, dens: 60, cons: 0, pos: 110 }, SWARM: { dens: 0, posZ: 20, cons: 0, pos: 10 }, ICE: { posY: 20, posZ: 0, damp: 100, breath: 0 }, WHISTLER: { posY: 0, posZ: 0, damp: 100, breath: 0 }, SCRAPE: { dens: 50, posZ: 0, damp: 80, posY: 0 }, BODY: { posY: 0, posZ: 64, cons: 100, damp: 100 } };
  for (const [m, set] of Object.entries(M)) {
    let s = m.padEnd(10);
    for (const note of [36, 48, 60, 72, 84, 96]) {
      const p = play(m, { note, secs: 1.6, hold: 1.55, vel: 0.8, ...set });
      const from = Math.floor(0.7 * p.sr), n = 32768, hz = hzOf(note);
      // the strongest line within a semitone and a half of the key, by a fine scan
      let best = 0, at = 0;
      for (let c = -150; c <= 150; c += 2) { const w = 2 * Math.PI * hz * 2 ** (c / 1200) / p.sr; let a = 0, b = 0; for (let i = 0; i < n; ++i) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), v = (p.x[from + i] || 0) * h; a += v * Math.cos(w * i); b += v * Math.sin(w * i); } const e = Math.hypot(a, b); if (e > best) { best = e; at = c; } }
      s += `${String(at).padStart(5)}c ${p.rms.toFixed(2)}`;
    }
    console.log(s);
  }
}
