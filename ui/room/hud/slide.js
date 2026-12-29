// 3D vintage broadcast studio slide control: milled recessed channel,
// sculpted ivory fader cap with cobalt blue index groove and upper-left
// moving drop shadow, plus graduated scale markings in black screen-printing.
// Defines window.S88HudSlide.
(function (root) {
'use strict';

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** @type {HudColor} */
const BLUE_DRAG = [0.10, 0.33, 0.76];
const ORANGE_SOUND = [0.96, 0.46, 0.12];
const CAP_SKIRT = [0.022, 0.023, 0.026];
const CAP_IVORY = [0.48, 0.46, 0.41];
const CAP_ACTIVE = [0.56, 0.54, 0.48];
const SLOT_DARK = [0.010, 0.011, 0.014];
const SLOT_LIP = [0.52, 0.50, 0.44];
const TICK_BRASS = [0.68, 0.50, 0.22];
const SHADOW_COL = [0.015, 0.016, 0.020];

/**
 * Normalised position (0..1) of a slide's cap from its min..max value.
 * @param {number} value
 * @param {number} [min]
 * @param {number} [max]
 */
function ratio(value, min = 0, max = 100) {
  return clamp((value - min) / Math.max(1e-6, max - min), 0, 1);
}

/**
 * Compute value from a local pointer coordinate `u` inside the slide box.
 * @param {HudRect} rect
 * @param {number} u
 * @param {number} [min]
 * @param {number} [max]
 */
function valueFrom(rect, u, min = 0, max = 100) {
  const pad = Math.min(rect.w * 0.08, 14);
  const trackW = Math.max(1, rect.w - pad * 2);
  const f = clamp((u - rect.x - pad) / trackW, 0, 1);
  return Math.round((min + f * (max - min)) * 10) / 10;
}

/**
 * True when local point (u, v) hits the slide's interactive area.
 * @param {HudRect} rect
 * @param {number} u
 * @param {number} v
 */
function hit(rect, u, v) {
  return u >= rect.x && u <= rect.x + rect.w && v >= rect.y && v <= rect.y + rect.h;
}

/**
 * Emit 3D milled slot, travel bar, ivory fader cap, and moving cast shadow.
 * @param {HudEmitFn} emit
 * @param {HudRect} rect
 * @param {number} plateW
 * @param {number} plateH
 * @param {number} scale
 * @param {HudSlideEmitOpts} opts
 */
function emit3d(emit, rect, plateW, plateH, scale, opts) {
  const f = ratio(opts.value, opts.min ?? 0, opts.max ?? 100);
  const padPx = Math.min(rect.w * 0.08, 14);
  const cx = (rect.x + rect.w * 0.5 - plateW * 0.5) * scale;
  const cy = (plateH * 0.5 - (rect.y + rect.h * 0.68)) * scale;
  const trackW = Math.max(24, rect.w - padPx * 2) * scale;
  const slotH = 7.5 * scale;
  const capW = Math.max(22, Math.min(30, rect.w * 0.14)) * scale;
  const capH = Math.max(18, Math.min(22, rect.h * 0.42)) * scale;
  const capD = (opts.active ? 15 : 12) * scale;
  const capX = cx + (f - 0.5) * (trackW - capW);

  // Bright milled bottom lip + dark channel recess
  emit('box', 'aluminium', SLOT_LIP, { x: cx, y: cy - slotH * 0.56, z: 0.03, size: [trackW + 2 * scale, 2 * scale, 0.04] }, 0);
  emit('box', 'dark', SLOT_DARK, { x: cx, y: cy, z: 0.06, size: [trackW, slotH, 0.12] }, 0);

  // Subtle cobalt-blue travel bar inside the slot (orange when sounding)
  const fillW = Math.max(2 * scale, f * (trackW - capW) + capW * 0.5);
  const fillX = cx - trackW * 0.5 + fillW * 0.5;
  emit('box', opts.sound ? 'lamp' : 'enamel', opts.sound ? ORANGE_SOUND : BLUE_DRAG, {
    x: fillX, y: cy, z: 0.10, size: [fillW, slotH * 0.54, 0.07],
  }, opts.sound ? 0.55 : 0.10);

  // Brass zero/rest detent pip beneath the slot
  if (opts.def != null) {
    const df = ratio(opts.def, opts.min ?? 0, opts.max ?? 100);
    const dx = cx + (df - 0.5) * (trackW - capW);
    emit('box', 'brass', TICK_BRASS, { x: dx, y: cy - slotH * 1.15, z: 0.06, size: [2.2 * scale, 4.5 * scale, 0.08] }, 0);
  }

  // Moving shadow cast down-right from upper-left studio key light
  emit('box', 'dark', SHADOW_COL, {
    x: capX + 3.2 * scale, y: cy - 3.6 * scale, z: 0.045, size: [capW * 1.04, capH * 1.02, 0.04],
  }, 0);

  // Sculpted ivory fader cap on dark Bakelite skirt with cobalt-blue centre line
  emit('box', 'dark', CAP_SKIRT, {
    x: capX, y: cy, z: 0.10 + capD * 0.30, size: [capW, capH, capD * 0.60],
  }, 0);
  emit('box', 'ivorySubstitute', opts.hover || opts.active ? CAP_ACTIVE : CAP_IVORY, {
    x: capX, y: cy, z: 0.10 + capD * 0.72, size: [capW * 0.90, capH * 0.88, capD * 0.44],
  }, 0);
  emit('box', 'enamel', BLUE_DRAG, {
    x: capX, y: cy, z: 0.12 + capD, size: [Math.max(3.6 * scale, capW * 0.20), capH * 0.90, 2.4 * scale],
  }, opts.active ? 0.32 : 0.10);
}

/**
 * Paint screen-printed label, live value, and graduated scale in 1:1 logical pixels.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HudRect} rect
 * @param {HudPalette} pal
 * @param {HudSlideLabelOpts} opts
 */
function paintLabel(ctx, rect, pal, opts) {
  const L = root.S88HudLabel;
  const x = rect.x;
  const y = rect.y;
  const w = rect.w;
  const h = rect.h;
  const pad = 8;
  const rowY = y + h * 0.25;
  const darkSurface = Boolean(opts.dark);
  const ink = darkSurface ? pal.ink : pal.plateInk;
  const muted = darkSurface ? pal.muted : pal.plateMuted;
  const blue = darkSurface ? pal.blue : pal.plateBlue;

  ctx.textBaseline = 'middle';
  ctx.font = `600 13px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? blue : ink;
  ctx.textAlign = 'left';
  L.fitText(ctx, opts.name || '', x + pad, rowY, w * 0.60 - pad);

  ctx.font = `700 12px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.active ? blue : muted;
  ctx.textAlign = 'right';
  L.fitText(ctx, opts.shown || '', x + w - pad, rowY, w * 0.40 - pad);

  // Real graduated broadcast scale: 11 precision ticks (major at 0/25/50/75/100%)
  const slotY = y + h * 0.68;
  const left = x + Math.min(w * 0.08, 14);
  const right = x + w - Math.min(w * 0.08, 14);
  ctx.strokeStyle = darkSurface ? 'rgba(246,242,232,0.34)' : 'rgba(20,21,24,0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 10; ++i) {
    const tx = left + (right - left) * (i / 10);
    const major = i % 2 === 0;
    ctx.moveTo(tx, slotY - (major ? 10 : 7.5));
    ctx.lineTo(tx, slotY - 4.5);
  }
  ctx.stroke();
}

root.S88HudSlide = { ratio, valueFrom, hit, emit3d, paintLabel, BLUE_DRAG };
})(typeof window !== 'undefined' ? window : globalThis);
