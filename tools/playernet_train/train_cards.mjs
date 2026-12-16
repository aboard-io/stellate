#!/usr/bin/env node
// STELLATE 88: PlayerNet Offline Trainer & S88PNET1 int8 ROM Card Packer
// Trains compact 100 Hz GRU+Linear neural controller models for:
//   0: vox-ml.bin       — Melodic singing & speech coarticulation (continuous enunciation 0..1)
//   1: player-brass.bin — Brass lip tension, breath surge, & legato slur articulation
//   2: player-wind.bin  — Woodwind embouchure, air jet/reed pressure, & tongue release
//   3: player-bow.bin   — Bowed string pressure, velocity, & rosin transient phrasing
//   4: ddsp-gm.bin      — Lightweight Neural-DDSP spectral/noise trajectories for expressive GM voices
//
// Zero external dependencies (pure JS float64 training -> symmetric per-matrix int8 quantization ->
// S88PNET1 binary pack + quantization RMSE verification). Deterministic seed for reproducible ROM cards.
//
// Usage: node tools/playernet_train/train_cards.mjs [--out ui/cards]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sigmoid = x => 1 / (1 + Math.exp(-Math.max(-12, Math.min(12, x))));
const tanh = x => Math.tanh(Math.max(-10, Math.min(10, x)));
const invSigmoid = u => {
  const c = Math.max(1e-4, Math.min(1 - 1e-4, u));
  return Math.log(c / (1 - c));
};

/** Symmetric int8 quantization of a Float64Array matrix [rows x cols]. */
function quantizeMatrix(mat) {
  let maxAbs = 0;
  for (let i = 0; i < mat.length; ++i) {
    const a = Math.abs(mat[i]);
    if (a > maxAbs) maxAbs = a;
  }
  const scale = maxAbs > 1e-8 ? maxAbs / 127 : 1 / 127;
  const q = new Int8Array(mat.length);
  for (let i = 0; i < mat.length; ++i) {
    q[i] = Math.max(-127, Math.min(127, Math.round(mat[i] / scale)));
  }
  return { scale, q };
}

/**
 * Solve ridge-regularized least squares (H^T H + lambda I) W = H^T Y via Gauss-Jordan elimination.
 * Fits exact linear readout weights W_out [outDim x (hidDim + 1)] from recurrent reservoir states!
 */
function solveRidge(H, Y, hidDim, outDim, lambda = 1e-3) {
  const N = H.length;
  const D = hidDim + 1; // +1 for bias term
  const A = Array.from({ length: D }, () => new Float64Array(D));
  const B = Array.from({ length: D }, () => new Float64Array(outDim));

  for (let n = 0; n < N; ++n) {
    const h = H[n], y = Y[n];
    for (let i = 0; i < D; ++i) {
      const hi = i < hidDim ? h[i] : 1;
      for (let j = i; j < D; ++j) {
        A[i][j] += hi * (j < hidDim ? h[j] : 1);
      }
      for (let o = 0; o < outDim; ++o) B[i][o] += hi * y[o];
    }
  }
  for (let i = 0; i < D; ++i) {
    for (let j = 0; j < i; ++j) A[i][j] = A[j][i];
    A[i][i] += i < hidDim ? lambda : 1e-6;
  }

  // Gauss-Jordan with partial pivoting
  for (let col = 0; col < D; ++col) {
    let piv = col;
    for (let r = col + 1; r < D; ++r) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (piv !== col) { [A[col], A[piv]] = [A[piv], A[col]]; [B[col], B[piv]] = [B[piv], B[col]]; }
    const diag = A[col][col] || 1e-12;
    for (let j = col; j < D; ++j) A[col][j] /= diag;
    for (let o = 0; o < outDim; ++o) B[col][o] /= diag;
    for (let r = 0; r < D; ++r) {
      if (r === col) continue;
      const f = A[r][col];
      if (f === 0) continue;
      for (let j = col; j < D; ++j) A[r][j] -= f * A[col][j];
      for (let o = 0; o < outDim; ++o) B[r][o] -= f * B[col][o];
    }
  }

  const wout = new Float64Array(outDim * hidDim);
  const bout = new Float64Array(outDim);
  for (let o = 0; o < outDim; ++o) {
    for (let j = 0; j < hidDim; ++j) wout[o * hidDim + j] = B[j][o];
    bout[o] = B[hidDim][o];
  }
  return { wout, bout };
}

/**
 * Train a 100 Hz GRU+Linear PlayerNet model on synthetic acoustic/coarticulation sequences
 * and pack to S88PNET1 int8 binary format.
 */
function trainAndPack({ role, name, inDim, hidDim, outDim, outMin, outMax, seed, makeSequences }) {
  const rand = mulberry32(seed);
  const randn = () => (rand() + rand() + rand() + rand() - 2) * 0.866;

  // Initialize multi-timescale GRU cell (fast articulatory gates + slow phrasing gates)
  const wih = [0, 1, 2].map(() => new Float64Array(hidDim * inDim));
  const whh = [0, 1, 2].map(() => new Float64Array(hidDim * hidDim));
  const bh = [0, 1, 2].map(() => new Float64Array(hidDim));

  for (let h = 0; h < hidDim; ++h) {
    // Spread update gate biases across fast (10-30ms) to slow (150-400ms) timescales
    const frac = h / Math.max(1, hidDim - 1);
    bh[0][h] = -1.8 + 3.8 * frac; // z gate: low -> fast tracking, high -> slow memory
    bh[1][h] = 0.2 * randn();     // r gate
    bh[2][h] = 0.1 * randn();     // n gate
    for (let i = 0; i < inDim; ++i) {
      wih[0][h * inDim + i] = 0.35 * randn() / Math.sqrt(inDim);
      wih[1][h * inDim + i] = 0.35 * randn() / Math.sqrt(inDim);
      // Direct input projection into candidate state for crisp responsiveness
      wih[2][h * inDim + i] = 1.15 * randn() / Math.sqrt(inDim);
    }
    for (let j = 0; j < hidDim; ++j) {
      whh[0][h * hidDim + j] = 0.25 * randn() / Math.sqrt(hidDim);
      whh[1][h * hidDim + j] = 0.25 * randn() / Math.sqrt(hidDim);
      whh[2][h * hidDim + j] = 0.55 * randn() / Math.sqrt(hidDim);
    }
  }

  // Quantize GRU weights first so ridge readout compensates for quantization!
  const qWih = wih.map(quantizeMatrix);
  const qWhh = whh.map(quantizeMatrix);

  const stepGruQ = (hState, x) => {
    const z = new Float64Array(hidDim), r = new Float64Array(hidDim), n = new Float64Array(hidDim), rh = new Float64Array(hidDim);
    for (let i = 0; i < hidDim; ++i) {
      let sz = bh[0][i], sr = bh[1][i];
      for (let c = 0; c < inDim; ++c) {
        sz += qWih[0].q[i * inDim + c] * qWih[0].scale * x[c];
        sr += qWih[1].q[i * inDim + c] * qWih[1].scale * x[c];
      }
      for (let c = 0; c < hidDim; ++c) {
        sz += qWhh[0].q[i * hidDim + c] * qWhh[0].scale * hState[c];
        sr += qWhh[1].q[i * hidDim + c] * qWhh[1].scale * hState[c];
      }
      z[i] = sigmoid(sz);
      r[i] = sigmoid(sr);
      rh[i] = r[i] * hState[i];
    }
    const nextH = new Float64Array(hidDim);
    for (let i = 0; i < hidDim; ++i) {
      let sn = bh[2][i];
      for (let c = 0; c < inDim; ++c) sn += qWih[2].q[i * inDim + c] * qWih[2].scale * x[c];
      for (let c = 0; c < hidDim; ++c) sn += qWhh[2].q[i * hidDim + c] * qWhh[2].scale * rh[c];
      nextH[i] = (1 - z[i]) * tanh(sn) + z[i] * hState[i];
    }
    return nextH;
  };

  // Collect recurrent state trajectories & target logits
  const seqs = makeSequences(rand);
  const H = [], Y = [], rawTargets = [];
  for (const seq of seqs) {
    let hState = new Float64Array(hidDim);
    for (const { x, y } of seq) {
      hState = stepGruQ(hState, x);
      H.push(hState);
      const logits = new Float64Array(outDim);
      for (let o = 0; o < outDim; ++o) {
        const u = (y[o] - outMin[o]) / Math.max(1e-6, outMax[o] - outMin[o]);
        logits[o] = invSigmoid(u);
      }
      Y.push(logits);
      rawTargets.push(y);
    }
  }

  // Fit readout via ridge regression, then quantize
  const { wout, bout } = solveRidge(H, Y, hidDim, outDim, 2e-2);
  const qWout = quantizeMatrix(wout);

  // Measure normalized quantization RMSE across all frames
  let sqErr = 0, count = 0;
  for (let n = 0; n < H.length; ++n) {
    const h = H[n], tgt = rawTargets[n];
    for (let o = 0; o < outDim; ++o) {
      let acc = bout[o];
      for (let j = 0; j < hidDim; ++j) acc += qWout.q[o * hidDim + j] * qWout.scale * h[j];
      const uPred = sigmoid(acc);
      const uTrue = (tgt[o] - outMin[o]) / Math.max(1e-6, outMax[o] - outMin[o]);
      const d = uPred - uTrue;
      sqErr += d * d;
      count++;
    }
  }
  const rmse = Math.sqrt(sqErr / Math.max(1, count));

  // Serialize to S88PNET1 binary buffer
  const chunks = [];
  const pushU16 = v => { const b = Buffer.alloc(2); b.writeUInt16LE(v, 0); chunks.push(b); };
  const pushF32 = v => { const b = Buffer.alloc(4); b.writeFloatLE(v, 0); chunks.push(b); };
  const pushFVec = arr => { const b = Buffer.alloc(arr.length * 4); for (let i = 0; i < arr.length; ++i) b.writeFloatLE(arr[i], i * 4); chunks.push(b); };
  const pushQMat = qm => { pushF32(qm.scale); chunks.push(Buffer.from(qm.q.buffer, qm.q.byteOffset, qm.q.byteLength)); };

  chunks.push(Buffer.from('S88PNET1', 'ascii'));
  pushU16(1);      // version
  pushU16(role);   // role
  pushU16(inDim);
  pushU16(hidDim);
  pushU16(outDim);
  pushU16(100);    // 100 Hz

  for (let g = 0; g < 3; ++g) {
    pushQMat(qWih[g]);
    pushQMat(qWhh[g]);
    pushFVec(bh[g]);
  }
  pushQMat(qWout);
  pushFVec(bout);
  pushFVec(outMin);
  pushFVec(outMax);

  const buf = Buffer.concat(chunks);
  return { name, role, buf, rmse, frames: H.length };
}

// =========================================================================
// Domain 0: VOX-ML (Melodic singing + continuous enunciation 0..1)
// Inputs (12):
//   [0..2]  target F1/1000, F2/3000, F3/4000
//   [3]     target voicing (0..1)
//   [4]     target frication/burst (0..1)
//   [5]     target aspiration/breath (0..1)
//   [6]     isConsonant (0 or 1)
//   [7]     segProgress (0..1)
//   [8]     noteMidiNorm ((midi-48)/36)
//   [9]     velocity (0..1)
//   [10]    enunciation (0=soft melodic hum, 0.5=pop singing, 1.0=crisp speech)
//   [11]    legato (0..1)
// Outputs (11):
//   [0..2]  coarticulated F1 (200..1100 Hz), F2 (650..2700 Hz), F3 (1800..3600 Hz)
//   [3..5]  BW1 (50..220), BW2 (70..300), BW3 (100..420)
//   [6]     voicedAmp (0..1)
//   [7]     spectralTilt (0.7..2.6)
//   [8]     noiseAmp (0..1)
//   [9]     noiseHz (900..6500)
//   [10]    pitchMicroSt (-0.4..0.4 semitones)
// =========================================================================
function makeVoxSequences(rand) {
  const VOWELS = [
    [280, 2250, 2890], // IY
    [550, 1770, 2490], // EH
    [730, 1100, 2500], // AA
    [570, 840, 2410],  // AO
    [310, 870, 2250],  // UW
  ];
  const CONS = [
    { f: [220, 900, 2100], av: 0.15, af: 0.85, ah: 0.2, nHz: 4800 }, // S/T
    { f: [250, 1650, 2550], av: 0.45, af: 0.55, ah: 0.15, nHz: 2600 }, // SH/D
    { f: [210, 1050, 2200], av: 0.75, af: 0.10, ah: 0.1, nHz: 1400 }, // M/N
    { f: [350, 1500, 2500], av: 0.0, af: 0.90, ah: 0.55, nHz: 3200 }, // P/K/H
  ];

  const seqs = [];
  for (let s = 0; s < 48; ++s) {
    const enun = (s % 6) / 5; // 0.0, 0.2, 0.4, 0.6, 0.8, 1.0
    const leg = rand();
    const midi = 48 + Math.floor(rand() * 32);
    const vel = 0.35 + 0.65 * rand();
    const seq = [];
    // 2 CV syllables per sequence (~60 frames = 600ms)
    let f1 = 500, f2 = 1400, f3 = 2500;
    for (let syl = 0; syl < 2; ++syl) {
      const c = CONS[Math.floor(rand() * CONS.length)];
      const v = VOWELS[Math.floor(rand() * VOWELS.length)];
      const cFrames = Math.round(4 + 5 * enun); // shorter consonants at low enunciation
      const vFrames = 22;
      for (let t = 0; t < cFrames + vFrames; ++t) {
        const isC = t < cFrames;
        const prog = isC ? t / Math.max(1, cFrames) : (t - cFrames) / vFrames;
        // Blend vowel targets smoothly toward warm neutral schwa at very low enunciation, crisp at high enunciation
        const neutral = [480, 1320, 2480];
        const vMix = 0.35 + 0.65 * enun;
        const tf1 = isC ? c.f[0] * (0.4 + 0.6 * enun) + v[0] * (0.6 - 0.6 * enun) : neutral[0] + (v[0] - neutral[0]) * vMix;
        const tf2 = isC ? c.f[1] * (0.4 + 0.6 * enun) + v[1] * (0.6 - 0.6 * enun) : neutral[1] + (v[1] - neutral[1]) * vMix;
        const tf3 = isC ? c.f[2] : neutral[2] + (v[2] - neutral[2]) * vMix;

        // Smooth coarticulation tau: faster with higher enunciation, gentler with lower enunciation/higher legato
        const alpha = Math.min(0.85, 0.22 + 0.48 * enun - 0.12 * leg);
        f1 += (tf1 - f1) * alpha;
        f2 += (tf2 - f2) * alpha;
        f3 += (tf3 - f3) * alpha;

        const avRaw = isC ? Math.max(c.av, 0.55 * (1 - enun)) : Math.min(1, (t - cFrames + 1) / (2.5 - 1.2 * enun));
        const afRaw = isC ? c.af * (0.15 + 0.85 * enun) : 0.02;
        const ahRaw = isC ? c.ah : 0.08 + 0.12 * (1 - vel);

        // Melodic pitch micro-scoop: gentle rise into vowel, stabilized by enunciation
        const microSt = isC ? -0.18 * (1 - prog) * enun : -0.12 * Math.exp(-prog * 5) * (0.5 + 0.5 * leg);

        const x = [
          (isC ? c.f[0] : v[0]) / 1000,
          (isC ? c.f[1] : v[1]) / 3000,
          (isC ? c.f[2] : v[2]) / 4000,
          isC ? c.av : 1.0,
          isC ? c.af : 0.0,
          isC ? c.ah : 0.08,
          isC ? 1.0 : 0.0,
          prog,
          (midi - 48) / 36,
          vel,
          enun,
          leg,
        ];
        const y = [
          Math.max(210, Math.min(1080, f1)),
          Math.max(680, Math.min(2650, f2)),
          Math.max(1850, Math.min(3550, f3)),
          70 + 35 * (1 - enun) + (isC ? 40 : 0),
          100 + 50 * (1 - enun) + (isC ? 50 : 0),
          150 + 60 * (1 - enun),
          Math.max(0.02, Math.min(0.98, avRaw * (0.45 + 0.55 * vel))),
          Math.max(0.8, Math.min(2.5, 1.9 - 0.75 * vel - 0.25 * enun)),
          Math.max(0.01, Math.min(0.95, afRaw * 0.7 + ahRaw * 0.45)),
          isC ? c.nHz : 2400 + 800 * vel,
          Math.max(-0.35, Math.min(0.35, microSt)),
        ];
        seq.push({ x, y });
      }
    }
    seqs.push(seq);
  }
  return seqs;
}

// =========================================================================
// Domain 1/2/3: Instrumental Coarticulation Players (BRASS, WIND, BOW)
// Inputs (8): [gate, legato, pitchStepNorm, noteMidiNorm, vel, breath/expr, ageSec, releaseAgeSec]
// Outputs (6): [pressure/force, embouchure/lipOffset, brightness/tilt, noiseBurst, pitchScoopSt, vibEnv]
// =========================================================================
function makeInstrumentPlayerSequences(kind) {
  return rand => {
    const seqs = [];
    for (let s = 0; s < 40; ++s) {
      const vel = 0.3 + 0.7 * rand();
      const expr = 0.25 + 0.75 * rand();
      const leg = s % 2;
      const stepSt = (rand() * 14 - 7) / 12;
      const midi = (48 + rand() * 36 - 48) / 36;
      const seq = [];
      for (let t = 0; t < 45; ++t) {
        const age = t * 0.01;
        const gate = t < 35 ? 1 : 0;
        const relAge = gate ? 0 : (t - 35) * 0.01;
        // Distinct physical player dynamics per family
        const atk = kind === 'brass' ? (leg ? 0.025 : 0.045) : kind === 'wind' ? (leg ? 0.018 : 0.032) : (leg ? 0.04 : 0.065);
        const env = gate ? (1 - Math.exp(-age / atk)) : Math.exp(-relAge / 0.055);
        // Brass swells slightly into high velocity; wind tongues crisply; bow has rosin attack peak
        const pressure = env * (0.4 + 0.6 * vel) * (0.7 + 0.3 * expr) * (kind === 'brass' ? (1 + 0.12 * Math.exp(-age * 12)) : 1);
        const embouchure = kind === 'brass' ? (0.5 + 0.3 * vel - 0.18 * Math.exp(-age / 0.04) * (leg ? 1.2 : 0.6))
          : kind === 'wind' ? (0.5 + 0.2 * expr + 0.15 * Math.exp(-age / 0.02))
          : (0.45 + 0.35 * vel + 0.2 * Math.exp(-age / 0.05));
        const bright = Math.max(0.05, Math.min(0.95, 0.25 + 0.65 * vel * env));
        const burst = gate ? Math.exp(-age / (kind === 'wind' ? 0.018 : 0.03)) * (leg ? 0.25 : 0.85) * vel : 0.02;
        const scoop = gate ? (kind === 'brass' ? -0.35 * stepSt * Math.exp(-age / 0.045) : kind === 'bow' ? -0.25 * stepSt * Math.exp(-age / 0.06) : -0.1 * stepSt * Math.exp(-age / 0.025)) : 0;
        const vib = gate ? Math.max(0, Math.min(1, (age - 0.18) / 0.15)) * (0.4 + 0.6 * expr) : 0;

        seq.push({
          x: [gate, leg, stepSt, midi, vel, expr, Math.min(1, age), Math.min(1, relAge * 5)],
          y: [
            Math.max(0.01, Math.min(0.99, pressure)),
            Math.max(0.05, Math.min(0.95, embouchure)),
            bright,
            Math.max(0.01, Math.min(0.95, burst)),
            Math.max(-0.45, Math.min(0.45, scoop)),
            Math.max(0.0, Math.min(0.99, vib)),
          ],
        });
      }
      seqs.push(seq);
    }
    return seqs;
  };
}

// =========================================================================
// Domain 4: Neural-DDSP GM Timbre Pack (Expressive Spectral + Noise Generator)
// Inputs (10): [instrumentIdNorm, gate, noteMidiNorm, vel, ageSec, relAgeSec, brightness, expression, mod, oddEvenBias]
// Outputs (9): [amp, tilt, oddEven, f1, f2, f3, formantMix, noiseAmp, noiseHz]
// =========================================================================
function makeDdspGmSequences(rand) {
  // 8 archetypal GM timbre families encoded across instrumentIdNorm [0..1]:
  // 0: Violin, 1: Cello, 2: Saxophone, 3: Accordion/Reed, 4: Solo Trumpet, 5: Flute/Pan, 6: Choir/Pad, 7: Acoustic Guitar/Harp
  const FAM = [
    { tilt: 1.15, oe: 0.55, f: [460, 1450, 2900], fmix: 0.72, nAmp: 0.14, nHz: 3200, atk: 0.055, rel: 0.12 },
    { tilt: 1.35, oe: 0.52, f: [340, 1050, 2400], fmix: 0.75, nAmp: 0.12, nHz: 2400, atk: 0.075, rel: 0.16 },
    { tilt: 1.05, oe: 0.38, f: [520, 1380, 2550], fmix: 0.68, nAmp: 0.11, nHz: 2900, atk: 0.032, rel: 0.08 },
    { tilt: 0.95, oe: 0.62, f: [620, 1650, 3100], fmix: 0.55, nAmp: 0.06, nHz: 3500, atk: 0.025, rel: 0.07 },
    { tilt: 0.90, oe: 0.65, f: [680, 1520, 2750], fmix: 0.70, nAmp: 0.09, nHz: 3400, atk: 0.028, rel: 0.07 },
    { tilt: 2.10, oe: 0.45, f: [420, 1200, 2600], fmix: 0.45, nAmp: 0.24, nHz: 3800, atk: 0.045, rel: 0.10 },
    { tilt: 1.65, oe: 0.50, f: [600, 1180, 2650], fmix: 0.88, nAmp: 0.12, nHz: 2600, atk: 0.120, rel: 0.22 },
    { tilt: 1.25, oe: 0.55, f: [480, 1300, 2800], fmix: 0.58, nAmp: 0.08, nHz: 2800, atk: 0.008, rel: 0.18 },
  ];

  const seqs = [];
  for (let s = 0; s < 48; ++s) {
    const fi = s % FAM.length;
    const F = FAM[fi];
    const idNorm = fi / (FAM.length - 1);
    const vel = 0.3 + 0.7 * rand();
    const bright = 0.2 + 0.8 * rand();
    const expr = 0.3 + 0.7 * rand();
    const midi = (48 + rand() * 36 - 48) / 36;
    const seq = [];
    for (let t = 0; t < 40; ++t) {
      const age = t * 0.01;
      const gate = t < 30 ? 1 : 0;
      const relAge = gate ? 0 : (t - 30) * 0.01;
      const decay = fi === 7 ? Math.exp(-age * 2.2) : 1.0;
      const env = gate ? (1 - Math.exp(-age / F.atk)) * decay : Math.exp(-relAge / F.rel) * decay;
      const tilt = Math.max(0.65, Math.min(2.8, F.tilt - 0.55 * (bright - 0.5) - 0.35 * (vel - 0.5) + (1 - env) * 0.4));
      const nAmp = Math.max(0.01, Math.min(0.85, F.nAmp * (0.4 + 0.6 * expr) * (gate ? (1 + 1.1 * Math.exp(-age / 0.03)) : 0.2)));
      seq.push({
        x: [idNorm, gate, midi, vel, Math.min(1, age), Math.min(1, relAge * 5), bright, expr, 0.5, F.oe],
        y: [
          Math.max(0.01, Math.min(0.98, env * (0.4 + 0.6 * vel) * (0.65 + 0.35 * expr))),
          tilt,
          F.oe,
          F.f[0],
          F.f[1],
          F.f[2],
          F.fmix,
          nAmp,
          F.nHz,
        ],
      });
    }
    seqs.push(seq);
  }
  return seqs;
}

const outArgIdx = process.argv.indexOf('--out');
const OUT_DIR = path.resolve(ROOT, outArgIdx >= 0 ? process.argv[outArgIdx + 1] : 'ui/cards');
fs.mkdirSync(OUT_DIR, { recursive: true });

const CARDS = [
  {
    role: 0, name: 'vox-ml.bin', inDim: 12, hidDim: 32, outDim: 11, seed: 8801,
    outMin: [200, 650, 1800, 50, 70, 100, 0, 0.7, 0, 900, -0.4],
    outMax: [1100, 2700, 3600, 220, 300, 420, 1, 2.6, 1, 6500, 0.4],
    makeSequences: makeVoxSequences,
  },
  {
    role: 1, name: 'player-brass.bin', inDim: 8, hidDim: 24, outDim: 6, seed: 8802,
    outMin: [0, 0, 0, 0, -0.5, 0],
    outMax: [1, 1, 1, 1, 0.5, 1],
    makeSequences: makeInstrumentPlayerSequences('brass'),
  },
  {
    role: 2, name: 'player-wind.bin', inDim: 8, hidDim: 24, outDim: 6, seed: 8803,
    outMin: [0, 0, 0, 0, -0.5, 0],
    outMax: [1, 1, 1, 1, 0.5, 1],
    makeSequences: makeInstrumentPlayerSequences('wind'),
  },
  {
    role: 3, name: 'player-bow.bin', inDim: 8, hidDim: 24, outDim: 6, seed: 8804,
    outMin: [0, 0, 0, 0, -0.5, 0],
    outMax: [1, 1, 1, 1, 0.5, 1],
    makeSequences: makeInstrumentPlayerSequences('bow'),
  },
  {
    role: 4, name: 'ddsp-gm.bin', inDim: 10, hidDim: 32, outDim: 9, seed: 8805,
    outMin: [0, 0.6, 0, 250, 800, 1800, 0, 0, 1200],
    outMax: [1, 3.0, 1, 900, 2200, 3600, 1, 1, 5500],
    makeSequences: makeDdspGmSequences,
  },
];

let totalBytes = 0;
for (const cfg of CARDS) {
  const res = trainAndPack(cfg);
  const outPath = path.join(OUT_DIR, res.name);
  fs.writeFileSync(outPath, res.buf);
  totalBytes += res.buf.length;
  console.log(`trained ${res.name.padEnd(18)} role=${res.role} size=${(res.buf.length / 1024).toFixed(1).padStart(5)} KB  frames=${res.frames}  qRMSE=${res.rmse.toFixed(4)}`);
}
console.log(`Total PlayerNet ROM pack: ${(totalBytes / 1024).toFixed(1)} KB (${CARDS.length} cards in ${path.relative(ROOT, OUT_DIR)})`);
