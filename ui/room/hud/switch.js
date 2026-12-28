// 3D tipping toggle switch: brass collar, dark bakelite lever with blue
// touch tip, warm orange indicator lamp when active.
// Defines window.S88HudSwitch.
(function (root) {
'use strict';

const BLUE_TIP = [0.11, 0.30, 0.68];
const ORANGE_LAMP = [1.0, 0.50, 0.14];
const BAKELITE = [0.032, 0.030, 0.032];
const BRASS = [0.80, 0.565, 0.235];
const LAMP_OFF = [0.12, 0.11, 0.10];

function hit(rect, u, v) {
  return u >= rect.x && u <= rect.x + rect.w && v >= rect.y && v <= rect.y + rect.h;
}

/**
 * Emit 3D parts for a tipping switch.
 * `opts.pos` is a spring value in 0..1 (0 = off, 1 = on).
 */
function emit3d(emit, rect, plateW, plateH, scale, opts) {
  const pos = opts.pos ?? (opts.on ? 1 : 0);
  const cx = (rect.x + rect.w - 22 - plateW * 0.5) * scale;
  const cy = (plateH * 0.5 - (rect.y + rect.h * 0.5)) * scale;
  const wellW = 1.25;
  const wellH = 0.68;

  // Recessed dark bezel & brass mounting collar
  emit('box', 'dark', BAKELITE, { x: cx, y: cy, z: 0.06, size: [wellW, wellH, 0.14] }, 0);
  emit('nut', 'brass', BRASS, { x: cx, y: cy, z: 0.14, size: [0.34, 0.34, 0.22] }, 0);

  // Tipping bakelite toggle lever (tips left when off, right when on)
  const angle = (pos - 0.5) * 0.78;
  const leverX = cx + Math.sin(angle) * 0.28;
  emit('box', 'dark', BAKELITE, {
    x: leverX, y: cy, z: 0.34, tip: -angle, size: [0.30, 0.30, 0.58],
  }, 0);
  emit('box', 'enamel', BLUE_TIP, {
    x: leverX + Math.sin(angle) * 0.16, y: cy, z: 0.60, tip: -angle, size: [0.24, 0.24, 0.12],
  }, opts.hover ? 0.25 : 0.05);

  // Indicator lamp beside the toggle (orange when on)
  const lampX = cx - wellW * 0.72;
  emit('led', pos > 0.5 ? 'lamp' : 'dark', pos > 0.5 ? ORANGE_LAMP : LAMP_OFF, {
    x: lampX, y: cy, z: 0.12, size: [0.16, 0.16, 0.14],
  }, pos > 0.5 ? 0.95 : 0);
}

/** Paint the crisp 2D name & state text onto the plate canvas. */
function paintLabel(ctx, rect, sx, sy, pal, opts) {
  const L = root.S88HudLabel;
  const x = rect.x * sx;
  const y = rect.y * sy;
  const w = rect.w * sx;
  const h = rect.h * sy;
  const pad = Math.max(4, 6 * sx);
  const namePx = Math.max(10, Math.round(h * 0.30));

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 ${namePx}px ${L.FONT_FAMILY}`;
  ctx.fillStyle = opts.focused ? pal.blue : pal.ink;
  L.fitText(ctx, opts.name || '', x + pad, y + h * 0.5, Math.max(16, w - 58 * sx));
}

root.S88HudSwitch = { hit, emit3d, paintLabel };
})(typeof window !== 'undefined' ? window : globalThis);
