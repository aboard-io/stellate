// Sharp typography on 3D surfaces, rasterised at the size it is seen.
// Uses the app's own typeface with tabular figures and high-contrast support.
// Re-draws only when text changes or projected scale shifts by more than 1.5x.
// Defines window.S88HudLabel.
(function (root) {
'use strict';

const FONT_FAMILY = '"Avenir Next", Avenir, "Segoe UI Variable", "Segoe UI", system-ui, sans-serif';
const MAX_TEX = 1024;
const BUCKETS = [128, 256, 384, 512, 768, 1024];

/** Pick a crisp power-friendly pixel size that covers `want` without excess. */
function bucket(want) {
  const clamped = Math.max(64, Math.min(MAX_TEX, Math.ceil(want)));
  for (const b of BUCKETS) if (b >= clamped) return b;
  return MAX_TEX;
}

/** Measure text width roughly in Node when no 2D canvas is present. */
function measure(text, sizePx = 14, weight = 600) {
  const s = String(text || '');
  const factor = weight >= 700 ? 0.61 : 0.56;
  return { width: Math.ceil(s.length * sizePx * factor), height: Math.ceil(sizePx * 1.3) };
}

/** Resolve palette for normal studio hardware vs high-contrast mode. */
function palette(highContrast = false) {
  if (highContrast) {
    return {
      ink: '#ffffff',
      muted: '#e6e8ec',
      darkInk: '#000000',
      blue: '#6cb0ff',
      orange: '#ff9d3b',
      rule: 'rgba(255,255,255,0.55)',
      plateBg: '#101216',
    };
  }
  return {
    ink: '#f1ece2',
    muted: '#b9b2a4',
    darkInk: '#1b1d20',
    blue: '#5a94eb',
    orange: '#f28b30',
    rule: 'rgba(241,236,226,0.18)',
    plateBg: '#272a2e',
  };
}

/** Create a texture cache bound to a WebGL2 room (`room.picture`). */
function cache(room) {
  const entries = new Map();
  let frame = 0;

  function drop(key) {
    const e = entries.get(key);
    if (!e) return;
    e.pic?.drop();
    entries.delete(key);
  }

  /**
   * Return `{ tex, w, h }` for a named 3D label surface.
   * `paint(ctx, w, h, pal)` draws onto a high-DPI 2D canvas.
   */
  function draw(key, contentSig, seenW, seenH, paint, highContrast = false) {
    const dpr = (typeof root.devicePixelRatio === 'number' ? root.devicePixelRatio : 1);
    const wantW = bucket(seenW * dpr);
    const wantH = bucket(seenH * dpr);
    const e = entries.get(key);
    const scaleChanged = e && (
      wantW > e.w * 1.5 || wantW < e.w / 1.8 ||
      wantH > e.h * 1.5 || wantH < e.h / 1.8
    );
    if (e && e.sig === contentSig && e.hc === highContrast && !scaleChanged && e.pic?.tex) {
      e.seen = frame;
      return e.pic;
    }
    if (typeof document === 'undefined') return null;
    const canvas = e?.canvas || document.createElement('canvas');
    if (canvas.width !== wantW || canvas.height !== wantH) {
      canvas.width = wantW;
      canvas.height = wantH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, wantW, wantH);
    const pal = palette(highContrast);
    paint(ctx, wantW, wantH, pal);

    let pic = e?.pic;
    if (!pic || !pic.tex) {
      pic = room?.picture ? room.picture(canvas) : null;
    } else {
      pic.again(canvas);
    }
    const next = { canvas, pic, sig: contentSig, hc: highContrast, w: wantW, h: wantH, seen: frame };
    entries.set(key, next);
    return pic;
  }

  /** Draw a single crisp line of text with tabular numbers and optional sub-label. */
  function badge(key, text, sub, seenW, seenH, opts = {}) {
    const sig = [text, sub || '', opts.align || 'center', opts.accent || '', opts.bg || '', opts.light ? 1 : 0].join('|');
    return draw(key, sig, seenW, seenH, (ctx, w, h, pal) => {
      if (opts.bg) {
        ctx.fillStyle = opts.bg;
        ctx.fillRect(0, 0, w, h);
      }
      const ink = opts.ink || (opts.light ? pal.darkInk : pal.ink);
      const pad = Math.round(w * 0.06);
      const hasSub = Boolean(sub);
      const mainSize = Math.round(h * (hasSub ? 0.36 : 0.48));
      const subSize = Math.round(h * 0.27);
      ctx.textBaseline = 'middle';
      ctx.textAlign = opts.align || 'center';
      const x = opts.align === 'left' ? pad : opts.align === 'right' ? w - pad : w / 2;

      ctx.fillStyle = ink;
      ctx.font = `600 ${mainSize}px ${FONT_FAMILY}`;
      fitText(ctx, String(text || ''), x, hasSub ? h * 0.36 : h * 0.52, w - pad * 2);

      if (hasSub) {
        ctx.fillStyle = opts.accent === 'orange' ? pal.orange : opts.accent === 'blue' ? pal.blue : pal.muted;
        ctx.font = `700 ${subSize}px ${FONT_FAMILY}`;
        fitText(ctx, String(sub), x, h * 0.72, w - pad * 2);
      }
    }, opts.highContrast);
  }

  function sweep() {
    ++frame;
    if (frame % 180 !== 0) return;
    for (const [k, e] of entries) {
      if (frame - e.seen > 360) drop(k);
    }
  }

  function clear() {
    for (const k of [...entries.keys()]) drop(k);
  }

  return { draw, badge, sweep, clear, drop, size: () => entries.size };
}

/** Render text clipped cleanly without horizontal squashing below 0.85x. */
function fitText(ctx, text, x, y, maxW) {
  let out = text;
  if (ctx.measureText(out).width > maxW && out.length > 3) {
    while (out.length > 2 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
    out += '…';
  }
  ctx.fillText(out, x, y);
}

root.S88HudLabel = { FONT_FAMILY, bucket, measure, palette, cache, fitText };
})(typeof window !== 'undefined' ? window : globalThis);
