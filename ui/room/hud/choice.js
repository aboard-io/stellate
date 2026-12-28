// 3D choice keys: recessed studio push-keys that depress on damped springs.
// Key widths grow from the actual longest label (or wrap cleanly into rows)
// so words like "Half open" are never truncated and never pass the plate edge.
// Defines window.S88HudChoice.
(function (root) {
'use strict';

const KEY_UP = [0.93, 0.90, 0.83];      // warm lit studio ivory enamel
const KEY_DOWN = [0.16, 0.18, 0.22];    // pressed dark bakelite
const KEY_HOVER = [0.98, 0.95, 0.90];
const BLUE_MARK = [0.10, 0.34, 0.78];
const ORANGE_ON = [1.0, 0.52, 0.14];
const WELL_DARK = [0.04, 0.045, 0.052];

const MIN_KEY_W = 44;
const MIN_KEY_H = 44;
const GAP = 4;

/** Minimum key width in px so no mark's label is ever truncated. */
function minWidthFor(marks) {
  if (!Array.isArray(marks) || !marks.length) return MIN_KEY_W;
  const L = root.S88HudLabel;
  let need = MIN_KEY_W;
  for (const m of marks) {
    const label = String(m?.[1] ?? m ?? '');
    const px = L?.measure ? L.measure(label, 12, 700).width : Math.ceil(label.length * 7.5);
    need = Math.max(need, px + 18);
  }
  return need;
}

/** Compute row-wrapped sub-rects for a choice control's marks inside `rect`. */
function keyRects(rect, marks) {
  const n = marks.length;
  if (!n) return [];
  const headH = rect.labelH ?? 18;
  const innerY = rect.y + headH;
  const innerH = Math.max(MIN_KEY_H, rect.h - headH);
  const reqW = Math.min(rect.w, minWidthFor(marks));
  const maxPerRow = Math.max(1, Math.floor((rect.w + GAP) / (reqW + GAP)));
  const cols = Math.min(n, maxPerRow);
  const rows = Math.ceil(n / cols);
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

/** Height required in pixels for `marksOrCount` choice keys at width `w`. */
function heightFor(marksOrCount, w, labelH = 18) {
  const isArr = Array.isArray(marksOrCount);
  const n = isArr ? marksOrCount.length : Number(marksOrCount) || 0;
  if (!n) return labelH + MIN_KEY_H;
  const reqW = isArr ? Math.min(w, minWidthFor(marksOrCount)) : MIN_KEY_W;
  const maxPerRow = Math.max(1, Math.floor((w + GAP) / (reqW + GAP)));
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

/** Z height of the front face of an unpressed key, so caption overlay sits cleanly in front. */
const KEY_FRONT_Z = 0.44;

/** Emit 3D recessed well and sculpted enamel push-keys. */
function emit3d(emit, rect, marks, plateW, plateH, scale, opts) {
  const keys = keyRects(rect, marks);
  const cur = activeIndex(marks, opts.value);
  const headH = rect.labelH ?? 18;
  const wx = (rect.x + rect.w * 0.5 - plateW * 0.5) * scale;
  const wy = (plateH * 0.5 - (rect.y + headH + (rect.h - headH) * 0.5)) * scale;
  emit('box', 'dark', WELL_DARK, {
    x: wx, y: wy, z: 0.05, size: [rect.w * scale, (rect.h - headH) * scale, 0.10],
  }, 0);

  for (const k of keys) {
    const on = k.index === cur;
    const press = opts.pressAt ? opts.pressAt(k.index) : (on ? 1 : 0);
    const depth = 0.32 - press * 0.14;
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
        x: kx, y: ky - kh * 0.36, z: 0.09 + depth, size: [kw * 0.56, 3 * scale, 0.06],
      }, 0.95);
    } else if (hover || opts.focusIndex === k.index) {
      emit('box', 'enamel', BLUE_MARK, {
        x: kx, y: ky - kh * 0.36, z: 0.09 + depth, size: [kw * 0.56, 2.6 * scale, 0.05],
      }, 0.22);
    }
  }
}

/** Paint the control heading on the base plate face in 1:1 logical pixels. */
function paintLabel(ctx, rect, pal, opts) {
  const L = root.S88HudLabel;
  const headH = rect.labelH ?? 18;
  const darkSurface = Boolean(opts.dark);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 12px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? (darkSurface ? pal.blue : pal.plateBlue) : (darkSurface ? pal.muted : pal.plateMuted);
  L.fitText(ctx, opts.name || '', rect.x + 8, rect.y + headH * 0.5, rect.w - 16);
}

/** Paint crisp key captions onto the front transparent overlay quad (drawn IN FRONT of the 3D keys). */
function paintKeyCaps(ctx, rect, marks, pal, opts) {
  const L = root.S88HudLabel;
  const cur = activeIndex(marks, opts.value);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const k of keyRects(rect, marks)) {
    const on = k.index === cur;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.fillStyle = on ? pal.keyOnInk : pal.darkInk;
    L.fitText(ctx, String(k.label || ''), k.x + k.w * 0.5, k.y + k.h * 0.46, k.w - 8);
  }
}

root.S88HudChoice = {
  minWidthFor, keyRects, heightFor, hit, valueFor, activeIndex, emit3d, paintLabel, paintKeyCaps,
  MIN_KEY_W, MIN_KEY_H, KEY_FRONT_Z,
};
})(typeof window !== 'undefined' ? window : globalThis);
