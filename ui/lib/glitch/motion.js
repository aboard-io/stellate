// @ts-check
// 16x16 half-pixel fast diamond motion estimation, motion-compensated warp,
// residuals, P-frames, and a bounded in-memory GOP coder for video glitching.
// Pure RGBA Uint8ClampedArray module, no DOM, no canvas. MIT
(function (root) {
'use strict';

/** @typedef {{ data: Uint8ClampedArray, w: number, h: number }} Frame */
/** @typedef {{ cols: number, rows: number, w: number, h: number,
 *   vx: Int16Array, vy: Int16Array, sad: Uint32Array }} MotionField */

// Large Diamond Search Pattern (8 perimeter points, step 2 px).
const LDSP_DX = [0, 2, 0, -2, 1, 1, -1, -1];
const LDSP_DY = [-2, 0, 2, 0, -1, 1, 1, -1];

// Small Diamond Search Pattern (4 perimeter points, step 1 px).
const SDSP_DX = [0, 1, 0, -1];
const SDSP_DY = [-1, 0, 1, 0];

// Half-pixel refinement (8 neighbors in half-pel units).
const HPEL_DX = [0, 1, 1, 1, 0, -1, -1, -1];
const HPEL_DY = [-1, -1, 0, 1, 1, 1, 0, -1];

/** Create reusable zero-allocation scratch buffers for w x h. */
function createScratch(w, h) {
  const n = w * h;
  const cols = Math.ceil(w / 16);
  const rows = Math.ceil(h / 16);
  const mbCount = cols * rows;
  return {
    w,
    h,
    cols,
    rows,
    mbCount,
    prevY: new Uint8Array(n),
    currY: new Uint8Array(n),
    vx: new Int16Array(mbCount),
    vy: new Int16Array(mbCount),
    sad: new Uint32Array(mbCount),
    pred: new Uint8ClampedArray(n * 4),
    out: new Uint8ClampedArray(n * 4),
    residual: new Int16Array(n * 3),
  };
}

function ensureScratch(scratch, w, h) {
  if (scratch && scratch.w === w && scratch.h === h) return scratch;
  return createScratch(w, h);
}

/** Extract 8-bit luma plane from RGBA frame. */
function extractLuma(rgba, w, h, dst) {
  const n = w * h;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    dst[i] = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2] + 128) >> 8;
  }
}

/** Integer SAD of a 16x16 macroblock at full-pixel displacement (dx, dy). */
function sadFull(prevY, currY, w, h, bx, by, dx, dy, stride) {
  // Forward motion (dx, dy) means curr(x, y) came from prev(x - dx, y - dy).
  const rx0 = bx - dx;
  const ry0 = by - dy;
  const limY = Math.min(16, h - by);
  const limX = Math.min(16, w - bx);
  let sum = 0;
  const inside = rx0 >= 0 && ry0 >= 0 && rx0 + limX <= w && ry0 + limY <= h;
  if (inside) {
    for (let y = 0; y < limY; y += stride) {
      const cRow = (by + y) * w + bx;
      const pRow = (ry0 + y) * w + rx0;
      for (let x = 0; x < limX; x += stride) {
        const d = currY[cRow + x] - prevY[pRow + x];
        sum += d < 0 ? -d : d;
      }
    }
  } else {
    const maxX = w - 1;
    const maxY = h - 1;
    for (let y = 0; y < limY; y += stride) {
      const cRow = (by + y) * w + bx;
      let py = ry0 + y;
      if (py < 0) py = 0;
      else if (py > maxY) py = maxY;
      const pRow = py * w;
      for (let x = 0; x < limX; x += stride) {
        let px = rx0 + x;
        if (px < 0) px = 0;
        else if (px > maxX) px = maxX;
        const d = currY[cRow + x] - prevY[pRow + px];
        sum += d < 0 ? -d : d;
      }
    }
  }
  return sum;
}

/** Half-pixel SAD of a 16x16 macroblock at half-pel displacement (hdx, hdy). */
function sadHalf(prevY, currY, w, h, bx, by, hdx, hdy, stride) {
  const rx2 = (bx << 1) - hdx;
  const ry2 = (by << 1) - hdy;
  const ix = rx2 >> 1;
  const iy = ry2 >> 1;
  const fx = rx2 & 1;
  const fy = ry2 & 1;
  if (fx === 0 && fy === 0) {
    return sadFull(prevY, currY, w, h, bx, by, hdx >> 1, hdy >> 1, stride);
  }
  const limY = Math.min(16, h - by);
  const limX = Math.min(16, w - bx);
  const maxX = w - 1;
  const maxY = h - 1;
  let sum = 0;
  for (let y = 0; y < limY; y += stride) {
    const cRow = (by + y) * w + bx;
    let y0 = iy + y;
    let y1 = y0 + fy;
    if (y0 < 0) y0 = 0;
    else if (y0 > maxY) y0 = maxY;
    if (y1 < 0) y1 = 0;
    else if (y1 > maxY) y1 = maxY;
    const r0 = y0 * w;
    const r1 = y1 * w;
    for (let x = 0; x < limX; x += stride) {
      let x0 = ix + x;
      let x1 = x0 + fx;
      if (x0 < 0) x0 = 0;
      else if (x0 > maxX) x0 = maxX;
      if (x1 < 0) x1 = 0;
      else if (x1 > maxX) x1 = maxX;
      let pVal;
      if (fx && fy) {
        pVal = (prevY[r0 + x0] + prevY[r0 + x1] + prevY[r1 + x0] + prevY[r1 + x1] + 2) >> 2;
      } else if (fx) {
        pVal = (prevY[r0 + x0] + prevY[r0 + x1] + 1) >> 1;
      } else {
        pVal = (prevY[r0 + x0] + prevY[r1 + x0] + 1) >> 1;
      }
      const d = currY[cRow + x] - pVal;
      sum += d < 0 ? -d : d;
    }
  }
  return sum;
}

/**
 * Estimate 16x16 half-pixel motion field from prevFrame to currFrame using
 * fast diamond search (LDSP + SDSP + 8-point half-pixel refinement).
 * Vectors are stored in half-pixel units (e.g. +8 means +4.0 px rightward).
 * @param {Frame} prevFrame
 * @param {Frame} currFrame
 * @param {{ range?: number, halfPel?: boolean, stride?: number,
 *   prevField?: MotionField | null, scratch?: any }} [opts]
 * @returns {MotionField}
 */
/** Optional bit-exact WASM motion search kernel (set once by S88VideoGlitch / worker). */
let wasmMod = null;
function useWasm(exp) {
  wasmMod = exp && typeof exp.gl_lib_motion === 'function' ? exp : null;
}

function estimate(prevFrame, currFrame, opts) {
  const o = opts || {};
  const w = currFrame.w | 0;
  const h = currFrame.h | 0;
  const range = Math.max(2, Math.min(32, (o.range == null ? 16 : o.range) | 0));
  const doHalf = o.halfPel !== false;
  const stride = o.stride || (w >= 960 ? 2 : 1);
  const sc = ensureScratch(o.scratch, w, h);

  const cols = sc.cols;
  const rows = sc.rows;
  const vx = o.scratch ? sc.vx : new Int16Array(sc.mbCount);
  const vy = o.scratch ? sc.vy : new Int16Array(sc.mbCount);
  const sadArr = o.scratch ? sc.sad : new Uint32Array(sc.mbCount);
  const prevField = o.prevField || null;

  if (wasmMod && !prevField) {
    wasmMod.gl_lib_size(w, h);
    const bytes = w * h * 4;
    const mem = wasmMod.memory.buffer;
    new Uint8Array(mem, wasmMod.gl_lib_ptr(0), bytes).set(prevFrame.data);
    new Uint8Array(mem, wasmMod.gl_lib_ptr(1), bytes).set(currFrame.data);
    wasmMod.gl_lib_motion(range, doHalf ? 1 : 0, stride);
    const memAfter = wasmMod.memory.buffer;
    vx.set(new Int16Array(memAfter, wasmMod.gl_lib_ptr(5), sc.mbCount));
    vy.set(new Int16Array(memAfter, wasmMod.gl_lib_ptr(6), sc.mbCount));
    sadArr.set(new Uint32Array(memAfter, wasmMod.gl_lib_ptr(7), sc.mbCount));
    return { cols, rows, w, h, vx, vy, sad: sadArr };
  }

  extractLuma(prevFrame.data, w, h, sc.prevY);
  extractLuma(currFrame.data, w, h, sc.currY);

  // Small zero-motion tie-breaker bias prevents flat areas from drifting.
  const zeroBias = stride === 1 ? 32 : 12;
  const earlyStop = stride === 1 ? 64 : 16;

  for (let my = 0; my < rows; my++) {
    const by = my << 4;
    for (let mx = 0; mx < cols; mx++) {
      const bx = mx << 4;
      const idx = my * cols + mx;

      let bestDx = 0;
      let bestDy = 0;
      let bestSad = sadFull(sc.prevY, sc.currY, w, h, bx, by, 0, 0, stride);

      if (bestSad > earlyStop) {
        // Check spatial & temporal predictors first.
        const tryPred = (px, py) => {
          const cx = px < -range ? -range : (px > range ? range : px);
          const cy = py < -range ? -range : (py > range ? range : py);
          if (cx === bestDx && cy === bestDy) return;
          const s = sadFull(sc.prevY, sc.currY, w, h, bx, by, cx, cy, stride) + zeroBias;
          if (s < bestSad) {
            bestSad = s;
            bestDx = cx;
            bestDy = cy;
          }
        };

        if (mx > 0) tryPred(vx[idx - 1] >> 1, vy[idx - 1] >> 1);
        if (my > 0) tryPred(vx[idx - cols] >> 1, vy[idx - cols] >> 1);
        if (prevField && prevField.vx.length === vx.length) {
          tryPred(prevField.vx[idx] >> 1, prevField.vy[idx] >> 1);
        }

        // Large Diamond Search Pattern (up to 8 iterations).
        for (let iter = 0; iter < 8; iter++) {
          let moved = false;
          const baseX = bestDx;
          const baseY = bestDy;
          for (let k = 0; k < 8; k++) {
            const nx = baseX + LDSP_DX[k];
            const ny = baseY + LDSP_DY[k];
            if (nx < -range || nx > range || ny < -range || ny > range) continue;
            const pen = nx === 0 && ny === 0 ? 0 : zeroBias;
            const s = sadFull(sc.prevY, sc.currY, w, h, bx, by, nx, ny, stride) + pen;
            if (s < bestSad) {
              bestSad = s;
              bestDx = nx;
              bestDy = ny;
              moved = true;
            }
          }
          if (!moved || bestSad <= earlyStop) break;
        }

        // Small Diamond Search Pattern (1-pixel refine).
        for (let iter = 0; iter < 2; iter++) {
          let moved = false;
          const baseX = bestDx;
          const baseY = bestDy;
          for (let k = 0; k < 4; k++) {
            const nx = baseX + SDSP_DX[k];
            const ny = baseY + SDSP_DY[k];
            if (nx < -range || nx > range || ny < -range || ny > range) continue;
            const pen = nx === 0 && ny === 0 ? 0 : zeroBias;
            const s = sadFull(sc.prevY, sc.currY, w, h, bx, by, nx, ny, stride) + pen;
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

      let hdx = bestDx << 1;
      let hdy = bestDy << 1;

      // Half-pixel refinement (always check when enabled and block isn't already exact 0).
      if (doHalf && bestSad > 0) {
        const baseHx = hdx;
        const baseHy = hdy;
        const maxH = range << 1;
        for (let k = 0; k < 8; k++) {
          const nx = baseHx + HPEL_DX[k];
          const ny = baseHy + HPEL_DY[k];
          if (nx < -maxH || nx > maxH || ny < -maxH || ny > maxH) continue;
          const s = sadHalf(sc.prevY, sc.currY, w, h, bx, by, nx, ny, stride) + zeroBias;
          if (s < bestSad) {
            bestSad = s;
            hdx = nx;
            hdy = ny;
          }
        }
      }

      vx[idx] = hdx;
      vy[idx] = hdy;
      sadArr[idx] = bestSad;
    }
  }

  return { cols, rows, w, h, vx, vy, sad: sadArr };
}

/**
 * Motion-compensated prediction: warp refFrame using half-pixel motion field `mv`.
 * @param {Frame} refFrame
 * @param {MotionField} mv
 * @param {{ gain?: number, blockMask?: Uint8Array | null, out?: Uint8ClampedArray,
 *   scratch?: any }} [opts]
 * @returns {Frame}
 */
function warp(refFrame, mv, opts) {
  const o = opts || {};
  const w = refFrame.w | 0;
  const h = refFrame.h | 0;
  const src = refFrame.data;
  const gain = o.gain == null ? 1 : o.gain;
  const mask = o.blockMask || null;
  const out = o.out || (o.scratch ? ensureScratch(o.scratch, w, h).pred : new Uint8ClampedArray(w * h * 4));
  const cols = mv.cols;
  const rows = mv.rows;
  const vx = mv.vx;
  const vy = mv.vy;
  const maxX = w - 1;
  const maxY = h - 1;

  for (let my = 0; my < rows; my++) {
    const by = my << 4;
    const limY = Math.min(16, h - by);
    for (let mx = 0; mx < cols; mx++) {
      const bx = mx << 4;
      const limX = Math.min(16, w - bx);
      const idx = my * cols + mx;

      if (mask && !mask[idx]) {
        for (let y = 0; y < limY; y++) {
          const row = ((by + y) * w + bx) << 2;
          out.set(src.subarray(row, row + (limX << 2)), row);
        }
        continue;
      }

      // Scale half-pixel vector to 1/16-pixel fixed-point displacement.
      const shiftX = Math.round(vx[idx] * gain * 8);
      const shiftY = Math.round(vy[idx] * gain * 8);

      if (shiftX === 0 && shiftY === 0) {
        for (let y = 0; y < limY; y++) {
          const row = ((by + y) * w + bx) << 2;
          out.set(src.subarray(row, row + (limX << 2)), row);
        }
        continue;
      }

      const fracX = ((-shiftX) & 15);
      const fracY = ((-shiftY) & 15);
      const baseDx = (-shiftX) >> 4;
      const baseDy = (-shiftY) >> 4;

      if (fracX === 0 && fracY === 0) {
        const inside =
          bx + baseDx >= 0 &&
          by + baseDy >= 0 &&
          bx + baseDx + limX <= w &&
          by + baseDy + limY <= h;
        if (inside) {
          for (let y = 0; y < limY; y++) {
            const dstOff = ((by + y) * w + bx) << 2;
            const srcOff = ((by + y + baseDy) * w + bx + baseDx) << 2;
            out.set(src.subarray(srcOff, srcOff + (limX << 2)), dstOff);
          }
        } else {
          for (let y = 0; y < limY; y++) {
            let sy = by + y + baseDy;
            if (sy < 0) sy = 0;
            else if (sy > maxY) sy = maxY;
            const dstRow = (by + y) * w + bx;
            const srcRow = sy * w;
            for (let x = 0; x < limX; x++) {
              let sx = bx + x + baseDx;
              if (sx < 0) sx = 0;
              else if (sx > maxX) sx = maxX;
              const d = (dstRow + x) << 2;
              const s = (srcRow + sx) << 2;
              out[d] = src[s];
              out[d + 1] = src[s + 1];
              out[d + 2] = src[s + 2];
              out[d + 3] = 255;
            }
          }
        }
        continue;
      }

      const w00 = (16 - fracX) * (16 - fracY);
      const w10 = fracX * (16 - fracY);
      const w01 = (16 - fracX) * fracY;
      const w11 = fracX * fracY;

      for (let y = 0; y < limY; y++) {
        let y0 = by + y + baseDy;
        let y1 = y0 + 1;
        if (y0 < 0) y0 = 0;
        else if (y0 > maxY) y0 = maxY;
        if (y1 < 0) y1 = 0;
        else if (y1 > maxY) y1 = maxY;
        const r0 = y0 * w;
        const r1 = y1 * w;
        const dstRow = (by + y) * w + bx;
        for (let x = 0; x < limX; x++) {
          let x0 = bx + x + baseDx;
          let x1 = x0 + 1;
          if (x0 < 0) x0 = 0;
          else if (x0 > maxX) x0 = maxX;
          if (x1 < 0) x1 = 0;
          else if (x1 > maxX) x1 = maxX;
          const p00 = (r0 + x0) << 2;
          const p10 = (r0 + x1) << 2;
          const p01 = (r1 + x0) << 2;
          const p11 = (r1 + x1) << 2;
          const d = (dstRow + x) << 2;
          out[d] = (src[p00] * w00 + src[p10] * w10 + src[p01] * w01 + src[p11] * w11 + 128) >> 8;
          out[d + 1] =
            (src[p00 + 1] * w00 + src[p10 + 1] * w10 + src[p01 + 1] * w01 + src[p11 + 1] * w11 + 128) >> 8;
          out[d + 2] =
            (src[p00 + 2] * w00 + src[p10 + 2] * w10 + src[p01 + 2] * w01 + src[p11 + 2] * w11 + 128) >> 8;
          out[d + 3] = 255;
        }
      }
    }
  }

  return { data: out, w, h };
}

/**
 * Encode a P-frame (motion field + RGB residual) from refFrame to currFrame.
 * @param {Frame} refFrame
 * @param {Frame} currFrame
 * @param {{ range?: number, halfPel?: boolean, stride?: number, scratch?: any }} [opts]
 */
function encodeP(refFrame, currFrame, opts) {
  const o = opts || {};
  const w = currFrame.w | 0;
  const h = currFrame.h | 0;
  const sc = ensureScratch(o.scratch, w, h);
  const mv = estimate(refFrame, currFrame, {
    range: o.range,
    halfPel: o.halfPel,
    stride: o.stride,
    scratch: o.scratch ? sc : null,
  });
  const pred = warp(refFrame, mv, { gain: 1, out: sc.pred });
  const residual = o.scratch ? sc.residual : new Int16Array(w * h * 3);
  const cur = currFrame.data;
  const pr = pred.data;
  const n = w * h;
  for (let i = 0, p = 0, r = 0; i < n; i++, p += 4, r += 3) {
    residual[r] = cur[p] - pr[p];
    residual[r + 1] = cur[p + 1] - pr[p + 1];
    residual[r + 2] = cur[p + 2] - pr[p + 2];
  }
  return { mv, residual, w, h };
}

/**
 * Decode a P-frame against refFrame with optional motion gain, residual scaling,
 * foreign motion vectors, or block drop mask.
 * @param {Frame} refFrame
 * @param {{ mv: MotionField, residual: Int16Array, w: number, h: number }} pFrame
 * @param {{ gain?: number, residualMix?: number, mv?: MotionField | null,
 *   blockMask?: Uint8Array | null, out?: Uint8ClampedArray, scratch?: any }} [opts]
 * @returns {Frame}
 */
function decodeP(refFrame, pFrame, opts) {
  const o = opts || {};
  const w = pFrame.w | 0;
  const h = pFrame.h | 0;
  const gain = o.gain == null ? 1 : o.gain;
  const rMix = o.residualMix == null ? 1 : Math.max(0, Math.min(1, o.residualMix));
  const useMv = o.mv || pFrame.mv;
  const out = o.out || (o.scratch ? ensureScratch(o.scratch, w, h).out : new Uint8ClampedArray(w * h * 4));
  warp(refFrame, useMv, { gain, blockMask: o.blockMask, out });
  if (rMix <= 0) return { data: out, w, h };

  const res = pFrame.residual;
  const n = w * h;
  if (rMix >= 1) {
    for (let i = 0, p = 0, r = 0; i < n; i++, p += 4, r += 3) {
      out[p] = out[p] + res[r];
      out[p + 1] = out[p + 1] + res[r + 1];
      out[p + 2] = out[p + 2] + res[r + 2];
      out[p + 3] = 255;
    }
  } else {
    const rm = Math.round(rMix * 256);
    for (let i = 0, p = 0, r = 0; i < n; i++, p += 4, r += 3) {
      out[p] = out[p] + ((res[r] * rm) >> 8);
      out[p + 1] = out[p + 1] + ((res[r + 1] * rm) >> 8);
      out[p + 2] = out[p + 2] + ((res[r + 2] * rm) >> 8);
      out[p + 3] = 255;
    }
  }
  return { data: out, w, h };
}

/**
 * Small bounded in-memory GOP coder (I + P frames, max 32-frame reference window).
 * @param {{ gopSize?: number, range?: number, halfPel?: boolean }} [opts]
 */
function createGop(opts) {
  const o = opts || {};
  let gopSize = Math.max(1, Math.min(64, (o.gopSize || 24) | 0));
  const range = o.range == null ? 16 : o.range;
  const halfPel = o.halfPel !== false;
  let w = 0;
  let h = 0;
  let sc = null;
  let refData = null;
  let prevSrcData = null;
  let outData = null;
  let frameCount = 0;
  let lastMv = null;

  const ensure = (fw, fh) => {
    if (w === fw && h === fh && sc) return;
    w = fw;
    h = fh;
    sc = createScratch(w, h);
    refData = new Uint8ClampedArray(w * h * 4);
    prevSrcData = new Uint8ClampedArray(w * h * 4);
    outData = new Uint8ClampedArray(w * h * 4);
    frameCount = 0;
    lastMv = null;
  };

  const reset = () => {
    frameCount = 0;
    lastMv = null;
  };

  /**
   * Process next frame through the GOP coder.
   * @param {Frame} frame
   * @param {{ forceI?: boolean, dropP?: boolean, gain?: number, residualMix?: number,
   *   foreignMv?: MotionField | null, blockMask?: Uint8Array | null, gopSize?: number }} [stepOpts]
   */
  const step = (frame, stepOpts) => {
    const so = stepOpts || {};
    if (so.gopSize != null) gopSize = Math.max(1, Math.min(64, so.gopSize | 0));
    ensure(frame.w, frame.h);

    const isI = frameCount === 0 || !!so.forceI || frameCount % gopSize === 0;
    if (isI) {
      refData.set(frame.data);
      prevSrcData.set(frame.data);
      outData.set(frame.data);
      frameCount++;
      return { frame: { data: outData, w, h }, isI: true, mv: null };
    }

    const mv =
      so.foreignMv ||
      estimate({ data: prevSrcData, w, h }, frame, {
        range,
        halfPel,
        prevField: lastMv,
        scratch: sc,
      });
    lastMv = mv;

    if (so.dropP) {
      // Omit residual update; keep stale reference (or partial warp).
      const gain = so.gain == null ? 1 : so.gain;
      warp({ data: refData, w, h }, mv, { gain, blockMask: so.blockMask, out: outData });
      refData.set(outData);
      prevSrcData.set(frame.data);
      frameCount++;
      return { frame: { data: outData, w, h }, isI: false, mv };
    }

    const gain = so.gain == null ? 1 : so.gain;
    const rMix = so.residualMix == null ? 1 : Math.max(0, Math.min(1, so.residualMix));
    warp({ data: refData, w, h }, mv, { gain, blockMask: so.blockMask, out: outData });

    if (rMix > 0) {
      // Blend residual between true curr and true predicted prev -> curr.
      const truePred = warp({ data: prevSrcData, w, h }, mv, { gain: 1, out: sc.pred });
      const cur = frame.data;
      const pr = truePred.data;
      const rm = Math.round(rMix * 256);
      const n = w * h * 4;
      for (let p = 0; p < n; p += 4) {
        outData[p] = outData[p] + (((cur[p] - pr[p]) * rm) >> 8);
        outData[p + 1] = outData[p + 1] + (((cur[p + 1] - pr[p + 1]) * rm) >> 8);
        outData[p + 2] = outData[p + 2] + (((cur[p + 2] - pr[p + 2]) * rm) >> 8);
        outData[p + 3] = 255;
      }
    }

    refData.set(outData);
    prevSrcData.set(frame.data);
    frameCount++;
    return { frame: { data: outData, w, h }, isI: false, mv };
  };

  return { step, reset };
}

const api = {
  createScratch,
  extractLuma,
  estimate,
  warp,
  encodeP,
  decodeP,
  createGop,
  useWasm,
  hasWasm: () => !!wasmMod,
};

root.S88GlitchMotion = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
