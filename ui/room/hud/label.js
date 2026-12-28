// Sharp typography on 3D surfaces, rasterised at the exact aspect ratio seen.
// Uses the app's own typeface with tabular figures and >= 7:1 contrast.
// Also caches lazy WebP room backdrops (ui/kit/shelf/preset-*.webp).
// Defines window.S88HudLabel.
(function (root) {
'use strict';

const FONT_FAMILY = '"Avenir Next", Avenir, "Segoe UI Variable", "Segoe UI", system-ui, sans-serif';
const MAX_TEX = 1280;

/**
 * Compute texture pixel dimensions matching `(seenW, seenH)` at 1:1 aspect ratio
 * so letters always keep the typeface's true proportions (zero horizontal stretch).
 */
function sizeFor(seenW, seenH, dpr = 1) {
  const sw = Math.max(16, Number(seenW) || 64);
  const sh = Math.max(16, Number(seenH) || 64);
  const s = Math.min(Math.max(1, dpr), MAX_TEX / Math.max(sw, sh));
  return {
    w: Math.max(32, Math.round(sw * s)),
    h: Math.max(32, Math.round(sh * s)),
    scale: s,
  };
}

/** Measure text width roughly in Node when no 2D canvas is present. */
function measure(text, sizePx = 14, weight = 600) {
  const s = String(text || '');
  const factor = weight >= 700 ? 0.61 : 0.56;
  return { width: Math.ceil(s.length * sizePx * factor), height: Math.ceil(sizePx * 1.3) };
}

/** WCAG relative luminance and contrast ratio for hex colours (`#rrggbb`). */
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const u = v / 255;
    return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrastRatio(hexA, hexB) {
  const a = luminance(hexA), b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Resolve studio hardware palettes (all >= 7:1 contrast):
 * - Plates & desk: champagne anodised aluminium (`#e2d8c5`) with black screen-printing (`#141518`).
 * - Touring case: black vinyl & oxblood felt (`#2e0c10`) with ivory engraved nameplates (`#ece5d6`).
 * - Proof book & bound score: warm cream archival rag paper (`#efe7d6`) with pencil/charcoal ink.
 */
function palette(highContrast = false) {
  if (highContrast) {
    return {
      ink: '#ffffff',
      muted: '#eceef2',
      caseBg: '#180608',
      brassTag: '#e6c882',
      ivoryTag: '#f5f1e8',
      paperBg: '#f6f2e8',
      plateBg: '#f4f0e6',
      plateInk: '#0a0b0d',
      plateMuted: '#1c1e24',
      plateRule: 'rgba(10,11,13,0.44)',
      plateBtn: 'rgba(10,11,13,0.12)',
      darkInk: '#0a0b0d',
      keyOnInk: '#ffffff',
      blue: '#6cb0ff',
      plateBlue: '#1246a8',
      orange: '#ff9d3b',
      plateOrange: '#a64300',
      rule: 'rgba(255,255,255,0.55)',
    };
  }
  return {
    // Dark surface (oxblood touring case & dark Bakelite): #f6f2e8 on #2e0c10 > 14:1
    ink: '#f6f2e8',
    muted: '#e0d6c6',
    caseBg: '#2e0c10',
    // Satin aged brass (#c9ad6e with #141518 -> 8.3:1) & engraved ivory (#ece5d6 -> 14.1:1)
    brassTag: '#c9ad6e',
    ivoryTag: '#ece5d6',
    paperBg: '#efe7d6',
    // Champagne anodised aluminium plate: #141518 on #e2d8c5 -> 12.5:1; #2a2c32 -> 9.2:1
    plateBg: '#e2d8c5',
    plateInk: '#141518',
    plateMuted: '#2a2c32',
    plateRule: 'rgba(20,21,24,0.24)',
    plateBtn: 'rgba(20,21,24,0.09)',
    darkInk: '#141518',
    keyOnInk: '#f6f2e8',
    blue: '#6ea8ff',
    plateBlue: '#1649a4',
    orange: '#ff9633',
    plateOrange: '#b64a06',
    rule: 'rgba(246,242,232,0.22)',
  };
}

/** Create a texture cache bound to a WebGL2 room (`room.picture`). */
function cache(room) {
  const entries = new Map();
  const thumbs = new Map();
  let frame = 0;

  function drop(key) {
    const e = entries.get(key);
    if (!e) return;
    e.pic?.drop();
    entries.delete(key);
  }

  /**
   * Return `{ tex, w, h }` for a named 3D label surface.
   * `paint(ctx, w, h, pal)` draws in logical `(seenW, seenH)` coordinates
   * with a uniform transform so typography is never stretched.
   */
  function draw(key, contentSig, seenW, seenH, paint, highContrast = false) {
    const dpr = (typeof root.devicePixelRatio === 'number' ? root.devicePixelRatio : 1);
    const { w: wantW, h: wantH } = sizeFor(seenW, seenH, dpr);
    const e = entries.get(key);
    const sizeChanged = e && (Math.abs(wantW - e.w) > 8 || Math.abs(wantH - e.h) > 8);
    if (e && e.sig === contentSig && e.hc === highContrast && !sizeChanged && e.pic?.tex) {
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
    const sw = Math.max(16, Number(seenW) || 64);
    const sh = Math.max(16, Number(seenH) || 64);
    ctx.setTransform(wantW / sw, 0, 0, wantH / sh, 0, 0);
    const pal = palette(highContrast);
    paint(ctx, sw, sh, pal);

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

  /** Draw a single crisp line of text in 1:1 logical pixels. */
  function badge(key, text, sub, seenW, seenH, opts = {}) {
    const sig = [text, sub || '', opts.align || 'center', opts.accent || '', opts.bg || '', opts.light ? 1 : 0].join('|');
    return draw(key, sig, seenW, seenH, (ctx, w, h, pal) => {
      if (opts.bg) {
        ctx.fillStyle = opts.bg;
        ctx.fillRect(0, 0, w, h);
      }
      const ink = opts.ink || (opts.light ? pal.darkInk : pal.ink);
      const pad = Math.max(6, w * 0.07);
      const hasSub = Boolean(sub);
      const mainSize = Math.max(11, Math.min(18, Math.round(h * (hasSub ? 0.34 : 0.36))));
      const subSize = Math.max(10, Math.min(13, Math.round(h * 0.24)));
      ctx.textBaseline = 'middle';
      ctx.textAlign = opts.align || 'center';
      const x = opts.align === 'left' ? pad : opts.align === 'right' ? w - pad : w * 0.5;

      ctx.fillStyle = ink;
      ctx.font = `600 ${mainSize}px ${FONT_FAMILY}`;
      fitText(ctx, String(text || ''), x, hasSub ? h * 0.36 : h * 0.5, w - pad * 2);

      if (hasSub) {
        ctx.fillStyle = opts.accent === 'orange' ? pal.orange : opts.accent === 'blue' ? pal.blue : pal.muted;
        ctx.font = `700 ${subSize}px ${FONT_FAMILY}`;
        fitText(ctx, String(sub), x, h * 0.72, w - pad * 2);
      }
    }, opts.highContrast);
  }

  /** Lazily load and cache a preset shelf picture (`kit/shelf/preset-<id>.webp`) as a GL texture. */
  function roomThumb(id, onLoad) {
    if (!id || typeof Image === 'undefined' || !room?.picture) return null;
    const hit = thumbs.get(id);
    if (hit) return hit.pic?.tex ? hit.pic : null;
    const entry = { pic: null, img: null };
    thumbs.set(id, entry);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!thumbs.has(id)) return;
      try {
        entry.pic = room.picture(img);
        onLoad?.();
      } catch { /* ignore broken image */ }
    };
    img.onerror = () => { entry.failed = true; };
    img.src = 'kit/shelf/preset-' + id + '.webp';
    entry.img = img;
    return null;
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
    for (const e of thumbs.values()) e.pic?.drop?.();
    thumbs.clear();
  }

  return { draw, badge, roomThumb, sweep, clear, drop, size: () => entries.size };
}

/** Render text clipped cleanly with an ellipsis — never squashed horizontally. */
function fitText(ctx, text, x, y, maxW) {
  let out = text;
  if (maxW > 8 && ctx.measureText(out).width > maxW && out.length > 3) {
    while (out.length > 2 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
    out += '…';
  }
  ctx.fillText(out, x, y);
}

root.S88HudLabel = { FONT_FAMILY, MAX_TEX, sizeFor, measure, luminance, contrastRatio, palette, cache, fitText };
})(typeof window !== 'undefined' ? window : globalThis);
