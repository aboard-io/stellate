// 3D choice keys: recessed studio push-keys that depress on damped springs.
// Automatically wraps into rows so every key is at least 44 px on phone and desk.
// Defines window.S88HudChoice.
(function (root) {
'use strict';

const KEY_UP = [0.76, 0.72, 0.63];      // warm studio enamel cream
const KEY_DOWN = [0.18, 0.20, 0.23];    // dark pressed bakelite
const KEY_HOVER = [0.84, 0.80, 0.72];
const BLUE_MARK = [0.11, 0.30, 0.68];
const ORANGE_ON = [1.0, 0.50, 0.14];
const WELL_DARK = [0.025, 0.027, 0.030];

const MIN_KEY_W = 44;
const MIN_KEY_H = 44;
const GAP = 4;

/** Compute row-wrapped sub-rects for a choice control's marks inside `rect`. */
function keyRects(rect, marks) {
  const n = marks.length;
  if (!n) return [];
  const headH = rect.labelH ?? 18;
  const innerY = rect.y + headH;
  const innerH = Math.max(MIN_KEY_H, rect.h - headH);
  const maxPerRow = Math.max(1, Math.floor((rect.w + GAP) / (MIN_KEY_W + GAP)));
  const cols = Math.min(n, maxPerRow);
  const rows = Math.ceil(n / cols);
  const keyW = (rect.w - (cols - 1) * GAP) / cols;
  const keyH = Math.max(MIN_KEY_H, (innerH - (rows - 1) * GAP) / rows);
  const out = [];
  for (let i = 0; i < n; ++i) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowCols = r === rows - 1 ? n - r * cols : cols;
    const rw = (rect.w - (rowCols - 1) * GAP) / rowCols;
    out.push({
      index: i,
      value: marks[i][0],
      label: marks[i][1],
      x: rect.x + c * (rw + GAP),
      y: innerY + r * (keyH + GAP),
      w: rw,
      h: keyH,
    });
  }
  return out;
}

/** Height required in pixels for `n` choice keys at width `w`. */
function heightFor(n, w, labelH = 18) {
  if (!n) return labelH + MIN_KEY_H;
  const maxPerRow = Math.max(1, Math.floor((w + GAP) / (MIN_KEY_W + GAP)));
  const cols = Math.min(n, maxPerRow);
  const rows = Math.ceil(n / cols);
  return labelH + rows * MIN_KEY_H + (rows - 1) * GAP;
}

/** Find the index of the key under local point (u, v), or -1. */
function hit(rect, marks, u, v) {
  for (const k of keyRects(rect, marks)) {
    if (u >= k.x && u <= k.x + k.w && v >= k.y && v <= k.y + k.h) return k.index;
  }
  return -1;
}

/** Return the numeric value for mark at `index`. */
function valueFor(marks, index) {
  if (!marks.length) return 0;
  const i = Math.max(0, Math.min(marks.length - 1, index | 0));
  return marks[i][0];
}

/** Index of the mark nearest to `value`. */
function activeIndex(marks, value) {
  let best = 0, dist = Infinity;
  for (let i = 0; i < marks.length; ++i) {
    const d = Math.abs(marks[i][0] - value);
    if (d < dist) { dist = d; best = i; }
  }
  return best;
}

/** Emit 3D recessed well and push-keys. */
function emit3d(emit, rect, marks, plateW, plateH, scale, opts) {
  const keys = keyRects(rect, marks);
  const cur = activeIndex(marks, opts.value);
  const headH = rect.labelH ?? 18;
  const wx = (rect.x + rect.w * 0.5 - plateW * 0.5) * scale;
  const wy = (plateH * 0.5 - (rect.y + headH + (rect.h - headH) * 0.5)) * scale;
  emit('box', 'dark', WELL_DARK, {
    x: wx, y: wy, z: 0.04, size: [rect.w * scale, (rect.h - headH) * scale, 0.10],
  }, 0);

  for (const k of keys) {
    const on = k.index === cur;
    const press = opts.pressAt ? opts.pressAt(k.index) : (on ? 1 : 0);
    const depth = 0.34 - press * 0.16;
    const kx = (k.x + k.w * 0.5 - plateW * 0.5) * scale;
    const ky = (plateH * 0.5 - (k.y + k.h * 0.5)) * scale;
    const kw = Math.max(0.2, (k.w - 3) * scale);
    const kh = Math.max(0.2, (k.h - 3) * scale);
    const hover = opts.hoverIndex === k.index;
    const col = on ? KEY_DOWN : (hover ? KEY_HOVER : KEY_UP);
    emit('box', on ? 'dark' : 'enamel', col, {
      x: kx, y: ky, z: 0.08 + depth * 0.5, size: [kw, kh, depth],
    }, 0);
    if (on) {
      emit('box', 'lamp', ORANGE_ON, {
        x: kx, y: ky - kh * 0.36, z: 0.09 + depth, size: [kw * 0.52, 0.09, 0.05],
      }, 0.85);
    } else if (hover || opts.focusIndex === k.index) {
      emit('box', 'enamel', BLUE_MARK, {
        x: kx, y: ky - kh * 0.36, z: 0.09 + depth, size: [kw * 0.52, 0.08, 0.04],
      }, 0.18);
    }
  }
}

/** Paint group title and key captions onto the plate face canvas. */
function paintLabel(ctx, rect, marks, sx, sy, pal, opts) {
  const L = root.S88HudLabel;
  const cur = activeIndex(marks, opts.value);
  const headH = rect.labelH ?? 18;
  const x = rect.x * sx;
  const y = rect.y * sy;
  const pad = Math.max(4, 6 * sx);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.max(10, Math.round(headH * sy * 0.72))}px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? pal.blue : pal.muted;
  L.fitText(ctx, opts.name || '', x + pad, y + headH * sy * 0.5, rect.w * sx - pad * 2);

  for (const k of keyRects(rect, marks)) {
    const on = k.index === cur;
    const kx = k.x * sx;
    const ky = k.y * sy;
    const kw = k.w * sx;
    const kh = k.h * sy;
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.max(10, Math.round(Math.min(kh * 0.32, 13 * sy)))}px ${L.FONT_FAMILY}`;
    ctx.fillStyle = on ? pal.ink : pal.darkInk;
    L.fitText(ctx, String(k.label || ''), kx + kw * 0.5, ky + kh * 0.48, kw - 6 * sx);
  }
}

root.S88HudChoice = { keyRects, heightFor, hit, valueFor, activeIndex, emit3d, paintLabel, MIN_KEY_W, MIN_KEY_H };
})(typeof window !== 'undefined' ? window : globalThis);
