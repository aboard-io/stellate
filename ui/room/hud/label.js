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
 * @param {number} seenW
 * @param {number} seenH
 * @param {number} [dpr]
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

/**
 * Measure text width roughly in Node when no 2D canvas is present.
 * @param {string} text
 * @param {number} [sizePx]
 * @param {number} [weight]
 */
function measure(text, sizePx = 14, weight = 600) {
  const s = String(text || '');
  const factor = weight >= 700 ? 0.61 : 0.56;
  return { width: Math.ceil(s.length * sizePx * factor), height: Math.ceil(sizePx * 1.3) };
}

/**
 * WCAG relative luminance and contrast ratio for hex colours (`#rrggbb`).
 * @param {string} hex
 */
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m || !m[1]) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const u = v / 255;
    return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * (ch[0] ?? 0) + 0.7152 * (ch[1] ?? 0) + 0.0722 * (ch[2] ?? 0);
}

/**
 * @param {string} hexA
 * @param {string} hexB
 */
function contrastRatio(hexA, hexB) {
  const a = luminance(hexA), b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Calibrated linear RGB studio materials for foreground 3D HUD geometry under
 * `drawHudBatch`'s warm studio key lamp (`sunCol = [1.85, 1.66, 1.38]`,
 * `glows = [0.36, 0.44, 0.24]`, `nl = 0.852`). Only the champagne Adjust plate
 * and consoles sit bright (~#e2d8c5); drawer felt, walnut, beech, and oxblood
 * keep Round 4's rich physical depth.
 * @type {HudMaterials}
 */
const HUD_MAT = {
  drawerFelt: [0.064, 0.082, 0.104],    // -> ~#5e676c warm slate-grey felt
  drawerBay: [0.046, 0.060, 0.076],     // -> ~#4e565c recessed felt bay
  drawerHover: [0.082, 0.102, 0.126],   // -> ~#6c757a subtle hover lift
  walnut: [0.068, 0.031, 0.015],        // -> ~#5f3922 deep oiled walnut
  walnutDark: [0.034, 0.015, 0.008],    // -> ~#402517 header rail (>= 12:1 with #f6f2e8)
  beech: [0.200, 0.122, 0.058],         // -> ~#aa8250 warm satin studio beech
  beechDark: [0.145, 0.085, 0.038],     // -> ~#916b40 recessed beech slat
  oxblood: [0.076, 0.010, 0.015],       // -> ~#671f23 deep oxblood touring-case felt
  oxbloodBay: [0.040, 0.005, 0.008],    // -> ~#481418 deep oxblood recess
  oxbloodHover: [0.096, 0.014, 0.020],  // -> ~#74262b hover recess
  oxbloodShade: [0.052, 0.007, 0.010],  // -> ~#54191d lining sag
  champagne: [0.64, 0.56, 0.43],        // warm champagne anodised aluminium plate
  // Calibrated 3D hardware key, cap, Bakelite, and enamel surfaces (>= 7:1 post-tone)
  keyUp: [0.46, 0.44, 0.39],            // -> ~#e5decd warm studio ivory (13.6:1 with #141518)
  keyHover: [0.54, 0.52, 0.46],         // -> ~#eee7d7 warm hover ivory (14.8:1)
  keyDown: [0.0018, 0.0020, 0.0028],    // matte obsidian charcoal ('paper', rough=1, coat=0 -> >= 8.5:1 even at peak glare!)
  capIvory: [0.48, 0.46, 0.41],         // -> ~#e8e0d0 sculpted ivory fader cap
  capHover: [0.56, 0.54, 0.48],         // -> ~#f0eadb active ivory fader cap
  capSkirt: [0.022, 0.023, 0.026],      // -> ~#333334 dark Bakelite skirt
  bakeliteWell: [0.010, 0.011, 0.014],  // -> ~#222325 deep Bakelite bezel
  bakeliteBat: [0.022, 0.023, 0.027],   // -> ~#333335 dark Bakelite toggle bat
  ringIvory: [0.46, 0.44, 0.39],        // -> ~#e5decd enamelled ivory tool head (13.6:1)
  ringIvoryOn: [0.54, 0.52, 0.46],      // -> ~#eee7d7 raised ivory tool head
  ringRed: [0.082, 0.009, 0.010],       // -> ~#701d1c deep red enamel removal head (>= 9:1)
  ringRedOn: [0.105, 0.012, 0.012],     // -> ~#7e2320 raised red enamel removal head (>= 7.5:1)
};

/** @type {Record<string, { mult: HudColor; sheen: number }>} */
const MAT_SCALE = {
  damperFelt: { mult: [0.89, 0.89, 0.88], sheen: 0.9 },
  walnut: { mult: [0.86, 0.85, 0.86], sheen: 0 },
  beech: { mult: [0.97, 0.96, 0.96], sheen: 0 },
  plain: { mult: [1, 1, 1], sheen: 0 },
};

/**
 * Compute the rendered sRGB hex (`#rrggbb`) of a linear HUD material colour
 * after `drawHudBatch`'s key lamp and `ui/tape-studio.js`'s `tone()` curve.
 * @param {HudColor | readonly number[]} linearRgb
 * @param {string} [matKind]
 */
function toneOf(linearRgb, matKind = 'plain') {
  const nl = 104 / Math.hypot(42, 48, 104);
  const sunCol = [1.85, 1.66, 1.38];
  const lie = [0.76 * 0.36, 0.79 * 0.36, 0.83 * 0.36];
  const m = MAT_SCALE[matKind] || /** @type {{ mult: HudColor; sheen: number }} */ (MAT_SCALE.plain);
  const out = [0, 1, 2].map(i => {
    const c0 = linearRgb[i] ?? 0;
    const sunI = sunCol[i] ?? 0;
    const lieI = lie[i] ?? 0;
    const multI = m.mult[i] ?? 1;
    const irr = nl * sunI + lieI;
    const lin = Math.max(0, c0 * multI * irr + (c0 + 0.06) * m.sheen * 0.05 * lieI);
    const a = Math.pow(Math.min(lin * (1 + lin * 0.18) / (1 + lin) * 1.32, 1), 0.4545);
    const t = a + (a * a * (3 - 2 * a) - a) * 0.55;
    return Math.round(Math.max(0, Math.min(1, t)) * 255).toString(16).padStart(2, '0');
  });
  return '#' + out.join('');
}

/** @type {Record<string, { rough: number; coat: number; coatRough: number; sheen: number; mult: HudColor }>} */
const MAT_SHADE = {
  paper: { rough: 1.0, coat: 0.0, coatRough: 0.5, sheen: 0.0, mult: [1, 1, 1] },
  dark: { rough: 0.42, coat: 0.8, coatRough: 0.20, sheen: 0.0, mult: [1, 1, 1] },
  ivorySubstitute: { rough: 0.42, coat: 0.7, coatRough: 0.09, sheen: 0.0, mult: [1, 1, 1] },
  enamel: { rough: 0.5, coat: 1.0, coatRough: 0.035, sheen: 0.0, mult: [1, 1, 1] },
  damperFelt: { rough: 1.0, coat: 0.0, coatRough: 0.5, sheen: 0.9, mult: [0.89, 0.89, 0.88] },
  walnut: { rough: 0.46, coat: 0.5, coatRough: 0.24, sheen: 0.0, mult: [0.86, 0.85, 0.86] },
  beech: { rough: 0.52, coat: 0.25, coatRough: 0.32, sheen: 0.0, mult: [0.97, 0.96, 0.96] },
  plain: { rough: 0.6, coat: 0.0, coatRough: 0.5, sheen: 0.0, mult: [1, 1, 1] },
};

/**
 * Representative studio light conditions (dim, normal, bright walls, phone lamp glare, grazing).
 * @type {readonly HudLightEnv[]}
 */
const LIGHT_ENVS = [
  { id: 'dim', nl: 0.72, nh: 0.84, nv: 0.92, sun: [1.35, 1.20, 0.98], lie: [0.18, 0.19, 0.20], seen: 0.22, fill: 0.0 },
  { id: 'studio', nl: 0.85, nh: 0.92, nv: 0.96, sun: [1.85, 1.66, 1.38], lie: [0.27, 0.28, 0.30], seen: 0.45, fill: 0.25 },
  { id: 'bright', nl: 0.94, nh: 0.95, nv: 0.98, sun: [2.05, 1.85, 1.56], lie: [0.42, 0.43, 0.45], seen: 0.95, fill: 0.40 },
  { id: 'phone-glare', nl: 0.98, nh: 0.995, nv: 0.99, sun: [1.85, 1.66, 1.38], lie: [0.32, 0.34, 0.36], seen: 1.45, fill: 0.50 },
  { id: 'grazing', nl: 0.78, nh: 0.90, nv: 0.62, sun: [1.85, 1.66, 1.38], lie: [0.28, 0.29, 0.31], seen: 0.85, fill: 0.20 },
];

/**
 * Compute the rendered sRGB hex (`#rrggbb`) of a 3D HUD surface using the full
 * `shine()` + `tone()` model from `ui/tape-materials.js` (diffuse + ambient +
 * Fresnel environment reflection + GGX specular lobe + clearcoat reflection &
 * specular + fill lamp), not diffuse `toneOf()` alone.
 * @param {HudColor | readonly number[]} linearRgb
 * @param {string} [matKind]
 * @param {HudLightEnv} [env]
 */
function litColourOf(linearRgb, matKind = 'plain', env = LIGHT_ENVS[1]) {
  const e = env || /** @type {HudLightEnv} */ (LIGHT_ENVS[1]);
  const m = MAT_SHADE[matKind] || /** @type {{ rough: number; coat: number; coatRough: number; sheen: number; mult: HudColor }} */ (MAT_SHADE.plain);
  const nl = Math.max(0, e.nl ?? 0.85);
  const nh = Math.max(0, Math.min(1, e.nh ?? 0.92));
  const nv = Math.max(0.05, Math.min(1, e.nv ?? 0.96));
  const out_ = 1 - nv;
  const rim = out_ * out_ * out_ * out_ * out_;
  const f0 = 0.045;
  const f = f0 + (Math.max(1 - m.rough, f0) - f0) * rim;
  /** @param {number} r */
  const ggx = r => {
    const a = Math.max(r * r, 0.0016);
    const sin2 = Math.max(0, 1 - nh * nh);
    const d = (sin2 / (a * a)) + nh * nh;
    return Math.min(1 / (Math.PI * a * a * d * d), 60);
  };
  const specLobe = ggx(m.rough);
  const coatLobe = m.coat > 0 ? ggx(m.coatRough) : 0;
  const coatK = m.coat > 0 ? (0.04 + 0.96 * rim) * m.coat : 0;
  const seen = e.seen ?? 0.45;
  const fill = e.fill ?? 0.25;
  const fillCol = [1.45, 1.22, 0.90];

  const out = [0, 1, 2].map(i => {
    const base = (linearRgb[i] ?? 0) * (m.mult[i] ?? 1);
    const key = e.sun[i] ?? 0;
    const lie = e.lie[i] ?? 0;
    let c = base * (nl * key + lie);
    c += f * (seen * 0.8);
    c += f * specLobe * nl * key * 0.30;
    if (m.coat > 0) {
      c = c * (1 - coatK) + coatK * seen * 1.15 + m.coat * 0.05 * coatLobe * nl * key * 0.30;
    }
    if (m.sheen > 0) {
      c += (base + 0.06) * m.sheen * (out_ * out_ * (lie + key * 0.30) + 0.05 * lie);
    }
    if (fill > 0) {
      c += (base * nl + f * 0.25) * (fillCol[i] ?? 0) * 0.65 * fill;
    }
    const lin = Math.max(0, c);
    const a = Math.pow(Math.min(lin * (1 + lin * 0.18) / (1 + lin) * 1.32, 1), 0.4545);
    const t = a + (a * a * (3 - 2 * a) - a) * 0.55;
    return Math.round(Math.max(0, Math.min(1, t)) * 255).toString(16).padStart(2, '0');
  });
  return '#' + out.join('');
}

/**
 * Compute the rendered sRGB hex (`#rrggbb`) of a 2D canvas (`printAlpha`,
 * `SRGB8_ALPHA8`) hex colour after `ui/tape-studio.js`'s `tone()` curve.
 * @param {string} hex
 * @param {number} [lit]
 */
function toneHex(hex, lit = 1.0) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m || !m[1]) return '#000000';
  const n = parseInt(m[1], 16);
  /** @param {number} u */
  const s2l = u => (u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4));
  const out = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const lin = Math.max(0, s2l(v / 255) * lit);
    const a = Math.pow(Math.min(lin * (1 + lin * 0.18) / (1 + lin) * 1.32, 1), 0.4545);
    const t = a + (a * a * (3 - 2 * a) - a) * 0.55;
    return Math.round(Math.max(0, Math.min(1, t)) * 255).toString(16).padStart(2, '0');
  });
  return '#' + out.join('');
}

const KEEP_CAPS = new Set(['TV', 'EQ', 'FM', 'HP', 'LP', 'LFO', 'MIDI', 'BPM', 'ON', 'OFF']);

/**
 * Consistent sentence case: first word capitalised only (e.g. "Prepared piano", "Electric clavichord").
 * @param {string} text
 */
function sentenceCase(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const words = raw.split(/\s+/);
  return words.map((w, i) => {
    if (KEEP_CAPS.has(w)) return w;
    if (i === 0) return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    return w.toLowerCase();
  }).join(' ');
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
      plateOrange: '#732c00',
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
    plateOrange: '#883600',
    rule: 'rgba(246,242,232,0.22)',
  };
}

function isPhone() {
  try {
    if (typeof root.matchMedia === 'function' && root.matchMedia('(pointer: coarse)').matches) return true;
  } catch { /* ignore */ }
  const nav = root.navigator;
  return Boolean(nav && 'deviceMemory' in nav && typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4);
}

/**
 * Create a texture cache bound to a WebGL2 room (`room.picture`).
 * @param {TapeRoomInstance | null | undefined} room
 * @param {{ phone?: boolean; ttl?: number }} [opts]
 * @returns {HudLabelCache}
 */
function cache(room, opts) {
  /** @type {Map<string, { canvas: HTMLCanvasElement; pic: HudPicture | null; sig: string; hc: boolean; w: number; h: number; seen: number }>} */
  const entries = new Map();
  /** @type {Map<string, { pic: HudPicture | null; img: HTMLImageElement | null; failed?: boolean }>} */
  const thumbs = new Map();
  const phone = opts?.phone ?? isPhone();
  const ttl = opts?.ttl ?? (phone ? 90 : 360);
  const sweepEvery = Math.min(90, Math.max(1, Math.floor(ttl / 2)));
  let frame = 0;

  /** @param {string} key */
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
   * @param {string} key
   * @param {string} contentSig
   * @param {number} seenW
   * @param {number} seenH
   * @param {(ctx: CanvasRenderingContext2D, w: number, h: number, pal: HudPalette) => void} paint
   * @param {boolean} [highContrast]
   * @returns {HudPicture | null}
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

    let pic = e?.pic ?? null;
    if (!pic || !pic.tex) {
      pic = room?.picture ? room.picture(canvas) : null;
    } else {
      pic.again(canvas);
    }
    const next = { canvas, pic, sig: contentSig, hc: highContrast, w: wantW, h: wantH, seen: frame };
    entries.set(key, next);
    return pic;
  }

  /**
   * Draw a single crisp line of text in 1:1 logical pixels.
   * @param {string} key
   * @param {string} text
   * @param {string} sub
   * @param {number} seenW
   * @param {number} seenH
   * @param {HudBadgeOpts} [opts]
   */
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

  /**
   * Lazily load and cache any shelf picture (`kit/shelf/...webp`) as a GL texture.
   * @param {string} srcPath
   * @param {() => void} [onLoad]
   */
  function shelfThumb(srcPath, onLoad) {
    if (!srcPath || typeof Image === 'undefined' || !room?.picture) return null;
    const hit = thumbs.get(srcPath);
    if (hit) return hit.pic?.tex ? hit.pic : null;
    /** @type {{ pic: HudPicture | null; img: HTMLImageElement | null; failed?: boolean }} */
    const entry = { pic: null, img: null };
    thumbs.set(srcPath, entry);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!thumbs.has(srcPath)) return;
      try {
        entry.pic = room.picture(img);
        onLoad?.();
      } catch { /* ignore broken image */ }
    };
    img.onerror = () => { entry.failed = true; };
    img.src = srcPath;
    entry.img = img;
    return null;
  }

  /**
   * Lazily load a synth shelf picture, trim uniform dark/backdrop margins from its edges,
   * and fit it cleanly to `targetAspect` (case proportions, no stretching) as a GL texture.
   * @param {string} srcPath
   * @param {number} targetAspect
   * @param {() => void} [onLoad]
   */
  function shelfThumbCropped(srcPath, targetAspect, onLoad) {
    if (!srcPath || typeof Image === 'undefined' || !room?.picture) return null;
    const asp = Math.max(0.4, Math.min(4.0, Number(targetAspect) || 1.6));
    const key = 'crop:' + srcPath + '@' + Math.round(asp * 100);
    const hit = thumbs.get(key);
    if (hit) return hit.pic?.tex ? hit.pic : null;
    /** @type {{ pic: HudPicture | null; img: HTMLImageElement | null; failed?: boolean }} */
    const entry = { pic: null, img: null };
    thumbs.set(key, entry);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!thumbs.has(key)) return;
      try {
        const iw = img.naturalWidth || img.width || 0;
        const ih = img.naturalHeight || img.height || 0;
        if (iw > 8 && ih > 8 && typeof document !== 'undefined') {
          const srcC = document.createElement('canvas');
          srcC.width = iw; srcC.height = ih;
          const sctx = srcC.getContext?.('2d', { willReadFrequently: true });
          if (sctx && typeof sctx.drawImage === 'function') {
            sctx.drawImage(img, 0, 0, iw, ih);
            let box = { x: 0, y: 0, w: iw, h: ih };
            if (typeof sctx.getImageData === 'function') {
              const idata = sctx.getImageData(0, 0, iw, ih);
              if (idata?.data?.length === iw * ih * 4) box = cropBoundsFromRgba(idata.data, iw, ih);
            }
            const fitted = fitRectToAspect(box, asp);
            const outW = Math.min(512, Math.max(64, Math.round(fitted.w)));
            const outH = Math.max(32, Math.round(outW / asp));
            const dstC = document.createElement('canvas');
            dstC.width = outW; dstC.height = outH;
            const dctx = dstC.getContext?.('2d');
            if (dctx && typeof dctx.drawImage === 'function') {
              dctx.drawImage(srcC, fitted.x, fitted.y, fitted.w, fitted.h, 0, 0, outW, outH);
              entry.pic = room.picture(dstC);
              onLoad?.();
              return;
            }
          }
        }
        entry.pic = room.picture(img);
        onLoad?.();
      } catch { /* ignore broken image */ }
    };
    img.onerror = () => { entry.failed = true; };
    img.src = srcPath;
    entry.img = img;
    return null;
  }

  /**
   * Lazily load and cache a preset shelf picture (`kit/shelf/preset-<id>.webp`) as a GL texture.
   * @param {string} id
   * @param {() => void} [onLoad]
   */
  function roomThumb(id, onLoad) {
    return id ? shelfThumb('kit/shelf/preset-' + id + '.webp', onLoad) : null;
  }

  function sweep() {
    ++frame;
    if (frame % sweepEvery !== 0) return;
    for (const [k, e] of entries) {
      if (frame - e.seen > ttl) drop(k);
    }
  }

  function clear() {
    for (const k of [...entries.keys()]) drop(k);
    for (const e of thumbs.values()) e.pic?.drop?.();
    thumbs.clear();
  }

  const onVisibility = () => { if (typeof document !== 'undefined' && document.hidden) clear(); };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', onVisibility);
  const end = () => {
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', onVisibility);
    clear();
  };

  return { draw, badge, shelfThumb, shelfThumbCropped, roomThumb, sweep, clear, end, drop, ttl, size: () => entries.size };
}

/**
 * Detect uniform backdrop/dark margins around an RGBA image and return the tight content rect `{ x, y, w, h }`.
 * @param {Uint8ClampedArray | null | undefined} data
 * @param {number} w
 * @param {number} h
 */
function cropBoundsFromRgba(data, w, h) {
  if (!data || w < 8 || h < 8) return { x: 0, y: 0, w, h };
  const corners = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4];
  let br = 0, bg = 0, bb = 0;
  for (const o of corners) { br += data[o] ?? 0; bg += data[o + 1] ?? 0; bb += data[o + 2] ?? 0; }
  br /= 4; bg /= 4; bb /= 4;
  /** @param {number} o */
  const isBg = o => (data[o + 3] ?? 0) < 20 || (Math.abs((data[o] ?? 0) - br) + Math.abs((data[o + 1] ?? 0) - bg) + Math.abs((data[o + 2] ?? 0) - bb) <= 30);
  /** @param {number} y */
  const rowBg = y => {
    let hit = 0;
    const base = y * w * 4;
    for (let x = 0; x < w; ++x) if (isBg(base + x * 4)) hit++;
    return hit / w >= 0.94;
  };
  /**
   * @param {number} x
   * @param {number} y0
   * @param {number} y1
   */
  const colBg = (x, y0, y1) => {
    let hit = 0;
    const n = Math.max(1, y1 - y0);
    for (let y = y0; y < y1; ++y) if (isBg((y * w + x) * 4)) hit++;
    return hit / n >= 0.94;
  };
  let top = 0, bot = h - 1, left = 0, right = w - 1;
  while (top < h * 0.42 && rowBg(top)) top++;
  while (bot > h * 0.58 && rowBg(bot)) bot--;
  while (left < w * 0.42 && colBg(left, top, bot + 1)) left++;
  while (right > w * 0.58 && colBg(right, top, bot + 1)) right--;
  const cw = right - left + 1, ch = bot - top + 1;
  if (cw < w * 0.35 || ch < h * 0.35) return { x: 0, y: 0, w, h };
  return { x: left, y: top, w: cw, h: ch };
}

/**
 * Center-crop rect `{ x, y, w, h }` to match `targetAspect` without stretching.
 * @param {HudRect} rect
 * @param {number} targetAspect
 */
function fitRectToAspect(rect, targetAspect) {
  const cur = rect.w / Math.max(1, rect.h);
  if (Math.abs(cur - targetAspect) / targetAspect < 0.04) return rect;
  if (cur > targetAspect) {
    const nw = rect.h * targetAspect;
    return { x: rect.x + (rect.w - nw) * 0.5, y: rect.y, w: nw, h: rect.h };
  }
  const nh = rect.w / targetAspect;
  return { x: rect.x, y: rect.y + (rect.h - nh) * 0.5, w: rect.w, h: nh };
}

/**
 * Render text clipped cleanly with an ellipsis — never squashed horizontally.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {number} maxW
 */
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

root.S88HudLabel = { FONT_FAMILY, MAX_TEX, HUD_MAT, LIGHT_ENVS, isPhone, sizeFor, measure, luminance, contrastRatio, toneOf, toneHex, litColourOf, sentenceCase, palette, cache, fitText, cropBoundsFromRgba, fitRectToAspect };
})(typeof window !== 'undefined' ? window : globalThis);
