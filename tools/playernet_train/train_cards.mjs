#!/usr/bin/env node
// STELLATE 88: PlayerNet Offline Trainer & S88PNET1 int8 ROM Card Packer
// Trains compact 100 Hz GRU+Linear neural controller models for:
//   1: player-brass.bin — Brass lip tension, breath surge, & legato slur articulation
//   2: player-wind.bin  — Woodwind embouchure, air jet/reed pressure, & tongue release
//   3: player-bow.bin   — Bowed string pressure, velocity, & rosin transient phrasing
//   4: ddsp-gm.bin      — Lightweight Neural-DDSP spectral/noise trajectories for expressive GM voices
//
// Usage: PYTHON=... node tools/playernet_train/train_cards.mjs [--out build/cards] [--compare]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { extractGmRealTrajectories } from './rom_extractor.mjs';
import { ddspSequence, playerSequence } from './targets.mjs';
import { score } from './score.mjs';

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
  const c = Math.max(.02, Math.min(.98, u));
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
function trainAndPack({ role, name, inDim, hidDim, outDim, outMin, outMax, seed, seqs, epochs, lr = 0.012 }) {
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
  let { wout, bout } = solveRidge(initFwd.H, initFwd.L, hidDim, outDim, .8);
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
            // One level channel competes with 24 spectral channels. For
            // attack-sensitive families give that curve a separate weight.
            const weight = o === 24 && [13,14,16].includes(role) ? (t < 10 ? 8 : 4) : 1;
            const gOut = weight * (pr[o] - tgt[o]);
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
const {values:opts} = parseArgs({options:{
  out:{type:'string', default:'ui/cards'}, compare:{type:'boolean'},
  seed:{type:'string', default:'8801'}, epochs:{type:'string'},
}});
const seed = Number(opts.seed), override = Number(opts.epochs);
if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff ||
    (opts.epochs !== undefined && (!Number.isSafeInteger(override) || override < 1))) throw Error('Invalid seed or epoch count');
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(ROOT, opts.out);
const sha = data => createHash('sha256').update(data).digest('hex');
const manifest = fs.readFileSync(path.join(here, 'sources.json'));
const sources = Object.fromEntries(JSON.parse(manifest).sources.map(s => [s.id, s]));
// This subprocess verifies the complete inventory before either extractor runs.
const notes = JSON.parse(execFileSync(process.env.PYTHON || 'python3', [path.join(here, 'notes.py')],
  {maxBuffer: 32*1024*1024}));
const zones = extractGmRealTrajectories(ROOT, sources);
fs.mkdirSync(out, {recursive:true});
const players = ['', 'brass', 'wind', 'bow'];
for (let role = 1; role <= 20; ++role) {
  const player = players[role], family = role-5;
  const name = player ? 'player-'+player : role === 4 ? 'ddsp-gm' : 'ddsp-fam-'+family;
  const seqs = [], test = [], training = new Set(), held = new Set();
  for (const row of player ? notes : zones) {
    const s = sources[row.source];
    if (player ? s.player !== player : role !== 4 && row.fam !== family) continue;
    if (role === 4 && row.augmented) continue;
    const isTest = player ? s.playerSplit === 'test' : row.test;
    (isTest ? held : training).add(row.source);
    if (!isTest && [52,53].includes(row.prog)) training.add('vocalset');
    const seq = player ? playerSequence(row, role === 3) : ddspSequence(row, role === 4);
    (isTest ? test : seqs).push(seq);
  }
  if (!test.length || !seqs.length) throw Error('Empty split: '+name);
  const shape = player ? {
    inDim:8, hidDim:24, outDim:6, outMin:[0,role===3 ? 0 : -.5,0,0,-.5,0],
    outMax:[1,role===3 ? 1 : .5,1,1,.5,1],
  } : {inDim:role===4 ? 30 : 14, hidDim:role===4 ? 64 : 48, outDim:28,
    outMin:DDSP_OUT_MIN, outMax:DDSP_OUT_MAX};
  // Family 5 needed a restart. Reeds converged more slowly than the other families.
  const offset = family === 5 ? 500 : 0;
  const epochs = override || (family === 8 ? 36 : [9,11,12,15].includes(family) ? 24 : 12);
  const cfg = {name, role, seqs, ...shape, seed:(seed+role+offset)>>>0, epochs};
  const {buf, frames, rmse} = trainAndPack(cfg);
  const card = {name, sha256:sha(buf), manifest:sha(manifest), training:[...training],
    held:[...held], baseSeed:seed, seed:cfg.seed, epochs, frames, normalizedTrainRMSE:rmse,
    programs:player ? [...training].map(id => sources[id].program).filter((p,i,a) => a.indexOf(p) === i)
      : role === 4 ? '0-127' : [8*family,8*family+7],
    units:'MAE: dB per band, peak-normalized level (attack 0-100 ms, level all frames)',
    bands:player ? ['fundamental','partials 2-5','upper'] : 'harmonic 0-15 then noise 0-7',
    errors:score(buf, role, test)};
  if (opts.compare) {
    const old = fs.readFileSync(path.join(ROOT,'build/before',name+'.bin'));
    if (old.length !== buf.length) throw Error('Changed card size');
    card.baseline = {sha256:sha(old), ...score(old, role, test)};
  }
  const brief = e => [e.spectral,e.attack,e.level].map(v => v.toFixed(4)).join(' ');
  console.log(name, card.baseline ? brief(card.baseline)+' ->' : '', brief(card.errors));
  if (card.baseline && ['spectral','attack','level'].some(k => card.errors[k] > card.baseline[k]))
    throw Error('Held-out regression: '+name);
  fs.writeFileSync(path.join(out, name+'.bin'), buf);
  fs.writeFileSync(path.join(out, name+'.card.json'), JSON.stringify(card, null, 2)+'\n');
}
