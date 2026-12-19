// Real-Audio STFT Harmonic + Aperiodic Residual Feature Extractor
// Extracts genuine 16-band Bark harmonic envelopes (dB), 8-band Bark stochastic residual noise
// envelopes (dB), odd/even harmonic ratios, high-frequency aperiodicity, and amplitude trajectories
// directly from Stellate's real recorded audio ROMs:
//   - ui/samples.wav + ui/samples.json (498 real acoustic instrument & choir recordings)
//   - ui/tables.wav  + ui/tables.json  (200 real VocalSet SUNG VOWEL CUBE cycles: 8 reg x 5 vowels x 5 efforts)
// Zero external dependencies.

import fs from 'node:fs';
import path from 'node:path';

export const DDSP_H_HZ = [
  110, 165, 235, 330, 455, 620, 840, 1130,
  1510, 2000, 2630, 3450, 4500, 5850, 7600, 10000,
];
export const DDSP_N_HZ = [
  220, 460, 880, 1550, 2600, 4200, 6600, 10200,
];

// GM program -> matching real recorded group names in ui/samples.json
export const GM_TO_SAMPLE_GROUPS = [
  { prog: 0, groups: ['GRAND PIANO', 'UPRIGHT PIANO', 'FELT PIANO'], body: 0.30 },
  { prog: 3, groups: ['HONKY TONK'], body: 0.28 },
  { prog: 4, groups: ['TINE EP'], body: 0.22 },
  { prog: 5, groups: ['FM EP'], body: 0.18 },
  { prog: 6, groups: ['HARPSICHORD'], body: 0.25 },
  { prog: 7, groups: ['CLAV'], body: 0.18 },
  { prog: 8, groups: ['CELESTA', 'MUSIC BOX'], body: 0.28 },
  { prog: 11, groups: ['VIBRAPHONE'], body: 0.32 },
  { prog: 13, groups: ['XYLOPHONE', 'DULCIMER'], body: 0.25 },
  { prog: 14, groups: ['TUBULAR BELLS', 'CHURCH BELL'], body: 0.38 },
  { prog: 16, groups: ['DRAWBAR ORGAN'], body: 0.24 },
  { prog: 18, groups: ['ROCK ORGAN'], body: 0.24 },
  { prog: 19, groups: ['CHURCH ORGAN'], body: 0.42 },
  { prog: 20, groups: ['REED ORGAN', 'ACCORDION'], body: 0.26 },
  { prog: 24, groups: ['NYLON GUITAR'], body: 0.34 },
  { prog: 25, groups: ['STEEL GUITAR'], body: 0.32 },
  { prog: 26, groups: ['JAZZ GUITAR'], body: 0.26 },
  { prog: 27, groups: ['CLEAN GUITAR'], body: 0.24 },
  { prog: 28, groups: ['MUTED GUITAR'], body: 0.20 },
  { prog: 30, groups: ['DIST GUITAR'], body: 0.22 },
  { prog: 32, groups: ['UPRIGHT BASS'], body: 0.36 },
  { prog: 33, groups: ['FINGER BASS'], body: 0.24 },
  { prog: 34, groups: ['PICK BASS'], body: 0.22 },
  { prog: 35, groups: ['FRETLESS BASS'], body: 0.28 },
  { prog: 36, groups: ['SLAP BASS'], body: 0.20 },
  { prog: 38, groups: ['SYNTH BASS'], body: 0.14 },
  { prog: 40, groups: ['VIOLIN', 'FIDDLE'], body: 0.38 },
  { prog: 42, groups: ['CELLO'], body: 0.42 },
  { prog: 45, groups: ['PIZZICATO'], body: 0.32 },
  { prog: 46, groups: ['HARP'], body: 0.36 },
  { prog: 47, groups: ['TIMPANI'], body: 0.38 },
  { prog: 48, groups: ['STRINGS', 'SLOW STRINGS'], body: 0.44 },
  { prog: 50, groups: ['SYNTH STRINGS'], body: 0.32 },
  { prog: 52, groups: ['CHOIR AAH'], body: 0.42 },
  { prog: 53, groups: ['VOICE OOH'], body: 0.40 },
  { prog: 54, groups: ['SPACE VOICE'], body: 0.45 },
  { prog: 56, groups: ['TRUMPET'], body: 0.30 },
  { prog: 57, groups: ['TROMBONE'], body: 0.34 },
  { prog: 58, groups: ['TUBA'], body: 0.36 },
  { prog: 59, groups: ['MUTED TRUMPET'], body: 0.24 },
  { prog: 60, groups: ['FRENCH HORN'], body: 0.38 },
  { prog: 61, groups: ['BRASS SECTION'], body: 0.38 },
  { prog: 62, groups: ['SYNTH BRASS'], body: 0.22 },
  { prog: 65, groups: ['ALTO SAX'], body: 0.30 },
  { prog: 66, groups: ['TENOR SAX'], body: 0.32 },
  { prog: 67, groups: ['BARITONE SAX'], body: 0.34 },
  { prog: 68, groups: ['OBOE'], body: 0.28 },
  { prog: 71, groups: ['CLARINET'], body: 0.28 },
  { prog: 73, groups: ['FLUTE'], body: 0.30 },
  { prog: 75, groups: ['PAN FLUTE'], body: 0.32 },
  { prog: 104, groups: ['SITAR'], body: 0.34 },
  { prog: 105, groups: ['BANJO'], body: 0.26 },
  { prog: 106, groups: ['SHAMISEN'], body: 0.26 },
  { prog: 107, groups: ['KOTO'], body: 0.30 },
  { prog: 114, groups: ['STEEL DRUMS'], body: 0.28 },
];

/** Read mono 16-bit PCM WAV data as Int16Array. */
function readPcm16(wavPath) {
  const b = fs.readFileSync(wavPath);
  let pos = 12;
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4);
    const sz = b.readUInt32LE(pos + 4);
    if (id === 'data') {
      const off = pos + 8;
      const n = Math.floor(sz / 2);
      const out = new Int16Array(n);
      for (let i = 0; i < n; ++i) out[i] = b.readInt16LE(off + i * 2);
      return out;
    }
    pos += 8 + sz + (sz & 1);
  }
  throw new Error('No data chunk in ' + wavPath);
}

/** Fast in-place radix-2 Cooley-Tukey FFT (N must be power of 2). */
function fft(re, im) {
  const N = re.length;
  for (let i = 1, j = 0; i < N; ++i) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < N; i += len) {
      let curRe = 1, curIm = 0;
      for (let j = 0; j < half; ++j) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm;
        const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nRe;
      }
    }
  }
}

const FFT_N = 1024;
const HANN = new Float64Array(FFT_N);
for (let i = 0; i < FFT_N; ++i) HANN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FFT_N - 1));
const reBuf = new Float64Array(FFT_N);
const imBuf = new Float64Array(FFT_N);
const magSq = new Float64Array(FFT_N / 2 + 1);
const isHarmBin = new Uint8Array(FFT_N / 2 + 1);

/**
 * Analyze one real audio frame into:
 *   - hBandDb[16]: true harmonic spectral envelope in dB relative to frame peak (-56..0)
 *   - nBandDb[8]:  true aperiodic residual noise envelope in dB relative to frame peak (-64..-4)
 *   - rms:         frame RMS
 *   - oddEven:     0..1 ratio of even harmonic energy to total harmonic energy
 *   - aperiodicity: 0..0.85 ratio of high-frequency residual to total high-frequency power
 */
export function analyzeFrame(pcm, start, end, sr, f0) {
  reBuf.fill(0); imBuf.fill(0);
  let sumSq = 0, cnt = 0;
  for (let i = 0; i < FFT_N; ++i) {
    const idx = start + i;
    const s = idx >= 0 && idx < end ? pcm[idx] / 32768 : 0;
    sumSq += s * s; cnt++;
    reBuf[i] = s * HANN[i];
  }
  const rms = Math.sqrt(sumSq / Math.max(1, cnt));
  fft(reBuf, imBuf);

  const half = FFT_N / 2;
  const binHz = sr / FFT_N;
  for (let b = 0; b <= half; ++b) {
    magSq[b] = reBuf[b] * reBuf[b] + imBuf[b] * imBuf[b];
  }

  // Locate coherent harmonic peaks k * f0 and separate harmonic vs aperiodic residual bins
  isHarmBin.fill(0);
  const harmHz = [];
  const harmPow = [];
  let oddPow = 0, evenPow = 0, totHarmPow = 0;
  const maxK = Math.min(48, Math.floor((sr * 0.44) / Math.max(30, f0)));
  for (let k = 1; k <= maxK; ++k) {
    const fk = k * f0;
    const center = Math.round(fk / binHz);
    if (center < 1 || center >= half) continue;
    // Search ±2 bins around expected harmonic for peak (handles slight stretch tuning / vibrato)
    let pkBin = center, pkVal = magSq[center];
    for (let d = -2; d <= 2; ++d) {
      const b = center + d;
      if (b >= 1 && b < half && magSq[b] > pkVal) { pkVal = magSq[b]; pkBin = b; }
    }
    // Sum harmonic mainlobe (pkBin ± 1) and mark bins as harmonic
    let hp = 0;
    for (let d = -1; d <= 1; ++d) {
      const b = pkBin + d;
      if (b >= 1 && b < half) { hp += magSq[b]; isHarmBin[b] = 1; }
    }
    harmHz.push(fk);
    harmPow.push(hp);
    totHarmPow += hp;
    if (k & 1) oddPow += hp; else evenPow += hp;
  }

  // Project harmonic magnitudes onto 16 Bark bands via Gaussian log-Hz kernel
  const hBandLin = new Float64Array(DDSP_H_HZ.length);
  const hBandW = new Float64Array(DDSP_H_HZ.length);
  for (let bi = 0; bi < DDSP_H_HZ.length; ++bi) {
    const logFc = Math.log2(DDSP_H_HZ[bi]);
    for (let hi = 0; hi < harmHz.length; ++hi) {
      const d = (Math.log2(harmHz[hi]) - logFc) / 0.38;
      if (Math.abs(d) > 3.2) continue;
      const w = Math.exp(-0.5 * d * d);
      hBandLin[bi] += Math.sqrt(Math.max(0, harmPow[hi])) * w;
      hBandW[bi] += w;
    }
    // Fallback for bands below f0 or with sparse harmonic coverage
    if (hBandW[bi] > 0.05) {
      hBandLin[bi] /= hBandW[bi];
    } else {
      hBandLin[bi] = -1; // mark for smooth extrapolation below f0
    }
  }
  // Smoothly extrapolate any sub-f0 bands from the lowest measured harmonic band (gentle -1.5 dB/band rolloff)
  let firstValid = hBandLin.findIndex(v => v >= 0);
  if (firstValid < 0) firstValid = 0;
  for (let bi = firstValid - 1; bi >= 0; --bi) {
    hBandLin[bi] = Math.max(1e-6, hBandLin[bi + 1] * 0.84);
  }
  for (let bi = firstValid + 1; bi < DDSP_H_HZ.length; ++bi) {
    if (hBandLin[bi] < 0) hBandLin[bi] = Math.max(1e-6, hBandLin[bi - 1] * 0.65);
  }
  let maxH = 1e-8;
  for (let bi = 0; bi < DDSP_H_HZ.length; ++bi) if (hBandLin[bi] > maxH) maxH = hBandLin[bi];
  const hBandDb = new Float64Array(DDSP_H_HZ.length);
  for (let bi = 0; bi < DDSP_H_HZ.length; ++bi) {
    const db = 20 * Math.log10(Math.max(1e-4, hBandLin[bi] / maxH));
    hBandDb[bi] = Math.max(-56, Math.min(0, db));
  }

  // Measure true aperiodic residual across 8 Bark noise bands (non-harmonic bins only)
  const nBandDb = new Float64Array(DDSP_N_HZ.length);
  let hfResid = 0, hfTotal = 0;
  const normRef = Math.max(1e-8, totHarmPow);
  for (let bi = 0; bi < DDSP_N_HZ.length; ++bi) {
    const fc = DDSP_N_HZ[bi];
    const loB = Math.max(1, Math.floor((fc * 0.72) / binHz));
    const hiB = Math.min(half - 1, Math.ceil((fc * 1.38) / binHz));
    let rp = 0, rCnt = 0, tp = 0;
    for (let b = loB; b <= hiB; ++b) {
      tp += magSq[b];
      if (!isHarmBin[b]) { rp += magSq[b]; rCnt++; }
    }
    // Scale residual power to full band width (compensating for masked harmonic bins)
    const bandBins = Math.max(1, hiB - loB + 1);
    const estResidPow = rCnt > 0 ? rp * (bandBins / rCnt) : tp * 0.02;
    const ratio = estResidPow / normRef;
    const db = 10 * Math.log10(Math.max(1e-7, ratio));
    nBandDb[bi] = Math.max(-64, Math.min(-6, db));
    if (fc >= 1500) { hfResid += estResidPow; hfTotal += tp; }
  }

  const oddEven = totHarmPow > 1e-10 ? Math.max(0.08, Math.min(0.92, evenPow / totHarmPow)) : 0.5;
  const aperiodicity = hfTotal > 1e-10 ? Math.max(0.05, Math.min(0.82, Math.sqrt(hfResid / hfTotal))) : 0.14;
  return { hBandDb, nBandDb, rms, oddEven, aperiodicity };
}

const MULAW_I16 = Int16Array.from({ length: 256 }, (_, c) => {
  const u = ~c & 255;
  const e = (u >> 4) & 7;
  const v = ((((u & 15) << 3) + 0x84) << e) - 0x84;
  return u & 128 ? -v : v;
});

const FAMILY_BODY = [
  0.28, // 0: Piano
  0.30, // 1: Chromatic Percussion
  0.28, // 2: Organ
  0.28, // 3: Guitar
  0.24, // 4: Bass
  0.40, // 5: Strings
  0.42, // 6: Ensemble
  0.34, // 7: Brass
  0.32, // 8: Reed
  0.30, // 9: Pipe
  0.14, // 10: Synth Lead
  0.36, // 11: Synth Pad
  0.30, // 12: Synth Effects
  0.32, // 13: Ethnic
  0.26, // 14: Percussive
  0.22, // 15: Sound Effects
];

function extractZoneFrames(pcm, startOff, endOff, sr, f0, maxFrames = 32) {
  const hop = Math.max(160, Math.round(sr / 100)); // 100 Hz
  const nFrames = Math.min(maxFrames, Math.max(10, Math.floor((endOff - startOff - FFT_N) / hop)));
  if (nFrames < 6) return null;
  const frames = [];
  let peakRms = 1e-6;
  for (let t = 0; t < nFrames; ++t) {
    const fr = analyzeFrame(pcm, startOff + t * hop, endOff, sr, f0);
    if (fr.rms > peakRms) peakRms = fr.rms;
    frames.push(fr);
  }
  if (peakRms < 1e-4) return null;
  for (const fr of frames) fr.amp = Math.max(0.05, Math.min(1.2, fr.rms / peakRms));
  return frames;
}

/**
 * Extract real 100 Hz trajectories for ALL 128 GM programs (0..127) from:
 *   1. ui/samples.wav (16-bit PCM studio zones where mapped)
 *   2. ui/cards/gm.bin + ui/cards/gm.json (complete 128-program FluidR3_GM mu-law ROM card)
 * Returns array of { prog, fam, midi, body, frames: [...] }.
 */
export function extractGmRealTrajectories(rootDir) {
  const samplesJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'ui/samples.json'), 'utf8'));
  const pcm = readPcm16(path.join(rootDir, 'ui/samples.wav'));
  const byGroup = new Map();
  for (const s of samplesJson) {
    if (!byGroup.has(s.group)) byGroup.set(s.group, []);
    byGroup.get(s.group).push(s);
  }

  const out = [];
  const coveredProgs = new Set();

  // 1. High-resolution 16-bit PCM studio zones from ui/samples.wav (56 GM programs)
  for (const entry of GM_TO_SAMPLE_GROUPS) {
    let zones = [];
    for (const g of entry.groups) {
      if (byGroup.has(g)) { zones = byGroup.get(g); break; }
    }
    if (!zones.length) continue;
    const pick = zones.length <= 2 ? zones : [zones[0], zones[Math.floor(zones.length * 0.65)]];
    for (const z of pick) {
      const sr = z.rate || 32000;
      const f0 = 440 * Math.pow(2, ((z.root ?? 60) - 69) / 12);
      const startOff = z.offset;
      const endOff = Math.min(pcm.length, z.offset + z.len);
      const frames = extractZoneFrames(pcm, startOff, endOff, sr, f0, 32);
      if (!frames) continue;
      coveredProgs.add(entry.prog);
      out.push({
        prog: entry.prog,
        fam: Math.floor(entry.prog / 8),
        midi: z.root ?? 60,
        body: entry.body,
        group: z.group,
        frames,
      });
    }
  }

  // 2. Complete 128-program coverage from ui/cards/gm.json + ui/cards/gm.bin (mu-law FluidR3_GM)
  const gmJsonPath = path.join(rootDir, 'ui/cards/gm.json');
  const gmBinPath = path.join(rootDir, 'ui/cards/gm.bin');
  if (fs.existsSync(gmJsonPath) && fs.existsSync(gmBinPath)) {
    const gmMeta = JSON.parse(fs.readFileSync(gmJsonPath, 'utf8'));
    const gmBytes = fs.readFileSync(gmBinPath);
    const gmByGroup = new Map();
    for (const z of gmMeta.samples || []) {
      if (!gmByGroup.has(z.group)) gmByGroup.set(z.group, []);
      gmByGroup.get(z.group).push(z);
    }
    for (const pInfo of gmMeta.programs || []) {
      const prog = pInfo.p | 0;
      if (prog < 0 || prog > 127 || coveredProgs.has(prog)) continue;
      const zones = gmByGroup.get(pInfo.group) || [];
      if (!zones.length) continue;
      const pick = zones.length <= 2 ? zones : [zones[0], zones[Math.floor(zones.length * 0.6)]];
      const fam = Math.floor(prog / 8);
      const body = FAMILY_BODY[fam] ?? 0.28;
      for (const z of pick) {
        const len = Math.min(z.len | 0, gmBytes.length - (z.offset | 0));
        if (len < FFT_N + 320) continue;
        const zPcm = new Int16Array(len);
        const base = z.offset | 0;
        for (let i = 0; i < len; ++i) zPcm[i] = MULAW_I16[gmBytes[base + i]];
        const sr = z.rate || gmMeta.rate || 32000;
        const root = z.root ?? 60;
        const f0 = 440 * Math.pow(2, (root - 69) / 12);
        const frames = extractZoneFrames(zPcm, 0, len, sr, f0, 32);
        if (!frames) continue;
        coveredProgs.add(prog);
        out.push({
          prog,
          fam,
          midi: root,
          body,
          group: pInfo.group,
          frames,
        });
      }
    }
  }
  return out;
}

/**
 * Extract real VocalSet harmonic envelopes from SUNG VOWEL CUBE (200 frames in ui/tables.wav)
 * plus real breath residual envelopes from CHOIR AAH / VOICE OOH in ui/samples.wav.
 */
export function extractVocalSetRealData(rootDir) {
  const tablesJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'ui/tables.json'), 'utf8'));
  const tPcm = readPcm16(path.join(rootDir, 'ui/tables.wav'));
  const sung = tablesJson.find(x => x.name === 'SUNG VOWEL CUBE');
  if (!sung) throw new Error('SUNG VOWEL CUBE not found in ui/tables.json');

  // Exact SUNG VOWEL CUBE axes from Speech.cpp & Phonemes.cpp:
  //   X = SUNG_NOTES[8] = { 40, 46, 53, 59, 65, 71, 78, 84 } (E2..C6)
  //   Y = VOWEL_ARC[5]  = { "IY", "EH", "AA", "AO", "UW" }
  //   Z = 5 vocal efforts (pp..ff)
  const REG_MIDI = [40, 46, 53, 59, 65, 71, 78, 84];
  const VOWEL_FORMANTS = [
    [280, 2250, 2890], // 0: IY (EE)
    [550, 1770, 2490], // 1: EH
    [730, 1100, 2500], // 2: AA (AH)
    [570, 840, 2410],  // 3: AO (AW/OH)
    [310, 870, 2250],  // 4: UW (OO)
  ];

  const pts = sung.pts || 1024;
  const baseSample = sung.offset * 256;
  const vowelSpectra = [];

  for (let reg = 0; reg < 8; ++reg) {
    const midi = REG_MIDI[reg];
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    for (let vow = 0; vow < 5; ++vow) {
      for (let eff = 0; eff < 5; ++eff) {
        const frameIdx = reg + 8 * (vow + 5 * eff);
        const off = baseSample + frameIdx * pts;
        reBuf.fill(0); imBuf.fill(0);
        for (let i = 0; i < pts; ++i) reBuf[i] = (tPcm[off + i] || 0) / 32768;
        fft(reBuf, imBuf);
        const hBandLin = new Float64Array(DDSP_H_HZ.length);
        const hBandW = new Float64Array(DDSP_H_HZ.length);
        for (let bi = 0; bi < DDSP_H_HZ.length; ++bi) {
          const logFc = Math.log2(DDSP_H_HZ[bi]);
          for (let k = 1; k <= 64; ++k) {
            const fk = k * f0;
            if (fk > 14000) break;
            const d = (Math.log2(fk) - logFc) / 0.36;
            if (Math.abs(d) > 3.2) continue;
            const w = Math.exp(-0.5 * d * d);
            const mag = Math.hypot(reBuf[k], imBuf[k]);
            hBandLin[bi] += mag * w;
            hBandW[bi] += w;
          }
          hBandLin[bi] = hBandW[bi] > 0.05 ? hBandLin[bi] / hBandW[bi] : -1;
        }
        let fv = hBandLin.findIndex(v => v >= 0);
        if (fv < 0) fv = 0;
        for (let bi = fv - 1; bi >= 0; --bi) hBandLin[bi] = Math.max(1e-6, hBandLin[bi + 1] * 0.86);
        for (let bi = fv + 1; bi < DDSP_H_HZ.length; ++bi) if (hBandLin[bi] < 0) hBandLin[bi] = Math.max(1e-6, hBandLin[bi - 1] * 0.65);

        let maxH = 1e-8;
        for (let bi = 0; bi < DDSP_H_HZ.length; ++bi) if (hBandLin[bi] > maxH) maxH = hBandLin[bi];
        const hBandDb = new Float64Array(DDSP_H_HZ.length);
        for (let bi = 0; bi < DDSP_H_HZ.length; ++bi) {
          hBandDb[bi] = Math.max(-56, Math.min(0, 20 * Math.log10(Math.max(1e-4, hBandLin[bi] / maxH))));
        }
        vowelSpectra.push({
          reg, vow, eff: eff / 4, midi, f: VOWEL_FORMANTS[vow], hBandDb,
        });
      }
    }
  }

  // Extract real vocal breath/aspiration residual profiles from CHOIR AAH & VOICE OOH in ui/samples.wav
  const samplesJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'ui/samples.json'), 'utf8'));
  const sPcm = readPcm16(path.join(rootDir, 'ui/samples.wav'));
  const choirNoise = new Float64Array(DDSP_N_HZ.length);
  let choirCnt = 0;
  for (const s of samplesJson) {
    if (s.group !== 'CHOIR AAH' && s.group !== 'VOICE OOH') continue;
    const sr = s.rate || 32000;
    const f0 = 440 * Math.pow(2, ((s.root ?? 60) - 69) / 12);
    const fr = analyzeFrame(sPcm, s.offset + Math.round(sr * 0.2), Math.min(sPcm.length, s.offset + s.len), sr, f0);
    for (let b = 0; b < DDSP_N_HZ.length; ++b) choirNoise[b] += fr.nBandDb[b];
    choirCnt++;
  }
  if (choirCnt > 0) for (let b = 0; b < DDSP_N_HZ.length; ++b) choirNoise[b] /= choirCnt;
  else choirNoise.set([-46, -42, -38, -34, -30, -32, -38, -46]);

  return { vowelSpectra, choirNoise };
}
