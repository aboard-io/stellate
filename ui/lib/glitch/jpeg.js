// @ts-check
// Open-stage baseline JPEG codec (8x8 integer AAN DCT, Annex K quantization,
// zigzag, differential DC prediction, baseline Huffman, DRI/RST0..RST7 markers,
// 4:4:4 / 4:2:2 / 4:2:0 subsampling) with damage-tolerant decoding.
// Pure RGBA Uint8ClampedArray module, no DOM, no canvas. MIT
(function (root) {
'use strict';

/** @typedef {{ data: Uint8ClampedArray, w: number, h: number }} Frame */

// Standard JPEG Annex K quantization tables (natural 8x8 order).
const STD_LUMA_Q = new Uint8Array([
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
]);

const STD_CHROMA_Q = new Uint8Array([
  17, 18, 24, 47, 99, 99, 99, 99,
  18, 21, 26, 66, 99, 99, 99, 99,
  24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
]);

// Zigzag index -> natural 8x8 index.
const ZIGZAG = new Uint8Array([
  0, 1, 8, 16, 9, 2, 3, 10,
  17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
]);

// Natural 8x8 index -> zigzag index.
const UNZIGZAG = new Uint8Array(64);
for (let i = 0; i < 64; i++) {
  UNZIGZAG[ZIGZAG[i]] = i;
}

// AAN DCT scale factors (cos(k*pi/16) * sqrt(2) for k>0, 1 for k=0).
const AAN_SCALE = [
  1.0, 1.387039845, 1.306562965, 1.175875602,
  1.0, 0.785694958, 0.541196100, 0.275899379,
];

// Standard Annex K Huffman bit counts and symbol tables.
const STD_DC_LUMA_BITS = new Uint8Array([0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0]);
const STD_DC_LUMA_VALS = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

const STD_DC_CHROMA_BITS = new Uint8Array([0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0]);
const STD_DC_CHROMA_VALS = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

const STD_AC_LUMA_BITS = new Uint8Array([0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 125]);
const STD_AC_LUMA_VALS = new Uint8Array([
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12,
  0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07,
  0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
  0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0,
  0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16,
  0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
  0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39,
  0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49,
  0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
  0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
  0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79,
  0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
  0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98,
  0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7,
  0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
  0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5,
  0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4,
  0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea,
  0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
]);

const STD_AC_CHROMA_BITS = new Uint8Array([0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 119]);
const STD_AC_CHROMA_VALS = new Uint8Array([
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21,
  0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71,
  0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91,
  0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0,
  0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34,
  0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38,
  0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48,
  0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58,
  0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68,
  0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78,
  0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
  0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96,
  0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5,
  0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
  0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3,
  0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2,
  0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9,
  0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
]);

/** Build Huffman encoder tables { codes: Uint16Array(256), lens: Uint8Array(256) }. */
function buildEncHuff(bits, vals) {
  const codes = new Uint16Array(256);
  const lens = new Uint8Array(256);
  let code = 0;
  let k = 0;
  for (let len = 1; len <= 16; len++) {
    const count = bits[len - 1];
    for (let i = 0; i < count; i++) {
      const sym = vals[k++];
      codes[sym] = code;
      lens[sym] = len;
      code++;
    }
    code <<= 1;
  }
  return { codes, lens };
}

/** Build fast 16-bit Huffman decoder table (8-bit fast LUT + slow fallback). */
function buildDecHuff(bits, vals) {
  const fastSym = new Uint8Array(256);
  const fastLen = new Uint8Array(256);
  const maxCode = new Int32Array(17);
  const valPtr = new Int32Array(17);
  const minCode = new Int32Array(17);
  const huffVals = new Uint8Array(vals.length);
  huffVals.set(vals);
  let code = 0;
  let k = 0;
  for (let len = 1; len <= 16; len++) {
    const count = bits[len - 1];
    if (count === 0) {
      maxCode[len] = -1;
      minCode[len] = 0;
      valPtr[len] = 0;
    } else {
      minCode[len] = code;
      valPtr[len] = k;
      for (let i = 0; i < count; i++) {
        const sym = vals[k++];
        if (len <= 8) {
          const shift = 8 - len;
          const base = code << shift;
          const span = 1 << shift;
          for (let j = 0; j < span; j++) {
            fastSym[base + j] = sym;
            fastLen[base + j] = len;
          }
        }
        code++;
      }
      maxCode[len] = code - 1;
    }
    code <<= 1;
  }
  return { fastSym, fastLen, maxCode, minCode, valPtr, vals: huffVals };
}

const ENC_DC_Y = buildEncHuff(STD_DC_LUMA_BITS, STD_DC_LUMA_VALS);
const ENC_DC_C = buildEncHuff(STD_DC_CHROMA_BITS, STD_DC_CHROMA_VALS);
const ENC_AC_Y = buildEncHuff(STD_AC_LUMA_BITS, STD_AC_LUMA_VALS);
const ENC_AC_C = buildEncHuff(STD_AC_CHROMA_BITS, STD_AC_CHROMA_VALS);

const STD_DEC_DC_Y = buildDecHuff(STD_DC_LUMA_BITS, STD_DC_LUMA_VALS);
const STD_DEC_DC_C = buildDecHuff(STD_DC_CHROMA_BITS, STD_DC_CHROMA_VALS);
const STD_DEC_AC_Y = buildDecHuff(STD_AC_LUMA_BITS, STD_AC_LUMA_VALS);
const STD_DEC_AC_C = buildDecHuff(STD_AC_CHROMA_BITS, STD_AC_CHROMA_VALS);

// Bit-category lookup for signed values in [-2047..2047].
const CAT_TAB = new Uint8Array(4096);
for (let v = 1; v < 4096; v++) {
  let c = 0;
  let x = v;
  while (x > 0) {
    c++;
    x >>= 1;
  }
  CAT_TAB[v] = c;
}

/**
 * Build standard IJG-scaled quantization tables for quality q (1..100).
 * @param {number} q
 * @returns {{ y: Uint8Array, c: Uint8Array }}
 */
function makeTables(q) {
  const quality = Math.max(1, Math.min(100, Math.round(q || 50)));
  const scale = quality < 50 ? Math.floor(5000 / quality) : 200 - quality * 2;
  const y = new Uint8Array(64);
  const c = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const qy = Math.floor((STD_LUMA_Q[i] * scale + 50) / 100);
    const qc = Math.floor((STD_CHROMA_Q[i] * scale + 50) / 100);
    y[i] = qy < 1 ? 1 : (qy > 255 ? 255 : qy);
    c[i] = qc < 1 ? 1 : (qc > 255 ? 255 : qc);
  }
  return { y, c };
}

/**
 * Build fixed-point AAN forward quantizer multipliers (scale 2^16) in natural order.
 * @param {Uint8Array} qTable
 * @param {Int32Array} [out]
 * @returns {Int32Array}
 */
function makeFdctMul(qTable, out) {
  const dst = out || new Int32Array(64);
  for (let v = 0; v < 8; v++) {
    for (let u = 0; u < 8; u++) {
      const idx = (v << 3) | u;
      const q = Math.max(1, qTable[idx]);
      const denom = 8.0 * AAN_SCALE[u] * AAN_SCALE[v] * q;
      dst[idx] = Math.round(65536.0 / denom);
    }
  }
  return dst;
}

/**
 * Build fixed-point AAN inverse dequantizer multipliers (scale 2^4) in natural order.
 * @param {Uint8Array} qTable
 * @param {Int32Array} [out]
 * @returns {Int32Array}
 */
function makeIdctScale(qTable, out) {
  const dst = out || new Int32Array(64);
  for (let v = 0; v < 8; v++) {
    for (let u = 0; u < 8; u++) {
      const idx = (v << 3) | u;
      dst[idx] = Math.round(qTable[idx] * AAN_SCALE[u] * AAN_SCALE[v] * 16.0);
    }
  }
  return dst;
}

/**
 * Integer AAN 8x8 forward DCT in place on Int32Array[64] (centered [-128..127]).
 * Output is scaled by 8 * AAN_SCALE[u] * AAN_SCALE[v]; pair with makeFdctMul().
 * @param {Int32Array} b
 */
function fdct8x8(b) {
  // Pass 1: rows.
  for (let r = 0; r < 64; r += 8) {
    const tmp0 = b[r] + b[r + 7];
    const tmp7 = b[r] - b[r + 7];
    const tmp1 = b[r + 1] + b[r + 6];
    const tmp6 = b[r + 1] - b[r + 6];
    const tmp2 = b[r + 2] + b[r + 5];
    const tmp5 = b[r + 2] - b[r + 5];
    const tmp3 = b[r + 3] + b[r + 4];
    const tmp4 = b[r + 3] - b[r + 4];

    const tmp10 = tmp0 + tmp3;
    const tmp13 = tmp0 - tmp3;
    const tmp11 = tmp1 + tmp2;
    const tmp12 = tmp1 - tmp2;

    b[r] = tmp10 + tmp11;
    b[r + 4] = tmp10 - tmp11;

    const z1 = ((tmp12 + tmp13) * 181) >> 8;
    b[r + 2] = tmp13 + z1;
    b[r + 6] = tmp13 - z1;

    const t10 = tmp4 + tmp5;
    const t11 = tmp5 + tmp6;
    const t12 = tmp6 + tmp7;
    const z5 = ((t10 - t12) * 98) >> 8;
    const z2 = ((t10 * 139) >> 8) + z5;
    const z4 = ((t12 * 334) >> 8) + z5;
    const z3 = (t11 * 181) >> 8;

    const z11 = tmp7 + z3;
    const z13 = tmp7 - z3;
    b[r + 5] = z13 + z2;
    b[r + 3] = z13 - z2;
    b[r + 1] = z11 + z4;
    b[r + 7] = z11 - z4;
  }

  // Pass 2: columns.
  for (let c = 0; c < 8; c++) {
    const tmp0 = b[c] + b[c + 56];
    const tmp7 = b[c] - b[c + 56];
    const tmp1 = b[c + 8] + b[c + 48];
    const tmp6 = b[c + 8] - b[c + 48];
    const tmp2 = b[c + 16] + b[c + 40];
    const tmp5 = b[c + 16] - b[c + 40];
    const tmp3 = b[c + 24] + b[c + 32];
    const tmp4 = b[c + 24] - b[c + 32];

    const tmp10 = tmp0 + tmp3;
    const tmp13 = tmp0 - tmp3;
    const tmp11 = tmp1 + tmp2;
    const tmp12 = tmp1 - tmp2;

    b[c] = tmp10 + tmp11;
    b[c + 32] = tmp10 - tmp11;

    const z1 = ((tmp12 + tmp13) * 181) >> 8;
    b[c + 16] = tmp13 + z1;
    b[c + 48] = tmp13 - z1;

    const t10 = tmp4 + tmp5;
    const t11 = tmp5 + tmp6;
    const t12 = tmp6 + tmp7;
    const z5 = ((t10 - t12) * 98) >> 8;
    const z2 = ((t10 * 139) >> 8) + z5;
    const z4 = ((t12 * 334) >> 8) + z5;
    const z3 = (t11 * 181) >> 8;

    const z11 = tmp7 + z3;
    const z13 = tmp7 - z3;
    b[c + 40] = z13 + z2;
    b[c + 24] = z13 - z2;
    b[c + 8] = z11 + z4;
    b[c + 56] = z11 - z4;
  }
}

/**
 * Integer AAN 8x8 inverse DCT. Reads dequantized scaled coeffs in `ws` (Int32Array[64])
 * and writes clamped 0..255 samples into `out` (Uint8Array[64]).
 * @param {Int32Array} ws
 * @param {Uint8Array} out
 */
function idct8x8(ws, out) {
  // Pass 1: columns.
  for (let c = 0; c < 8; c++) {
    if (
      ws[c + 8] === 0 &&
      ws[c + 16] === 0 &&
      ws[c + 24] === 0 &&
      ws[c + 32] === 0 &&
      ws[c + 40] === 0 &&
      ws[c + 48] === 0 &&
      ws[c + 56] === 0
    ) {
      const dc = ws[c];
      ws[c + 8] = dc;
      ws[c + 16] = dc;
      ws[c + 24] = dc;
      ws[c + 32] = dc;
      ws[c + 40] = dc;
      ws[c + 48] = dc;
      ws[c + 56] = dc;
      continue;
    }

    const tmp0 = ws[c];
    const tmp1 = ws[c + 16];
    const tmp2 = ws[c + 32];
    const tmp3 = ws[c + 48];

    const tmp10 = tmp0 + tmp2;
    const tmp11 = tmp0 - tmp2;
    const tmp13 = tmp1 + tmp3;
    const tmp12 = (((tmp1 - tmp3) * 362) >> 8) - tmp13;

    const t0 = tmp10 + tmp13;
    const t3 = tmp10 - tmp13;
    const t1 = tmp11 + tmp12;
    const t2 = tmp11 - tmp12;

    const tmp4 = ws[c + 8];
    const tmp5 = ws[c + 24];
    const tmp6 = ws[c + 40];
    const tmp7 = ws[c + 56];

    const z13 = tmp6 + tmp5;
    const z10 = tmp6 - tmp5;
    const z11 = tmp4 + tmp7;
    const z12 = tmp4 - tmp7;

    const o7 = z11 + z13;
    const o11 = ((z11 - z13) * 362) >> 8;
    const z5 = ((z10 + z12) * 473) >> 8;
    const o10 = ((z12 * 277) >> 8) - z5;
    const o12 = ((z10 * -669) >> 8) + z5;

    const o6 = o12 - o7;
    const o5 = o11 - o6;
    const o4 = o10 + o5;

    ws[c] = t0 + o7;
    ws[c + 56] = t0 - o7;
    ws[c + 8] = t1 + o6;
    ws[c + 48] = t1 - o6;
    ws[c + 16] = t2 + o5;
    ws[c + 40] = t2 - o5;
    ws[c + 32] = t3 + o4;
    ws[c + 24] = t3 - o4;
  }

  // Pass 2: rows + descale >> 7 + 128 + clamp 0..255.
  for (let r = 0; r < 64; r += 8) {
    if (
      ws[r + 1] === 0 &&
      ws[r + 2] === 0 &&
      ws[r + 3] === 0 &&
      ws[r + 4] === 0 &&
      ws[r + 5] === 0 &&
      ws[r + 6] === 0 &&
      ws[r + 7] === 0
    ) {
      let v = ((ws[r] + 64) >> 7) + 128;
      v = v < 0 ? 0 : (v > 255 ? 255 : v);
      out[r] = v;
      out[r + 1] = v;
      out[r + 2] = v;
      out[r + 3] = v;
      out[r + 4] = v;
      out[r + 5] = v;
      out[r + 6] = v;
      out[r + 7] = v;
      continue;
    }
    const tmp10 = ws[r] + ws[r + 4];
    const tmp11 = ws[r] - ws[r + 4];
    const tmp13 = ws[r + 2] + ws[r + 6];
    const tmp12 = (((ws[r + 2] - ws[r + 6]) * 362) >> 8) - tmp13;

    const t0 = tmp10 + tmp13;
    const t3 = tmp10 - tmp13;
    const t1 = tmp11 + tmp12;
    const t2 = tmp11 - tmp12;

    const z13 = ws[r + 5] + ws[r + 3];
    const z10 = ws[r + 5] - ws[r + 3];
    const z11 = ws[r + 1] + ws[r + 7];
    const z12 = ws[r + 1] - ws[r + 7];

    const o7 = z11 + z13;
    const o11 = ((z11 - z13) * 362) >> 8;
    const z5 = ((z10 + z12) * 473) >> 8;
    const o10 = ((z12 * 277) >> 8) - z5;
    const o12 = ((z10 * -669) >> 8) + z5;

    const o6 = o12 - o7;
    const o5 = o11 - o6;
    const o4 = o10 + o5;

    let v0 = ((t0 + o7 + 64) >> 7) + 128;
    let v7 = ((t0 - o7 + 64) >> 7) + 128;
    let v1 = ((t1 + o6 + 64) >> 7) + 128;
    let v6 = ((t1 - o6 + 64) >> 7) + 128;
    let v2 = ((t2 + o5 + 64) >> 7) + 128;
    let v5 = ((t2 - o5 + 64) >> 7) + 128;
    let v4 = ((t3 + o4 + 64) >> 7) + 128;
    let v3 = ((t3 - o4 + 64) >> 7) + 128;

    out[r] = v0 < 0 ? 0 : (v0 > 255 ? 255 : v0);
    out[r + 1] = v1 < 0 ? 0 : (v1 > 255 ? 255 : v1);
    out[r + 2] = v2 < 0 ? 0 : (v2 > 255 ? 255 : v2);
    out[r + 3] = v3 < 0 ? 0 : (v3 > 255 ? 255 : v3);
    out[r + 4] = v4 < 0 ? 0 : (v4 > 255 ? 255 : v4);
    out[r + 5] = v5 < 0 ? 0 : (v5 > 255 ? 255 : v5);
    out[r + 6] = v6 < 0 ? 0 : (v6 > 255 ? 255 : v6);
    out[r + 7] = v7 < 0 ? 0 : (v7 > 255 ? 255 : v7);
  }
}

/** Create reusable zero-allocation scratch buffers for a given w x h. */
function createScratch(w, h) {
  const n = w * h;
  const maxBy = Math.ceil(w / 16) * 2 * Math.ceil(h / 16) * 2;
  return {
    w,
    h,
    yPlane: new Uint8Array(n),
    cbPlane: new Uint8Array(n),
    crPlane: new Uint8Array(n),
    yTmp: new Uint8Array(n),
    cbTmp: new Uint8Array(n),
    crTmp: new Uint8Array(n),
    mcuY: new Uint8Array(256),
    mcuCb: new Uint8Array(256),
    mcuCr: new Uint8Array(256),
    mcuRgba: new Uint8ClampedArray(1024),
    mcuOutY: new Int16Array(256),
    mcuOutCb: new Int16Array(64),
    mcuOutCr: new Int16Array(64),
    blk: new Int32Array(64),
    blkCb: new Int32Array(64),
    blkCr: new Int32Array(64),
    pix: new Uint8Array(64),
    pixCb: new Uint8Array(64),
    pixCr: new Uint8Array(64),
    fdctMulY: new Int32Array(64),
    fdctMulC: new Int32Array(64),
    idctScaleY: new Int32Array(64),
    idctScaleC: new Int32Array(64),
    yCoeffs: new Int16Array(maxBy * 64),
    cbCoeffs: new Int16Array(maxBy * 64),
    crCoeffs: new Int16Array(maxBy * 64),
    byteBuf: new Uint8Array(Math.max(4096, n * 2 + 4096)),
    out: new Uint8ClampedArray(n * 4),
  };
}

function ensureScratch(scratch, w, h) {
  if (scratch && scratch.w === w && scratch.h === h) return scratch;
  return createScratch(w, h);
}

/** Convert RGBA to YCbCr planes (ITU-R BT.601 integer). */
function rgbaToYCbCr(rgba, w, h, yP, cbP, crP) {
  const n = w * h;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const y = (77 * r + 150 * g + 29 * b + 128) >> 8;
    const cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
    const cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
    yP[i] = y < 0 ? 0 : (y > 255 ? 255 : y);
    cbP[i] = cb < 0 ? 0 : (cb > 255 ? 255 : cb);
    crP[i] = cr < 0 ? 0 : (cr > 255 ? 255 : cr);
  }
}

/** Convert YCbCr planes back to RGBA (alpha = 255). */
function yCbCrToRgba(yP, cbP, crP, w, h, rgba) {
  const n = w * h;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const y = yP[i];
    const cb = cbP[i] - 128;
    const cr = crP[i] - 128;
    const r = y + ((359 * cr + 128) >> 8);
    const g = y - ((88 * cb + 183 * cr + 128) >> 8);
    const b = y + ((454 * cb + 128) >> 8);
    rgba[p] = r < 0 ? 0 : (r > 255 ? 255 : r);
    rgba[p + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
    rgba[p + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
    rgba[p + 3] = 255;
  }
}

/** Extract an 8x8 block (subsampling sx x sy) centered at -128 into Int32Array[64]. */
function readBlock(plane, w, h, bx, by, sx, sy, dst) {
  if (sx === 1 && sy === 1 && bx + 8 <= w && by + 8 <= h) {
    for (let y = 0; y < 8; y++) {
      const row = (by + y) * w + bx;
      const d = y << 3;
      dst[d] = plane[row] - 128;
      dst[d + 1] = plane[row + 1] - 128;
      dst[d + 2] = plane[row + 2] - 128;
      dst[d + 3] = plane[row + 3] - 128;
      dst[d + 4] = plane[row + 4] - 128;
      dst[d + 5] = plane[row + 5] - 128;
      dst[d + 6] = plane[row + 6] - 128;
      dst[d + 7] = plane[row + 7] - 128;
    }
    return;
  }
  if (sx === 2 && sy === 2 && bx + 16 <= w && by + 16 <= h) {
    for (let y = 0; y < 8; y++) {
      const r0 = (by + (y << 1)) * w + bx;
      const r1 = r0 + w;
      const d = y << 3;
      for (let x = 0; x < 8; x++) {
        const c = x << 1;
        dst[d + x] =
          ((plane[r0 + c] + plane[r0 + c + 1] + plane[r1 + c] + plane[r1 + c + 1] + 2) >> 2) - 128;
      }
    }
    return;
  }
  const maxX = w - 1;
  const maxY = h - 1;
  if (sx === 1 && sy === 1) {
    for (let y = 0; y < 8; y++) {
      const py = by + y;
      const row = (py > maxY ? maxY : py) * w;
      const d = y << 3;
      for (let x = 0; x < 8; x++) {
        const px = bx + x;
        dst[d + x] = plane[row + (px > maxX ? maxX : px)] - 128;
      }
    }
    return;
  }
  if (sx === 2 && sy === 1) {
    for (let y = 0; y < 8; y++) {
      const py = by + y;
      const row = (py > maxY ? maxY : py) * w;
      const d = y << 3;
      for (let x = 0; x < 8; x++) {
        const px0 = bx + (x << 1);
        const px1 = px0 + 1;
        const v0 = plane[row + (px0 > maxX ? maxX : px0)];
        const v1 = plane[row + (px1 > maxX ? maxX : px1)];
        dst[d + x] = ((v0 + v1 + 1) >> 1) - 128;
      }
    }
    return;
  }
  for (let y = 0; y < 8; y++) {
    const py0 = by + (y << 1);
    const py1 = py0 + 1;
    const r0 = (py0 > maxY ? maxY : py0) * w;
    const r1 = (py1 > maxY ? maxY : py1) * w;
    const d = y << 3;
    for (let x = 0; x < 8; x++) {
      const px0 = bx + (x << 1);
      const px1 = px0 + 1;
      const c0 = px0 > maxX ? maxX : px0;
      const c1 = px1 > maxX ? maxX : px1;
      const sum = plane[r0 + c0] + plane[r0 + c1] + plane[r1 + c0] + plane[r1 + c1];
      dst[d + x] = ((sum + 2) >> 2) - 128;
    }
  }
}

/** Write an 8x8 decoded sample block into plane with upsampling sx x sy. */
function writeBlock(src, plane, w, h, bx, by, sx, sy) {
  if (sx === 1 && sy === 1 && bx + 8 <= w && by + 8 <= h) {
    for (let y = 0; y < 8; y++) {
      const row = (by + y) * w + bx;
      const s = y << 3;
      plane[row] = src[s];
      plane[row + 1] = src[s + 1];
      plane[row + 2] = src[s + 2];
      plane[row + 3] = src[s + 3];
      plane[row + 4] = src[s + 4];
      plane[row + 5] = src[s + 5];
      plane[row + 6] = src[s + 6];
      plane[row + 7] = src[s + 7];
    }
    return;
  }
  if (sx === 2 && sy === 2 && bx + 16 <= w && by + 16 <= h) {
    for (let y = 0; y < 8; y++) {
      const r0 = (by + (y << 1)) * w + bx;
      const r1 = r0 + w;
      const s = y << 3;
      for (let x = 0; x < 8; x++) {
        const v = src[s + x];
        const c = x << 1;
        plane[r0 + c] = v;
        plane[r0 + c + 1] = v;
        plane[r1 + c] = v;
        plane[r1 + c + 1] = v;
      }
    }
    return;
  }
  if (sx === 1 && sy === 1) {
    const limY = Math.min(8, h - by);
    const limX = Math.min(8, w - bx);
    for (let y = 0; y < limY; y++) {
      const row = (by + y) * w + bx;
      const s = y << 3;
      for (let x = 0; x < limX; x++) {
        plane[row + x] = src[s + x];
      }
    }
    return;
  }
  if (sx === 2 && sy === 1) {
    const limY = Math.min(8, h - by);
    for (let y = 0; y < limY; y++) {
      const row = (by + y) * w;
      const s = y << 3;
      for (let x = 0; x < 8; x++) {
        const px = bx + (x << 1);
        if (px >= w) break;
        const v = src[s + x];
        plane[row + px] = v;
        if (px + 1 < w) plane[row + px + 1] = v;
      }
    }
    return;
  }
  for (let y = 0; y < 8; y++) {
    const py = by + (y << 1);
    if (py >= h) break;
    const r0 = py * w;
    const r1 = py + 1 < h ? (py + 1) * w : -1;
    const s = y << 3;
    for (let x = 0; x < 8; x++) {
      const px = bx + (x << 1);
      if (px >= w) break;
      const v = src[s + x];
      plane[r0 + px] = v;
      if (px + 1 < w) plane[r0 + px + 1] = v;
      if (r1 >= 0) {
        plane[r1 + px] = v;
        if (px + 1 < w) plane[r1 + px + 1] = v;
      }
    }
  }
}

/** Quantize AAN FDCT output into zigzag-ordered Int16 coefficients. */
function quantizeBlock(blk, fdctMul, dst, dstOff) {
  for (let zi = 0; zi < 64; zi++) {
    const ni = ZIGZAG[zi];
    const val = blk[ni];
    const mul = fdctMul[ni];
    const q = val >= 0
      ? (val * mul + 32768) >> 16
      : -((-val * mul + 32768) >> 16);
    dst[dstOff + zi] = q < -2047 ? -2047 : (q > 2047 ? 2047 : q);
  }
}

/** Dequantize zigzag-ordered Int16 coefficients into natural-order Int32 workspace. */
function dequantizeBlock(src, srcOff, idctScale, ws) {
  ws[0] = src[srcOff] * idctScale[0];
  let ac = 0;
  for (let zi = 1; zi < 64; zi++) {
    const v = src[srcOff + zi];
    const ni = ZIGZAG[zi];
    if (v !== 0) {
      ws[ni] = v * idctScale[ni];
      ac = 1;
    } else {
      ws[ni] = 0;
    }
  }
  return ac;
}

/** Dequantize + IDCT one block, with zero-AC fast path (bit-identical to dequantize + idct8x8). */
function idctBlock(src, srcOff, idctScale, ws, out) {
  if (!dequantizeBlock(src, srcOff, idctScale, ws)) {
    let v = ((ws[0] + 64) >> 7) + 128;
    v = v < 0 ? 0 : (v > 255 ? 255 : v);
    out.fill(v);
    return;
  }
  idct8x8(ws, out);
}

/** Bitstream writer with 0xFF byte stuffing. */
function createBitWriter(buf) {
  let pos = 0;
  let bitBuf = 0;
  let bitCount = 0;
  let out = buf;

  const ensure = extra => {
    if (pos + extra <= out.length) return;
    const next = new Uint8Array(Math.max(out.length * 2, pos + extra + 4096));
    next.set(out.subarray(0, pos));
    out = next;
  };

  const writeByte = b => {
    ensure(2);
    out[pos++] = b & 0xff;
  };

  const writeWord = v => {
    ensure(2);
    out[pos++] = (v >> 8) & 0xff;
    out[pos++] = v & 0xff;
  };

  const writeBits = (code, len) => {
    bitBuf = (bitBuf << len) | (code & ((1 << len) - 1));
    bitCount += len;
    while (bitCount >= 8) {
      bitCount -= 8;
      const b = (bitBuf >> bitCount) & 0xff;
      ensure(2);
      out[pos++] = b;
      if (b === 0xff) out[pos++] = 0x00;
    }
  };

  const flushBits = () => {
    if (bitCount > 0) {
      const pad = 8 - bitCount;
      writeBits((1 << pad) - 1, pad);
    }
    bitBuf = 0;
    bitCount = 0;
  };

  const encodeBlock = (coeffs, off, prevDc, dcHuff, acHuff) => {
    const dc = coeffs[off];
    const diff = dc - prevDc;
    if (diff === 0) {
      writeBits(dcHuff.codes[0], dcHuff.lens[0]);
    } else {
      const absD = diff < 0 ? -diff : diff;
      const cat = absD < 4096 ? CAT_TAB[absD] : 11;
      writeBits(dcHuff.codes[cat], dcHuff.lens[cat]);
      const bits = diff < 0 ? diff + ((1 << cat) - 1) : diff;
      writeBits(bits, cat);
    }

    let zeros = 0;
    for (let i = 1; i < 64; i++) {
      const ac = coeffs[off + i];
      if (ac === 0) {
        zeros++;
        continue;
      }
      while (zeros >= 16) {
        writeBits(acHuff.codes[0xf0], acHuff.lens[0xf0]);
        zeros -= 16;
      }
      const absA = ac < 0 ? -ac : ac;
      const cat = absA < 4096 ? CAT_TAB[absA] : 11;
      const sym = (zeros << 4) | cat;
      writeBits(acHuff.codes[sym], acHuff.lens[sym]);
      const bits = ac < 0 ? ac + ((1 << cat) - 1) : ac;
      writeBits(bits, cat);
      zeros = 0;
    }
    if (zeros > 0) {
      writeBits(acHuff.codes[0x00], acHuff.lens[0x00]);
    }
    return dc;
  };

  return {
    writeByte,
    writeWord,
    writeBits,
    flushBits,
    encodeBlock,
    pos: () => pos,
    slice: () => out.slice(0, pos),
  };
}

/**
 * Encode an RGBA frame into baseline JPEG bytes, quantized DCT coefficients,
 * quantization tables, and marker offsets.
 * @param {Frame} frame
 * @param {number} [q]
 * @param {{ chroma?: '420'|'422'|'444', restartInterval?: number,
 *   tables?: { y: Uint8Array, c: Uint8Array }, skipBytes?: boolean,
 *   scratch?: ReturnType<typeof createScratch> }} [opts]
 */
function encode(frame, q, opts) {
  const o = opts || {};
  const w = frame.w | 0;
  const h = frame.h | 0;
  const chroma = o.chroma === '444' || o.chroma === '422' ? o.chroma : '420';
  const sx = chroma === '444' ? 1 : 2;
  const sy = chroma === '420' ? 2 : 1;
  const tables = o.tables
    ? { y: new Uint8Array(o.tables.y), c: new Uint8Array(o.tables.c) }
    : makeTables(q == null ? 75 : q);
  const ri = Math.max(0, Math.min(65535, (o.restartInterval || 0) | 0));
  const sc = ensureScratch(o.scratch, w, h);

  rgbaToYCbCr(frame.data, w, h, sc.yPlane, sc.cbPlane, sc.crPlane);
  makeFdctMul(tables.y, sc.fdctMulY);
  makeFdctMul(tables.c, sc.fdctMulC);

  const mcuW = sx * 8;
  const mcuH = sy * 8;
  const mcuCols = Math.ceil(w / mcuW);
  const mcuRows = Math.ceil(h / mcuH);
  const mcuCount = mcuCols * mcuRows;
  const yPerMcu = sx * sy;
  const blocksY = mcuCount * yPerMcu;
  const blocksC = mcuCount;

  const yCoeffs = o.scratch ? sc.yCoeffs.subarray(0, blocksY * 64) : new Int16Array(blocksY * 64);
  const cbCoeffs = o.scratch ? sc.cbCoeffs.subarray(0, blocksC * 64) : new Int16Array(blocksC * 64);
  const crCoeffs = o.scratch ? sc.crCoeffs.subarray(0, blocksC * 64) : new Int16Array(blocksC * 64);

  let yIdx = 0;
  let cIdx = 0;
  for (let my = 0; my < mcuRows; my++) {
    const py = my * mcuH;
    for (let mx = 0; mx < mcuCols; mx++) {
      const px = mx * mcuW;
      for (let vy = 0; vy < sy; vy++) {
        for (let vx = 0; vx < sx; vx++) {
          readBlock(sc.yPlane, w, h, px + (vx << 3), py + (vy << 3), 1, 1, sc.blk);
          fdct8x8(sc.blk);
          quantizeBlock(sc.blk, sc.fdctMulY, yCoeffs, yIdx);
          yIdx += 64;
        }
      }
      readBlock(sc.cbPlane, w, h, px, py, sx, sy, sc.blk);
      fdct8x8(sc.blk);
      quantizeBlock(sc.blk, sc.fdctMulC, cbCoeffs, cIdx);
      readBlock(sc.crPlane, w, h, px, py, sx, sy, sc.blk);
      fdct8x8(sc.blk);
      quantizeBlock(sc.blk, sc.fdctMulC, crCoeffs, cIdx);
      cIdx += 64;
    }
  }

  const coeffs = {
    w,
    h,
    chroma,
    sx,
    sy,
    mcuCols,
    mcuRows,
    mcuCount,
    blocksY,
    blocksC,
    y: yCoeffs,
    cb: cbCoeffs,
    cr: crCoeffs,
  };

  if (o.skipBytes) {
    return {
      bytes: new Uint8Array(0),
      coeffs,
      tables,
      marks: { dri: -1, sos: -1, eoi: -1, rst: [], mcuOffsets: new Int32Array(0) },
    };
  }

  const bw = createBitWriter(sc.byteBuf);
  // SOI
  bw.writeWord(0xffd8);
  // APP0 JFIF
  bw.writeWord(0xffe0);
  bw.writeWord(16);
  bw.writeByte(0x4a);
  bw.writeByte(0x46);
  bw.writeByte(0x49);
  bw.writeByte(0x46);
  bw.writeByte(0x00);
  bw.writeByte(1);
  bw.writeByte(1);
  bw.writeByte(0);
  bw.writeWord(1);
  bw.writeWord(1);
  bw.writeByte(0);
  bw.writeByte(0);

  // DQT (Y = 0, C = 1) in zigzag order as required by JPEG spec.
  const writeDqt = (id, qTab) => {
    bw.writeWord(0xffdb);
    bw.writeWord(67);
    bw.writeByte(id);
    for (let i = 0; i < 64; i++) {
      bw.writeByte(qTab[ZIGZAG[i]]);
    }
  };
  writeDqt(0, tables.y);
  writeDqt(1, tables.c);

  // SOF0 Baseline DCT
  bw.writeWord(0xffc0);
  bw.writeWord(17);
  bw.writeByte(8);
  bw.writeWord(h);
  bw.writeWord(w);
  bw.writeByte(3);
  bw.writeByte(1);
  bw.writeByte((sx << 4) | sy);
  bw.writeByte(0);
  bw.writeByte(2);
  bw.writeByte(0x11);
  bw.writeByte(1);
  bw.writeByte(3);
  bw.writeByte(0x11);
  bw.writeByte(1);

  // Optional DRI
  let driPos = -1;
  if (ri > 0) {
    driPos = bw.pos();
    bw.writeWord(0xffdd);
    bw.writeWord(4);
    bw.writeWord(ri);
  }

  // DHT (4 standard tables)
  const writeDht = (tcTh, bits, vals) => {
    bw.writeWord(0xffc4);
    bw.writeWord(19 + vals.length);
    bw.writeByte(tcTh);
    for (let i = 0; i < 16; i++) bw.writeByte(bits[i]);
    for (let i = 0; i < vals.length; i++) bw.writeByte(vals[i]);
  };
  writeDht(0x00, STD_DC_LUMA_BITS, STD_DC_LUMA_VALS);
  writeDht(0x01, STD_DC_CHROMA_BITS, STD_DC_CHROMA_VALS);
  writeDht(0x10, STD_AC_LUMA_BITS, STD_AC_LUMA_VALS);
  writeDht(0x11, STD_AC_CHROMA_BITS, STD_AC_CHROMA_VALS);

  // SOS
  const sosPos = bw.pos();
  bw.writeWord(0xffda);
  bw.writeWord(12);
  bw.writeByte(3);
  bw.writeByte(1);
  bw.writeByte(0x00);
  bw.writeByte(2);
  bw.writeByte(0x11);
  bw.writeByte(3);
  bw.writeByte(0x11);
  bw.writeByte(0);
  bw.writeByte(63);
  bw.writeByte(0);

  const rst = [];
  const mcuOffsets = new Int32Array(mcuCount);
  let dcY = 0;
  let dcCb = 0;
  let dcCr = 0;
  let rstNum = 0;
  let yOff = 0;
  let cOff = 0;

  for (let m = 0; m < mcuCount; m++) {
    mcuOffsets[m] = bw.pos();
    for (let b = 0; b < yPerMcu; b++) {
      dcY = bw.encodeBlock(yCoeffs, yOff, dcY, ENC_DC_Y, ENC_AC_Y);
      yOff += 64;
    }
    dcCb = bw.encodeBlock(cbCoeffs, cOff, dcCb, ENC_DC_C, ENC_AC_C);
    dcCr = bw.encodeBlock(crCoeffs, cOff, dcCr, ENC_DC_C, ENC_AC_C);
    cOff += 64;

    if (ri > 0 && (m + 1) % ri === 0 && m + 1 < mcuCount) {
      bw.flushBits();
      rst.push(bw.pos());
      bw.writeByte(0xff);
      bw.writeByte(0xd0 + (rstNum & 7));
      rstNum++;
      dcY = 0;
      dcCb = 0;
      dcCr = 0;
    }
  }

  bw.flushBits();
  const eoiPos = bw.pos();
  bw.writeWord(0xffd9);

  return {
    bytes: bw.slice(),
    coeffs,
    tables,
    marks: { dri: driPos, sos: sosPos, eoi: eoiPos, rst, mcuOffsets },
  };
}

/** Reconstruct RGBA pixels directly from quantized DCT coefficients and quantization tables. */
function decodeCoeffs(coeffs, opts) {
  const o = opts || {};
  const w = coeffs.w | 0;
  const h = coeffs.h | 0;
  const sx = coeffs.sx || (coeffs.chroma === '444' ? 1 : 2);
  const sy = coeffs.sy || (coeffs.chroma === '420' ? 2 : 1);
  const mcuW = sx * 8;
  const mcuH = sy * 8;
  const mcuCols = coeffs.mcuCols || Math.ceil(w / mcuW);
  const mcuRows = coeffs.mcuRows || Math.ceil(h / mcuH);
  const tables = o.tables || makeTables(75);
  const sc = ensureScratch(o.scratch, w, h);

  makeIdctScale(tables.y, sc.idctScaleY);
  makeIdctScale(tables.c, sc.idctScaleC);

  let yOff = 0;
  let cOff = 0;
  const yC = coeffs.y;
  const cbC = coeffs.cb;
  const crC = coeffs.cr;

  for (let my = 0; my < mcuRows; my++) {
    const py = my * mcuH;
    for (let mx = 0; mx < mcuCols; mx++) {
      const px = mx * mcuW;
      for (let vy = 0; vy < sy; vy++) {
        for (let vx = 0; vx < sx; vx++) {
          dequantizeBlock(yC, yOff, sc.idctScaleY, sc.blk);
          idct8x8(sc.blk, sc.pix);
          writeBlock(sc.pix, sc.yPlane, w, h, px + (vx << 3), py + (vy << 3), 1, 1);
          yOff += 64;
        }
      }
      dequantizeBlock(cbC, cOff, sc.idctScaleC, sc.blk);
      idct8x8(sc.blk, sc.pix);
      writeBlock(sc.pix, sc.cbPlane, w, h, px, py, sx, sy);
      dequantizeBlock(crC, cOff, sc.idctScaleC, sc.blk);
      idct8x8(sc.blk, sc.pix);
      writeBlock(sc.pix, sc.crPlane, w, h, px, py, sx, sy);
      cOff += 64;
    }
  }

  const out = o.out || (o.scratch ? sc.out : new Uint8ClampedArray(w * h * 4));
  yCbCrToRgba(sc.yPlane, sc.cbPlane, sc.crPlane, w, h, out);
  return {
    data: out,
    w,
    h,
    coeffs,
    tables,
    errors: [],
    recovered: 0,
  };
}

/**
 * Damage-tolerant baseline JPEG decoder.
 * Accepts raw JPEG Uint8Array (ours or from external encoders) OR a coeffs object.
 * Never throws, never hangs, never reads outside bounds; recovers at next RST marker.
 * @param {Uint8Array | any} input
 * @param {{ tables?: { y: Uint8Array, c: Uint8Array }, conceal?: Uint8ClampedArray | null,
 *   concealMode?: 'hold'|'grey'|'shift', scratch?: any, out?: Uint8ClampedArray }} [opts]
 */
function decode(input, opts) {
  const o = opts || {};
  if (input && !(input instanceof Uint8Array) && input.y && input.cb && input.cr) {
    return decodeCoeffs(input, o);
  }
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(0);
  const len = bytes.length;
  if (len < 4) return null;

  // Locate SOI (0xFF 0xD8).
  let pos = 0;
  while (pos + 1 < len && !(bytes[pos] === 0xff && bytes[pos + 1] === 0xd8)) {
    pos++;
  }
  if (pos + 1 >= len) return null;
  pos += 2;

  /** @type {Uint8Array[]} */
  const qTables = [new Uint8Array(STD_LUMA_Q), new Uint8Array(STD_CHROMA_Q), null, null];
  const dcTables = [STD_DEC_DC_Y, STD_DEC_DC_C, null, null];
  const acTables = [STD_DEC_AC_Y, STD_DEC_AC_C, null, null];

  let w = 0;
  let h = 0;
  let comps = [];
  let ri = 0;
  let sosFound = false;
  let scanComps = [];

  // Parse JPEG markers up to SOS.
  let guard = 0;
  while (pos + 1 < len && guard++ < 4096) {
    while (pos < len && bytes[pos] !== 0xff) pos++;
    while (pos < len && bytes[pos] === 0xff) pos++;
    if (pos >= len) break;
    const marker = bytes[pos++];
    if (marker === 0xd9) break;
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) {
      continue;
    }
    if (pos + 1 >= len) break;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > len) break;
    const segStart = pos + 2;
    const segEnd = pos + segLen;

    if (marker === 0xdb) {
      // DQT
      let p = segStart;
      while (p < segEnd) {
        const pqTq = bytes[p++];
        const prec = pqTq >> 4;
        const tq = pqTq & 0x0f;
        const size = prec ? 128 : 64;
        if (tq > 3 || p + size > segEnd) break;
        const tab = new Uint8Array(64);
        for (let i = 0; i < 64; i++) {
          const val = prec ? ((bytes[p + i * 2] << 8) | bytes[p + i * 2 + 1]) : bytes[p + i];
          tab[ZIGZAG[i]] = Math.max(1, Math.min(255, val));
        }
        qTables[tq] = tab;
        p += size;
      }
    } else if (marker === 0xc0 || marker === 0xc1) {
      // SOF0 / SOF1
      if (segEnd - segStart >= 6) {
        h = (bytes[segStart + 1] << 8) | bytes[segStart + 2];
        w = (bytes[segStart + 3] << 8) | bytes[segStart + 4];
        const nf = bytes[segStart + 5];
        comps = [];
        let p = segStart + 6;
        for (let i = 0; i < nf && p + 2 < segEnd; i++) {
          const id = bytes[p++];
          const hv = bytes[p++];
          const tq = bytes[p++] & 3;
          comps.push({
            id,
            hs: Math.max(1, Math.min(4, hv >> 4)),
            vs: Math.max(1, Math.min(4, hv & 0x0f)),
            tq,
            dcId: 0,
            acId: 0,
          });
        }
      }
    } else if (marker === 0xdd) {
      // DRI
      if (segEnd - segStart >= 2) {
        ri = (bytes[segStart] << 8) | bytes[segStart + 1];
      }
    } else if (marker === 0xc4) {
      // DHT
      let p = segStart;
      while (p + 17 <= segEnd) {
        const tcTh = bytes[p++];
        const tc = tcTh >> 4;
        const th = tcTh & 0x0f;
        const bits = bytes.subarray(p, p + 16);
        p += 16;
        let total = 0;
        for (let i = 0; i < 16; i++) total += bits[i];
        if (th > 3 || p + total > segEnd) break;
        const vals = bytes.subarray(p, p + total);
        p += total;
        const built = buildDecHuff(bits, vals);
        if (tc === 0) dcTables[th] = built;
        else acTables[th] = built;
      }
    } else if (marker === 0xda) {
      // SOS
      if (segEnd - segStart >= 1) {
        const ns = bytes[segStart];
        scanComps = [];
        let p = segStart + 1;
        for (let i = 0; i < ns && p + 1 < segEnd; i++) {
          const cs = bytes[p++];
          const tdTa = bytes[p++];
          const comp = comps.find(c => c.id === cs) || comps[i];
          if (comp) {
            comp.dcId = (tdTa >> 4) & 3;
            comp.acId = tdTa & 3;
            scanComps.push(comp);
          }
        }
        sosFound = true;
      }
      pos = segEnd;
      break;
    }
    pos = segEnd;
  }

  if (!sosFound || w <= 0 || h <= 0 || w > 8192 || h > 8192 || !scanComps.length) {
    return null;
  }

  const maxH = scanComps.reduce((m, c) => Math.max(m, c.hs), 1);
  const maxV = scanComps.reduce((m, c) => Math.max(m, c.vs), 1);
  const mcuW = maxH * 8;
  const mcuH = maxV * 8;
  const mcuCols = Math.ceil(w / mcuW);
  const mcuRows = Math.ceil(h / mcuH);
  const mcuCount = mcuCols * mcuRows;
  const sc = ensureScratch(o.scratch, w, h);

  const qY = o.tables ? o.tables.y : (qTables[scanComps[0].tq] || STD_LUMA_Q);
  const qC = o.tables
    ? o.tables.c
    : (scanComps.length > 1 && qTables[scanComps[1].tq] ? qTables[scanComps[1].tq] : STD_CHROMA_Q);
  const idctScales = scanComps.map((c, idx) =>
    makeIdctScale(o.tables ? (idx === 0 ? o.tables.y : o.tables.c) : (qTables[c.tq] || qY))
  );

  const yBlocksPerMcu = scanComps[0].hs * scanComps[0].vs;
  const needY = mcuCount * yBlocksPerMcu * 64;
  const needC = mcuCount * 64;
  const yCoeffs =
    o.scratch && sc.yCoeffs.length >= needY ? sc.yCoeffs.subarray(0, needY) : new Int16Array(needY);
  const cbCoeffs =
    o.scratch && sc.cbCoeffs.length >= needC ? sc.cbCoeffs.subarray(0, needC) : new Int16Array(needC);
  const crCoeffs =
    o.scratch && sc.crCoeffs.length >= needC ? sc.crCoeffs.subarray(0, needC) : new Int16Array(needC);

  // Initialize neutral planes (128 chroma, 128 luma) for damaged areas.
  sc.yPlane.fill(128);
  sc.cbPlane.fill(128);
  sc.crPlane.fill(128);

  // Bit reader over entropy-coded segment with 0xFF00 unstuffing & marker detection.
  let bPos = pos;
  let bitBuf = 0;
  let bitCount = 0;
  let hitMarker = 0;
  let eof = false;

  const fillBits = () => {
    while (bitCount <= 24 && !hitMarker && !eof) {
      if (bPos >= len) {
        eof = true;
        break;
      }
      const b = bytes[bPos++];
      if (b === 0xff) {
        while (bPos < len && bytes[bPos] === 0xff) bPos++;
        if (bPos >= len) {
          eof = true;
          break;
        }
        const nxt = bytes[bPos++];
        if (nxt === 0x00) {
          bitBuf = (bitBuf << 8) | 0xff;
          bitCount += 8;
        } else {
          hitMarker = nxt;
          break;
        }
      } else {
        bitBuf = (bitBuf << 8) | b;
        bitCount += 8;
      }
    }
  };

  const getBits = n => {
    if (n === 0) return 0;
    if (bitCount < n) fillBits();
    if (bitCount < n) return -1;
    bitCount -= n;
    return (bitBuf >> bitCount) & ((1 << n) - 1);
  };

  const decodeHuff = tab => {
    if (!tab) return -1;
    if (bitCount < 16) fillBits();
    if (bitCount >= 8) {
      const peek = (bitBuf >> (bitCount - 8)) & 0xff;
      const fl = tab.fastLen[peek];
      if (fl > 0) {
        bitCount -= fl;
        return tab.fastSym[peek];
      }
    }
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      if (bitCount < 1) fillBits();
      if (bitCount < 1) return -1;
      bitCount--;
      code = (code << 1) | ((bitBuf >> bitCount) & 1);
      if (code <= tab.maxCode[l]) {
        const idx = tab.valPtr[l] + (code - tab.minCode[l]);
        return idx >= 0 && idx < tab.vals.length ? tab.vals[idx] : -1;
      }
    }
    return -1;
  };

  const extend = (v, n) => (v < (1 << (n - 1)) ? v - ((1 << n) - 1) : v);

  const decodeBlock = (dcTab, acTab, ci, dst, dstOff) => {
    dst.fill(0, dstOff, dstOff + 64);
    const s = decodeHuff(dcTab);
    if (s < 0 || s > 15) return false;
    let diff = 0;
    if (s > 0) {
      const bits = getBits(s);
      if (bits < 0) return false;
      diff = extend(bits, s);
    }
    const dc = prevDc[ci] + diff;
    prevDc[ci] = dc;
    dst[dstOff] = dc < -2047 ? -2047 : (dc > 2047 ? 2047 : dc);

    let k = 1;
    while (k < 64) {
      const rs = decodeHuff(acTab);
      if (rs < 0) return false;
      if (rs === 0x00) break;
      const run = rs >> 4;
      const size = rs & 0x0f;
      if (size === 0) {
        if (run === 15) {
          k += 16;
          continue;
        }
        break;
      }
      k += run;
      if (k >= 64) return false;
      const bits = getBits(size);
      if (bits < 0) return false;
      const val = extend(bits, size);
      dst[dstOff + k] = val < -2047 ? -2047 : (val > 2047 ? 2047 : val);
      k++;
    }
    return true;
  };

  /** Scan forward in raw bytes to next RSTm (0xD0..0xD7) or EOI (0xD9). */
  const syncNextRst = () => {
    if (hitMarker >= 0xd0 && hitMarker <= 0xd7) {
      const m = hitMarker;
      hitMarker = 0;
      bitBuf = 0;
      bitCount = 0;
      return m;
    }
    if (hitMarker === 0xd9) return 0xd9;
    hitMarker = 0;
    bitBuf = 0;
    bitCount = 0;
    while (bPos + 1 < len) {
      if (bytes[bPos] === 0xff) {
        const nxt = bytes[bPos + 1];
        if (nxt >= 0xd0 && nxt <= 0xd7) {
          bPos += 2;
          return nxt;
        }
        if (nxt === 0xd9) {
          bPos += 2;
          return 0xd9;
        }
      }
      bPos++;
    }
    eof = true;
    return 0;
  };

  const concealRgba = o.conceal || null;
  const concealMode = o.concealMode || (concealRgba ? 'hold' : 'shift');
  const prevDc = new Int32Array(scanComps.length);
  const errors = [];
  let recovered = 0;
  let inError = false;
  let lastGoodMcu = -1;
  const planes = [sc.yPlane, sc.cbPlane, sc.crPlane];

  const concealMcu = m => {
    const mx = m % mcuCols;
    const my = Math.floor(m / mcuCols);
    const px = mx * mcuW;
    const py = my * mcuH;
    const limY = Math.min(mcuH, h - py);
    const limX = Math.min(mcuW, w - px);
    if (concealMode === 'hold' && concealRgba && concealRgba.length >= w * h * 4) {
      for (let y = 0; y < limY; y++) {
        const row = (py + y) * w + px;
        for (let x = 0; x < limX; x++) {
          const p = (row + x) << 2;
          const r = concealRgba[p];
          const g = concealRgba[p + 1];
          const b = concealRgba[p + 2];
          sc.yPlane[row + x] = (77 * r + 150 * g + 29 * b + 128) >> 8;
          sc.cbPlane[row + x] = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
          sc.crPlane[row + x] = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
        }
      }
      return;
    }
    if (concealMode === 'shift' && lastGoodMcu >= 0) {
      const gmx = lastGoodMcu % mcuCols;
      const gmy = Math.floor(lastGoodMcu / mcuCols);
      const gx = gmx * mcuW;
      const gy = gmy * mcuH;
      for (let y = 0; y < limY; y++) {
        const dstRow = (py + y) * w + px;
        const srcRow = Math.min(h - 1, gy + y) * w;
        for (let x = 0; x < limX; x++) {
          const sxp = Math.min(w - 1, gx + x);
          sc.yPlane[dstRow + x] = sc.yPlane[srcRow + sxp];
          sc.cbPlane[dstRow + x] = sc.cbPlane[srcRow + sxp];
          sc.crPlane[dstRow + x] = sc.crPlane[srcRow + sxp];
        }
      }
      return;
    }
    // Grey concealment (neutral Y=128, Cb=128, Cr=128).
    for (let y = 0; y < limY; y++) {
      const row = (py + y) * w + px;
      for (let x = 0; x < limX; x++) {
        sc.yPlane[row + x] = 128;
        sc.cbPlane[row + x] = 128;
        sc.crPlane[row + x] = 128;
      }
    }
  };

  let yOff = 0;
  let cOff = 0;
  const tmpCoeffs = new Int16Array(64);

  for (let m = 0; m < mcuCount; m++) {
    if (ri > 0 && m > 0 && m % ri === 0) {
      if (inError) {
        const synced = syncNextRst();
        if (synced >= 0xd0 && synced <= 0xd7) {
          inError = false;
          recovered++;
          prevDc.fill(0);
        }
      } else {
        // Consume expected RST marker between intervals.
        bitBuf = 0;
        bitCount = 0;
        if (hitMarker >= 0xd0 && hitMarker <= 0xd7) {
          hitMarker = 0;
          prevDc.fill(0);
        } else if (
          bPos + 1 < len &&
          bytes[bPos] === 0xff &&
          bytes[bPos + 1] >= 0xd0 &&
          bytes[bPos + 1] <= 0xd7
        ) {
          bPos += 2;
          prevDc.fill(0);
        } else {
          const synced = syncNextRst();
          if (synced >= 0xd0 && synced <= 0xd7) {
            prevDc.fill(0);
          } else {
            inError = true;
            errors.push(m);
          }
        }
      }
    }

    if (inError) {
      concealMcu(m);
      yOff += yBlocksPerMcu * 64;
      cOff += 64;
      continue;
    }

    const mx = m % mcuCols;
    const my = Math.floor(m / mcuCols);
    const px = mx * mcuW;
    const py = my * mcuH;
    let mcuOk = true;

    for (let ci = 0; ci < scanComps.length; ci++) {
      const comp = scanComps[ci];
      const dcTab = dcTables[comp.dcId] || STD_DEC_DC_Y;
      const acTab = acTables[comp.acId] || STD_DEC_AC_Y;
      const scale = idctScales[ci];
      const sxC = Math.max(1, Math.floor(maxH / comp.hs));
      const syC = Math.max(1, Math.floor(maxV / comp.vs));
      const plane = planes[Math.min(2, ci)];

      for (let vy = 0; vy < comp.vs; vy++) {
        for (let vx = 0; vx < comp.hs; vx++) {
          const target =
            ci === 0 ? yCoeffs : (ci === 1 ? cbCoeffs : (ci === 2 ? crCoeffs : tmpCoeffs));
          const off = ci === 0 ? yOff : (ci === 1 || ci === 2 ? cOff : 0);
          if (!decodeBlock(dcTab, acTab, ci, target, off)) {
            mcuOk = false;
            break;
          }
          dequantizeBlock(target, off, scale, sc.blk);
          idct8x8(sc.blk, sc.pix);
          writeBlock(sc.pix, plane, w, h, px + vx * 8 * sxC, py + vy * 8 * syC, sxC, syC);
          if (ci === 0) yOff += 64;
        }
        if (!mcuOk) break;
      }
      if (!mcuOk) break;
    }

    if (!mcuOk) {
      inError = true;
      errors.push(m);
      concealMcu(m);
      yOff = (m + 1) * yBlocksPerMcu * 64;
      cOff = (m + 1) * 64;
    } else {
      lastGoodMcu = m;
      cOff = (m + 1) * 64;
    }
  }

  // Grayscale single-component JPEGs keep neutral 128 Cb/Cr already filled.
  const out = o.out || (o.scratch ? sc.out : new Uint8ClampedArray(w * h * 4));
  yCbCrToRgba(sc.yPlane, sc.cbPlane, sc.crPlane, w, h, out);

  const chroma = maxH === 1 && maxV === 1 ? '444' : (maxV === 1 ? '422' : '420');
  return {
    data: out,
    w,
    h,
    coeffs: {
      w,
      h,
      chroma,
      sx: maxH,
      sy: maxV,
      mcuCols,
      mcuRows,
      mcuCount,
      blocksY: mcuCount * yBlocksPerMcu,
      blocksC: mcuCount,
      y: yCoeffs,
      cb: cbCoeffs,
      cr: crCoeffs,
    },
    tables: { y: new Uint8Array(qY), c: new Uint8Array(qC) },
    errors,
    recovered,
  };
}

/**
 * Fast multi-pass JPEG 8x8 DCT quantize/dequantize directly on YCbCr planes
 * without redundant RGB conversions between passes. Uses exact same AAN DCT.
 * @param {Frame} frame
 * @param {number} q
 * @param {number} passes
 * @param {'420'|'422'|'444'} chroma
 * @param {any} scratch
 * @param {Uint8ClampedArray} out
 */
/** Optional bit-exact WASM DCT kernel (set once by S88VideoGlitch / worker). */
let wasmMod = null;
function useWasm(exp) {
  wasmMod = exp && typeof exp.gl_lib_dct_pass === 'function' ? exp : null;
}

function crushPasses(frame, q, passes, chroma, scratch, out) {
  const w = frame.w | 0;
  const h = frame.h | 0;
  const sc = ensureScratch(scratch, w, h);
  const sx = chroma === '444' ? 1 : 2;
  const sy = chroma === '420' ? 2 : 1;

  if (wasmMod) {
    wasmMod.gl_lib_size(w, h);
    const rgbaOut = out || new Uint8ClampedArray(w * h * 4);
    const bytes = w * h * 4;
    new Uint8Array(wasmMod.memory.buffer, wasmMod.gl_lib_ptr(0), bytes).set(frame.data);
    wasmMod.gl_lib_rgba_to_ycbcr();
    for (let pass = 0; pass < passes; pass++) {
      const tab = makeTables(Math.max(1, q - pass));
      makeFdctMul(tab.y, sc.fdctMulY);
      makeFdctMul(tab.c, sc.fdctMulC);
      makeIdctScale(tab.y, sc.idctScaleY);
      makeIdctScale(tab.c, sc.idctScaleC);
      const mem = wasmMod.memory.buffer;
      new Int32Array(mem, wasmMod.gl_lib_ptr(8), 64).set(sc.fdctMulY);
      new Int32Array(mem, wasmMod.gl_lib_ptr(9), 64).set(sc.fdctMulC);
      new Int32Array(mem, wasmMod.gl_lib_ptr(10), 64).set(sc.idctScaleY);
      new Int32Array(mem, wasmMod.gl_lib_ptr(11), 64).set(sc.idctScaleC);
      const dx = pass > 0 ? (pass & 1) : 0;
      const dy = pass > 0 ? ((pass >> 1) & 1) : 0;
      wasmMod.gl_lib_dct_pass(sx, sy, dx, dy);
    }
    wasmMod.gl_lib_ycbcr_to_rgba();
    rgbaOut.set(new Uint8Array(wasmMod.memory.buffer, wasmMod.gl_lib_ptr(0), bytes));
    return { data: rgbaOut, w, h };
  }

  const mcuW = sx * 8;
  const mcuH = sy * 8;
  const mcuCols = Math.ceil(w / mcuW);
  const mcuRows = Math.ceil(h / mcuH);
  const qBlk = new Int16Array(64);

  rgbaToYCbCr(frame.data, w, h, sc.yPlane, sc.cbPlane, sc.crPlane);

  const shiftPlane = (srcP, dstP, dx, dy) => {
    for (let y = 0; y < h; y++) {
      const sy0 = y + dy < h ? y + dy : h - 1;
      const dRow = y * w;
      const sRow = sy0 * w;
      if (dx === 0) {
        dstP.set(srcP.subarray(sRow, sRow + w), dRow);
      } else {
        dstP.set(srcP.subarray(sRow + dx, sRow + w), dRow);
        dstP[dRow + w - 1] = srcP[sRow + w - 1];
      }
    }
  };

  for (let pass = 0; pass < passes; pass++) {
    let srcY = sc.yPlane;
    let srcCb = sc.cbPlane;
    let srcCr = sc.crPlane;
    if (pass > 0) {
      const dx = pass & 1;
      const dy = (pass >> 1) & 1;
      shiftPlane(sc.yPlane, sc.yTmp, dx, dy);
      shiftPlane(sc.cbPlane, sc.cbTmp, dx, dy);
      shiftPlane(sc.crPlane, sc.crTmp, dx, dy);
      srcY = sc.yTmp;
      srcCb = sc.cbTmp;
      srcCr = sc.crTmp;
    }
    const tab = makeTables(Math.max(1, q - pass));
    makeFdctMul(tab.y, sc.fdctMulY);
    makeFdctMul(tab.c, sc.fdctMulC);
    makeIdctScale(tab.y, sc.idctScaleY);
    makeIdctScale(tab.c, sc.idctScaleC);

    for (let my = 0; my < mcuRows; my++) {
      const py = my * mcuH;
      for (let mx = 0; mx < mcuCols; mx++) {
        const px = mx * mcuW;
        for (let vy = 0; vy < sy; vy++) {
          for (let vx = 0; vx < sx; vx++) {
            readBlock(srcY, w, h, px + (vx << 3), py + (vy << 3), 1, 1, sc.blk);
            fdct8x8(sc.blk);
            quantizeBlock(sc.blk, sc.fdctMulY, qBlk, 0);
            idctBlock(qBlk, 0, sc.idctScaleY, sc.blk, sc.pix);
            writeBlock(sc.pix, sc.yPlane, w, h, px + (vx << 3), py + (vy << 3), 1, 1);
          }
        }
        readBlock(srcCb, w, h, px, py, sx, sy, sc.blk);
        fdct8x8(sc.blk);
        quantizeBlock(sc.blk, sc.fdctMulC, qBlk, 0);
        idctBlock(qBlk, 0, sc.idctScaleC, sc.blk, sc.pix);
        writeBlock(sc.pix, sc.cbPlane, w, h, px, py, sx, sy);

        readBlock(srcCr, w, h, px, py, sx, sy, sc.blk);
        fdct8x8(sc.blk);
        quantizeBlock(sc.blk, sc.fdctMulC, qBlk, 0);
        idctBlock(qBlk, 0, sc.idctScaleC, sc.blk, sc.pix);
        writeBlock(sc.pix, sc.crPlane, w, h, px, py, sx, sy);
      }
    }
  }
  yCbCrToRgba(sc.yPlane, sc.cbPlane, sc.crPlane, w, h, out);
  return { data: out, w, h };
}

/**
 * Encode one 16x16 4:2:0 MCU directly from RGBA into quantized Y/Cb/Cr coeffs.
 * Bit-identical to encode(frame, q, { chroma: '420' }) for MCU (mx, my).
 */
function encodeMcu420(rgba, w, h, mx, my, fdctMulY, fdctMulC, yDst, yOff, cbDst, crDst, cOff, sc) {
  const px = mx << 4;
  const py = my << 4;
  const mY = sc.mcuY;
  const blkCb = sc.blkCb;
  const blkCr = sc.blkCr;

  if (px + 16 <= w && py + 16 <= h) {
    for (let cy = 0; cy < 8; cy++) {
      const y0 = py + (cy << 1);
      const r0 = (y0 * w + px) << 2;
      const r1 = ((y0 + 1) * w + px) << 2;
      const d0 = cy << 5;
      const d1 = d0 + 16;
      const cRow = cy << 3;
      for (let cx = 0; cx < 8; cx++) {
        const p00 = r0 + (cx << 3);
        const p01 = p00 + 4;
        const p10 = r1 + (cx << 3);
        const p11 = p10 + 4;

        let r = rgba[p00];
        let g = rgba[p00 + 1];
        let b = rgba[p00 + 2];
        let yv = (77 * r + 150 * g + 29 * b + 128) >> 8;
        let cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
        let cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
        const x2 = cx << 1;
        mY[d0 + x2] = yv < 0 ? 0 : (yv > 255 ? 255 : yv);
        let cbS = cb < 0 ? 0 : (cb > 255 ? 255 : cb);
        let crS = cr < 0 ? 0 : (cr > 255 ? 255 : cr);

        r = rgba[p01];
        g = rgba[p01 + 1];
        b = rgba[p01 + 2];
        yv = (77 * r + 150 * g + 29 * b + 128) >> 8;
        cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
        cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
        mY[d0 + x2 + 1] = yv < 0 ? 0 : (yv > 255 ? 255 : yv);
        cbS += cb < 0 ? 0 : (cb > 255 ? 255 : cb);
        crS += cr < 0 ? 0 : (cr > 255 ? 255 : cr);

        r = rgba[p10];
        g = rgba[p10 + 1];
        b = rgba[p10 + 2];
        yv = (77 * r + 150 * g + 29 * b + 128) >> 8;
        cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
        cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
        mY[d1 + x2] = yv < 0 ? 0 : (yv > 255 ? 255 : yv);
        cbS += cb < 0 ? 0 : (cb > 255 ? 255 : cb);
        crS += cr < 0 ? 0 : (cr > 255 ? 255 : cr);

        r = rgba[p11];
        g = rgba[p11 + 1];
        b = rgba[p11 + 2];
        yv = (77 * r + 150 * g + 29 * b + 128) >> 8;
        cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
        cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
        mY[d1 + x2 + 1] = yv < 0 ? 0 : (yv > 255 ? 255 : yv);
        cbS += cb < 0 ? 0 : (cb > 255 ? 255 : cb);
        crS += cr < 0 ? 0 : (cr > 255 ? 255 : cr);

        blkCb[cRow + cx] = ((cbS + 2) >> 2) - 128;
        blkCr[cRow + cx] = ((crS + 2) >> 2) - 128;
      }
    }
    let yo = yOff;
    for (let vy = 0; vy < 2; vy++) {
      for (let vx = 0; vx < 2; vx++) {
        readBlock(mY, 16, 16, vx << 3, vy << 3, 1, 1, sc.blk);
        fdct8x8(sc.blk);
        quantizeBlock(sc.blk, fdctMulY, yDst, yo);
        yo += 64;
      }
    }
    fdct8x8(blkCb);
    quantizeBlock(blkCb, fdctMulC, cbDst, cOff);
    fdct8x8(blkCr);
    quantizeBlock(blkCr, fdctMulC, crDst, cOff);
    return;
  }

  const maxX = w - 1;
  const maxY = h - 1;
  const mCb = sc.mcuCb;
  const mCr = sc.mcuCr;
  for (let y = 0; y < 16; y++) {
    const sy = py + y > maxY ? maxY : py + y;
    const sRow = sy * w;
    const dRow = y << 4;
    for (let x = 0; x < 16; x++) {
      const sx = px + x > maxX ? maxX : px + x;
      const p = (sRow + sx) << 2;
      const r = rgba[p];
      const g = rgba[p + 1];
      const b = rgba[p + 2];
      const yv = (77 * r + 150 * g + 29 * b + 128) >> 8;
      const cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
      const cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
      mY[dRow + x] = yv < 0 ? 0 : (yv > 255 ? 255 : yv);
      mCb[dRow + x] = cb < 0 ? 0 : (cb > 255 ? 255 : cb);
      mCr[dRow + x] = cr < 0 ? 0 : (cr > 255 ? 255 : cr);
    }
  }
  let yo = yOff;
  for (let vy = 0; vy < 2; vy++) {
    for (let vx = 0; vx < 2; vx++) {
      readBlock(mY, 16, 16, vx << 3, vy << 3, 1, 1, sc.blk);
      fdct8x8(sc.blk);
      quantizeBlock(sc.blk, fdctMulY, yDst, yo);
      yo += 64;
    }
  }
  readBlock(mCb, 16, 16, 0, 0, 2, 2, sc.blk);
  fdct8x8(sc.blk);
  quantizeBlock(sc.blk, fdctMulC, cbDst, cOff);
  readBlock(mCr, 16, 16, 0, 0, 2, 2, sc.blk);
  fdct8x8(sc.blk);
  quantizeBlock(sc.blk, fdctMulC, crDst, cOff);
}

/**
 * Decode one 16x16 4:2:0 MCU directly into RGBA output buffer.
 * Bit-identical to decodeCoeffs() for MCU (mx, my).
 */
function decodeMcu420(ySrc, yOff, cbSrc, crSrc, cOff, w, h, mx, my, idctScaleY, idctScaleC, outRgba, sc) {
  const mY = sc.mcuY;
  const pixCb = sc.pixCb;
  const pixCr = sc.pixCr;
  let yo = yOff;
  for (let vy = 0; vy < 2; vy++) {
    for (let vx = 0; vx < 2; vx++) {
      idctBlock(ySrc, yo, idctScaleY, sc.blk, sc.pix);
      writeBlock(sc.pix, mY, 16, 16, vx << 3, vy << 3, 1, 1);
      yo += 64;
    }
  }
  idctBlock(cbSrc, cOff, idctScaleC, sc.blk, pixCb);
  idctBlock(crSrc, cOff, idctScaleC, sc.blk, pixCr);

  const px = mx << 4;
  const py = my << 4;
  if (px + 16 <= w && py + 16 <= h) {
    for (let cy = 0; cy < 8; cy++) {
      const y0 = py + (cy << 1);
      const d0 = (y0 * w + px) << 2;
      const d1 = ((y0 + 1) * w + px) << 2;
      const s0 = cy << 5;
      const s1 = s0 + 16;
      const cRow = cy << 3;
      for (let cx = 0; cx < 8; cx++) {
        const cb = pixCb[cRow + cx] - 128;
        const cr = pixCr[cRow + cx] - 128;
        const dr = (359 * cr + 128) >> 8;
        const dg = (88 * cb + 183 * cr + 128) >> 8;
        const db = (454 * cb + 128) >> 8;
        const x2 = cx << 1;

        let yv = mY[s0 + x2];
        let p = d0 + (cx << 3);
        let r = yv + dr;
        let g = yv - dg;
        let b = yv + db;
        outRgba[p] = r < 0 ? 0 : (r > 255 ? 255 : r);
        outRgba[p + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
        outRgba[p + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        outRgba[p + 3] = 255;

        yv = mY[s0 + x2 + 1];
        p += 4;
        r = yv + dr;
        g = yv - dg;
        b = yv + db;
        outRgba[p] = r < 0 ? 0 : (r > 255 ? 255 : r);
        outRgba[p + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
        outRgba[p + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        outRgba[p + 3] = 255;

        yv = mY[s1 + x2];
        p = d1 + (cx << 3);
        r = yv + dr;
        g = yv - dg;
        b = yv + db;
        outRgba[p] = r < 0 ? 0 : (r > 255 ? 255 : r);
        outRgba[p + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
        outRgba[p + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        outRgba[p + 3] = 255;

        yv = mY[s1 + x2 + 1];
        p += 4;
        r = yv + dr;
        g = yv - dg;
        b = yv + db;
        outRgba[p] = r < 0 ? 0 : (r > 255 ? 255 : r);
        outRgba[p + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
        outRgba[p + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        outRgba[p + 3] = 255;
      }
    }
    return;
  }

  const limY = Math.min(16, h - py);
  const limX = Math.min(16, w - px);
  for (let y = 0; y < limY; y++) {
    const sRow = y << 4;
    const cRow = (y >> 1) << 3;
    const dRow = ((py + y) * w + px) << 2;
    for (let x = 0; x < limX; x++) {
      const yv = mY[sRow + x];
      const ci = cRow + (x >> 1);
      const cb = pixCb[ci] - 128;
      const cr = pixCr[ci] - 128;
      const r = yv + ((359 * cr + 128) >> 8);
      const g = yv - ((88 * cb + 183 * cr + 128) >> 8);
      const b = yv + ((454 * cb + 128) >> 8);
      const p = dRow + (x << 2);
      outRgba[p] = r < 0 ? 0 : (r > 255 ? 255 : r);
      outRgba[p + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
      outRgba[p + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
      outRgba[p + 3] = 255;
    }
  }
}

/**
 * Huffman-encode ONE restart interval of 4:2:0 MCUs, apply `corruptBytes(bytes)`,
 * and run the damage-tolerant Huffman decoder on ONLY that interval.
 * Bit-identical to encoding the whole image, damaging that interval, and decoding.
 */
function corruptInterval420(
  yCoeffs, cbCoeffs, crCoeffs, mStart, mCount, tables, w, h, mcuCols,
  prevGoodMcu, corruptBytes, outRgba, sc
) {
  const bw = createBitWriter(sc.byteBuf);
  let dcY = 0;
  let dcCb = 0;
  let dcCr = 0;
  for (let i = 0; i < mCount; i++) {
    const m = mStart + i;
    const yBase = m * 256;
    for (let b = 0; b < 4; b++) {
      dcY = bw.encodeBlock(yCoeffs, yBase + b * 64, dcY, ENC_DC_Y, ENC_AC_Y);
    }
    dcCb = bw.encodeBlock(cbCoeffs, m * 64, dcCb, ENC_DC_C, ENC_AC_C);
    dcCr = bw.encodeBlock(crCoeffs, m * 64, dcCr, ENC_DC_C, ENC_AC_C);
  }
  bw.flushBits();
  const raw = bw.slice();
  if (corruptBytes) corruptBytes(raw);

  // Decode just this interval with the exact same bit-reader & Huffman tables.
  makeIdctScale(tables.y, sc.idctScaleY);
  makeIdctScale(tables.c, sc.idctScaleC);
  const len = raw.length;
  let bPos = 0;
  let bitBuf = 0;
  let bitCount = 0;
  let hitMarker = 0;
  let eof = false;

  const fillBits = () => {
    while (bitCount <= 24 && !hitMarker && !eof) {
      if (bPos >= len) {
        eof = true;
        break;
      }
      const b = raw[bPos++];
      if (b === 0xff) {
        while (bPos < len && raw[bPos] === 0xff) bPos++;
        if (bPos >= len) {
          eof = true;
          break;
        }
        const nxt = raw[bPos++];
        if (nxt === 0x00) {
          bitBuf = (bitBuf << 8) | 0xff;
          bitCount += 8;
        } else {
          hitMarker = nxt;
          break;
        }
      } else {
        bitBuf = (bitBuf << 8) | b;
        bitCount += 8;
      }
    }
  };
  const getBits = n => {
    if (n === 0) return 0;
    if (bitCount < n) fillBits();
    if (bitCount < n) return -1;
    bitCount -= n;
    return (bitBuf >> bitCount) & ((1 << n) - 1);
  };
  const decHuff = tab => {
    if (bitCount < 16) fillBits();
    if (bitCount >= 8) {
      const peek = (bitBuf >> (bitCount - 8)) & 0xff;
      const fl = tab.fastLen[peek];
      if (fl > 0) {
        bitCount -= fl;
        return tab.fastSym[peek];
      }
    }
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      if (bitCount < 1) fillBits();
      if (bitCount < 1) return -1;
      bitCount--;
      code = (code << 1) | ((bitBuf >> bitCount) & 1);
      if (code <= tab.maxCode[l]) {
        const idx = tab.valPtr[l] + (code - tab.minCode[l]);
        return idx >= 0 && idx < tab.vals.length ? tab.vals[idx] : -1;
      }
    }
    return -1;
  };
  const extend = (v, n) => (v < (1 << (n - 1)) ? v - ((1 << n) - 1) : v);

  const prevDc = new Int32Array(3);
  const decBlk = (dcTab, acTab, ci, dst, dstOff) => {
    dst.fill(0, dstOff, dstOff + 64);
    const s = decHuff(dcTab);
    if (s < 0 || s > 15) return false;
    let diff = 0;
    if (s > 0) {
      const bits = getBits(s);
      if (bits < 0) return false;
      diff = extend(bits, s);
    }
    const dc = prevDc[ci] + diff;
    prevDc[ci] = dc;
    dst[dstOff] = dc < -2047 ? -2047 : (dc > 2047 ? 2047 : dc);
    let k = 1;
    while (k < 64) {
      const rs = decHuff(acTab);
      if (rs < 0) return false;
      if (rs === 0x00) break;
      const run = rs >> 4;
      const size = rs & 0x0f;
      if (size === 0) {
        if (run === 15) {
          k += 16;
          continue;
        }
        break;
      }
      k += run;
      if (k >= 64) return false;
      const bits = getBits(size);
      if (bits < 0) return false;
      const val = extend(bits, size);
      dst[dstOff + k] = val < -2047 ? -2047 : (val > 2047 ? 2047 : val);
      k++;
    }
    return true;
  };

  let inError = false;
  let lastGood = prevGoodMcu;
  const dY = sc.mcuOutY;
  const dCb = sc.mcuOutCb;
  const dCr = sc.mcuOutCr;

  const shiftConceal = (m, goodM) => {
    const mx = m % mcuCols;
    const my = Math.floor(m / mcuCols);
    const px = mx << 4;
    const py = my << 4;
    const limY = Math.min(16, h - py);
    const limX = Math.min(16, w - px);
    if (goodM < 0) {
      for (let y = 0; y < limY; y++) {
        const row = ((py + y) * w + px) << 2;
        for (let x = 0; x < limX; x++) {
          const p = row + (x << 2);
          outRgba[p] = 128;
          outRgba[p + 1] = 128;
          outRgba[p + 2] = 128;
          outRgba[p + 3] = 255;
        }
      }
      return;
    }
    const gmx = goodM % mcuCols;
    const gmy = Math.floor(goodM / mcuCols);
    const gx = gmx << 4;
    const gy = gmy << 4;
    for (let y = 0; y < limY; y++) {
      const dstRow = ((py + y) * w + px) << 2;
      const srcY = Math.min(h - 1, gy + y);
      const srcRow = srcY * w;
      for (let x = 0; x < limX; x++) {
        const sxp = Math.min(w - 1, gx + x);
        const s = (srcRow + sxp) << 2;
        const d = dstRow + (x << 2);
        outRgba[d] = outRgba[s];
        outRgba[d + 1] = outRgba[s + 1];
        outRgba[d + 2] = outRgba[s + 2];
        outRgba[d + 3] = 255;
      }
    }
  };

  for (let i = 0; i < mCount; i++) {
    const m = mStart + i;
    if (inError) {
      shiftConceal(m, lastGood);
      continue;
    }
    const mx = m % mcuCols;
    const my = Math.floor(m / mcuCols);
    let ok = true;
    for (let b = 0; b < 4; b++) {
      if (!decBlk(STD_DEC_DC_Y, STD_DEC_AC_Y, 0, dY, b * 64)) {
        ok = false;
        break;
      }
    }
    if (ok && !decBlk(STD_DEC_DC_C, STD_DEC_AC_C, 1, dCb, 0)) ok = false;
    if (ok && !decBlk(STD_DEC_DC_C, STD_DEC_AC_C, 2, dCr, 0)) ok = false;
    if (!ok) {
      inError = true;
      shiftConceal(m, lastGood);
    } else {
      decodeMcu420(dY, 0, dCb, dCr, 0, w, h, mx, my, sc.idctScaleY, sc.idctScaleC, outRgba, sc);
      lastGood = m;
    }
  }
  return lastGood;
}

const api = {
  STD_LUMA_Q,
  STD_CHROMA_Q,
  ZIGZAG,
  UNZIGZAG,
  makeTables,
  makeFdctMul,
  makeIdctScale,
  fdct8x8,
  idct8x8,
  createScratch,
  rgbaToYCbCr,
  yCbCrToRgba,
  encode,
  decode,
  decodeCoeffs,
  crushPasses,
  encodeMcu420,
  decodeMcu420,
  corruptInterval420,
  useWasm,
  hasWasm: () => !!wasmMod,
};

root.S88GlitchJpeg = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
