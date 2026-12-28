// 3D physical studio slide control: milled slot, brushed cap with blue
// drag stripe, printed label and live value on the slide.
// Defines window.S88HudSlide.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const BLUE_DRAG = [0.11, 0.30, 0.68];
const ORANGE_SOUND = [1.0, 0.50, 0.14];
const CAP_ALUM = [0.58, 0.59, 0.61];
const CAP_ACTIVE = [0.74, 0.75, 0.77];
const SLOT_DARK = [0.02, 0.022, 0.025];
const RAIL_DARK = [0.09, 0.095, 0.105];

/** Normalised position (0..1) of a slide's cap from its 0..100 value. */
function ratio(value, min = 0, max = 100) {
  return clamp((value - min) / Math.max(1e-6, max - min), 0, 1);
}

/** Compute 0..100 value from a local pointer coordinate `u` inside the slide box. */
function valueFrom(rect, u, min = 0, max = 100) {
  const pad = Math.min(rect.w * 0.08, 12);
  const trackW = Math.max(1, rect.w - pad * 2);
  const f = clamp((u - rect.x - pad) / trackW, 0, 1);
  return Math.round((min + f * (max - min)) * 10) / 10;
}

/** True when local point (u, v) hits the slide's interactive area. */
function hit(rect, u, v) {
  return u >= rect.x && u <= rect.x + rect.w && v >= rect.y && v <= rect.y + rect.h;
}

/** Emit 3D slide parts into `emit(meshKey, material, colour, localTransform, glow)`. */
function emit3d(emit, rect, plateW, plateH, scale, opts) {
  const f = ratio(opts.value, opts.min ?? 0, opts.max ?? 100);
  const cx = (rect.x + rect.w * 0.5 - plateW * 0.5) * scale;
  const cy = (plateH * 0.5 - (rect.y + rect.h * 0.68)) * scale;
  const trackW = Math.max(0.6, (rect.w - 14) * scale);
  const slotH = 0.24;
  const capW = Math.max(0.55, Math.min(1.15, trackW * 0.14));
  const capH = Math.max(0.55, rect.h * 0.26 * scale);
  const capD = opts.active ? 0.52 : 0.44;
  const capX = cx + (f - 0.5) * (trackW - capW);

  // Recessed slot and rail
  emit('box', 'dark', SLOT_DARK, { x: cx, y: cy, z: 0.05, size: [trackW, slotH, 0.12] }, 0);
  // Subtle blue travel fill behind the cap
  const fillW = Math.max(0.06, (f * (trackW - capW)) + capW * 0.5);
  const fillX = cx - trackW * 0.5 + fillW * 0.5;
  emit('box', 'enamel', opts.sound ? ORANGE_SOUND : BLUE_DRAG, {
    x: fillX, y: cy, z: 0.09, size: [fillW, slotH * 0.55, 0.08],
  }, opts.sound ? 0.35 : 0.05);

  // Brushed aluminium fader cap with a crisp blue centre line
  emit('box', 'aluminium', opts.hover || opts.active ? CAP_ACTIVE : CAP_ALUM, {
    x: capX, y: cy, z: 0.12 + capD * 0.5, size: [capW, capH, capD],
  }, 0);
  emit('box', 'enamel', BLUE_DRAG, {
    x: capX, y: cy, z: 0.12 + capD + 0.03, size: [capW * 0.24, capH * 0.86, 0.06],
  }, opts.active ? 0.28 : 0.08);
  // Subtle recess line at default resting value
  if (opts.def != null) {
    const df = ratio(opts.def, opts.min ?? 0, opts.max ?? 100);
    const dx = cx + (df - 0.5) * (trackW - capW);
    emit('box', 'brass', RAIL_DARK, { x: dx, y: cy - slotH * 0.9, z: 0.07, size: [0.08, 0.18, 0.06] }, 0);
  }
}

/** Paint the crisp 2D text & value label for this slide onto a plate face canvas. */
function paintLabel(ctx, rect, sx, sy, pal, opts) {
  const L = root.S88HudLabel;
  const x = rect.x * sx;
  const y = rect.y * sy;
  const w = rect.w * sx;
  const h = rect.h * sy;
  const pad = Math.max(4, 6 * sx);
  const namePx = Math.max(10, Math.round(h * 0.26));
  const valPx = Math.max(10, Math.round(h * 0.25));
  const rowY = y + h * 0.26;

  ctx.textBaseline = 'middle';
  ctx.font = `600 ${namePx}px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? pal.blue : pal.ink;
  ctx.textAlign = 'left';
  L.fitText(ctx, opts.name || '', x + pad, rowY, w * 0.58 - pad);

  ctx.font = `700 ${valPx}px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.active ? pal.blue : pal.muted;
  ctx.textAlign = 'right';
  L.fitText(ctx, opts.shown || '', x + w - pad, rowY, w * 0.42 - pad);
}

root.S88HudSlide = { ratio, valueFrom, hit, emit3d, paintLabel, BLUE_DRAG };
})(typeof window !== 'undefined' ? window : globalThis);
