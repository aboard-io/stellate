// 3D vintage broadcast Bakelite toggle switch: brass hex collar, dark Bakelite
// bat with moving cast shadow, cobalt touch tip, and warm orange jewel lamp.
// Defines window.S88HudSwitch.
(function (root) {
'use strict';

const BLUE_TIP = [0.10, 0.34, 0.78];
const ORANGE_LAMP = [1.0, 0.52, 0.14];
const BAKELITE = [0.010, 0.011, 0.014];
const BAKELITE_BAT = [0.022, 0.023, 0.027];
const BRASS = [0.84, 0.64, 0.30];
const LAMP_OFF = [0.06, 0.055, 0.05];
const SHADOW_COL = [0.014, 0.015, 0.018];
const msg = root.S88L10n?.t || ((/** @type {string} */ id) => id);

/**
 * @param {HudRect} rect
 * @param {number} u
 * @param {number} v
 */
function hit(rect, u, v) {
  return u >= rect.x && u <= rect.x + rect.w && v >= rect.y && v <= rect.y + rect.h;
}

/**
 * Emit 3D parts for a tipping Bakelite studio toggle switch.
 * `opts.pos` is a spring value in 0..1 (0 = off/left, 1 = on/right).
 * @param {HudEmitFn} emit
 * @param {HudRect} rect
 * @param {number} plateW
 * @param {number} plateH
 * @param {number} scale
 * @param {HudSwitchEmitOpts} opts
 */
function emit3d(emit, rect, plateW, plateH, scale, opts) {
  const pos = opts.pos ?? (opts.on ? 1 : 0);
  const cx = (rect.x + rect.w - 34 - plateW * 0.5) * scale;
  const cy = (plateH * 0.5 - (rect.y + rect.h * 0.5)) * scale;
  const wellW = 48 * scale;
  const wellH = 26 * scale;

  // Cast shadow beneath Bakelite bezel + brass bezel & dark recessed well
  emit('box', 'dark', SHADOW_COL, { x: cx + 2.4 * scale, y: cy - 2.6 * scale, z: 0.03, size: [wellW + 4 * scale, wellH + 4 * scale, 1 * scale] }, 0);
  emit('box', 'brass', BRASS, { x: cx, y: cy, z: 0.05, size: [wellW + 3.5 * scale, wellH + 3.5 * scale, 2 * scale] }, 0);
  emit('box', 'dark', BAKELITE, { x: cx, y: cy, z: 0.08, size: [wellW, wellH, 4 * scale] }, 0);

  // Gleaming brass hex nut collar
  emit('nut', 'brass', BRASS, { x: cx, y: cy, z: 0.14, size: [10 * scale, 10 * scale, 6 * scale] }, 0);

  // Tipping dark Bakelite toggle bat with moving shadow + cobalt tip
  const angle = (pos - 0.5) * 0.88;
  const armLen = 18 * scale;
  const leverX = cx + Math.sin(angle) * armLen * 0.45;
  emit('box', 'dark', SHADOW_COL, {
    x: leverX + 3 * scale, y: cy - 3 * scale, z: 0.11, size: [10 * scale, 9 * scale, 1 * scale],
  }, 0);
  emit('box', 'blackLacquer', BAKELITE_BAT, {
    x: leverX, y: cy, z: 0.18 + armLen * 0.45, tip: -angle, size: [8.5 * scale, 8.5 * scale, armLen],
  }, 0);
  emit('box', 'enamel', BLUE_TIP, {
    x: cx + Math.sin(angle) * armLen * 0.88, y: cy, z: 0.18 + armLen * 0.96, tip: -angle, size: [12 * scale, 12 * scale, 6.5 * scale],
  }, opts.hover ? 0.30 : 0.10);

  // Warm orange jewel lamp in brass bezel beside the switch
  const lampX = cx - wellW * 0.78;
  emit('nut', 'brass', BRASS, { x: lampX, y: cy, z: 0.08, size: [6.5 * scale, 6.5 * scale, 3 * scale] }, 0);
  emit('led', pos > 0.5 ? 'lamp' : 'dark', pos > 0.5 ? ORANGE_LAMP : LAMP_OFF, {
    x: lampX, y: cy, z: 0.14, size: [5 * scale, 5 * scale, 5 * scale],
  }, pos > 0.5 ? 1.1 : 0);
}

/**
 * Paint the screen-printed switch name and ON/OFF readout in 1:1 logical pixels.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HudRect} rect
 * @param {HudPalette} pal
 * @param {HudSwitchLabelOpts} opts
 */
function paintLabel(ctx, rect, pal, opts) {
  const L = root.S88HudLabel;
  const x = rect.x;
  const y = rect.y;
  const w = rect.w;
  const h = rect.h;
  const pad = 8;
  const darkSurface = Boolean(opts.dark);
  const ink = darkSurface ? pal.ink : pal.plateInk;
  const muted = darkSurface ? pal.muted : pal.plateMuted;
  const blue = darkSurface ? pal.blue : pal.plateBlue;
  const orange = darkSurface ? pal.orange : pal.plateOrange;

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 13px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? blue : ink;
  L.fitText(ctx, opts.name || '', x + pad, y + h * 0.5, Math.max(24, w - 116));

  ctx.textAlign = 'right';
  ctx.font = `700 11px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.on ? orange : muted;
  ctx.fillText(msg(opts.on ? 'hud-switch-on' : 'hud-switch-off'), x + w - 82, y + h * 0.5);
}

root.S88HudSwitch = { hit, emit3d, paintLabel };
})(typeof window !== 'undefined' ? window : globalThis);
