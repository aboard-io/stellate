// 3D physical studio slide control: milled recessed channel, sculpted
// brushed-aluminium fader cap with cobalt blue drag stripe, engraved
// label and live value on the plate.
// Defines window.S88HudSlide.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const BLUE_DRAG = [0.10, 0.33, 0.76];
const ORANGE_SOUND = [0.96, 0.46, 0.12];
const CAP_BODY = [0.22, 0.24, 0.28];
const CAP_TOP = [0.76, 0.78, 0.80];
const CAP_ACTIVE = [0.88, 0.90, 0.92];
const SLOT_DARK = [0.025, 0.028, 0.034];
const SLOT_LIP = [0.86, 0.84, 0.78];
const TICK_BRASS = [0.68, 0.50, 0.22];

/** Normalised position (0..1) of a slide's cap from its min..max value. */
function ratio(value, min = 0, max = 100) {
  return clamp((value - min) / Math.max(1e-6, max - min), 0, 1);
}

/** Compute value from a local pointer coordinate `u` inside the slide box. */
function valueFrom(rect, u, min = 0, max = 100) {
  const pad = Math.min(rect.w * 0.08, 14);
  const trackW = Math.max(1, rect.w - pad * 2);
  const f = clamp((u - rect.x - pad) / trackW, 0, 1);
  return Math.round((min + f * (max - min)) * 10) / 10;
}

/** True when local point (u, v) hits the slide's interactive area. */
function hit(rect, u, v) {
  return u >= rect.x && u <= rect.x + rect.w && v >= rect.y && v <= rect.y + rect.h;
}

/** Emit 3D milled slot, travel bar, and sculpted studio fader cap sized in logical pixels * scale. */
function emit3d(emit, rect, plateW, plateH, scale, opts) {
  const f = ratio(opts.value, opts.min ?? 0, opts.max ?? 100);
  const padPx = Math.min(rect.w * 0.08, 14);
  const cx = (rect.x + rect.w * 0.5 - plateW * 0.5) * scale;
  const cy = (plateH * 0.5 - (rect.y + rect.h * 0.68)) * scale;
  const trackW = Math.max(24, rect.w - padPx * 2) * scale;
  const slotH = 8 * scale;
  const capW = Math.max(22, Math.min(30, rect.w * 0.14)) * scale;
  const capH = Math.max(18, Math.min(22, rect.h * 0.42)) * scale;
  const capD = (opts.active ? 14 : 11) * scale;
  const capX = cx + (f - 0.5) * (trackW - capW);

  // Subtle bright bottom bevel lip + deeply milled dark fader channel
  emit('box', 'aluminium', SLOT_LIP, { x: cx, y: cy - slotH * 0.56, z: 0.03, size: [trackW + 2 * scale, 2 * scale, 0.05] }, 0);
  emit('box', 'dark', SLOT_DARK, { x: cx, y: cy, z: 0.06, size: [trackW, slotH, 0.12] }, 0);

  // Cobalt-blue travel fill inside the slot (orange when sounding)
  const fillW = Math.max(2 * scale, f * (trackW - capW) + capW * 0.5);
  const fillX = cx - trackW * 0.5 + fillW * 0.5;
  emit('box', opts.sound ? 'lamp' : 'enamel', opts.sound ? ORANGE_SOUND : BLUE_DRAG, {
    x: fillX, y: cy, z: 0.10, size: [fillW, slotH * 0.58, 0.08],
  }, opts.sound ? 0.55 : 0.10);

  // Brass detent marker at default resting value
  if (opts.def != null) {
    const df = ratio(opts.def, opts.min ?? 0, opts.max ?? 100);
    const dx = cx + (df - 0.5) * (trackW - capW);
    emit('box', 'brass', TICK_BRASS, { x: dx, y: cy - slotH * 1.15, z: 0.06, size: [2.2 * scale, 5 * scale, 0.08] }, 0);
  }

  // Sculpted two-piece studio fader cap (dark machined skirt + brushed aluminium top + cobalt grip bar)
  emit('box', 'dark', CAP_BODY, {
    x: capX, y: cy, z: 0.10 + capD * 0.35, size: [capW, capH, capD * 0.70],
  }, 0);
  emit('box', 'aluminium', opts.hover || opts.active ? CAP_ACTIVE : CAP_TOP, {
    x: capX, y: cy, z: 0.10 + capD * 0.78, size: [capW * 0.88, capH * 0.86, capD * 0.36],
  }, 0);
  emit('box', 'enamel', BLUE_DRAG, {
    x: capX, y: cy, z: 0.12 + capD, size: [Math.max(4 * scale, capW * 0.24), capH * 0.88, 2.5 * scale],
  }, opts.active ? 0.32 : 0.10);
}

/** Paint engraved label, live value, and subtle scale ticks in 1:1 logical pixels. */
function paintLabel(ctx, rect, pal, opts) {
  const L = root.S88HudLabel;
  const x = rect.x;
  const y = rect.y;
  const w = rect.w;
  const h = rect.h;
  const pad = 8;
  const rowY = y + h * 0.27;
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

  // Fine engraved scale ticks flanking the fader channel
  const slotY = y + h * 0.68;
  const left = x + Math.min(w * 0.08, 14);
  const right = x + w - Math.min(w * 0.08, 14);
  ctx.strokeStyle = darkSurface ? 'rgba(246,242,232,0.28)' : 'rgba(20,22,26,0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; ++i) {
    const tx = left + (right - left) * (i / 4);
    ctx.moveTo(tx, slotY - 8);
    ctx.lineTo(tx, slotY - 5);
  }
  ctx.stroke();
}

root.S88HudSlide = { ratio, valueFrom, hit, emit3d, paintLabel, BLUE_DRAG };
})(typeof window !== 'undefined' ? window : globalThis);
