// Stellate 88 — Reed-Solomon Optical Floppy Softstrip Encoder & Decoder
// Renders a full S88B1 song onto a 1024x1024 3.5" Stellate 88 floppy PNG
// using a Cauzin Softstrip-inspired optical grid (4 corner finder targets,
// left/right 4-level luminance calibration strips, 3x-redundant B&W header,
// XOR data whitening, and interleaved Reed-Solomon GF(256) parity).
// Designed to survive JPEG recompression, chroma subsampling, and resizing.
// Exposes window.S88Floppy (and module.exports for Node testing).
(function (root) {
'use strict';

// ======================================================================= GF(256) + REED-SOLOMON (prim 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGF() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}
function gfDiv(a, b) {
  if (a === 0) return 0;
  return GF_EXP[(GF_LOG[a] + 255 - GF_LOG[b]) % 255];
}
function gfInv(a) {
  return GF_EXP[255 - GF_LOG[a]];
}
function gfPow(a, p) {
  if (a === 0) return p === 0 ? 1 : 0;
  return GF_EXP[(GF_LOG[a] * p) % 255];
}
function polyMul(p, q) {
  const r = new Uint8Array(p.length + q.length - 1);
  for (let i = 0; i < p.length; i++) {
    if (!p[i]) continue;
    for (let j = 0; j < q.length; j++) r[i + j] ^= gfMul(p[i], q[j]);
  }
  return r;
}
function polyAdd(p, q) {
  const n = Math.max(p.length, q.length);
  const r = new Uint8Array(n);
  for (let i = 0; i < p.length; i++) r[i + n - p.length] ^= p[i];
  for (let i = 0; i < q.length; i++) r[i + n - q.length] ^= q[i];
  return r;
}
function polyScale(p, s) {
  const r = new Uint8Array(p.length);
  for (let i = 0; i < p.length; i++) r[i] = gfMul(p[i], s);
  return r;
}
function polyEval(p, x) {
  let y = p[0];
  for (let i = 1; i < p.length; i++) y = gfMul(y, x) ^ p[i];
  return y;
}
function rsGenerator(nsym) {
  let g = new Uint8Array([1]);
  for (let i = 0; i < nsym; i++) g = polyMul(g, new Uint8Array([1, GF_EXP[i]]));
  return g;
}
function rsEncode(msg, nsym) {
  const gen = rsGenerator(nsym);
  const out = new Uint8Array(msg.length + nsym);
  out.set(msg, 0);
  for (let i = 0; i < msg.length; i++) {
    const coef = out[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) out[i + j] ^= gfMul(gen[j], coef);
    }
  }
  out.set(msg, 0);
  return out;
}
function rsSyndromes(cw, nsym) {
  const synd = new Uint8Array(nsym);
  let hasErr = false;
  for (let i = 0; i < nsym; i++) {
    const s = polyEval(cw, GF_EXP[i]);
    synd[i] = s;
    if (s !== 0) hasErr = true;
  }
  return { synd, hasErr };
}
function rsErrorLocator(synd, nsym) {
  // Berlekamp-Massey (high-degree-first representation)
  let errLoc = new Uint8Array([1]);
  let oldLoc = new Uint8Array([1]);
  for (let i = 0; i < nsym; i++) {
    let delta = synd[i];
    for (let j = 1; j < errLoc.length; j++) {
      delta ^= gfMul(errLoc[errLoc.length - 1 - j], synd[i - j]);
    }
    const shifted = new Uint8Array(oldLoc.length + 1);
    shifted.set(oldLoc, 0);
    oldLoc = shifted;
    if (delta !== 0) {
      if (oldLoc.length > errLoc.length) {
        const newLoc = polyScale(oldLoc, delta);
        oldLoc = polyScale(errLoc, gfInv(delta));
        errLoc = newLoc;
      }
      errLoc = polyAdd(errLoc, polyScale(oldLoc, delta));
    }
  }
  // Trim leading zeros
  let nz = 0;
  while (nz < errLoc.length && errLoc[nz] === 0) nz++;
  return errLoc.subarray(nz);
}
function rsFindErrors(errLoc, n) {
  const errs = errLoc.length - 1;
  const pos = [];
  for (let i = 0; i < n; i++) {
    // Test X_i = alpha^i (corresponding to codeword index n - 1 - i)
    if (polyEval(errLoc, gfInv(GF_EXP[i])) === 0) pos.push(n - 1 - i);
  }
  if (pos.length !== errs) return null;
  return pos;
}
function rsErrorEvaluator(syndRev, errLoc, nsym) {
  // syndRev = [s_{nsym-1}, ..., s_0]
  const prod = polyMul(syndRev, errLoc);
  return prod.subarray(prod.length - (nsym + 1));
}
function rsDecode(cwIn, nsym) {
  const cw = new Uint8Array(cwIn);
  const n = cw.length;
  const { synd, hasErr } = rsSyndromes(cw, nsym);
  if (!hasErr) return { ok: true, data: cw.subarray(0, n - nsym), corrected: 0 };

  const errLoc = rsErrorLocator(synd, nsym);
  const numErr = errLoc.length - 1;
  if (numErr * 2 > nsym || numErr <= 0) {
    return { ok: false, data: cw.subarray(0, n - nsym), corrected: 0, error: 'Too many errors (' + numErr + ')' };
  }
  const errPos = rsFindErrors(errLoc, n);
  if (!errPos) {
    return { ok: false, data: cw.subarray(0, n - nsym), corrected: 0, error: 'Could not locate errors' };
  }
  // Build syndrome polynomial high-degree first: S(x) = s_{nsym-1}*x^{nsym-1} + ... + s_0
  const syndRev = new Uint8Array(nsym);
  for (let i = 0; i < nsym; i++) syndRev[i] = synd[nsym - 1 - i];
  // Error evaluator Omega(x) = S(x) * Lambda(x) mod x^{nsym}
  const prod = polyMul(syndRev, errLoc);
  const omega = prod.subarray(Math.max(0, prod.length - nsym));
  // Compute X_i = alpha^{n - 1 - errPos[i]}
  const X = errPos.map(p => GF_EXP[n - 1 - p]);
  for (let i = 0; i < X.length; i++) {
    const XiInv = gfInv(X[i]);
    let denom = 1;
    for (let j = 0; j < X.length; j++) {
      if (i === j) continue;
      denom = gfMul(denom, 1 ^ gfMul(XiInv, X[j]));
    }
    if (denom === 0) return { ok: false, data: cw.subarray(0, n - nsym), corrected: 0, error: 'Singular Forney' };
    const y = polyEval(omega, XiInv);
    const mag = gfDiv(y, denom);
    cw[errPos[i]] ^= mag;
  }
  const check = rsSyndromes(cw, nsym);
  if (check.hasErr) {
    return { ok: false, data: cw.subarray(0, n - nsym), corrected: 0, error: 'Residual syndrome' };
  }
  return { ok: true, data: cw.subarray(0, n - nsym), corrected: errPos.length };
}

// ======================================================================= INTERLEAVING + WHITENING + CRC8
function crc8(bytes, end) {
  let c = 0;
  const n = end != null ? end : bytes.length;
  for (let i = 0; i < n; i++) {
    c ^= bytes[i];
    for (let b = 0; b < 8; b++) c = (c & 0x80) ? (((c << 1) ^ 0x07) & 0xff) : ((c << 1) & 0xff);
  }
  return c;
}

function whiten(bytes) {
  const out = new Uint8Array(bytes.length);
  let x = 0x5388beef;
  for (let i = 0; i < bytes.length; i++) {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17; x >>>= 0;
    x ^= x << 5; x >>>= 0;
    out[i] = bytes[i] ^ (x & 0xff);
  }
  return out;
}

function rsBlockParams(payloadLen) {
  const numBlocks = Math.max(1, Math.ceil(payloadLen / 203));
  const dataPerBlock = Math.max(1, Math.ceil(payloadLen / numBlocks));
  const nsym = Math.max(16, Math.min(52, Math.ceil(dataPerBlock * 0.256)));
  const cwLen = dataPerBlock + nsym;
  return { numBlocks, dataPerBlock, nsym, cwLen, totalBytes: numBlocks * cwLen, fecPct: Math.round((nsym / cwLen) * 100) };
}

function rsEncodeInterleaved(payload) {
  const p = rsBlockParams(payload.length);
  const blocks = [];
  for (let b = 0; b < p.numBlocks; b++) {
    const msg = new Uint8Array(p.dataPerBlock);
    const start = b * p.dataPerBlock;
    const end = Math.min(payload.length, start + p.dataPerBlock);
    if (end > start) msg.set(payload.subarray(start, end), 0);
    blocks.push(rsEncode(msg, p.nsym));
  }
  const stream = new Uint8Array(p.totalBytes);
  let k = 0;
  for (let i = 0; i < p.cwLen; i++) {
    for (let b = 0; b < p.numBlocks; b++) stream[k++] = blocks[b][i];
  }
  return { stream: whiten(stream), params: p };
}

function rsDecodeInterleaved(streamWhitened, payloadLen) {
  const p = rsBlockParams(payloadLen);
  if (streamWhitened.length < p.totalBytes) {
    return { ok: false, error: 'Stream truncated (' + streamWhitened.length + ' < ' + p.totalBytes + ')' };
  }
  const stream = whiten(streamWhitened.subarray(0, p.totalBytes));
  const out = new Uint8Array(payloadLen);
  let totalCorrected = 0;
  let k = 0;
  const blocks = Array.from({ length: p.numBlocks }, () => new Uint8Array(p.cwLen));
  for (let i = 0; i < p.cwLen; i++) {
    for (let b = 0; b < p.numBlocks; b++) blocks[b][i] = stream[k++];
  }
  for (let b = 0; b < p.numBlocks; b++) {
    const res = rsDecode(blocks[b], p.nsym);
    if (!res.ok) return { ok: false, error: 'RS block ' + b + '/' + p.numBlocks + ' failed: ' + (res.error || 'uncorrectable'), corrected: totalCorrected };
    totalCorrected += res.corrected;
    const start = b * p.dataPerBlock;
    const copyLen = Math.min(p.dataPerBlock, payloadLen - start);
    if (copyLen > 0) out.set(res.data.subarray(0, copyLen), start);
  }
  return { ok: true, bytes: out, corrected: totalCorrected, params: p };
}

// ======================================================================= OPTICAL GEOMETRY CONSTANTS
// Canonical coordinate space has origin at TL finder center (0, 0):
//   TL = (0, 0), TR = (SPAN_W, 0), BL = (0, SPAN_H), BR = (SPAN_W, SPAN_H)
// Inside the 1024x1024 floppy canvas:
//   Floppy shell: x=72..952, y=54..970 (880x916)
//   Paper label:  x=108..916, y=282..940 (808x658)
//   Title header: y=282..348 (66px)
//   Optical zone: x=108..916, y=348..914 (808x566)
//   TL center:    (132, 372), TR: (892, 372), BL: (132, 884), BR: (892, 884)
const CANVAS_W = 1024;
const CANVAS_H = 1024;
const OPT_TL_X = 132;
const OPT_TL_Y = 372;
const SPAN_W = 760;
const SPAN_H = 512;
const FINDER_OUTER = 28; // 1:1:3:1:1 -> 4B, 4W, 12B, 4W, 4B

// Header band in canonical coords (relative to TL center)
const HDR_X0 = 56;
const HDR_CELL_W = 6.75; // 96 bits * 6.75 = 648px -> ends at 704
const HDR_BANDS_Y = [6, 16, 26]; // 3 redundant rows, each 8px tall
const HDR_BAND_H = 8;

// Data grid box in canonical coords
const DATA_X0 = 54;
const DATA_Y0 = 42;
const DATA_MAX_W = 652;
const DATA_MAX_H = 446;

// Left & Right 4-level luminance calibration strips in canonical coords
const CAL_LEFT_X = 24;
const CAL_RIGHT_X = SPAN_W - 44; // 716
const CAL_W = 20;
const CAL_Y0 = 42;
const CAL_H = 446;
const GREY_LEVELS = [0, 85, 170, 255]; // 00, 01, 10, 11 (pure luma, survives JPEG 4:2:0)

// Density profiles ordered toughest -> highest capacity
const PROFILES = [
  { mode: 1, label: 'BW', cellPx: 4 }, // 1 bit/cell
  { mode: 2, label: 'G4', cellPx: 4 }, // 2 bits/cell
  { mode: 2, label: 'G4', cellPx: 3 }, // 2 bits/cell
  { mode: 2, label: 'G4', cellPx: 2 }, // 2 bits/cell
];

function profileCapacity(prof) {
  const cols = Math.floor(DATA_MAX_W / prof.cellPx);
  const rows = Math.floor(DATA_MAX_H / prof.cellPx);
  const bpc = prof.mode === 2 ? 2 : 1;
  const rawBytes = Math.floor((cols * rows * bpc) / 8);
  return { cols, rows, bpc, rawBytes };
}

function chooseProfile(totalRsBytes, forceMode) {
  for (const prof of PROFILES) {
    if (forceMode === 'BW' && prof.mode !== 1) continue;
    if (forceMode === 'G4' && prof.mode !== 2) continue;
    if (forceMode === 'G4-4' && (prof.mode !== 2 || prof.cellPx !== 4)) continue;
    if (forceMode === 'G4-3' && (prof.mode !== 2 || prof.cellPx !== 3)) continue;
    const cap = profileCapacity(prof);
    if (totalRsBytes <= cap.rawBytes) return Object.assign({}, prof, cap);
  }
  return null;
}

function buildHeaderBytes(mode, cellPx, cols, rows, payloadLen) {
  const h = new Uint8Array(12);
  h[0] = 0x53; // 'S'
  h[1] = 0x38; // '8'
  h[2] = 1;    // version
  h[3] = mode; // 1=BW, 2=G4
  h[4] = cellPx;
  h[5] = (cols >>> 8) & 0xff;
  h[6] = cols & 0xff;
  h[7] = (rows >>> 8) & 0xff;
  h[8] = rows & 0xff;
  h[9] = (payloadLen >>> 8) & 0xff;
  h[10] = payloadLen & 0xff;
  h[11] = crc8(h, 11);
  return h;
}

function parseHeaderBytes(h) {
  if (!h || h.length !== 12) return null;
  if (h[0] !== 0x53 || h[1] !== 0x38) return null;
  if (h[2] !== 1) return null;
  if (h[3] !== 1 && h[3] !== 2) return null;
  if (h[4] < 2 || h[4] > 6) return null;
  if (crc8(h, 11) !== h[11]) return null;
  const cols = (h[5] << 8) | h[6];
  const rows = (h[7] << 8) | h[8];
  const payloadLen = (h[9] << 8) | h[10];
  if (cols < 8 || cols > 400 || rows < 8 || rows > 300 || payloadLen < 1) return null;
  return { version: h[2], mode: h[3], cellPx: h[4], cols, rows, payloadLen };
}

// ======================================================================= PIXEL-BUFFER ENCODER (Node + Browser)
function fillRectRGBA(buf, w, h, x, y, rw, rh, r, g, b) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(w, Math.round(x + rw));
  const y1 = Math.min(h, Math.round(y + rh));
  for (let py = y0; py < y1; py++) {
    let idx = (py * w + x0) * 4;
    for (let px = x0; px < x1; px++) {
      buf[idx++] = r; buf[idx++] = g; buf[idx++] = b; buf[idx++] = 255;
    }
  }
}

function drawFinderRGBA(buf, w, h, cx, cy) {
  // 28x28 bullseye: 4B, 4W, 12B, 4W, 4B (1:1:3:1:1 ratio)
  fillRectRGBA(buf, w, h, cx - 14, cy - 14, 28, 28, 0, 0, 0);
  fillRectRGBA(buf, w, h, cx - 10, cy - 10, 20, 20, 255, 255, 255);
  fillRectRGBA(buf, w, h, cx - 6, cy - 6, 12, 12, 0, 0, 0);
}

function encodeFloppyOpticalPixels(payloadBytes, opts) {
  const forceMode = opts && opts.density && opts.density !== 'AUTO' ? opts.density : null;
  const { stream, params } = rsEncodeInterleaved(payloadBytes);
  const prof = chooseProfile(stream.length, forceMode);
  if (!prof) {
    throw new Error('Song too large for optical floppy (' + payloadBytes.length + ' B raw, ' + stream.length + ' B RS)');
  }
  const hdr = buildHeaderBytes(prof.mode, prof.cellPx, prof.cols, prof.rows, payloadBytes.length);

  // Full optical strip image covers the paper optical zone (808x566)
  const w = CANVAS_W;
  const h = CANVAS_H;
  const rgba = new Uint8ClampedArray(w * h * 4);
  // Fill pure white quiet zone across entire optical box
  fillRectRGBA(rgba, w, h, 108, 348, 808, 566, 255, 255, 255);

  const ox = OPT_TL_X;
  const oy = OPT_TL_Y;

  // 4 corner finder targets
  drawFinderRGBA(rgba, w, h, ox, oy);
  drawFinderRGBA(rgba, w, h, ox + SPAN_W, oy);
  drawFinderRGBA(rgba, w, h, ox, oy + SPAN_H);
  drawFinderRGBA(rgba, w, h, ox + SPAN_W, oy + SPAN_H);

  // Tiny edge timing tick bars between finders for classic Cauzin Softstrip feel (outside data grid)
  for (let u = 48; u <= SPAN_W - 48; u += 16) {
    fillRectRGBA(rgba, w, h, ox + u, oy + SPAN_H + 6, 8, 4, 0, 0, 0);
  }

  // Left & right 4-level luminance calibration strips (00, 01, 10, 11)
  const segH = CAL_H / 4;
  for (let s = 0; s < 4; s++) {
    const g = GREY_LEVELS[s];
    const y = oy + CAL_Y0 + s * segH;
    // Black hairline border around the white swatch so it reads clearly visually
    if (s === 3) {
      fillRectRGBA(rgba, w, h, ox + CAL_LEFT_X, y, CAL_W, segH, 200, 200, 200);
      fillRectRGBA(rgba, w, h, ox + CAL_LEFT_X + 1, y + 1, CAL_W - 2, segH - 2, 255, 255, 255);
      fillRectRGBA(rgba, w, h, ox + CAL_RIGHT_X, y, CAL_W, segH, 200, 200, 200);
      fillRectRGBA(rgba, w, h, ox + CAL_RIGHT_X + 1, y + 1, CAL_W - 2, segH - 2, 255, 255, 255);
    } else {
      fillRectRGBA(rgba, w, h, ox + CAL_LEFT_X, y, CAL_W, segH, g, g, g);
      fillRectRGBA(rgba, w, h, ox + CAL_RIGHT_X, y, CAL_W, segH, g, g, g);
    }
  }

  // 3x-redundant B&W header (96 bits = 12 bytes)
  for (let band = 0; band < HDR_BANDS_Y.length; band++) {
    const by = oy + HDR_BANDS_Y[band];
    for (let bit = 0; bit < 96; bit++) {
      const byteVal = hdr[bit >>> 3];
      const on = (byteVal >>> (7 - (bit & 7))) & 1;
      const g = on ? 0 : 255; // 1 = black, 0 = white
      const bx0 = Math.round(ox + HDR_X0 + bit * HDR_CELL_W);
      const bx1 = Math.round(ox + HDR_X0 + (bit + 1) * HDR_CELL_W);
      fillRectRGBA(rgba, w, h, bx0, by, bx1 - bx0, HDR_BAND_H, g, g, g);
    }
  }

  // Center the data grid cleanly inside [DATA_X0..DATA_X0+DATA_MAX_W, DATA_Y0..DATA_Y0+DATA_MAX_H]
  const gridW = prof.cols * prof.cellPx;
  const gridH = prof.rows * prof.cellPx;
  const gx0 = ox + DATA_X0 + Math.floor((DATA_MAX_W - gridW) / 2);
  const gy0 = oy + DATA_Y0 + Math.floor((DATA_MAX_H - gridH) / 2);

  // Subtle 1px frame outside the quiet margin around the grid (optional crispness)
  const totalCells = prof.cols * prof.rows;
  let byteIdx = 0;
  let bitPos = 0; // MSB-first
  // Fill unused trailing cells with deterministic whitened pattern
  let padX = 0x9e3779b9;
  for (let c = 0; c < totalCells; c++) {
    const row = Math.floor(c / prof.cols);
    const col = c % prof.cols;
    let sym = 0;
    if (prof.mode === 1) {
      if (byteIdx < stream.length) {
        sym = (stream[byteIdx] >>> (7 - bitPos)) & 1;
        bitPos++;
        if (bitPos === 8) { bitPos = 0; byteIdx++; }
      } else {
        padX ^= padX << 13; padX >>>= 0; padX ^= padX >>> 17; padX ^= padX << 5;
        sym = padX & 1;
      }
      const g = sym ? 0 : 255;
      fillRectRGBA(rgba, w, h, gx0 + col * prof.cellPx, gy0 + row * prof.cellPx, prof.cellPx, prof.cellPx, g, g, g);
    } else {
      if (byteIdx < stream.length) {
        sym = (stream[byteIdx] >>> (6 - bitPos)) & 3;
        bitPos += 2;
        if (bitPos === 8) { bitPos = 0; byteIdx++; }
      } else {
        padX ^= padX << 13; padX >>>= 0; padX ^= padX >>> 17; padX ^= padX << 5;
        sym = padX & 3;
      }
      const g = GREY_LEVELS[sym];
      fillRectRGBA(rgba, w, h, gx0 + col * prof.cellPx, gy0 + row * prof.cellPx, prof.cellPx, prof.cellPx, g, g, g);
    }
  }

  return {
    width: w,
    height: h,
    rgba,
    meta: {
      mode: prof.label,
      cellPx: prof.cellPx,
      cols: prof.cols,
      rows: prof.rows,
      rawBytes: payloadBytes.length,
      rsBytes: stream.length,
      capacityBytes: prof.rawBytes,
      fillPct: Math.round((stream.length / prof.rawBytes) * 100),
      fecPct: params.fecPct,
      blocks: params.numBlocks,
      nsym: params.nsym,
      gridRect: { x: gx0, y: gy0, w: gridW, h: gridH },
    },
  };
}

// ======================================================================= 4-POINT HOMOGRAPHY
function solveLinear8(A, b) {
  const n = 8;
  const M = A.map((row, i) => row.concat([b[i]]));
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-12) return null;
    const tmp = M[col]; M[col] = M[pivot]; M[pivot] = tmp;
    const div = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map(row => row[n]);
}

function buildHomography(srcPts, dstPts) {
  // Maps canonical (u, v) -> image (x, y)
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const u = srcPts[i][0], v = srcPts[i][1];
    const x = dstPts[i][0], y = dstPts[i][1];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }
  const h = solveLinear8(A, b);
  if (!h) return null;
  return (u, v) => {
    const denom = h[6] * u + h[7] * v + 1;
    return [
      (h[0] * u + h[1] * v + h[2]) / denom,
      (h[3] * u + h[4] * v + h[5]) / denom,
    ];
  };
}

// ======================================================================= FINDER DETECTION (1:1:3:1:1)
function ratioCheck(c0, c1, c2, c3, c4) {
  const total = c0 + c1 + c2 + c3 + c4;
  if (total < 7) return false;
  const mod = total / 7;
  const maxVar = mod * 0.62;
  return (
    Math.abs(mod - c0) < maxVar &&
    Math.abs(mod - c1) < maxVar &&
    Math.abs(3 * mod - c2) < maxVar * 2.1 &&
    Math.abs(mod - c3) < maxVar &&
    Math.abs(mod - c4) < maxVar
  );
}

function crossCheckVert(luma, w, h, cx, cy, maxRun, thresh) {
  const x = Math.round(cx);
  const y0 = Math.round(cy);
  if (x < 0 || x >= w || y0 < 0 || y0 >= h || luma[y0 * w + x] >= thresh) return null;
  const c = [0, 0, 0, 0, 0];
  let y = y0;
  while (y >= 0 && luma[y * w + x] < thresh) { c[2]++; y--; }
  while (y >= 0 && luma[y * w + x] >= thresh) { c[1]++; y--; }
  while (y >= 0 && luma[y * w + x] < thresh) { c[0]++; y--; }
  if (c[0] === 0 || c[1] === 0) return null;
  const yTop = y + 1;
  y = y0 + 1;
  while (y < h && luma[y * w + x] < thresh) { c[2]++; y++; }
  while (y < h && luma[y * w + x] >= thresh) { c[3]++; y++; }
  while (y < h && luma[y * w + x] < thresh) { c[4]++; y++; }
  if (c[3] === 0 || c[4] === 0) return null;
  const total = c[0] + c[1] + c[2] + c[3] + c[4];
  if (Math.abs(total - maxRun) > maxRun * 0.55) return null;
  if (!ratioCheck(c[0], c[1], c[2], c[3], c[4])) return null;
  const yBot = y - 1;
  return { cy: yTop + c[0] + c[1] + c[2] / 2, size: total };
}

function findFinders(luma, w, h) {
  // Compute adaptive threshold (midpoint of 5th and 95th percentile sample)
  const samples = [];
  const stepS = Math.max(1, Math.floor((w * h) / 4096));
  for (let i = 0; i < w * h; i += stepS) samples.push(luma[i]);
  samples.sort((a, b) => a - b);
  const dark = samples[Math.floor(samples.length * 0.05)] || 0;
  const bright = samples[Math.floor(samples.length * 0.95)] || 255;
  const thresh = (dark + bright) * 0.48;

  const candidates = [];
  const rowStep = Math.max(1, Math.floor(h / 512));
  for (let y = 0; y < h; y += rowStep) {
    const rowOff = y * w;
    const state = [0, 0, 0, 0, 0];
    let idx = 0;
    for (let x = 0; x < w; x++) {
      const isBlack = luma[rowOff + x] < thresh;
      if (isBlack) {
        if ((idx & 1) === 1) idx++;
        state[idx]++;
      } else {
        if ((idx & 1) === 0) {
          if (idx === 4) {
            if (ratioCheck(state[0], state[1], state[2], state[3], state[4])) {
              const total = state[0] + state[1] + state[2] + state[3] + state[4];
              const cx = x - state[4] - state[3] - state[2] / 2;
              const vc = crossCheckVert(luma, w, h, cx, y, total, thresh);
              if (vc) {
                const mod = (total + vc.size) / 2;
                let merged = false;
                for (const cand of candidates) {
                  if (Math.hypot(cand.x - cx, cand.y - vc.cy) < Math.max(cand.size, mod) * 0.55) {
                    cand.x = (cand.x * cand.n + cx) / (cand.n + 1);
                    cand.y = (cand.y * cand.n + vc.cy) / (cand.n + 1);
                    cand.size = (cand.size * cand.n + mod) / (cand.n + 1);
                    cand.n++;
                    merged = true;
                    break;
                  }
                }
                if (!merged) candidates.push({ x: cx, y: vc.cy, size: mod, n: 1 });
              }
            }
            state[0] = state[2]; state[1] = state[3]; state[2] = state[4];
            state[3] = 1; state[4] = 0; idx = 3;
          } else {
            idx++;
            state[idx]++;
          }
        } else {
          state[idx]++;
        }
      }
    }
  }

  // Refine each candidate center using exact centroid of its inner dark square
  for (const cand of candidates) {
    const rad = Math.max(3, Math.round(cand.size * 0.25));
    let sx = 0, sy = 0, sw = 0;
    const x0 = Math.max(0, Math.floor(cand.x - rad));
    const x1 = Math.min(w - 1, Math.ceil(cand.x + rad));
    const y0 = Math.max(0, Math.floor(cand.y - rad));
    const y1 = Math.min(h - 1, Math.ceil(cand.y + rad));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        if (luma[py * w + px] < thresh) {
          const wt = thresh - luma[py * w + px];
          sx += px * wt; sy += py * wt; sw += wt;
        }
      }
    }
    if (sw > 0) { cand.x = sx / sw; cand.y = sy / sw; }
  }

  // Filter out weak stray false positives; keep strongest 4 forming a valid rectangle matching SPAN_W:SPAN_H
  candidates.sort((a, b) => b.n - a.n);
  const top = candidates.slice(0, 16).filter(c => c.n >= 2);
  if (top.length < 4) return null;

  // Pick 4 corners forming the cleanest rectangle closest to SPAN_W / SPAN_H aspect ratio
  let best = null;
  let bestScore = -1;
  const expectedAspect = SPAN_W / SPAN_H; // ~1.484
  for (let i = 0; i < top.length; i++) {
    for (let j = i + 1; j < top.length; j++) {
      for (let k = j + 1; k < top.length; k++) {
        for (let m = k + 1; m < top.length; m++) {
          const q = [top[i], top[j], top[k], top[m]];
          const sizes = q.map(p => p.size);
          const avgSz = (sizes[0] + sizes[1] + sizes[2] + sizes[3]) / 4;
          if (sizes.some(s => Math.abs(s - avgSz) > avgSz * 0.45)) continue;
          // Classify corners by Y then X
          const sortedY = q.slice().sort((a, b) => a.y - b.y);
          const topPair = sortedY.slice(0, 2).sort((a, b) => a.x - b.x);
          const botPair = sortedY.slice(2, 4).sort((a, b) => a.x - b.x);
          const [TL, TR, BL, BR] = [topPair[0], topPair[1], botPair[0], botPair[1]];
          const topW = Math.hypot(TR.x - TL.x, TR.y - TL.y);
          const botW = Math.hypot(BR.x - BL.x, BR.y - BL.y);
          const leftH = Math.hypot(BL.x - TL.x, BL.y - TL.y);
          const rightH = Math.hypot(BR.x - TR.x, BR.y - TR.y);
          if (topW < 40 || botW < 40 || leftH < 40 || rightH < 40) continue;
          // Require near-parallel opposite edges and balanced diagonals (allows mild perspective tilt)
          if (Math.abs(topW - botW) > Math.max(topW, botW) * 0.28) continue;
          if (Math.abs(leftH - rightH) > Math.max(leftH, rightH) * 0.28) continue;
          const d1 = Math.hypot(BR.x - TL.x, BR.y - TL.y);
          const d2 = Math.hypot(BL.x - TR.x, BL.y - TR.y);
          if (Math.abs(d1 - d2) > Math.max(d1, d2) * 0.22) continue;
          const aspect = ((topW + botW) / 2) / ((leftH + rightH) / 2);
          const aspectErr = Math.abs(aspect - expectedAspect);
          if (aspectErr > 0.35) continue;
          // Prefer exact rectangle + exact aspect + larger span
          const symPenalty = 1 + aspectErr * 4 + (Math.abs(d1 - d2) / Math.max(d1, d2)) * 3;
          const score = (topW + botW) / symPenalty;
          if (score > bestScore) {
            bestScore = score;
            best = { TL, TR, BL, BR, thresh, dark, bright };
          }
        }
      }
    }
  }
  return best;
}

// Bilinear luma sampler (sub-pixel accurate!)
function sampleLumaBilinear(luma, w, h, x, y) {
  const cx = Math.max(0, Math.min(w - 1.001, x));
  const cy = Math.max(0, Math.min(h - 1.001, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const fx = cx - x0;
  const fy = cy - y0;
  const i00 = y0 * w + x0;
  const v00 = luma[i00];
  const v10 = luma[i00 + 1];
  const v01 = luma[i00 + w];
  const v11 = luma[i00 + w + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

// Average over a tiny 3x3 cross inside a cell for JPEG ringing resistance
function sampleCellLuma(luma, w, h, mapUV, u, v, spread) {
  const [px, py] = mapUV(u, v);
  if (!spread || spread <= 0) return sampleLumaBilinear(luma, w, h, px, py);
  const s = spread;
  const c0 = sampleLumaBilinear(luma, w, h, px, py) * 2;
  const c1 = sampleLumaBilinear(luma, w, h, px - s, py);
  const c2 = sampleLumaBilinear(luma, w, h, px + s, py);
  const c3 = sampleLumaBilinear(luma, w, h, px, py - s);
  const c4 = sampleLumaBilinear(luma, w, h, px, py + s);
  return (c0 + c1 + c2 + c3 + c4) / 6;
}

// ======================================================================= OPTICAL DECODER (Node + Browser)
function decodeFloppyImageData(rgba, w, h) {
  if (!rgba || w < 64 || h < 64) return { ok: false, error: 'Image too small' };
  const luma = new Float32Array(w * h);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
  }

  const finders = findFinders(luma, w, h);
  if (!finders) return { ok: false, error: 'Could not locate the 4 Stellate 88 floppy corner targets' };

  const mapUV = buildHomography(
    [[0, 0], [SPAN_W, 0], [0, SPAN_H], [SPAN_W, SPAN_H]],
    [[finders.TL.x, finders.TL.y], [finders.TR.x, finders.TR.y], [finders.BL.x, finders.BL.y], [finders.BR.x, finders.BR.y]]
  );
  if (!mapUV) return { ok: false, error: 'Degenerate corner geometry' };

  // Estimate real pixel scale per canonical unit
  const pxScale = (
    Math.hypot(finders.TR.x - finders.TL.x, finders.TR.y - finders.TL.y) / SPAN_W +
    Math.hypot(finders.BR.x - finders.BL.x, finders.BR.y - finders.BL.y) / SPAN_W
  ) / 2;

  // Sample left & right 4-level calibration strips (median/average of inner patch of each swatch)
  const sampleCalSide = (cx) => {
    const segH = CAL_H / 4;
    const levels = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) {
      let sum = 0, cnt = 0;
      const uy0 = CAL_Y0 + s * segH + segH * 0.25;
      const uy1 = CAL_Y0 + (s + 1) * segH - segH * 0.25;
      for (let dv = uy0; dv <= uy1; dv += 6) {
        for (let du = cx + 5; du <= cx + CAL_W - 5; du += 3) {
          const [px, py] = mapUV(du, dv);
          sum += sampleLumaBilinear(luma, w, h, px, py);
          cnt++;
        }
      }
      levels[s] = cnt ? sum / cnt : GREY_LEVELS[s];
    }
    return levels;
  };
  const calL = sampleCalSide(CAL_LEFT_X);
  const calR = sampleCalSide(CAL_RIGHT_X);
  const calMid = [0, 1, 2, 3].map(i => (calL[i] + calR[i]) / 2);

  // Decode 3x-redundant 12-byte B&W header (majority vote across 3 rows)
  const bwThresh = (calMid[0] + calMid[3]) / 2;
  const readHeader = (thresh) => {
    const hdrBytes = new Uint8Array(12);
    for (let bit = 0; bit < 96; bit++) {
      const u = HDR_X0 + (bit + 0.5) * HDR_CELL_W;
      let votes = 0;
      for (let band = 0; band < HDR_BANDS_Y.length; band++) {
        const v = HDR_BANDS_Y[band] + HDR_BAND_H / 2;
        const val = sampleCellLuma(luma, w, h, mapUV, u, v, pxScale * 0.45);
        if (val < thresh) votes++;
      }
      if (votes >= 2) hdrBytes[bit >>> 3] |= (1 << (7 - (bit & 7)));
    }
    return parseHeaderBytes(hdrBytes);
  };
  let header = readHeader(bwThresh) || readHeader(finders.thresh);
  if (!header) return { ok: false, error: 'Optical header CRC failed (image too blurred or not a Stellate 88 floppy)' };

  // Reconstruct grid geometry in canonical space
  const gridW = header.cols * header.cellPx;
  const gridH = header.rows * header.cellPx;
  const gx0 = DATA_X0 + Math.floor((DATA_MAX_W - gridW) / 2);
  const gy0 = DATA_Y0 + Math.floor((DATA_MAX_H - gridH) / 2);

  const rsParams = rsBlockParams(header.payloadLen);
  const totalBytesNeeded = rsParams.totalBytes;
  const stream = new Uint8Array(totalBytesNeeded);
  const spread = header.cellPx >= 4 ? pxScale * 0.6 : (header.cellPx === 3 ? pxScale * 0.3 : 0);

  let byteIdx = 0;
  let bitPos = 0;
  let curByte = 0;
  const totalCells = header.cols * header.rows;

  // Compute per-column interpolated luminance levels (handles vignette / uneven lighting)
  for (let c = 0; c < totalCells && byteIdx < totalBytesNeeded; c++) {
    const row = Math.floor(c / header.cols);
    const col = c % header.cols;
    const u = gx0 + (col + 0.5) * header.cellPx;
    const v = gy0 + (row + 0.5) * header.cellPx;
    const t = Math.max(0, Math.min(1, (u - CAL_LEFT_X) / (CAL_RIGHT_X - CAL_LEFT_X)));
    const val = sampleCellLuma(luma, w, h, mapUV, u, v, spread);

    if (header.mode === 1) {
      const l0 = calL[0] * (1 - t) + calR[0] * t;
      const l3 = calL[3] * (1 - t) + calR[3] * t;
      const sym = val < (l0 + l3) / 2 ? 1 : 0;
      curByte = (curByte << 1) | sym;
      bitPos++;
      if (bitPos === 8) { stream[byteIdx++] = curByte; curByte = 0; bitPos = 0; }
    } else {
      const l0 = calL[0] * (1 - t) + calR[0] * t;
      const l1 = calL[1] * (1 - t) + calR[1] * t;
      const l2 = calL[2] * (1 - t) + calR[2] * t;
      const l3 = calL[3] * (1 - t) + calR[3] * t;
      let sym = 0;
      if (val < (l0 + l1) / 2) sym = 0;
      else if (val < (l1 + l2) / 2) sym = 1;
      else if (val < (l2 + l3) / 2) sym = 2;
      else sym = 3;
      curByte = (curByte << 2) | sym;
      bitPos += 2;
      if (bitPos === 8) { stream[byteIdx++] = curByte; curByte = 0; bitPos = 0; }
    }
  }

  const rsRes = rsDecodeInterleaved(stream, header.payloadLen);
  if (!rsRes.ok) {
    return { ok: false, error: rsRes.error, header, correctedErrors: rsRes.corrected || 0 };
  }
  return {
    ok: true,
    bytes: rsRes.bytes,
    correctedErrors: rsRes.corrected,
    blockCount: rsRes.params.numBlocks,
    meta: {
      mode: header.mode === 1 ? 'BW' : 'G4',
      cellPx: header.cellPx,
      cols: header.cols,
      rows: header.rows,
      payloadBytes: header.payloadLen,
      fecPct: rsRes.params.fecPct,
      blocks: rsRes.params.numBlocks,
      calLevels: calMid.map(v => Math.round(v)),
    },
  };
}

// ======================================================================= BROWSER 3.5" FLOPPY CARD RENDERER
const TRACK_COLORS = ['#e05252', '#e08b3e', '#d6bf3b', '#52b86a', '#4ea8d6', '#727ee0', '#a968dc', '#df66a4'];

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawFloppyShell(ctx, song, meta) {
  // Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, '#141720');
  bg.addColorStop(1, '#0b0d12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Drop shadow under floppy
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRectPath(ctx, 82, 66, 880, 916, 26);
  ctx.fill();
  ctx.restore();

  // 3.5" Floppy shell body with classic chamfered top-right corner
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(98, 54);
  ctx.lineTo(902, 54);
  ctx.lineTo(952, 104); // 3.5" chamfer
  ctx.lineTo(952, 944);
  ctx.quadraticCurveTo(952, 970, 926, 970);
  ctx.lineTo(98, 970);
  ctx.quadraticCurveTo(72, 970, 72, 944);
  ctx.lineTo(72, 80);
  ctx.quadraticCurveTo(72, 54, 98, 54);
  ctx.closePath();
  const shellGrad = ctx.createLinearGradient(72, 54, 952, 970);
  shellGrad.addColorStop(0, '#2a303c');
  shellGrad.addColorStop(0.5, '#1d222c');
  shellGrad.addColorStop(1, '#141820');
  ctx.fillStyle = shellGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();
  ctx.restore();

  // Top-left embossed directional arrow
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(116, 86);
  ctx.lineTo(130, 108);
  ctx.lineTo(102, 108);
  ctx.closePath();
  ctx.fill();

  // Embossed "HD" mark bottom-right
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('HD', 918, 958);
  ctx.textAlign = 'left';

  // Write-protect notch + tab (bottom-left)
  ctx.fillStyle = '#0d0f14';
  roundRectPath(ctx, 110, 946, 36, 16, 3);
  ctx.fill();
  ctx.fillStyle = '#d94848';
  roundRectPath(ctx, 113, 948, 16, 12, 2);
  ctx.fill();

  // Metal shutter recess
  ctx.fillStyle = '#12151c';
  roundRectPath(ctx, 240, 54, 520, 210, 10);
  ctx.fill();

  // Sliding brushed silver metal shutter
  ctx.save();
  roundRectPath(ctx, 274, 54, 444, 206, 8);
  const shGrad = ctx.createLinearGradient(274, 54, 718, 260);
  shGrad.addColorStop(0, '#cfd6df');
  shGrad.addColorStop(0.28, '#eef2f7');
  shGrad.addColorStop(0.55, '#9ea8b6');
  shGrad.addColorStop(0.85, '#d5dce5');
  shGrad.addColorStop(1, '#8d97a6');
  ctx.fillStyle = shGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Shutter read window slot
  ctx.fillStyle = '#181c24';
  roundRectPath(ctx, 326, 86, 86, 138, 6);
  ctx.fill();

  // Embossed Stellate 88 mark on metal shutter (centered optically between read window x=412 and shutter edge x=718)
  ctx.fillStyle = '#252b36';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('STELLATE 88', 432, 134, 260);
  ctx.fillStyle = '#4a5363';
  ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('NEURAL9 · OPTICAL SOFTSTRIP DISK', 432, 160, 260);
  ctx.fillStyle = '#5c6678';
  ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('S88B1 · REED-SOLOMON GF(256)', 432, 182, 260);
  ctx.restore();

  // Paper label recess shadow
  ctx.fillStyle = '#0e1117';
  roundRectPath(ctx, 102, 276, 820, 668, 14);
  ctx.fill();

  // Paper label base (warm archival header + pure white optical zone)
  ctx.save();
  roundRectPath(ctx, 108, 282, 808, 658, 10);
  ctx.fillStyle = '#f5f2e8';
  ctx.fill();
  ctx.clip();

  // 8-track color ribbon across top of label
  const ribW = 808 / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = TRACK_COLORS[i];
    ctx.fillRect(108 + i * ribW, 282, Math.ceil(ribW), 10);
  }

  // Title & song stats band
  const title = (song && (song.title || song.name)) || 'Untitled Song';
  const bpm = (song && song.bpm) || 120;
  const key = (song && song.key) || 'C';
  const scale = (song && song.scale) || 'Minor';
  const scCount = (song && Array.isArray(song.scenes) ? song.scenes.length : (song && Array.isArray(song.sections) ? song.sections.length : 0));
  const bars = (song && Array.isArray(song.sections) ? song.sections.reduce((a, s) => a + (s.bars || 4), 0) : (song && Array.isArray(song.scenes) ? song.scenes.reduce((a, s) => a + (s.bars || 4), 0) : 0));

  ctx.fillStyle = '#181c24';
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(title).slice(0, 34), 130, 326);

  ctx.fillStyle = '#5a606c';
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(bpm + ' BPM  ·  ' + key + ' ' + scale + '  ·  ' + scCount + ' SC  ·  ' + bars + ' BARS  ·  DROP PNG/JPG TO LOAD', 130, 346);

  // Right badge
  ctx.fillStyle = '#1d222c';
  roundRectPath(ctx, 796, 304, 98, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#f5f2e8';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OPTICAL v1', 845, 322);
  ctx.textAlign = 'left';

  // Footer strip stamp under optical zone
  ctx.fillStyle = '#e7e2d3';
  ctx.fillRect(108, 914, 808, 26);
  ctx.fillStyle = '#3b414d';
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  const stamp = 'S88-OPT v1  ·  ' + meta.rawBytes + ' B  ·  ' + meta.cellPx + '×' + meta.cellPx + ' ' + meta.mode + '  ·  RS ' + meta.fecPct + '% (' + meta.blocks + ' BLK)  ·  FILL ' + meta.fillPct + '%';
  ctx.fillText(stamp, 130, 931);
  ctx.restore();
}

async function encodeFloppyCanvas(song, opts) {
  if (!root.S88N9Pack || !root.S88N9Pack.encodeSongBytes) {
    throw new Error('S88N9Pack.encodeSongBytes is required');
  }
  const enc = await root.S88N9Pack.encodeSongBytes(song);
  const opt = encodeFloppyOpticalPixels(enc.bytes, opts);
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  drawFloppyShell(ctx, song, opt.meta);

  // Blit the exact pixel-crisp optical strip region (108..916, 348..914) without smoothing
  const tmp = document.createElement('canvas');
  tmp.width = CANVAS_W;
  tmp.height = CANVAS_H;
  tmp.getContext('2d').putImageData(new ImageData(opt.rgba, CANVAS_W, CANVAS_H), 0, 0);
  ctx.drawImage(tmp, 108, 348, 808, 566, 108, 348, 808, 566);

  return {
    canvas,
    meta: Object.assign({}, opt.meta, { jsonBytes: enc.rawBytes, compressionMode: enc.mode }),
  };
}

async function decodeFloppySong(rgba, w, h) {
  const res = decodeFloppyImageData(rgba, w, h);
  if (!res.ok) return res;
  if (!root.S88N9Pack || !root.S88N9Pack.decodeSongBytes) {
    return { ok: false, error: 'S88N9Pack.decodeSongBytes missing' };
  }
  const song = await root.S88N9Pack.decodeSongBytes(res.bytes);
  if (!song) return { ok: false, error: 'Decoded bytes are not a valid S88B1 song' };
  return Object.assign({}, res, { song });
}

async function decodeFloppyBlob(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Could not decode image file'));
      im.src = url;
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    return await decodeFloppySong(id.data, c.width, c.height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const api = {
  CANVAS_W, CANVAS_H, SPAN_W, SPAN_H, OPT_TL_X, OPT_TL_Y,
  PROFILES,
  profileCapacity,
  rsEncode,
  rsDecode,
  rsBlockParams,
  rsEncodeInterleaved,
  rsDecodeInterleaved,
  encodeFloppyOpticalPixels,
  decodeFloppyImageData,
  encodeFloppyCanvas,
  decodeFloppySong,
  decodeFloppyBlob,
};
root.S88Floppy = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
