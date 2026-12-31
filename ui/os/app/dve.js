// Paint brush transforms. Angles use 1024 steps per turn and Q12 sines.
// Each operation updates the supplied indexed bitmap in place.
// Defines window.S88Dve (and module.exports in node).
(function (root) {
'use strict';
const DV = /** @type {S88DveApi} */ ({});
const Q = 4096;
DV.Q = Q;
DV.TURN = 1024;
// a quarter of a sine wave, Q12: SIN[k] = round(4096 sin(k/1024 of a turn)), k 0..256 (written out, not computed, so
// no library's sine can differ)
const SIN = [0, 25, 50, 75, 101, 126, 151, 176, 201, 226, 251, 276, 301, 326, 351, 376, 401, 426, 451, 476, 501, 526, 551, 576, 601, 626, 651, 675, 700, 725, 750,
  774, 799, 824, 848, 873, 897, 922, 946, 971, 995, 1020, 1044, 1068, 1092, 1117, 1141, 1165, 1189, 1213, 1237, 1261, 1285, 1309, 1332, 1356, 1380,
  1404, 1427, 1451, 1474, 1498, 1521, 1544, 1567, 1591, 1614, 1637, 1660, 1683, 1706, 1729, 1751, 1774, 1797, 1819, 1842, 1864, 1886, 1909,
  1931, 1953, 1975, 1997, 2019, 2041, 2062, 2084, 2106, 2127, 2149, 2170, 2191, 2213, 2234, 2255, 2276, 2296, 2317, 2338, 2359, 2379, 2399, 2420,
  2440, 2460, 2480, 2500, 2520, 2540, 2559, 2579, 2598, 2618, 2637, 2656, 2675, 2694, 2713, 2732, 2751, 2769, 2788, 2806, 2824, 2843, 2861, 2878,
  2896, 2914, 2932, 2949, 2967, 2984, 3001, 3018, 3035, 3052, 3068, 3085, 3102, 3118, 3134, 3150, 3166, 3182, 3198, 3214, 3229, 3244, 3260,
  3275, 3290, 3305, 3320, 3334, 3349, 3363, 3378, 3392, 3406, 3420, 3433, 3447, 3461, 3474, 3487, 3500, 3513, 3526, 3539, 3551, 3564, 3576, 3588,
  3600, 3612, 3624, 3636, 3647, 3659, 3670, 3681, 3692, 3703, 3713, 3724, 3734, 3745, 3755, 3765, 3775, 3784, 3794, 3803, 3812, 3822, 3831,
  3839, 3848, 3857, 3865, 3873, 3881, 3889, 3897, 3905, 3912, 3920, 3927, 3934, 3941, 3948, 3954, 3961, 3967, 3973, 3979, 3985, 3991, 3996, 4002,
  4007, 4012, 4017, 4022, 4027, 4031, 4036, 4040, 4044, 4048, 4052, 4055, 4059, 4062, 4065, 4068, 4071, 4074, 4076, 4079, 4081, 4083, 4085, 4087,
  4088, 4090, 4091, 4092, 4093, 4094, 4095, 4095, 4096, 4096, 4096];
DV.SIN = SIN;
DV.sin = a => { a = ((a % 1024) + 1024) % 1024; const q = a >> 8, i = a & 255; return q === 0 ? SIN[i] : q === 1 ? SIN[256 - i] : q === 2 ? -SIN[i] : -SIN[256 - i]; };
DV.cos = a => DV.sin(a + 256);
// degrees (as the requester takes them) to 1024ths of a turn, the nearest (a half up)
DV.deg = d => Math.floor((2048 * d + 360) / 720);
const mul = (/** @type {number} */ a, /** @type {number} */ b) => (a * b + 2048) >> 12; // (a Q12 product, rounded)
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const fdiv = (/** @type {number} */ a, /** @type {number} */ b) => Math.floor(a / b); // (exact: |a| < 2^53)
const I = (/** @type {number | undefined} */ v) => (v || 0) | 0; // (a whole number; none is 0)
// the turned picture's axes, Q12: across (c1), down (c2) and its normal (n), the picture spun about Z (in its own
// plane) first, then tilted about X, then turned about Y: R = Ry Rx Rz, its three columns
DV.axes = (ax, ay, az) => {
  const sx = DV.sin(ax), cx = DV.cos(ax), sy = DV.sin(ay), cy = DV.cos(ay), sz = DV.sin(az), cz = DV.cos(az), sxsz = mul(sx, sz), sxcz = mul(sx, cz);
  return {
    c1: [mul(cy, cz) + mul(sy, sxsz), mul(cx, sz), -mul(sy, cz) + mul(cy, sxsz)],
    c2: [-mul(cy, sz) + mul(sy, sxcz), mul(cx, cz), mul(sy, sz) + mul(cy, sxcz)],
    n: [mul(sy, cx), -sx, mul(cy, cx)],
  };
};
// the view: the eye at EYE pixels in front of the picture, on the perspective centre (cx, cy: the picture's middle
// unless given). A pose: { x, y } where the brush's handle is (picture pixels), z how far behind the picture's plane
// (pixels, - toward the eye), ax, ay, az its turn about each axis (1024ths)
DV.EYE = 256;
/** @param {RasterBitmap} b @param {DveOpts} o */
const view = (b, o) => ({ e: clamp((o.eye || DV.EYE) | 0, 32, 1024), cx: clamp(o.cx == null ? b.w >> 1 : o.cx | 0, 0, b.w), cy: clamp(o.cy == null ? b.h >> 1 : o.cy | 0, 0, b.h) });
/** @param {DvePose} p @param {{ e: number, cx: number, cy: number }} vw */
const place = (p, vw) => ({ tx: clamp((I(p.x)) - vw.cx, -2048, 2048), ty: clamp((I(p.y)) - vw.cy, -2048, 2048), tz: clamp(I(p.z), -4096, 7168) });
// where a point of the brush (s, t: pixels from its handle) lands on the picture; null behind the eye
DV.project = (b, pose, s, t, o = {}) => {
  const vw = view(b, o), { c1, c2 } = DV.axes(I(pose.ax), I(pose.ay), I(pose.az)), { tx, ty, tz } = place(pose, vw);
  const xq = c1[0] * s + c2[0] * t + tx * Q, yq = c1[1] * s + c2[1] * t + ty * Q, zq = c1[2] * s + c2[2] * t + (tz + vw.e) * Q;
  if (zq < Q) return null;
  return [vw.cx + fdiv(vw.e * xq, zq), vw.cy + fdiv(vw.e * yq, zq)];
};
// the brush put down at a pose (R.stamp's draw modes: MATTE, COLOUR in fg, REPLACE). Each pixel of the picture is
// traced back to the brush: the ray from the eye through the pixel's centre meets the brush's plane at lambda = K / N,
// and the point's place across and down the brush is (P N + K S) / (Q N), all in integers. Returns how many pixels it
// drew
DV.stamp = (b, br, pose, o = {}) => {
  const vw = view(b, o), e = vw.e, mode = o.mode || 'MATTE', fg = o.fg == null ? 1 : o.fg | 0, { c1, c2, n } = DV.axes(I(pose.ax), I(pose.ay), I(pose.az));
  const { tx, ty, tz } = place(pose, vw);
  const P1 = -(c1[0] * tx + c1[1] * ty + c1[2] * (tz + e)), P2 = -(c2[0] * tx + c2[1] * ty + c2[2] * (tz + e)), K = n[0] * tx + n[1] * ty + n[2] * (tz + e);
  if (!K) return 0; // (edge on, through the eye)
  // where to look: the brush's corners forward, a pixel wider (all of it when a corner is at or behind the eye)
  let x0 = b.w, x1 = -1, y0 = b.h, y1 = -1;
  for (const [s, t] of [[-br.ox, -br.oy], [br.w - br.ox, -br.oy], [-br.ox, br.h - br.oy], [br.w - br.ox, br.h - br.oy]]) {
    const p = DV.project(b, pose, s, t, o);
    if (!p) { x0 = 0; y0 = 0; x1 = b.w - 1; y1 = b.h - 1; break; }
    x0 = Math.min(x0, p[0] - 1); x1 = Math.max(x1, p[0] + 1); y0 = Math.min(y0, p[1] - 1); y1 = Math.max(y1, p[1] + 1);
  }
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(b.w - 1, x1); y1 = Math.min(b.h - 1, y1);
  let drawn = 0;
  for (let v = y0; v <= y1; ++v) {
    const dv = 2 * (v - vw.cy) + 1;
    for (let u = x0; u <= x1; ++u) {
      const du = 2 * (u - vw.cx) + 1, N = n[0] * du + n[1] * dv + n[2] * 2 * e;
      if (!N || (N > 0) !== (K > 0)) continue; // (the plane behind the eye along this ray)
      const den = Q * N, S1 = c1[0] * du + c1[1] * dv + c1[2] * 2 * e, S2 = c2[0] * du + c2[1] * dv + c2[2] * 2 * e;
      const i = fdiv(P1 * N + K * S1 + br.ox * den, den), j = fdiv(P2 * N + K * S2 + br.oy * den, den);
      if (i < 0 || j < 0 || i >= br.w || j >= br.h) continue;
      const k = br.px[j * br.w + i];
      if (mode === 'REPLACE') b.px[v * b.w + u] = k;
      else if (k !== br.key) b.px[v * b.w + u] = mode === 'MATTE' ? k : fg;
      else continue;
      drawn++;
    }
  }
  return drawn;
};
// ======================================================================= MOVE: a pose a frame
// how far along step k of n is, Q12 (0 the first pose, 4096 the last): even, EASE IN (slow away), EASE OUT (slow to a
// stop) or both. CYCLIC: the last step one short of the end, so a loop of the frames does not show the same pose twice
DV.EASES = ['EVEN', 'EASE IN', 'EASE OUT', 'BOTH'];
DV.ease = (k, n, ease = 0, cyc = 0) => {
  const d = cyc ? n : n - 1; if (d <= 0) return 0;
  const t = fdiv(clamp(k, 0, d) * Q, d);
  return ease === 1 ? mul(t, t) : ease === 2 ? Q - mul(Q - t, Q - t) : ease === 3 ? mul(mul(t, t), 3 * Q - 2 * t) : t;
};
// a move (the MOVE requester's): the brush's handle starts at (x, y) facing the eye; over n steps it goes dx, dy, dz
// and turns ax, ay, az degrees. Step k's pose
DV.poseAt = (m, k) => {
  const p = DV.ease(k, clamp(I(m.n), 1, 64), I(m.ease), I(m.cyc)), L = (/** @type {number | undefined} */ d) => (clamp(I(d), -1 << 15, 1 << 15) * p + 2048) >> 12;
  return { x: (I(m.x)) + L(m.dx), y: (I(m.y)) + L(m.dy), z: L(m.dz), ax: L(DV.deg(clamp(I(m.ax), -3600, 3600))), ay: L(DV.deg(clamp(I(m.ay), -3600, 3600))), az: L(DV.deg(clamp(I(m.az), -3600, 3600))) };
};
// the move drawn into frames (bitmaps, from frame m.from on): step k into frame from + k, with TRAILS the steps before
// it as well (trails: how many; 64 every one), oldest first so the newest is on top. STILL: every step into the one
// frame, the classic trail on a still picture. o: the draw mode, the colour, the view; o.ramp [lo, hi]: in COLOUR, step
// k drawn in lo + k (round the range), a trail in a run of the palette. Returns the frames it drew in
DV.move = (frames, br, m, o = {}) => {
  const n = clamp(I(m.n), 1, 64), T = clamp(I(m.trails), 0, 64), from = Math.max(0, I(m.from)), poses = /** @type {Required<DvePose>[]} */ ([]);
  for (let k = 0; k < n; ++k) poses.push(DV.poseAt(m, k));
  const ramp = o.ramp, col = (/** @type {number} */ k) => ramp ? ramp[0] + k % (Math.abs(ramp[1] - ramp[0]) + 1) * (ramp[1] >= ramp[0] ? 1 : -1) : o.fg;
  const put = (/** @type {RasterBitmap} */ f, /** @type {number} */ k) => DV.stamp(f, br, poses[k], Object.assign({}, o, { fg: col(k) }));
  if (m.still) { if (!frames[from]) return []; for (let k = 0; k < n; ++k) put(frames[from], k); return [from]; }
  const out = [];
  for (let k = 0; k < n && frames[from + k]; ++k) { for (let j = T >= 64 ? 0 : Math.max(0, k - T); j <= k; ++j) put(frames[from + k], j); out.push(from + k); }
  return out;
};

root.S88Dve = DV;
if (typeof module !== 'undefined' && module.exports) module.exports = DV;
})(typeof window !== 'undefined' ? window : globalThis);
