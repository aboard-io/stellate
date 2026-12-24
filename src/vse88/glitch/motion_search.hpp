// Freestanding, header-only, no-exception 16x16 half-pixel fast diamond motion
// estimation and bilinear warp kernel. Bit-exact parity with ui/lib/glitch/motion.js. MIT
#pragma once

#include <stddef.h>
#include <stdint.h>

namespace s88_glitch {

static constexpr int32_t LDSP_DX[8] = { 0, 2, 0, -2, 1, 1, -1, -1 };
static constexpr int32_t LDSP_DY[8] = { -2, 0, 2, 0, -1, 1, 1, -1 };
static constexpr int32_t SDSP_DX[4] = { 0, 1, 0, -1 };
static constexpr int32_t SDSP_DY[4] = { -1, 0, 1, 0 };
static constexpr int32_t HPEL_DX[8] = { 0, 1, 1, 1, 0, -1, -1, -1 };
static constexpr int32_t HPEL_DY[8] = { -1, -1, 0, 1, 1, 1, 0, -1 };

static inline void extractLuma(
    const uint8_t* rgba, int32_t w, int32_t h, uint8_t* dst) noexcept {
  const int32_t n = w * h;
  for (int32_t i = 0, p = 0; i < n; i++, p += 4) {
    dst[i] = static_cast<uint8_t>((77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2] + 128) >> 8);
  }
}

static inline int32_t sadFull(
    const uint8_t* prevY, const uint8_t* currY, int32_t w, int32_t h,
    int32_t bx, int32_t by, int32_t dx, int32_t dy, int32_t stride) noexcept {
  const int32_t rx0 = bx - dx;
  const int32_t ry0 = by - dy;
  const int32_t limY = (h - by) < 16 ? (h - by) : 16;
  const int32_t limX = (w - bx) < 16 ? (w - bx) : 16;
  int32_t sum = 0;
  if (rx0 >= 0 && ry0 >= 0 && rx0 + limX <= w && ry0 + limY <= h) {
    for (int32_t y = 0; y < limY; y += stride) {
      const int32_t cRow = (by + y) * w + bx;
      const int32_t pRow = (ry0 + y) * w + rx0;
      for (int32_t x = 0; x < limX; x += stride) {
        const int32_t d = static_cast<int32_t>(currY[cRow + x]) - static_cast<int32_t>(prevY[pRow + x]);
        sum += d < 0 ? -d : d;
      }
    }
  } else {
    const int32_t maxX = w - 1;
    const int32_t maxY = h - 1;
    for (int32_t y = 0; y < limY; y += stride) {
      const int32_t cRow = (by + y) * w + bx;
      int32_t py = ry0 + y;
      if (py < 0) py = 0;
      else if (py > maxY) py = maxY;
      const int32_t pRow = py * w;
      for (int32_t x = 0; x < limX; x += stride) {
        int32_t px = rx0 + x;
        if (px < 0) px = 0;
        else if (px > maxX) px = maxX;
        const int32_t d = static_cast<int32_t>(currY[cRow + x]) - static_cast<int32_t>(prevY[pRow + px]);
        sum += d < 0 ? -d : d;
      }
    }
  }
  return sum;
}

static inline int32_t sadHalf(
    const uint8_t* prevY, const uint8_t* currY, int32_t w, int32_t h,
    int32_t bx, int32_t by, int32_t hdx, int32_t hdy, int32_t stride) noexcept {
  const int32_t rx2 = (bx << 1) - hdx;
  const int32_t ry2 = (by << 1) - hdy;
  const int32_t ix = rx2 >> 1;
  const int32_t iy = ry2 >> 1;
  const int32_t fx = rx2 & 1;
  const int32_t fy = ry2 & 1;
  if (fx == 0 && fy == 0) {
    return sadFull(prevY, currY, w, h, bx, by, hdx >> 1, hdy >> 1, stride);
  }
  const int32_t limY = (h - by) < 16 ? (h - by) : 16;
  const int32_t limX = (w - bx) < 16 ? (w - bx) : 16;
  const int32_t maxX = w - 1;
  const int32_t maxY = h - 1;
  int32_t sum = 0;
  for (int32_t y = 0; y < limY; y += stride) {
    const int32_t cRow = (by + y) * w + bx;
    int32_t y0 = iy + y;
    int32_t y1 = y0 + fy;
    if (y0 < 0) y0 = 0;
    else if (y0 > maxY) y0 = maxY;
    if (y1 < 0) y1 = 0;
    else if (y1 > maxY) y1 = maxY;
    const int32_t r0 = y0 * w;
    const int32_t r1 = y1 * w;
    for (int32_t x = 0; x < limX; x += stride) {
      int32_t x0 = ix + x;
      int32_t x1 = x0 + fx;
      if (x0 < 0) x0 = 0;
      else if (x0 > maxX) x0 = maxX;
      if (x1 < 0) x1 = 0;
      else if (x1 > maxX) x1 = maxX;
      int32_t pVal;
      if (fx && fy) {
        pVal = (prevY[r0 + x0] + prevY[r0 + x1] + prevY[r1 + x0] + prevY[r1 + x1] + 2) >> 2;
      } else if (fx) {
        pVal = (prevY[r0 + x0] + prevY[r0 + x1] + 1) >> 1;
      } else {
        pVal = (prevY[r0 + x0] + prevY[r1 + x0] + 1) >> 1;
      }
      const int32_t d = static_cast<int32_t>(currY[cRow + x]) - pVal;
      sum += d < 0 ? -d : d;
    }
  }
  return sum;
}

static inline void estimateMotion(
    const uint8_t* prevY, const uint8_t* currY, int32_t w, int32_t h,
    int32_t range, bool doHalf, int32_t stride,
    int16_t* vx, int16_t* vy, uint32_t* sadOut) noexcept {
  const int32_t cols = (w + 15) >> 4;
  const int32_t rows = (h + 15) >> 4;
  const int32_t zeroBias = stride == 1 ? 32 : 12;
  const int32_t earlyStop = stride == 1 ? 64 : 16;

  for (int32_t my = 0; my < rows; my++) {
    const int32_t by = my << 4;
    for (int32_t mx = 0; mx < cols; mx++) {
      const int32_t bx = mx << 4;
      const int32_t idx = my * cols + mx;

      int32_t bestDx = 0;
      int32_t bestDy = 0;
      int32_t bestSad = sadFull(prevY, currY, w, h, bx, by, 0, 0, stride);

      if (bestSad > earlyStop) {
        auto tryPred = [&](int32_t px, int32_t py) noexcept {
          const int32_t cx = px < -range ? -range : (px > range ? range : px);
          const int32_t cy = py < -range ? -range : (py > range ? range : py);
          if (cx == bestDx && cy == bestDy) return;
          const int32_t s = sadFull(prevY, currY, w, h, bx, by, cx, cy, stride) + zeroBias;
          if (s < bestSad) {
            bestSad = s;
            bestDx = cx;
            bestDy = cy;
          }
        };
        if (mx > 0) tryPred(vx[idx - 1] >> 1, vy[idx - 1] >> 1);
        if (my > 0) tryPred(vx[idx - cols] >> 1, vy[idx - cols] >> 1);

        for (int32_t iter = 0; iter < 8; iter++) {
          bool moved = false;
          const int32_t baseX = bestDx;
          const int32_t baseY = bestDy;
          for (int32_t k = 0; k < 8; k++) {
            const int32_t nx = baseX + LDSP_DX[k];
            const int32_t ny = baseY + LDSP_DY[k];
            if (nx < -range || nx > range || ny < -range || ny > range) continue;
            const int32_t pen = (nx == 0 && ny == 0) ? 0 : zeroBias;
            const int32_t s = sadFull(prevY, currY, w, h, bx, by, nx, ny, stride) + pen;
            if (s < bestSad) {
              bestSad = s;
              bestDx = nx;
              bestDy = ny;
              moved = true;
            }
          }
          if (!moved || bestSad <= earlyStop) break;
        }

        for (int32_t iter = 0; iter < 2; iter++) {
          bool moved = false;
          const int32_t baseX = bestDx;
          const int32_t baseY = bestDy;
          for (int32_t k = 0; k < 4; k++) {
            const int32_t nx = baseX + SDSP_DX[k];
            const int32_t ny = baseY + SDSP_DY[k];
            if (nx < -range || nx > range || ny < -range || ny > range) continue;
            const int32_t pen = (nx == 0 && ny == 0) ? 0 : zeroBias;
            const int32_t s = sadFull(prevY, currY, w, h, bx, by, nx, ny, stride) + pen;
            if (s < bestSad) {
              bestSad = s;
              bestDx = nx;
              bestDy = ny;
              moved = true;
            }
          }
          if (!moved) break;
        }
      }

      int32_t hdx = bestDx << 1;
      int32_t hdy = bestDy << 1;
      if (doHalf && bestSad > 0) {
        const int32_t baseHx = hdx;
        const int32_t baseHy = hdy;
        const int32_t maxH = range << 1;
        for (int32_t k = 0; k < 8; k++) {
          const int32_t nx = baseHx + HPEL_DX[k];
          const int32_t ny = baseHy + HPEL_DY[k];
          if (nx < -maxH || nx > maxH || ny < -maxH || ny > maxH) continue;
          const int32_t s = sadHalf(prevY, currY, w, h, bx, by, nx, ny, stride) + zeroBias;
          if (s < bestSad) {
            bestSad = s;
            hdx = nx;
            hdy = ny;
          }
        }
      }

      vx[idx] = static_cast<int16_t>(hdx);
      vy[idx] = static_cast<int16_t>(hdy);
      sadOut[idx] = static_cast<uint32_t>(bestSad);
    }
  }
}

} // namespace s88_glitch
