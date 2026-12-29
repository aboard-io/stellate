// 3D choice keys & 4-position mechanical selector lever (e.g. Piano Lid).
// - Standard choices: recessed warm-ivory enamel / pressed-Bakelite push-keys
//   that grow or wrap cleanly so words are never truncated.
// - Lever choices (`lever: true`, e.g. LID): slotted 4-stop broadcast lever
//   with notched brass detents and an ivory/Bakelite handle that can be clicked
//   OR dragged continuously while the actual 3D instrument part follows it.
// Defines window.S88HudChoice.
(function (root) {
'use strict';

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** @type {HudColor} */
const KEY_UP = [0.46, 0.44, 0.39];       // calibrated warm studio ivory (~#e5decd, >= 9:1 with #141518 in every light)
/** @type {HudColor} */
const KEY_DOWN = [0.0018, 0.0020, 0.0028]; // matte obsidian charcoal face (rough=1, coat=0 -> zero lamp glare, >= 8.5:1 even at peak glare!)
/** @type {HudColor} */
const KEY_HOVER = [0.54, 0.52, 0.46];    // calibrated warm hover ivory (~#eee7d7)
const KEY_UP_MAT = 'ivorySubstitute';
const KEY_DOWN_MAT = 'paper';            // zero-gloss matte finish so phone lamp glare never washes chosen keys to grey
/** @type {HudColor} */
const BLUE_MARK = [0.10, 0.34, 0.78];
/** @type {HudColor} */
const ORANGE_ON = [1.0, 0.62, 0.14];     // warm studio amber indicator bar on chosen keys
const WELL_DARK = [0.010, 0.011, 0.014];
const BRASS = [0.84, 0.64, 0.30];
const SHADOW_COL = [0.014, 0.015, 0.018];

const MIN_KEY_W = 44;
const MIN_KEY_H = 44;
const GAP = 4;

/**
 * Minimum key width in px so no mark's label is ever truncated.
 * @param {readonly HudMark[] | null | undefined} marks
 */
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

/**
 * Compute row-wrapped sub-rects for a choice control's marks inside `rect`.
 * @param {HudChoiceRect} rect
 * @param {readonly HudMark[]} marks
 * @returns {HudChoiceKeyRect[]}
 */
function keyRects(rect, marks) {
  const n = marks.length;
  if (!n) return [];
  const headH = rect.labelH ?? 18;
  const innerY = rect.y + headH;
  const innerH = Math.max(MIN_KEY_H, rect.h - headH);
  // Mechanical lever arranges its 2..4 detents in one horizontal row of stops.
  if (rect.lever && n <= 4) {
    const rw = (rect.w - (n - 1) * GAP) / n;
    return marks.map((m, i) => ({
      index: i,
      value: m[0],
      label: m[1],
      x: rect.x + i * (rw + GAP),
      y: innerY,
      w: rw,
      h: innerH,
    }));
  }
  const reqW = Math.min(rect.w, minWidthFor(marks));
  const maxPerRow = Math.max(1, Math.floor((rect.w + GAP) / (reqW + GAP)));
  const cols = Math.min(n, maxPerRow);
  const rows = Math.ceil(n / cols);
  const keyH = Math.max(MIN_KEY_H, (innerH - (rows - 1) * GAP) / rows);
  /** @type {HudChoiceKeyRect[]} */
  const out = [];
  for (let i = 0; i < n; ++i) {
    const mk = marks[i];
    if (!mk) continue;
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowCols = r === rows - 1 ? n - r * cols : cols;
    const rw = (rect.w - (rowCols - 1) * GAP) / rowCols;
    out.push({
      index: i,
      value: mk[0],
      label: mk[1],
      x: rect.x + c * (rw + GAP),
      y: innerY + r * (keyH + GAP),
      w: rw,
      h: keyH,
    });
  }
  return out;
}

/**
 * Height required in pixels for `marksOrCount` choice keys or lever at width `w`.
 * @param {readonly HudMark[] | number | null | undefined} marksOrCount
 * @param {number} w
 * @param {number} [labelH]
 * @param {boolean} [lever]
 */
function heightFor(marksOrCount, w, labelH = 18, lever = false) {
  const isArr = Array.isArray(marksOrCount);
  const n = isArr ? marksOrCount.length : Number(marksOrCount) || 0;
  if (!n) return labelH + MIN_KEY_H;
  if (lever && n <= 4) return labelH + 54;
  const reqW = isArr ? Math.min(w, minWidthFor(marksOrCount)) : MIN_KEY_W;
  const maxPerRow = Math.max(1, Math.floor((w + GAP) / (reqW + GAP)));
  const cols = Math.min(n, maxPerRow);
  const rows = Math.ceil(n / cols);
  return labelH + rows * MIN_KEY_H + (rows - 1) * GAP;
}

/**
 * Find the index of the key/stop under local point (u, v), or -1.
 * @param {HudChoiceRect} rect
 * @param {readonly HudMark[]} marks
 * @param {number} u
 * @param {number} v
 */
function hit(rect, marks, u, v) {
  for (const k of keyRects(rect, marks)) {
    if (u >= k.x && u <= k.x + k.w && v >= k.y && v <= k.y + k.h) return k.index;
  }
  return -1;
}

/**
 * Continuous value (0..100) while dragging a 4-position mechanical lever.
 * @param {HudChoiceRect} rect
 * @param {readonly HudMark[] | null | undefined} marks
 * @param {number} u
 */
function leverValueFrom(rect, marks, u) {
  if (!marks || marks.length < 2) return 0;
  const keys = keyRects(rect, marks);
  const firstKey = keys[0], lastKey = keys[keys.length - 1];
  const firstMark = marks[0], lastMark = marks[marks.length - 1];
  if (!firstKey || !lastKey || !firstMark || !lastMark) return 0;
  const left = firstKey.x + firstKey.w * 0.5;
  const right = lastKey.x + lastKey.w * 0.5;
  const f = clamp((u - left) / Math.max(1, right - left), 0, 1);
  const lo = firstMark[0], hi = lastMark[0];
  return Math.round((lo + f * (hi - lo)) * 10) / 10;
}

/**
 * Return the numeric value for mark at `index`.
 * @param {readonly HudMark[]} marks
 * @param {number} index
 */
function valueFor(marks, index) {
  if (!marks.length) return 0;
  const i = Math.max(0, Math.min(marks.length - 1, index | 0));
  return marks[i]?.[0] ?? 0;
}

/**
 * Index of the mark nearest to `value` (or -1 when `value < 0` for action choice rows).
 * @param {readonly HudMark[]} marks
 * @param {number | null | undefined} value
 */
function activeIndex(marks, value) {
  if (value == null || value < 0) return -1;
  let best = 0, dist = Infinity;
  for (let i = 0; i < marks.length; ++i) {
    const mk = marks[i];
    if (!mk) continue;
    const d = Math.abs(mk[0] - value);
    if (d < dist) { dist = d; best = i; }
  }
  return best;
}

/** Z height of the front face of an unpressed key, so caption overlay sits cleanly in front. */
const KEY_FRONT_Z = 0.44;

/**
 * Emit 3D recessed well & push-keys, OR a 4-position slotted broadcast lever.
 * @param {HudEmitFn} emit
 * @param {HudChoiceRect} rect
 * @param {readonly HudMark[]} marks
 * @param {number} plateW
 * @param {number} plateH
 * @param {number} scale
 * @param {HudChoiceEmitOpts} opts
 */
function emit3d(emit, rect, marks, plateW, plateH, scale, opts) {
  const keys = keyRects(rect, marks);
  const cur = activeIndex(marks, opts.value);
  const headH = rect.labelH ?? 18;

  if (rect.lever && marks.length >= 2) {
    const firstKey = keys[0], lastKey = keys[keys.length - 1];
    const firstMark = marks[0], lastMark = marks[marks.length - 1];
    if (!firstKey || !lastKey || !firstMark || !lastMark) return;
    const leftPx = firstKey.x + firstKey.w * 0.5;
    const rightPx = lastKey.x + lastKey.w * 0.5;
    const lo = firstMark[0], hi = lastMark[0];
    const frac = clamp((opts.value - lo) / Math.max(1e-6, hi - lo), 0, 1);
    const trackCx = ((leftPx + rightPx) * 0.5 - plateW * 0.5) * scale;
    const trackCy = (plateH * 0.5 - (rect.y + headH + 17)) * scale;
    const trackW = Math.max(24, rightPx - leftPx + 16) * scale;
    const slotH = 9 * scale;

    // Brass-framed gated lever track
    emit('box', 'brass', BRASS, { x: trackCx, y: trackCy, z: 0.04, size: [trackW + 5 * scale, slotH + 5 * scale, 0.08] }, 0);
    emit('box', 'dark', WELL_DARK, { x: trackCx, y: trackCy, z: 0.08, size: [trackW, slotH, 0.14] }, 0);

    // Engraved brass detent notches at each stop
    for (const k of keys) {
      const kx = (k.x + k.w * 0.5 - plateW * 0.5) * scale;
      const on = k.index === cur;
      emit('box', on ? 'lamp' : 'brass', on ? ORANGE_ON : BRASS, {
        x: kx, y: trackCy - slotH * 0.95, z: 0.08, size: [3 * scale, 6 * scale, 0.08],
      }, on ? 0.75 : 0);
    }

    // Mechanical lever handle (continuous position along gate + moving shadow!)
    const hx = (leftPx + frac * (rightPx - leftPx) - plateW * 0.5) * scale;
    const tilt = (frac - 0.5) * 0.36;
    const handleD = (opts.active ? 20 : 17) * scale;
    emit('box', 'dark', SHADOW_COL, {
      x: hx + 4 * scale, y: trackCy - 4 * scale, z: 0.06, size: [18 * scale, 22 * scale, 0.05],
    }, 0);
    // Steel shaft emerging from slot
    emit('box', 'aluminium', [0.76, 0.78, 0.80], {
      x: hx, y: trackCy, z: 0.10 + handleD * 0.32, tip: -tilt, size: [6.5 * scale, 7.5 * scale, handleD * 0.64],
    }, 0);
    // Fluted Bakelite + ivory lever grip with cobalt blue drag stripe
    emit('box', 'dark', KEY_DOWN, {
      x: hx + Math.sin(tilt) * 5 * scale, y: trackCy, z: 0.12 + handleD * 0.76, tip: -tilt,
      size: [18 * scale, 24 * scale, 8 * scale],
    }, 0);
    emit('box', 'ivorySubstitute', opts.active ? KEY_HOVER : KEY_UP, {
      x: hx + Math.sin(tilt) * 7 * scale, y: trackCy, z: 0.14 + handleD, tip: -tilt,
      size: [14 * scale, 22 * scale, 5 * scale],
    }, 0);
    emit('box', 'enamel', BLUE_MARK, {
      x: hx + Math.sin(tilt) * 8 * scale, y: trackCy, z: 0.16 + handleD + 2.6 * scale, tip: -tilt,
      size: [4 * scale, 20 * scale, 2 * scale],
    }, opts.active ? 0.35 : 0.12);
    return;
  }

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
    if (!on) {
      emit('box', 'dark', SHADOW_COL, {
        x: kx + 1.8 * scale, y: ky - 2.0 * scale, z: 0.06, size: [kw, kh, 0.04],
      }, 0);
    }
    emit('box', on ? KEY_DOWN_MAT : KEY_UP_MAT, col, {
      x: kx, y: ky, z: 0.08 + depth * 0.5, size: [kw, kh, depth],
    }, 0);
    if (on) {
      emit('box', 'lamp', ORANGE_ON, {
        x: kx, y: ky - kh * 0.38, z: 0.09 + depth, size: [kw * 0.74, 4.0 * scale, 0.06],
      }, 0.98);
    } else if (hover || opts.focusIndex === k.index) {
      emit('box', 'enamel', BLUE_MARK, {
        x: kx, y: ky - kh * 0.36, z: 0.09 + depth, size: [kw * 0.56, 2.6 * scale, 0.05],
      }, 0.22);
    }
  }
}

/**
 * Paint the control heading (and lever stop labels) on the aluminium plate face.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HudChoiceRect} rect
 * @param {HudPalette} pal
 * @param {HudChoiceLabelOpts} opts
 */
function paintLabel(ctx, rect, pal, opts) {
  const L = root.S88HudLabel;
  const headH = rect.labelH ?? 18;
  const darkSurface = Boolean(opts.dark);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 12px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? (darkSurface ? pal.blue : pal.plateBlue) : (darkSurface ? pal.muted : pal.plateMuted);
  L.fitText(ctx, opts.name || '', rect.x + 8, rect.y + headH * 0.5, rect.w - 16);

  if (rect.lever && opts.marks?.length) {
    const keys = keyRects(rect, opts.marks);
    const cur = activeIndex(opts.marks, opts.value ?? 0);
    ctx.textAlign = 'center';
    for (const k of keys) {
      const on = k.index === cur;
      ctx.font = `${on ? 700 : 600} 11px ${L.FONT_FAMILY}`;
      ctx.fillStyle = on ? (darkSurface ? pal.orange : pal.plateOrange) : (darkSurface ? pal.ink : pal.plateInk);
      L.fitText(ctx, k.label, k.x + k.w * 0.5, k.y + k.h - 10, k.w - 4);
    }
  }
}

/**
 * Paint crisp key captions onto the front transparent overlay quad (drawn IN FRONT of 3D keys).
 * @param {CanvasRenderingContext2D} ctx
 * @param {HudChoiceRect} rect
 * @param {readonly HudMark[]} marks
 * @param {HudPalette} pal
 * @param {HudChoiceKeyCapOpts} opts
 */
function paintKeyCaps(ctx, rect, marks, pal, opts) {
  if (rect.lever) return; // Lever stop labels live cleanly on the plate beneath the gate.
  const L = root.S88HudLabel;
  const cur = activeIndex(marks, opts.value);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const k of keyRects(rect, marks)) {
    const on = k.index === cur;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.fillStyle = on ? '#fffdf7' : pal.darkInk;
    L.fitText(ctx, k.label, k.x + k.w * 0.5, k.y + k.h * 0.5 - (on ? 2 : 0), k.w - 8);
  }
}

root.S88HudChoice = {
  KEY_FRONT_Z, MIN_KEY_W, MIN_KEY_H, KEY_UP, KEY_DOWN, KEY_HOVER, KEY_UP_MAT, KEY_DOWN_MAT, ORANGE_ON,
  minWidthFor, keyRects, heightFor, hit, leverValueFrom, valueFor, activeIndex,
  emit3d, paintLabel, paintKeyCaps,
};
})(typeof window !== 'undefined' ? window : globalThis);
