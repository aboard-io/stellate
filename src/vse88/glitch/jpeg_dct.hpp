// Freestanding, header-only, no-exception integer AAN 8x8 JPEG DCT/IDCT and
// multi-pass crush kernel. Bit-exact parity with ui/lib/glitch/jpeg.js. MIT
#pragma once

#include <stddef.h>
#include <stdint.h>

namespace s88_glitch {

static constexpr uint8_t ZIGZAG[64] = {
  0, 1, 8, 16, 9, 2, 3, 10,
  17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
};

static inline uint8_t clampU8(int32_t v) noexcept {
  return v < 0 ? 0 : (v > 255 ? 255 : static_cast<uint8_t>(v));
}

static inline int16_t clampCoeff(int32_t v) noexcept {
  return v < -2047 ? -2047 : (v > 2047 ? 2047 : static_cast<int16_t>(v));
}

static inline void rgbaToYCbCr(
    const uint8_t* rgba, int32_t w, int32_t h,
    uint8_t* yP, uint8_t* cbP, uint8_t* crP) noexcept {
  const int32_t n = w * h;
  for (int32_t i = 0, p = 0; i < n; i++, p += 4) {
    const int32_t r = rgba[p];
    const int32_t g = rgba[p + 1];
    const int32_t b = rgba[p + 2];
    const int32_t y = (77 * r + 150 * g + 29 * b + 128) >> 8;
    const int32_t cb = ((-43 * r - 85 * g + 128 * b + 128) >> 8) + 128;
    const int32_t cr = ((128 * r - 107 * g - 21 * b + 128) >> 8) + 128;
    yP[i] = clampU8(y);
    cbP[i] = clampU8(cb);
    crP[i] = clampU8(cr);
  }
}

static inline void yCbCrToRgba(
    const uint8_t* yP, const uint8_t* cbP, const uint8_t* crP,
    int32_t w, int32_t h, uint8_t* rgba) noexcept {
  const int32_t n = w * h;
  for (int32_t i = 0, p = 0; i < n; i++, p += 4) {
    const int32_t y = yP[i];
    const int32_t cb = static_cast<int32_t>(cbP[i]) - 128;
    const int32_t cr = static_cast<int32_t>(crP[i]) - 128;
    const int32_t r = y + ((359 * cr + 128) >> 8);
    const int32_t g = y - ((88 * cb + 183 * cr + 128) >> 8);
    const int32_t b = y + ((454 * cb + 128) >> 8);
    rgba[p] = clampU8(r);
    rgba[p + 1] = clampU8(g);
    rgba[p + 2] = clampU8(b);
    rgba[p + 3] = 255;
  }
}

static inline void fdct8x8(int32_t* b) noexcept {
  for (int32_t r = 0; r < 64; r += 8) {
    const int32_t tmp0 = b[r] + b[r + 7];
    const int32_t tmp7 = b[r] - b[r + 7];
    const int32_t tmp1 = b[r + 1] + b[r + 6];
    const int32_t tmp6 = b[r + 1] - b[r + 6];
    const int32_t tmp2 = b[r + 2] + b[r + 5];
    const int32_t tmp5 = b[r + 2] - b[r + 5];
    const int32_t tmp3 = b[r + 3] + b[r + 4];
    const int32_t tmp4 = b[r + 3] - b[r + 4];

    const int32_t tmp10 = tmp0 + tmp3;
    const int32_t tmp13 = tmp0 - tmp3;
    const int32_t tmp11 = tmp1 + tmp2;
    const int32_t tmp12 = tmp1 - tmp2;

    b[r] = tmp10 + tmp11;
    b[r + 4] = tmp10 - tmp11;

    const int32_t z1 = ((tmp12 + tmp13) * 181) >> 8;
    b[r + 2] = tmp13 + z1;
    b[r + 6] = tmp13 - z1;

    const int32_t t10 = tmp4 + tmp5;
    const int32_t t11 = tmp5 + tmp6;
    const int32_t t12 = tmp6 + tmp7;
    const int32_t z5 = ((t10 - t12) * 98) >> 8;
    const int32_t z2 = ((t10 * 139) >> 8) + z5;
    const int32_t z4 = ((t12 * 334) >> 8) + z5;
    const int32_t z3 = (t11 * 181) >> 8;

    const int32_t z11 = tmp7 + z3;
    const int32_t z13 = tmp7 - z3;
    b[r + 5] = z13 + z2;
    b[r + 3] = z13 - z2;
    b[r + 1] = z11 + z4;
    b[r + 7] = z11 - z4;
  }

  for (int32_t c = 0; c < 8; c++) {
    const int32_t tmp0 = b[c] + b[c + 56];
    const int32_t tmp7 = b[c] - b[c + 56];
    const int32_t tmp1 = b[c + 8] + b[c + 48];
    const int32_t tmp6 = b[c + 8] - b[c + 48];
    const int32_t tmp2 = b[c + 16] + b[c + 40];
    const int32_t tmp5 = b[c + 16] - b[c + 40];
    const int32_t tmp3 = b[c + 24] + b[c + 32];
    const int32_t tmp4 = b[c + 24] - b[c + 32];

    const int32_t tmp10 = tmp0 + tmp3;
    const int32_t tmp13 = tmp0 - tmp3;
    const int32_t tmp11 = tmp1 + tmp2;
    const int32_t tmp12 = tmp1 - tmp2;

    b[c] = tmp10 + tmp11;
    b[c + 32] = tmp10 - tmp11;

    const int32_t z1 = ((tmp12 + tmp13) * 181) >> 8;
    b[c + 16] = tmp13 + z1;
    b[c + 48] = tmp13 - z1;

    const int32_t t10 = tmp4 + tmp5;
    const int32_t t11 = tmp5 + tmp6;
    const int32_t t12 = tmp6 + tmp7;
    const int32_t z5 = ((t10 - t12) * 98) >> 8;
    const int32_t z2 = ((t10 * 139) >> 8) + z5;
    const int32_t z4 = ((t12 * 334) >> 8) + z5;
    const int32_t z3 = (t11 * 181) >> 8;

    const int32_t z11 = tmp7 + z3;
    const int32_t z13 = tmp7 - z3;
    b[c + 40] = z13 + z2;
    b[c + 24] = z13 - z2;
    b[c + 8] = z11 + z4;
    b[c + 56] = z11 - z4;
  }
}

static inline void idct8x8(int32_t* ws, uint8_t* out) noexcept {
  for (int32_t c = 0; c < 8; c++) {
    if (
      ws[c + 8] == 0 && ws[c + 16] == 0 && ws[c + 24] == 0 &&
      ws[c + 32] == 0 && ws[c + 40] == 0 && ws[c + 48] == 0 &&
      ws[c + 56] == 0
    ) {
      const int32_t dc = ws[c];
      ws[c + 8] = dc;
      ws[c + 16] = dc;
      ws[c + 24] = dc;
      ws[c + 32] = dc;
      ws[c + 40] = dc;
      ws[c + 48] = dc;
      ws[c + 56] = dc;
      continue;
    }

    const int32_t tmp0 = ws[c];
    const int32_t tmp1 = ws[c + 16];
    const int32_t tmp2 = ws[c + 32];
    const int32_t tmp3 = ws[c + 48];

    const int32_t tmp10 = tmp0 + tmp2;
    const int32_t tmp11 = tmp0 - tmp2;
    const int32_t tmp13 = tmp1 + tmp3;
    const int32_t tmp12 = (((tmp1 - tmp3) * 362) >> 8) - tmp13;

    const int32_t t0 = tmp10 + tmp13;
    const int32_t t3 = tmp10 - tmp13;
    const int32_t t1 = tmp11 + tmp12;
    const int32_t t2 = tmp11 - tmp12;

    const int32_t tmp4 = ws[c + 8];
    const int32_t tmp5 = ws[c + 24];
    const int32_t tmp6 = ws[c + 40];
    const int32_t tmp7 = ws[c + 56];

    const int32_t z13 = tmp6 + tmp5;
    const int32_t z10 = tmp6 - tmp5;
    const int32_t z11 = tmp4 + tmp7;
    const int32_t z12 = tmp4 - tmp7;

    const int32_t o7 = z11 + z13;
    const int32_t o11 = ((z11 - z13) * 362) >> 8;
    const int32_t z5 = ((z10 + z12) * 473) >> 8;
    const int32_t o10 = ((z12 * 277) >> 8) - z5;
    const int32_t o12 = ((z10 * -669) >> 8) + z5;

    const int32_t o6 = o12 - o7;
    const int32_t o5 = o11 - o6;
    const int32_t o4 = o10 + o5;

    ws[c] = t0 + o7;
    ws[c + 56] = t0 - o7;
    ws[c + 8] = t1 + o6;
    ws[c + 48] = t1 - o6;
    ws[c + 16] = t2 + o5;
    ws[c + 40] = t2 - o5;
    ws[c + 32] = t3 + o4;
    ws[c + 24] = t3 - o4;
  }

  for (int32_t r = 0; r < 64; r += 8) {
    const int32_t tmp10 = ws[r] + ws[r + 4];
    const int32_t tmp11 = ws[r] - ws[r + 4];
    const int32_t tmp13 = ws[r + 2] + ws[r + 6];
    const int32_t tmp12 = (((ws[r + 2] - ws[r + 6]) * 362) >> 8) - tmp13;

    const int32_t t0 = tmp10 + tmp13;
    const int32_t t3 = tmp10 - tmp13;
    const int32_t t1 = tmp11 + tmp12;
    const int32_t t2 = tmp11 - tmp12;

    const int32_t z13 = ws[r + 5] + ws[r + 3];
    const int32_t z10 = ws[r + 5] - ws[r + 3];
    const int32_t z11 = ws[r + 1] + ws[r + 7];
    const int32_t z12 = ws[r + 1] - ws[r + 7];

    const int32_t o7 = z11 + z13;
    const int32_t o11 = ((z11 - z13) * 362) >> 8;
    const int32_t z5 = ((z10 + z12) * 473) >> 8;
    const int32_t o10 = ((z12 * 277) >> 8) - z5;
    const int32_t o12 = ((z10 * -669) >> 8) + z5;

    const int32_t o6 = o12 - o7;
    const int32_t o5 = o11 - o6;
    const int32_t o4 = o10 + o5;

    out[r] = clampU8(((t0 + o7 + 64) >> 7) + 128);
    out[r + 7] = clampU8(((t0 - o7 + 64) >> 7) + 128);
    out[r + 1] = clampU8(((t1 + o6 + 64) >> 7) + 128);
    out[r + 6] = clampU8(((t1 - o6 + 64) >> 7) + 128);
    out[r + 2] = clampU8(((t2 + o5 + 64) >> 7) + 128);
    out[r + 5] = clampU8(((t2 - o5 + 64) >> 7) + 128);
    out[r + 4] = clampU8(((t3 + o4 + 64) >> 7) + 128);
    out[r + 3] = clampU8(((t3 - o4 + 64) >> 7) + 128);
  }
}

static inline void readBlock(
    const uint8_t* plane, int32_t w, int32_t h,
    int32_t bx, int32_t by, int32_t sx, int32_t sy, int32_t* dst) noexcept {
  const int32_t maxX = w - 1;
  const int32_t maxY = h - 1;
  if (sx == 1 && sy == 1) {
    for (int32_t y = 0; y < 8; y++) {
      const int32_t py = by + y;
      const int32_t row = (py > maxY ? maxY : py) * w;
      const int32_t d = y << 3;
      for (int32_t x = 0; x < 8; x++) {
        const int32_t px = bx + x;
        dst[d + x] = static_cast<int32_t>(plane[row + (px > maxX ? maxX : px)]) - 128;
      }
    }
    return;
  }
  if (sx == 2 && sy == 1) {
    for (int32_t y = 0; y < 8; y++) {
      const int32_t py = by + y;
      const int32_t row = (py > maxY ? maxY : py) * w;
      const int32_t d = y << 3;
      for (int32_t x = 0; x < 8; x++) {
        const int32_t px0 = bx + (x << 1);
        const int32_t px1 = px0 + 1;
        const int32_t v0 = plane[row + (px0 > maxX ? maxX : px0)];
        const int32_t v1 = plane[row + (px1 > maxX ? maxX : px1)];
        dst[d + x] = ((v0 + v1 + 1) >> 1) - 128;
      }
    }
    return;
  }
  for (int32_t y = 0; y < 8; y++) {
    const int32_t py0 = by + (y << 1);
    const int32_t py1 = py0 + 1;
    const int32_t r0 = (py0 > maxY ? maxY : py0) * w;
    const int32_t r1 = (py1 > maxY ? maxY : py1) * w;
    const int32_t d = y << 3;
    for (int32_t x = 0; x < 8; x++) {
      const int32_t px0 = bx + (x << 1);
      const int32_t px1 = px0 + 1;
      const int32_t c0 = px0 > maxX ? maxX : px0;
      const int32_t c1 = px1 > maxX ? maxX : px1;
      const int32_t sum = plane[r0 + c0] + plane[r0 + c1] + plane[r1 + c0] + plane[r1 + c1];
      dst[d + x] = ((sum + 2) >> 2) - 128;
    }
  }
}

static inline void writeBlock(
    const uint8_t* src, uint8_t* plane, int32_t w, int32_t h,
    int32_t bx, int32_t by, int32_t sx, int32_t sy) noexcept {
  if (sx == 1 && sy == 1) {
    const int32_t limY = (h - by) < 8 ? (h - by) : 8;
    const int32_t limX = (w - bx) < 8 ? (w - bx) : 8;
    for (int32_t y = 0; y < limY; y++) {
      const int32_t row = (by + y) * w + bx;
      const int32_t s = y << 3;
      for (int32_t x = 0; x < limX; x++) plane[row + x] = src[s + x];
    }
    return;
  }
  if (sx == 2 && sy == 1) {
    const int32_t limY = (h - by) < 8 ? (h - by) : 8;
    for (int32_t y = 0; y < limY; y++) {
      const int32_t row = (by + y) * w;
      const int32_t s = y << 3;
      for (int32_t x = 0; x < 8; x++) {
        const int32_t px = bx + (x << 1);
        if (px >= w) break;
        const uint8_t v = src[s + x];
        plane[row + px] = v;
        if (px + 1 < w) plane[row + px + 1] = v;
      }
    }
    return;
  }
  for (int32_t y = 0; y < 8; y++) {
    const int32_t py = by + (y << 1);
    if (py >= h) break;
    const int32_t r0 = py * w;
    const int32_t r1 = py + 1 < h ? (py + 1) * w : -1;
    const int32_t s = y << 3;
    for (int32_t x = 0; x < 8; x++) {
      const int32_t px = bx + (x << 1);
      if (px >= w) break;
      const uint8_t v = src[s + x];
      plane[r0 + px] = v;
      if (px + 1 < w) plane[r0 + px + 1] = v;
      if (r1 >= 0) {
        plane[r1 + px] = v;
        if (px + 1 < w) plane[r1 + px + 1] = v;
      }
    }
  }
}

static inline void quantizeBlock(
    const int32_t* blk, const int32_t* fdctMul, int16_t* dst) noexcept {
  for (int32_t zi = 0; zi < 64; zi++) {
    const int32_t ni = ZIGZAG[zi];
    const int32_t val = blk[ni];
    const int32_t mul = fdctMul[ni];
    const int32_t q = val >= 0
      ? ((val * mul + 32768) >> 16)
      : -(((-val) * mul + 32768) >> 16);
    dst[zi] = clampCoeff(q);
  }
}

static inline void dequantizeBlock(
    const int16_t* src, const int32_t* idctScale, int32_t* ws) noexcept {
  for (int32_t zi = 0; zi < 64; zi++) {
    const int32_t ni = ZIGZAG[zi];
    ws[ni] = static_cast<int32_t>(src[zi]) * idctScale[ni];
  }
}

/**
 * Single JPEG 8x8 DCT quantize/dequantize pass over YCbCr planes (caller supplies
 * pre-scaled fdctMulY/C and idctScaleY/C tables from makeFdctMul / makeIdctScale).
 * Bit-identical to ui/lib/glitch/jpeg.js encode(skipBytes) + decodeCoeffs().
 */
static inline void dctQuantPass(
    const uint8_t* srcY, const uint8_t* srcCb, const uint8_t* srcCr,
    uint8_t* dstY, uint8_t* dstCb, uint8_t* dstCr,
    int32_t w, int32_t h, int32_t sx, int32_t sy,
    const int32_t* fdctMulY, const int32_t* fdctMulC,
    const int32_t* idctScaleY, const int32_t* idctScaleC) noexcept {
  const int32_t mcuW = sx * 8;
  const int32_t mcuH = sy * 8;
  const int32_t mcuCols = (w + mcuW - 1) / mcuW;
  const int32_t mcuRows = (h + mcuH - 1) / mcuH;
  int32_t blk[64];
  int16_t qBlk[64];
  uint8_t pix[64];

  for (int32_t my = 0; my < mcuRows; my++) {
    const int32_t py = my * mcuH;
    for (int32_t mx = 0; mx < mcuCols; mx++) {
      const int32_t px = mx * mcuW;
      for (int32_t vy = 0; vy < sy; vy++) {
        for (int32_t vx = 0; vx < sx; vx++) {
          readBlock(srcY, w, h, px + (vx << 3), py + (vy << 3), 1, 1, blk);
          fdct8x8(blk);
          quantizeBlock(blk, fdctMulY, qBlk);
          dequantizeBlock(qBlk, idctScaleY, blk);
          idct8x8(blk, pix);
          writeBlock(pix, dstY, w, h, px + (vx << 3), py + (vy << 3), 1, 1);
        }
      }
      readBlock(srcCb, w, h, px, py, sx, sy, blk);
      fdct8x8(blk);
      quantizeBlock(blk, fdctMulC, qBlk);
      dequantizeBlock(qBlk, idctScaleC, blk);
      idct8x8(blk, pix);
      writeBlock(pix, dstCb, w, h, px, py, sx, sy);

      readBlock(srcCr, w, h, px, py, sx, sy, blk);
      fdct8x8(blk);
      quantizeBlock(blk, fdctMulC, qBlk);
      dequantizeBlock(qBlk, idctScaleC, blk);
      idct8x8(blk, pix);
      writeBlock(pix, dstCr, w, h, px, py, sx, sy);
    }
  }
}

} // namespace s88_glitch
