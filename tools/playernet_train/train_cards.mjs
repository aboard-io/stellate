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
import { loadWavDirectory } from './wav_features.mjs';
import { extractGmRealTrajectories, extractVocalSetRealData } from './rom_extractor.mjs';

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

/** Dequantize matrix for straight-through estimator (STE) QAT forward pass. */
function fakeQuant(mat) {
  const { scale, q } = quantizeMatrix(mat);
  const out = new Float64Array(mat.length);
  for (let i = 0; i < mat.length; ++i) out[i] = q[i] * scale;
  return out;
}

/**
 * Solve ridge-regularized least squares (H^T H + lambda I) W = H^T Y via Gauss-Jordan elimination.
 * Used both as warm-start before BPTT and as final quantization-compensated readout polish.
 */
function solveRidge(H, Y, hidDim, outDim, lambda = 1e-3) {
  const N = H.length;
  const D = hidDim + 1;
  const A = Array.from({ length: D }, () => new Float64Array(D));
  const B = Array.from({ length: D }, () => new Float64Array(outDim));

  for (let n = 0; n < N; ++n) {
    const h = H[n], y = Y[n];
    for (let i = 0; i < D; ++i) {
      const hi = i < hidDim ? h[i] : 1;
      for (let j = i; j < D; ++j) A[i][j] += hi * (j < hidDim ? h[j] : 1);
      for (let o = 0; o < outDim; ++o) B[i][o] += hi * y[o];
    }
  }
  for (let i = 0; i < D; ++i) {
    for (let j = 0; j < i; ++j) A[i][j] = A[j][i];
    A[i][i] += i < hidDim ? lambda : 1e-6;
  }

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
 * Train a 100 Hz GRU+Linear PlayerNet model via full Backpropagation Through Time (BPTT)
 * with Adam optimizer + Straight-Through Estimator (STE) quantization-aware fine-tuning,
 * then pack to S88PNET1 int8 binary format.
 */
function trainAndPack({ role, name, inDim, hidDim, outDim, outMin, outMax, seed, makeSequences, epochs = 24, lr = 0.012, extraSeqs = [] }) {
  const rand = mulberry32(seed);
  const randn = () => (rand() + rand() + rand() + rand() - 2) * 0.866;

  // Multi-timescale GRU initialization (fast articulatory gates + slow phrasing gates)
  const wih = [0, 1, 2].map(() => new Float64Array(hidDim * inDim));
  const whh = [0, 1, 2].map(() => new Float64Array(hidDim * hidDim));
  const bh = [0, 1, 2].map(() => new Float64Array(hidDim));

  for (let h = 0; h < hidDim; ++h) {
    const frac = h / Math.max(1, hidDim - 1);
    bh[0][h] = -1.8 + 3.8 * frac;
    bh[1][h] = 0.2 * randn();
    bh[2][h] = 0.1 * randn();
    for (let i = 0; i < inDim; ++i) {
      wih[0][h * inDim + i] = 0.35 * randn() / Math.sqrt(inDim);
      wih[1][h * inDim + i] = 0.35 * randn() / Math.sqrt(inDim);
      wih[2][h * inDim + i] = 1.15 * randn() / Math.sqrt(inDim);
    }
    for (let j = 0; j < hidDim; ++j) {
      whh[0][h * hidDim + j] = 0.25 * randn() / Math.sqrt(hidDim);
      whh[1][h * hidDim + j] = 0.25 * randn() / Math.sqrt(hidDim);
      whh[2][h * hidDim + j] = 0.55 * randn() / Math.sqrt(hidDim);
    }
  }

  const seqs = makeSequences(rand).concat(extraSeqs);
  const normSeqs = seqs.map(seq => seq.map(({ x, y }) => {
    const u = new Float64Array(outDim);
    const logit = new Float64Array(outDim);
    for (let o = 0; o < outDim; ++o) {
      u[o] = Math.max(0, Math.min(1, (y[o] - outMin[o]) / Math.max(1e-6, outMax[o] - outMin[o])));
      logit[o] = invSigmoid(u[o]);
    }
    return { x, y, u, logit };
  }));

  const runForward = (Wih, Whh, Bh, Wout, Bout) => {
    const H = [], L = [], rawTargets = [];
    let sqErr = 0, count = 0;
    for (const seq of normSeqs) {
      let h = new Float64Array(hidDim);
      for (const fr of seq) {
        const z = new Float64Array(hidDim), r = new Float64Array(hidDim), rh = new Float64Array(hidDim), nextH = new Float64Array(hidDim);
        for (let i = 0; i < hidDim; ++i) {
          let sz = Bh[0][i], sr = Bh[1][i];
          const io = i * inDim, ho = i * hidDim;
          for (let c = 0; c < inDim; ++c) { sz += Wih[0][io + c] * fr.x[c]; sr += Wih[1][io + c] * fr.x[c]; }
          for (let c = 0; c < hidDim; ++c) { sz += Whh[0][ho + c] * h[c]; sr += Whh[1][ho + c] * h[c]; }
          z[i] = sigmoid(sz); r[i] = sigmoid(sr); rh[i] = r[i] * h[i];
        }
        for (let i = 0; i < hidDim; ++i) {
          let sn = Bh[2][i];
          const io = i * inDim, ho = i * hidDim;
          for (let c = 0; c < inDim; ++c) sn += Wih[2][io + c] * fr.x[c];
          for (let c = 0; c < hidDim; ++c) sn += Whh[2][ho + c] * rh[c];
          nextH[i] = (1 - z[i]) * tanh(sn) + z[i] * h[i];
        }
        h = nextH;
        H.push(h); L.push(fr.logit); rawTargets.push(fr.u);
        if (Wout) {
          for (let o = 0; o < outDim; ++o) {
            let acc = Bout[o];
            const oo = o * hidDim;
            for (let j = 0; j < hidDim; ++j) acc += Wout[oo + j] * h[j];
            const d = sigmoid(acc) - fr.u[o];
            sqErr += d * d; count++;
          }
        }
      }
    }
    return { H, L, rawTargets, rmse: Math.sqrt(sqErr / Math.max(1, count)) };
  };

  // Warm-start linear readout with gentle regularization so sigmoids stay unsaturated for BPTT
  const initFwd = runForward(wih, whh, bh, null, null);
  let { wout, bout } = solveRidge(initFwd.H, initFwd.L, hidDim, outDim, 0.8);
  const initRidge = solveRidge(initFwd.H, initFwd.L, hidDim, outDim, 2e-2);
  const initRmse = runForward(wih.map(fakeQuant), whh.map(fakeQuant), bh, fakeQuant(initRidge.wout), initRidge.bout).rmse;
  let bestRmse = initRmse;
  let bestState = {
    wih: wih.map(a => new Float64Array(a)),
    whh: whh.map(a => new Float64Array(a)),
    bh: bh.map(a => new Float64Array(a)),
    wout: new Float64Array(initRidge.wout),
    bout: new Float64Array(initRidge.bout),
  };

  // Parameter pack for Adam + full GRU BPTT + STE quantization-aware fine-tuning
  const params = [...wih, ...whh, ...bh, wout, bout];
  const grads = params.map(p => new Float64Array(p.length));
  const m1 = params.map(p => new Float64Array(p.length));
  const m2 = params.map(p => new Float64Array(p.length));
  let adamStep = 0;

  const dhNext = new Float64Array(hidDim);
  const dh = new Float64Array(hidDim);
  const dz = new Float64Array(hidDim);
  const dr = new Float64Array(hidDim);
  const dn = new Float64Array(hidDim);
  const drh = new Float64Array(hidDim);
  const dOut = new Float64Array(outDim);

  const order = Array.from({ length: normSeqs.length }, (_, i) => i);
  const batchSize = 12;
  for (let ep = 0; ep < epochs; ++ep) {
    // Deterministic Fisher-Yates shuffle each epoch so batches mix all instruments/vowels evenly
    for (let i = order.length - 1; i > 0; --i) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    const useQat = ep >= Math.floor(epochs * 0.65);
    const curLr = (lr * 0.75) * (0.08 + 0.92 * 0.5 * (1 + Math.cos(Math.PI * ep / epochs)));

    for (let b0 = 0; b0 < order.length; b0 += batchSize) {
      const b1 = Math.min(order.length, b0 + batchSize);
      for (const g of grads) g.fill(0);
      const fwWih = useQat ? wih.map(fakeQuant) : wih;
      const fwWhh = useQat ? whh.map(fakeQuant) : whh;
      const fwWout = useQat ? fakeQuant(wout) : wout;
      let nFrames = 0;

      for (let oi = b0; oi < b1; ++oi) {
        const seq = normSeqs[order[oi]];
        const T = seq.length;
        nFrames += T;
        // Forward cache for BPTT
        const hs = new Array(T + 1);
        const zs = new Array(T), rs = new Array(T), rhs = new Array(T), ns = new Array(T), preds = new Array(T);
        hs[0] = new Float64Array(hidDim);

        for (let t = 0; t < T; ++t) {
          const x = seq[t].x, hp = hs[t];
          const z = new Float64Array(hidDim), r = new Float64Array(hidDim), rh = new Float64Array(hidDim), nt = new Float64Array(hidDim), hn = new Float64Array(hidDim);
          for (let i = 0; i < hidDim; ++i) {
            let sz = bh[0][i], sr = bh[1][i];
            const io = i * inDim, ho = i * hidDim;
            for (let c = 0; c < inDim; ++c) { sz += fwWih[0][io + c] * x[c]; sr += fwWih[1][io + c] * x[c]; }
            for (let c = 0; c < hidDim; ++c) { sz += fwWhh[0][ho + c] * hp[c]; sr += fwWhh[1][ho + c] * hp[c]; }
            z[i] = sigmoid(sz); r[i] = sigmoid(sr); rh[i] = r[i] * hp[i];
          }
          for (let i = 0; i < hidDim; ++i) {
            let sn = bh[2][i];
            const io = i * inDim, ho = i * hidDim;
            for (let c = 0; c < inDim; ++c) sn += fwWih[2][io + c] * x[c];
            for (let c = 0; c < hidDim; ++c) sn += fwWhh[2][ho + c] * rh[c];
            nt[i] = tanh(sn);
            hn[i] = (1 - z[i]) * nt[i] + z[i] * hp[i];
          }
          const pr = new Float64Array(outDim);
          for (let o = 0; o < outDim; ++o) {
            let acc = bout[o];
            const oo = o * hidDim;
            for (let j = 0; j < hidDim; ++j) acc += fwWout[oo + j] * hn[j];
            pr[o] = sigmoid(acc);
          }
          zs[t] = z; rs[t] = r; rhs[t] = rh; ns[t] = nt; hs[t + 1] = hn; preds[t] = pr;
        }

        // Backward pass through time (BCE output gradient avoids vanishing gradients at 0/1 bounds)
        dhNext.fill(0);
        for (let t = T - 1; t >= 0; --t) {
          const x = seq[t].x, hp = hs[t], hn = hs[t + 1], z = zs[t], r = rs[t], rh = rhs[t], nt = ns[t], pr = preds[t], tgt = seq[t].u;
          for (let o = 0; o < outDim; ++o) {
            const gOut = pr[o] - tgt[o];
            dOut[o] = gOut;
            grads[10][o] += gOut;
            const oo = o * hidDim;
            for (let j = 0; j < hidDim; ++j) grads[9][oo + j] += gOut * hn[j];
          }
          for (let i = 0; i < hidDim; ++i) {
            let acc = dhNext[i];
            for (let o = 0; o < outDim; ++o) acc += fwWout[o * hidDim + i] * dOut[o];
            dh[i] = acc;
            dz[i] = acc * (hp[i] - nt[i]) * z[i] * (1 - z[i]);
            dn[i] = acc * (1 - z[i]) * (1 - nt[i] * nt[i]);
          }
          drh.fill(0);
          for (let i = 0; i < hidDim; ++i) {
            const dni = dn[i], ho = i * hidDim;
            for (let j = 0; j < hidDim; ++j) drh[j] += fwWhh[2][ho + j] * dni;
          }
          for (let i = 0; i < hidDim; ++i) dr[i] = drh[i] * hp[i] * r[i] * (1 - r[i]);

          for (let i = 0; i < hidDim; ++i) {
            const dzi = dz[i], dri = dr[i], dni = dn[i];
            grads[6][i] += dzi; grads[7][i] += dri; grads[8][i] += dni;
            const io = i * inDim, ho = i * hidDim;
            for (let c = 0; c < inDim; ++c) {
              const xc = x[c];
              grads[0][io + c] += dzi * xc;
              grads[1][io + c] += dri * xc;
              grads[2][io + c] += dni * xc;
            }
            for (let c = 0; c < hidDim; ++c) {
              grads[3][ho + c] += dzi * hp[c];
              grads[4][ho + c] += dri * hp[c];
              grads[5][ho + c] += dni * rh[c];
            }
          }

          for (let j = 0; j < hidDim; ++j) {
            let acc = dh[j] * z[j] + drh[j] * r[j];
            for (let i = 0; i < hidDim; ++i) {
              const idx = i * hidDim + j;
              acc += fwWhh[0][idx] * dz[i] + fwWhh[1][idx] * dr[i];
            }
            dhNext[j] = acc;
          }
        }
      }

      // Normalize, clip gradient norm, and apply Adam update
      const invN = 1 / Math.max(1, nFrames);
      let gNorm2 = 0;
      for (const g of grads) {
        for (let i = 0; i < g.length; ++i) { g[i] *= invN; gNorm2 += g[i] * g[i]; }
      }
      const gClip = gNorm2 > 9 ? 3 / Math.sqrt(gNorm2) : 1;
      adamStep++;
      const b1c = 1 - Math.pow(0.9, adamStep);
      const b2c = 1 - Math.pow(0.999, adamStep);
      for (let p = 0; p < params.length; ++p) {
        const w = params[p], g = grads[p], pm1 = m1[p], pm2 = m2[p];
        for (let i = 0; i < w.length; ++i) {
          const gi = g[i] * gClip;
          pm1[i] = 0.9 * pm1[i] + 0.1 * gi;
          pm2[i] = 0.999 * pm2[i] + 0.001 * gi * gi;
          w[i] -= curLr * (pm1[i] / b1c) / (Math.sqrt(pm2[i] / b2c) + 1e-8);
        }
      }
    }
    if ((ep + 1) % 4 === 0 || ep === epochs - 1) {
      const ev = runForward(wih.map(fakeQuant), whh.map(fakeQuant), bh, fakeQuant(wout), bout);
      if (ev.rmse < bestRmse) {
        bestRmse = ev.rmse;
        bestState = {
          wih: wih.map(a => new Float64Array(a)),
          whh: whh.map(a => new Float64Array(a)),
          bh: bh.map(a => new Float64Array(a)),
          wout: new Float64Array(wout),
          bout: new Float64Array(bout),
        };
      }
    }
  }

  // Restore best quantized checkpoint + try ridge readout polish on quantized GRU states
  const qWih = bestState.wih.map(quantizeMatrix);
  const qWhh = bestState.whh.map(quantizeMatrix);
  const fqWih = bestState.wih.map(fakeQuant);
  const fqWhh = bestState.whh.map(fakeQuant);

  const bpttEval = runForward(fqWih, fqWhh, bestState.bh, fakeQuant(bestState.wout), bestState.bout);
  const polished = solveRidge(bpttEval.H, bpttEval.L, hidDim, outDim, 1.5e-2);
  const polishEval = runForward(fqWih, fqWhh, bestState.bh, fakeQuant(polished.wout), polished.bout);

  let finalWout = bestState.wout, finalBout = bestState.bout, rmse = bpttEval.rmse;
  if (polishEval.rmse < bpttEval.rmse) {
    finalWout = polished.wout; finalBout = polished.bout; rmse = polishEval.rmse;
  }
  const qWout = quantizeMatrix(finalWout);
  const finalBh = bestState.bh;

  // Serialize to S88PNET1 binary buffer
  const chunks = [];
  const pushU16 = v => { const b = Buffer.alloc(2); b.writeUInt16LE(v, 0); chunks.push(b); };
  const pushF32 = v => { const b = Buffer.alloc(4); b.writeFloatLE(v, 0); chunks.push(b); };
  const pushFVec = arr => { const b = Buffer.alloc(arr.length * 4); for (let i = 0; i < arr.length; ++i) b.writeFloatLE(arr[i], i * 4); chunks.push(b); };
  const pushQMat = qm => { pushF32(qm.scale); chunks.push(Buffer.from(qm.q.buffer, qm.q.byteOffset, qm.q.byteLength)); };

  chunks.push(Buffer.from('S88PNET1', 'ascii'));
  pushU16(1);
  pushU16(role);
  pushU16(inDim);
  pushU16(hidDim);
  pushU16(outDim);
  pushU16(100);

  for (let g = 0; g < 3; ++g) {
    pushQMat(qWih[g]);
    pushQMat(qWhh[g]);
    pushFVec(finalBh[g]);
  }
  pushQMat(qWout);
  pushFVec(finalBout);
  pushFVec(outMin);
  pushFVec(outMax);

  const buf = Buffer.concat(chunks);
  return { name, role, buf, rmse, initRmse, frames: bpttEval.H.length };
}

// =========================================================================
// Domain 0: VOX-ML v2 (Real VocalSet SUNG VOWEL CUBE + Choir Breath + Coarticulation)
// Inputs (12):
//   [0..2]  target F1/1000, F2/3000, F3/4000
//   [3]     target voicing (0..1)
//   [4]     target frication/burst (0..1)
//   [5]     target aspiration/breath (0..1)
//   [6]     isConsonant (0 or 1)
//   [7]     segProgress (0..1)
//   [8]     noteMidiNorm ((midi-48)/36)
//   [9]     vocalEffort (0..1)
//   [10]    enunciation (0=dreamy melodic vocalize, 1.0=crisp sung lyrics)
//   [11]    legato (0..1)
// Outputs (28):
//   [0..15] 16 Bark harmonic envelope bands (-56..+2 dB) from real VocalSet singers
//   [16..23] 8 Bark vocal breath / aspiration / fricative noise bands (-64..-6 dB)
//   [24]    voicedAmp (0.05..1.15)
//   [25]    aperiodicity (0.08..0.72)
//   [26]    pitchMicroSt (-0.5..+0.5 semitones)
//   [27]    warmth (0..1)
// =========================================================================
const VOCAL_REAL = extractVocalSetRealData(ROOT);
const GM_REAL = extractGmRealTrajectories(ROOT);

function makeVoxSequences(rand) {
  const { vowelSpectra, choirNoise } = VOCAL_REAL;
  // Index VocalSet by [reg][vow][effIdx]
  const lookup = (reg, vow, effIdx) => vowelSpectra.find(s => s.reg === reg && s.vow === vow && Math.round(s.eff * 4) === effIdx) || vowelSpectra[0];

  // Realistic consonant noise profiles across 8 Bark bands (220..10200 Hz)
  const CONS = [
    { f: [220, 900, 2100], av: 0.12, af: 0.85, ah: 0.20, nDb: [-54, -50, -44, -36, -24, -14, -10, -14] }, // S/T sibilant
    { f: [250, 1650, 2550], av: 0.42, af: 0.55, ah: 0.18, nDb: [-48, -44, -36, -22, -14, -18, -26, -34] }, // SH/D/Z
    { f: [210, 1050, 2200], av: 0.80, af: 0.08, ah: 0.10, nDb: [-32, -36, -42, -46, -48, -52, -56, -60] }, // M/N nasal hum
    { f: [350, 1500, 2500], av: 0.05, af: 0.78, ah: 0.62, nDb: [-44, -36, -28, -20, -18, -20, -26, -34] }, // P/K/H aspiration
  ];

  const seqs = [];
  for (let s = 0; s < 80; ++s) {
    const reg = s % 8;
    const enun = (s % 5) / 4;
    const leg = rand();
    const effIdx = Math.floor(rand() * 5);
    const eff = effIdx / 4;
    const seq = [];
    let curH = new Float64Array(lookup(reg, 2, effIdx).hBandDb);
    let curN = new Float64Array(choirNoise);

    for (let syl = 0; syl < 2; ++syl) {
      const c = CONS[Math.floor(rand() * CONS.length)];
      const vow = Math.floor(rand() * 5);
      const vs = lookup(reg, vow, effIdx);
      const neutral = lookup(reg, 2, Math.max(1, effIdx - 1)); // warm open AH-like base at very low enunciation
      const cFrames = Math.round(3 + 5 * enun);
      const vFrames = 20;

      for (let t = 0; t < cFrames + vFrames; ++t) {
        const isC = t < cFrames;
        const prog = isC ? t / Math.max(1, cFrames) : (t - cFrames) / vFrames;
        const alpha = Math.min(0.85, 0.24 + 0.45 * enun - 0.12 * leg);
        const vMix = 0.42 + 0.58 * enun;

        for (let b = 0; b < 16; ++b) {
          const vTgt = neutral.hBandDb[b] * (1 - vMix) + vs.hBandDb[b] * vMix;
          // Consonants attenuate upper harmonics softly unless nasal/voiced
          const cDrop = isC ? (b < 4 ? -4 : -14 * (1 - c.av)) * (0.35 + 0.65 * enun) : 0;
          const tgtH = Math.max(-56, Math.min(0, vTgt + cDrop));
          curH[b] += (tgtH - curH[b]) * alpha;
        }
        for (let b = 0; b < 8; ++b) {
          // Real choir breath residual during vowels, shaped fricative/aspiration during consonants
          const breathLift = (1 - eff) * 4.5 + (1 - enun) * 2.0;
          const vNoise = Math.max(-62, Math.min(-12, choirNoise[b] + breathLift));
          const cNoise = vNoise * (1 - (0.35 + 0.65 * enun)) + c.nDb[b] * (0.35 + 0.65 * enun);
          const tgtN = isC ? cNoise : vNoise;
          curN[b] += (tgtN - curN[b]) * Math.min(0.9, alpha * 1.25);
        }

        const avRaw = isC ? Math.max(c.av, 0.48 * (1 - enun)) : Math.min(1, (t - cFrames + 1) / (2.4 - 1.1 * enun));
        const voicedAmp = Math.max(0.06, Math.min(1.12, avRaw * (0.58 + 0.45 * eff)));
        const aperiod = Math.max(0.08, Math.min(0.70, 0.16 + 0.22 * (1 - eff) + (isC ? 0.24 * c.af : 0)));
        const microSt = isC ? -0.16 * (1 - prog) * enun : -0.14 * Math.exp(-prog * 5.5) * (0.45 + 0.55 * leg);

        const x = [
          (isC ? c.f[0] : vs.f[0]) / 1000,
          (isC ? c.f[1] : vs.f[1]) / 3000,
          (isC ? c.f[2] : vs.f[2]) / 4000,
          isC ? c.av : 1.0,
          isC ? c.af : 0.0,
          isC ? c.ah : 0.08 + 0.15 * (1 - eff),
          isC ? 1.0 : 0.0,
          prog,
          (vs.midi - 48) / 36,
          eff,
          enun,
          leg,
        ];
        const y = [
          ...curH,
          ...curN,
          voicedAmp,
          aperiod,
          Math.max(-0.45, Math.min(0.45, microSt)),
          0.35 + 0.5 * (1 - eff),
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
        const atk = kind === 'brass' ? (leg ? 0.025 : 0.045) : kind === 'wind' ? (leg ? 0.018 : 0.032) : (leg ? 0.04 : 0.065);
        const env = gate ? (1 - Math.exp(-age / atk)) : Math.exp(-relAge / 0.055);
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
// Domain 4: Neural-DDSP v2 GM Timbre Pack (Trained directly on ui/samples.wav!)
// EXACT alignment with SynthParts.h DdspExciter::stepControl:
// Inputs (10):  [progNorm, famNorm, midiNorm, drive, ageNorm, held, bright, breath, warmth, vibrato]
// Outputs (28): [hBandDb[16] (-56..+2), nBandDb[8] (-64..-4), amp (0.05..1.25), oddEven (0.05..0.95), aperiod (0.04..0.80), bodyMix (0.08..0.50)]
// =========================================================================
function makeDdspGmSequences(rand) {
  const seqs = [];
  for (const traj of GM_REAL) {
    const progNorm = traj.prog / 127;
    const famNorm = traj.fam / 15;
    const midiNorm = Math.max(0, Math.min(1, (traj.midi - 24) / 72));
    // Include each real recording cleanly (neutral knobs) + 1 varied-dynamics pass for expressive control
    const passes = [
      { drive: 0.85, bright: 0.50, breath: 0.25, warmth: 0.50, vib: 0.25 },
      { drive: 0.45 + 0.65 * rand(), bright: 0.25 + 0.55 * rand(), breath: 0.12 + 0.45 * rand(), warmth: 0.30 + 0.45 * rand(), vib: 0.15 + 0.45 * rand() },
    ];
    for (const c of passes) {
      const seq = [];
      const T = traj.frames.length;
      for (let t = 0; t < T; ++t) {
        const fr = traj.frames[t];
        const ageNorm = Math.min(1, (t * 0.01) / 1.5);
        const held = t < T - 4 ? 1 : 0;
        const hDb = new Array(16);
        for (let b = 0; b < 16; ++b) {
          // Natural acoustic velocity/brightness spectral slope response around 1 kHz (band ~7)
          const slope = (b - 7) * 0.35 * ((c.drive - 0.8) * 1.4 + (c.bright - 0.5) * 1.2);
          hDb[b] = Math.max(-56, Math.min(1, fr.hBandDb[b] + slope));
        }
        const nDb = new Array(8);
        for (let b = 0; b < 8; ++b) {
          const nShift = (c.breath - 0.25) * 7.0;
          nDb[b] = Math.max(-64, Math.min(-5, fr.nBandDb[b] + nShift));
        }
        const famHot = new Array(16).fill(0);
        famHot[traj.fam] = 1;
        const sub = traj.prog % 8;
        const a1 = 2 * Math.PI * sub / 8, a2 = 4 * Math.PI * sub / 8;
        seq.push({
          x: [
            progNorm, famNorm, midiNorm, c.drive, ageNorm, held, c.bright, c.breath, c.warmth, c.vib,
            ...famHot, Math.sin(a1), Math.cos(a1), Math.sin(a2), Math.cos(a2),
          ],
          y: [
            ...hDb,
            ...nDb,
            Math.max(0.05, Math.min(1.25, fr.amp * (0.65 + 0.45 * c.drive))),
            fr.oddEven,
            Math.max(0.04, Math.min(0.80, fr.aperiodicity)),
            traj.body,
          ],
        });
      }
      seqs.push(seq);
    }
  }
  return seqs;
}

const outArgIdx = process.argv.indexOf('--out');
const OUT_DIR = path.resolve(ROOT, outArgIdx >= 0 ? process.argv[outArgIdx + 1] : 'ui/cards');
const epArgIdx = process.argv.indexOf('--epochs');
const EPOCHS = epArgIdx >= 0 ? Math.max(1, parseInt(process.argv[epArgIdx + 1], 10) || 28) : 28;
const dsArgIdx = process.argv.indexOf('--dataset-dir');
const DS_DIR = dsArgIdx >= 0 ? path.resolve(process.argv[dsArgIdx + 1]) : '';
fs.mkdirSync(OUT_DIR, { recursive: true });

/** Convert extracted 100 Hz WAV frames into optional 28-output VOX-ML sequences when --dataset-dir is provided. */
function wavCorpusToVoxSeqs(dir) {
  const clips = loadWavDirectory(dir, 48);
  const { choirNoise } = VOCAL_REAL;
  return clips.map(({ frames }) => {
    const peakRms = Math.max(1e-4, ...frames.map(f => f.rms));
    return frames.slice(0, 100).map((f, idx) => {
      const amp = Math.min(1, f.rms / peakRms);
      const fric = Math.min(1, f.zcr * 4.5) * (1 - f.voicing * 0.7);
      const isCons = f.voicing < 0.45 ? 1 : 0;
      const hDb = Array.from({ length: 16 }, (_, b) => Math.max(-56, Math.min(0, -b * f.tilt * 1.4)));
      const nDb = Array.from({ length: 8 }, (_, b) => Math.max(-64, Math.min(-6, choirNoise[b] + fric * 12)));
      return {
        x: [f.f1 / 1000, f.f2 / 3000, f.f3 / 4000, f.voicing, fric, (1 - f.voicing) * 0.4, isCons, idx / Math.max(1, frames.length - 1), (f.midi - 48) / 36, amp, 0.72, 0.5],
        y: [...hDb, ...nDb, Math.max(0.05, amp * f.voicing), Math.max(0.08, Math.min(0.7, 0.15 + fric * 0.4)), 0, 0.5],
      };
    });
  });
}

const extraVox = DS_DIR ? wavCorpusToVoxSeqs(DS_DIR) : [];
if (extraVox.length) console.log(`Loaded ${extraVox.length} WAV corpus sequences from ${DS_DIR}`);
console.log(`Real ROM audio loaded: ${GM_REAL.length} instrument trajectories (${GM_REAL.reduce((a, b) => a + b.frames.length, 0)} frames) + ${VOCAL_REAL.vowelSpectra.length} VocalSet sung vowel frames`);

const DDSP_OUT_MIN = [
  ...new Array(16).fill(-56),
  ...new Array(8).fill(-64),
  0.05, 0.05, 0.04, 0.08,
];
const DDSP_OUT_MAX = [
  ...new Array(16).fill(2),
  ...new Array(8).fill(-4),
  1.25, 0.95, 0.80, 0.50,
];
const VOX_OUT_MIN = [
  ...new Array(16).fill(-56),
  ...new Array(8).fill(-64),
  0.05, 0.08, -0.50, 0.0,
];
const VOX_OUT_MAX = [
  ...new Array(16).fill(2),
  ...new Array(8).fill(-6),
  1.15, 0.72, 0.50, 1.0,
];

function makeDdspFamilySequences(famIdx) {
  const famTrajs = GM_REAL.filter(tr => tr.fam === famIdx);
  return rand => {
    const seqs = [];
    for (const traj of famTrajs) {
      const progNorm = traj.prog / 127;
      const sub = traj.prog % 8;
      const subNorm = sub / 7;
      const a1 = 2 * Math.PI * sub / 8, a2 = 4 * Math.PI * sub / 8;
      const midiNorm = Math.max(0, Math.min(1, (traj.midi - 24) / 72));
      const passes = [
        { drive: 0.85, bright: 0.50, breath: 0.25, warmth: 0.50, vib: 0.25 },
        { drive: 0.45 + 0.65 * rand(), bright: 0.25 + 0.55 * rand(), breath: 0.12 + 0.45 * rand(), warmth: 0.30 + 0.45 * rand(), vib: 0.15 + 0.45 * rand() },
      ];
      for (const c of passes) {
        const seq = [];
        const T = traj.frames.length;
        for (let t = 0; t < T; ++t) {
          const fr = traj.frames[t];
          const ageNorm = Math.min(1, (t * 0.01) / 1.5);
          const held = t < T - 4 ? 1 : 0;
          const hDb = new Array(16);
          for (let b = 0; b < 16; ++b) {
            const slope = (b - 7) * 0.35 * ((c.drive - 0.8) * 1.4 + (c.bright - 0.5) * 1.2);
            hDb[b] = Math.max(-56, Math.min(1, fr.hBandDb[b] + slope));
          }
          const nDb = new Array(8);
          for (let b = 0; b < 8; ++b) {
            const nShift = (c.breath - 0.25) * 7.0;
            nDb[b] = Math.max(-64, Math.min(-5, fr.nBandDb[b] + nShift));
          }
          seq.push({
            x: [
              progNorm, subNorm, midiNorm, c.drive, ageNorm, held, c.bright, c.breath, c.warmth, c.vib,
              Math.sin(a1), Math.cos(a1), Math.sin(a2), Math.cos(a2),
            ],
            y: [
              ...hDb,
              ...nDb,
              Math.max(0.05, Math.min(1.25, fr.amp * (0.65 + 0.45 * c.drive))),
              fr.oddEven,
              Math.max(0.04, Math.min(0.80, fr.aperiodicity)),
              traj.body,
            ],
          });
        }
        seqs.push(seq);
      }
    }
    return seqs;
  };
}

const onlyFamFlag = process.argv.includes('--families-only');
const skipCore = onlyFamFlag;

const CARDS = skipCore ? [] : [
  {
    role: 0, name: 'vox-ml.bin', inDim: 12, hidDim: 64, outDim: 28, seed: 8801,
    outMin: VOX_OUT_MIN, outMax: VOX_OUT_MAX,
    makeSequences: makeVoxSequences,
    extraSeqs: extraVox,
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
    role: 4, name: 'ddsp-gm.bin', inDim: 30, hidDim: 64, outDim: 28, seed: 8805,
    outMin: DDSP_OUT_MIN, outMax: DDSP_OUT_MAX,
    makeSequences: makeDdspGmSequences,
  },
];

for (let fam = 0; fam < 16; ++fam) {
  CARDS.push({
    role: 5 + fam,
    name: `ddsp-fam-${fam}.bin`,
    inDim: 14,
    hidDim: 48,
    outDim: 28,
    seed: 8900 + fam,
    outMin: DDSP_OUT_MIN,
    outMax: DDSP_OUT_MAX,
    makeSequences: makeDdspFamilySequences(fam),
  });
}

let totalBytes = 0;
for (const cfg of CARDS) {
  const res = trainAndPack({ ...cfg, epochs: EPOCHS });
  const outPath = path.join(OUT_DIR, res.name);
  fs.writeFileSync(outPath, res.buf);
  totalBytes += res.buf.length;
  console.log(`trained ${res.name.padEnd(18)} role=${res.role} size=${(res.buf.length / 1024).toFixed(1).padStart(5)} KB  frames=${res.frames}  qRMSE=${res.initRmse.toFixed(4)} -> ${res.rmse.toFixed(4)}`);
}
console.log(`Total PlayerNet ROM pack: ${(totalBytes / 1024).toFixed(1)} KB (${CARDS.length} cards in ${path.relative(ROOT, OUT_DIR)})`);
