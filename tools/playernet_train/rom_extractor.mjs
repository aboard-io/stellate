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

// Use the actual loop for short cycles (some GM synth zones are under 100 samples).
/** @typedef {{ group: string; root: number; rate: number; offset: number; len: number; loop?: readonly [number, number] | number[] }} RomZone */
/** @param {string} source @param {number} prog @param {RomZone} z @param {Int16Array} pcm @param {boolean} test */
function trajectory(source, prog, z, pcm, test) {
  const len = Math.max(z.len, 32 * z.rate / 100 + FFT_N);
  if (z.loop && z.len < len) {
    const [a = 0, b = 0] = z.loop;
    if (!(0 <= a && a < b && b <= z.len)) throw Error(z.group);
    const looped = new Int16Array(len);
    for (let i = 0; i < len; i++) looped[i] = pcm[i < b ? i : a + (i - a) % (b - a)] ?? 0;
    pcm = looped;
  }
  const fam = prog >> 3;
  const f0 = 440 * 2 ** ((z.root - 69) / 12);
  const frames = extractZoneFrames(pcm, 0, pcm.length, z.rate, f0);
  if (!frames) throw Error('Silent zone: ' + z.group);
  return { source, prog, fam, midi: z.root, body: FAMILY_BODY[fam] ?? 0, frames, test };
}

/** @param {string} rootDir @param {{ gm: { testOffsets: readonly number[]; effectTestSemitones: readonly number[] }; pcm: { groups: Record<number, string> } }} sources */
export function extractGmRealTrajectories(rootDir, sources) {
  /** @param {string} file */
  const ui = file => path.join(rootDir, 'ui', file);
  /** @param {string} file */
  const json = file => JSON.parse(fs.readFileSync(ui(file), 'utf8'));
  const gm = json('cards/gm.json'), bytes = fs.readFileSync(ui('cards/gm.bin'));
  const samples = json('samples.json'), pcm = readPcm16(ui('samples.wav'));
  const out = [];
  for (const {p, group} of gm.programs) {
    const held = new Set();
    for (const z of gm.samples.filter((/** @type {RomZone} */ z) => z.group === group)) {
      const test = sources.gm.testOffsets.includes(z.offset);
      if (test) held.add(z.root);
      const raw = bytes.subarray(z.offset, z.offset + z.len);
      const decoded = Int16Array.from(raw, b => MULAW_I16[b] ?? 0);
      out.push(trajectory('gm', p, z, decoded, test));
      // The effects have a single take. Reserve shifted copies for evaluation.
      if (!test && p >= 120) {
        for (const shift of sources.gm.effectTestSemitones) {
          if (gm.samples.some((/** @type {RomZone} */ other) => other.group === group && other.root === z.root+shift)) continue;
          const ratio = 2 ** (shift/12);
          const pitched = Int16Array.from({length:Math.floor((z.len-1)/ratio)}, (_,i) => {
            const j = Math.floor(i*ratio);
            return (decoded[j] ?? 0)+(i*ratio-j)*((decoded[j+1] ?? 0)-(decoded[j] ?? 0));
          });
          const shifted = trajectory('gm', p, {...z, root:z.root+shift, len:pitched.length,
            loop:z.loop?.map((/** @type {number} */ x) => Math.min(pitched.length, Math.floor(x/ratio)))}, pitched, true);
          out.push(shifted);
        }
      }
    }
    for (const z of samples.filter((/** @type {RomZone} */ z) => z.group === sources.pcm.groups[p])) {
      if (!held.has(z.root))
        out.push(trajectory('pcm', p, z, pcm.subarray(z.offset, z.offset + z.len), false));
    }
  }
  // The singer cube contains steady spectra only. Blend the matching vowel into
  // choir sustain, retaining measured zone attack, noise and level.
  const vowels = extractVocalSetRealData(rootDir);
  for (const note of out) {
    if (note.test || ![52, 53].includes(note.prog)) continue;
    const choices = vowels.filter((/** @type {{ vow: number; midi: number; hBandDb: Float64Array }} */ v) => v.vow === (note.prog === 52 ? 2 : 4));
    /** @param {{ midi: number }} v */
    const distance = v => Math.abs(v.midi - note.midi);
    const nearest = choices.sort((a,b) => distance(a)-distance(b)).slice(0, 5);
    note.frames.forEach((fr, t) => {
      for (let b = 0; b < 16; b++) {
        const mean = nearest.reduce((s,v) => s + (v.hBandDb[b] ?? 0), 0) / nearest.length;
        fr.hBandDb[b] = (fr.hBandDb[b] ?? 0) + .25 * Math.min(1, t/10) * (mean - (fr.hBandDb[b] ?? 0));
      }
    });
  }
  return out;
}

/** @param {string} rootDir */
function extractVocalSetRealData(rootDir) {
  const tablesJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'ui/tables.json'), 'utf8'));
  const tPcm = readPcm16(path.join(rootDir, 'ui/tables.wav'));
  const sung = tablesJson.find((/** @type {{ name?: string }} */ x) => x.name === 'SUNG VOWEL CUBE');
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

  return vowelSpectra;
}
