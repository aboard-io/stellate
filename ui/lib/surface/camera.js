// @ts-check
// Stellate 88 — Surface Core Camera & Viewport Utilities (GPL-3.0-or-later)
// Zero-dependency 2D infinite-canvas camera math:
//   - van Wijk & Nuij (2003) smooth pan+zoom trajectories
//   - cursor-anchored zooming and rectangle framing with insets
//   - discrete mouse-wheel vs trackpad gesture discrimination
//   - viewport culling and auto-fitting scaled DOM boxes
// Works as a classic browser <script>, CommonJS require(), or side-effect import in ESM.
(function (root) {
'use strict';

/** @param {number} value @param {number} min @param {number} max */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Compute a camera view { x, y, z } that frames a world rectangle inside a viewport.
 * @param {{ x: number, y: number, w: number, h: number }} rect
 * @param {{ width: number, height: number }} viewport
 * @param {{ pad?: number, insetTop?: number, insetRight?: number, insetBottom?: number, insetLeft?: number, minZoom?: number, maxZoom?: number }} [opts]
 * @returns {{ x: number, y: number, z: number }}
 */
function holdRect(rect, viewport, opts) {
  const o = opts || {};
  const pad = o.pad == null ? 0.9 : o.pad;
  const insetTop = o.insetTop || 0;
  const insetRight = o.insetRight || 0;
  const insetBottom = o.insetBottom || 0;
  const insetLeft = o.insetLeft || 0;
  const minZoom = o.minZoom == null ? 0.01 : o.minZoom;
  const maxZoom = o.maxZoom == null ? 30 : o.maxZoom;

  const availW = Math.max(1, viewport.width - insetLeft - insetRight);
  const availH = Math.max(1, viewport.height - insetTop - insetBottom);
  const rw = Math.max(1e-6, rect.w);
  const rh = Math.max(1e-6, rect.h);

  const z = clamp(Math.min((availW * pad) / rw, (availH * pad) / rh), minZoom, maxZoom);
  const x = rect.x + rect.w / 2 - (viewport.width + insetLeft - insetRight) / 2 / z;
  const y = rect.y + rect.h / 2 - (viewport.height + insetTop - insetBottom) / 2 / z;
  return { x, y, z };
}

/**
 * Zoom by `factor` while keeping the world point under screen pixel (px, py) stationary.
 * @param {{ x: number, y: number, z: number }} view
 * @param {number} factor
 * @param {number} px
 * @param {number} py
 * @param {{ minZoom?: number, maxZoom?: number }} [opts]
 * @returns {{ x: number, y: number, z: number }}
 */
function zoomAtPoint(view, factor, px, py, opts) {
  const o = opts || {};
  const minZoom = o.minZoom == null ? 0.01 : o.minZoom;
  const maxZoom = o.maxZoom == null ? 30 : o.maxZoom;
  const z = clamp(view.z * factor, minZoom, maxZoom);
  const worldX = view.x + px / view.z;
  const worldY = view.y + py / view.z;
  return { x: worldX - px / z, y: worldY - py / z, z };
}

/**
 * Compute a smooth van Wijk & Nuij (2003) pan-and-zoom trajectory between two camera views.
 * Returns `{ durationMs, distance, hop, sample(t) }` where `t` is in `[0, 1]` (linear progress;
 * easing `1 - (1 - t)^3` is applied inside `sample` unless `opts.ease` overrides it).
 * @param {{ x: number, y: number, z: number }} fromView
 * @param {{ x: number, y: number, z: number }} toView
 * @param {{ width: number, height: number }} viewport
 * @param {{ durationMs?: number, reducedMotion?: boolean, ease?: (t: number) => number }} [opts]
 */
function flyTrajectory(fromView, toView, viewport, opts) {
  const o = opts || {};
  const w = Math.max(1, viewport.width);
  const h = Math.max(1, viewport.height);
  const end = { x: toView.x, y: toView.y, z: toView.z };
  const ease = o.ease || (t => 1 - (1 - t) ** 3);

  const ax = fromView.x + w / 2 / fromView.z;
  const ay = fromView.y + h / 2 / fromView.z;
  const aw = w / fromView.z;
  const bx = end.x + w / 2 / end.z;
  const by = end.y + h / 2 / end.z;
  const bw = w / end.z;

  const d = Math.hypot(bx - ax, by - ay);
  const dz = Math.abs(Math.log(bw / aw));
  const dist = d / Math.max(aw, bw);
  const hop = dz < 0.45 && dist < 2.2;
  const r = hop ? 0.45 : 1.05;
  const r2 = r * r;

  let pathLength = 0;
  /** @type {(u: number) => [number, number, number]} */
  let at;

  if (d < 1e-3 * aw) {
    pathLength = dz / r;
    const sign = bw < aw ? -1 : 1;
    at = e => [bx, by, aw * Math.exp(sign * r * e * pathLength)];
  } else {
    const b0 = (bw * bw - aw * aw + r2 * r2 * d * d) / (2 * aw * r2 * d);
    const b1 = (bw * bw - aw * aw - r2 * r2 * d * d) / (2 * bw * r2 * d);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
    const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    pathLength = (r1 - r0) / r;
    at = e => {
      const s = e * pathLength;
      const u = (aw / (r2 * d)) * (Math.cosh(r0) * Math.tanh(r * s + r0) - Math.sinh(r0));
      return [ax + u * (bx - ax), ay + u * (by - ay), (aw * Math.cosh(r0)) / Math.cosh(r * s + r0)];
    };
  }

  const instant = !!o.reducedMotion || o.durationMs === 0;
  const durationMs = instant
    ? 0
    : o.durationMs || (hop ? clamp(190 + dist * 65, 190, 290) : clamp(pathLength * 195, 200, 480));

  return {
    durationMs,
    distance: pathLength,
    hop,
    /** @param {number} t */
    sample(t) {
      if (instant || t >= 1) return { x: end.x, y: end.y, z: end.z };
      const e = ease(clamp(t, 0, 1));
      const [cx, cy, ww] = at(e);
      const z = w / ww;
      return { z, x: cx - w / 2 / z, y: cy - h / 2 / z };
    },
  };
}

/**
 * Create a classifier that distinguishes discrete mouse-wheel notches from smooth trackpad gestures.
 */
function createWheelClassifier() {
  let lastTrackpadAt = -9999;
  return {
    /**
     * @param {{ ctrlKey?: boolean, metaKey?: boolean, deltaMode?: number, deltaX?: number, deltaY?: number }} event
     * @param {number} [now]
     */
    isMouseWheel(event, now) {
      const t = now == null ? (typeof performance !== 'undefined' ? performance.now() : Date.now()) : now;
      if (event.ctrlKey || event.metaKey) return false;
      if ((event.deltaMode || 0) !== 0) return true;
      const dx = event.deltaX || 0;
      const dy = event.deltaY || 0;
      if (dx !== 0 || !Number.isInteger(dy) || Math.abs(dy) < 50) {
        lastTrackpadAt = t;
        return false;
      }
      return Math.abs(dy) >= 100 && t - lastTrackpadAt > 450;
    },
    reset() {
      lastTrackpadAt = -9999;
    },
  };
}

/**
 * Test whether a world-space rectangle intersects the current camera viewport (plus optional pixel margin).
 * @param {{ x: number, y: number, w: number, h: number }} rect
 * @param {{ x: number, y: number, z: number }} view
 * @param {{ width: number, height: number }} viewport
 * @param {number} [margin]
 */
function isVisible(rect, view, viewport, margin) {
  const m = margin || 0;
  const sx = (rect.x - view.x) * view.z;
  const sy = (rect.y - view.y) * view.z;
  return sx < viewport.width + m && sy < viewport.height + m && sx + rect.w * view.z > -m && sy + rect.h * view.z > -m;
}

/**
 * Grow/binary-search a scaled DOM card's layout width so its contents fit with zero internal scrollbars.
 * @param {{ id: string, w: number, h: number, d3?: number }} item
 * @param {HTMLElement} box
 * @param {HTMLElement | null} inner
 * @param {{ cache?: Map<string, number>, cacheKey?: string, minWidth?: number, maxWidth?: number, maxCacheSize?: number }} [opts]
 * @returns {number}
 */
function fitScaledBox(item, box, inner, opts) {
  const o = opts || {};
  const cache = o.cache || null;
  const ck = o.cacheKey || item.id;
  const minW = o.minWidth == null ? 330 : o.minWidth;
  const maxW = o.maxWidth == null ? 6000 : o.maxWidth;
  const maxCacheSize = o.maxCacheSize == null ? 600 : o.maxCacheSize;

  /** @param {number} D */
  const apply = D => {
    box.style.width = D + 'px';
    box.style.height = (D * item.h) / item.w + 'px';
    box.style.transform = `scale(${item.w / D})`;
  };
  /** @param {number} D */
  const overflows = D => {
    apply(D);
    return box.scrollHeight > box.clientHeight + 1 || (!!inner && inner.scrollWidth > inner.clientWidth + 1);
  };

  let lo = minW;
  let hi = (cache && cache.get(ck)) || lo;
  if (cache && cache.has(ck) && !overflows(hi)) {
    item.d3 = hi;
    return hi;
  }
  if (overflows(lo)) {
    hi = lo;
    for (let i = 0; i < 5 && hi < maxW; ++i) {
      lo = hi;
      hi = Math.min(maxW, hi * 1.45);
      if (!overflows(hi)) break;
    }
    for (let i = 0; i < 4 && hi - lo > 16; ++i) {
      const mid = (lo + hi) / 2;
      if (overflows(mid)) lo = mid;
      else hi = mid;
    }
    apply(hi);
  } else {
    hi = lo;
  }

  item.d3 = hi;
  if (cache) {
    cache.set(ck, hi);
    if (cache.size > maxCacheSize) cache.clear();
  }
  return hi;
}

const api = {
  clamp,
  holdRect,
  zoomAtPoint,
  flyTrajectory,
  createWheelClassifier,
  isVisible,
  fitScaledBox,
};

root.S88SurfaceCore = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
