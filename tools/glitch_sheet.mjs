// Contact sheet generator for all 16 glitch effects and 10 wipes at five
// moments over two moving procedural test pictures (a face on a graded ground
// and a city at night with lights). Writes .ppm (P6) or .png (pure zlib).
// Usage: node tools/glitch_sheet.mjs OUT.ppm|OUT.png [--presets]
// --presets: the middle of every wipe with each of its presets instead.
// MIT
import fs from 'node:fs';
import zlib from 'node:zlib';
import { effects, wipes } from '../ui/lib/glitch/index.mjs';

const TILE_W = 192;
const TILE_H = 108;
const LABEL_W = 148;
const GAP = 4;
const COLS = 5;

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/** Smoothly blend RGB over pixel index p in RGBA buffer. */
function blendPx(data, p, r, g, b, a) {
  const ia = 1 - a;
  data[p] = clamp(Math.round(data[p] * ia + r * a), 0, 255);
  data[p + 1] = clamp(Math.round(data[p + 1] * ia + g * a), 0, 255);
  data[p + 2] = clamp(Math.round(data[p + 2] * ia + b * a), 0, 255);
  data[p + 3] = 255;
}

/** Picture A: moving face-like portrait with hair and eyes on a graded ground. */
export function drawPortrait(w, h, step) {
  const data = new Uint8ClampedArray(w * h * 4);
  const t = step * 0.14;
  const cx = w * 0.5 + Math.sin(t) * w * 0.12;
  const cy = h * 0.48 + Math.cos(t * 0.7) * h * 0.04;
  const rx = w * 0.17;
  const ry = h * 0.31;

  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1);
      const p = (y * w + x) * 4;
      // Rich warm-to-cool graded studio ground with subtle light falloff.
      const dxG = nx - 0.35;
      const dyG = ny - 0.3;
      const glow = Math.max(0, 1 - Math.hypot(dxG, dyG) * 1.15);
      let r = 28 + nx * 56 + glow * 135;
      let g = 46 + (1 - ny) * 62 + glow * 72;
      let b = 78 + (1 - nx) * 90 + ny * 32;

      // Subtle diagonal studio backdrop stripes for frequency texture.
      const stripe = Math.sin((x + y * 0.5 + step * 2.5) * 0.07) * 6;
      r += stripe;
      g += stripe * 0.8;
      b += stripe * 1.1;

      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;

      // Shoulders and collar.
      const sdx = (x - cx) / (rx * 2.15);
      const sdy = (y - (cy + ry * 1.18)) / (ry * 0.75);
      if (sdx * sdx + sdy * sdy < 1) {
        r = 38 + Math.max(0, -sdx) * 32;
        g = 86 + Math.max(0, -sdy) * 26;
        b = 112 + Math.max(0, -sdx) * 38;
        if (Math.abs(x - cx) < rx * 0.35 && y < cy + ry * 1.25) {
          r = 198;
          g = 148;
          b = 120;
        }
      }

      // Back hair silhouette.
      const hdx = (x - cx) / (rx * 1.28);
      const hdy = (y - (cy - ry * 0.08)) / (ry * 1.24);
      const wave = Math.sin(y * 0.14 + t * 1.2) * 0.04;
      if (hdx * hdx + hdy * hdy < 1 + wave) {
        const strand = Math.sin((x - cx) * 0.45 + y * 0.08) * 14;
        r = 46 + strand * 0.6;
        g = 30 + strand * 0.4;
        b = 26 + strand * 0.3;
      }

      // Face oval with 3D directional lighting.
      const faceR2 = dx * dx + dy * dy;
      if (faceR2 < 1) {
        const nz = Math.sqrt(Math.max(0, 1 - faceR2));
        const light = clamp(0.42 + nz * 0.46 - dx * 0.24 - dy * 0.15, 0.2, 1.1);
        r = 232 * light;
        g = 178 * light;
        b = 146 * light;
        // Cheek warmth.
        const cheek = Math.exp(-((Math.abs(dx) - 0.48) ** 2 * 10 + (dy - 0.12) ** 2 * 12));
        r += cheek * 22;
        g -= cheek * 6;
        b -= cheek * 8;
        // Nose bridge shadow.
        const nose = Math.exp(-(dx * dx * 45 + (dy - 0.04) ** 2 * 14));
        r += nose * 18;
        g += nose * 14;
        b += nose * 12;
        // Mouth.
        const mx = dx / 0.34;
        const my = (dy - 0.42 - 0.04 * mx * mx) / 0.09;
        if (mx * mx + my * my < 1) {
          r = 174;
          g = 76;
          b = 82;
        }
        // Eyes (left & right) with sclera, iris, pupil, and bright catchlight.
        for (const side of [-1, 1]) {
          const ex = (dx - side * 0.36) / 0.22;
          const ey = (dy + 0.14) / 0.11;
          if (ex * ex + ey * ey < 1) {
            r = 246;
            g = 244;
            b = 240;
            const ix = (dx - side * 0.36 + Math.sin(t) * 0.03) / 0.1;
            const iy = (dy + 0.14) / 0.09;
            const ir2 = ix * ix + iy * iy;
            if (ir2 < 1) {
              r = 46;
              g = 96;
              b = 124;
              if (ir2 < 0.32) {
                r = 16;
                g = 18;
                b = 22;
              }
              const glint = (ix + 0.35) ** 2 + (iy + 0.35) ** 2;
              if (glint < 0.16) {
                r = 255;
                g = 255;
                b = 255;
              }
            }
          }
          // Eyebrows.
          const bx = (dx - side * 0.36) / 0.26;
          const by = (dy + 0.31 + 0.03 * bx * bx) / 0.045;
          if (bx * bx + by * by < 1) {
            r = 44;
            g = 28;
            b = 24;
          }
        }
      }

      // Front bangs sweeping across top of forehead.
      const fdx = (x - (cx - rx * 0.12)) / (rx * 1.12);
      const fdy = (y - (cy - ry * 0.72)) / (ry * 0.44);
      if (fdx * fdx + fdy * fdy < 1 && y < cy - ry * 0.32 + Math.sin(x * 0.09) * 4) {
        const hi = Math.exp(-((dx + 0.2) ** 2 * 5 + (dy + 0.7) ** 2 * 18));
        r = 40 + hi * 65;
        g = 26 + hi * 46;
        b = 22 + hi * 38;
      }

      data[p] = clamp(Math.round(r), 0, 255);
      data[p + 1] = clamp(Math.round(g), 0, 255);
      data[p + 2] = clamp(Math.round(b), 0, 255);
      data[p + 3] = 255;
    }
  }
  return { data, w, h };
}

/** Picture B: moving city at night with glowing windows, neon, moon, and reflections. */
export function drawCity(w, h, step) {
  const data = new Uint8ClampedArray(w * h * 4);
  const pan = step * 3.5;
  const horizon = Math.floor(h * 0.74);

  // Sky gradient + moon + stars.
  const moonX = w * 0.78 - step * 0.4;
  const moonY = h * 0.2;
  const moonR = h * 0.09;
  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      let r = 8 + ny * 26;
      let g = 12 + ny * 24;
      let b = 34 + (1 - ny) * 42 + ny * 18;
      if (y < horizon) {
        const dMoon = Math.hypot(x - moonX, y - moonY);
        const halo = Math.exp(-dMoon / (moonR * 2.4)) * 90;
        r += halo;
        g += halo * 0.92;
        b += halo * 0.72;
        if (dMoon < moonR) {
          r = 248;
          g = 238;
          b = 204;
        }
        const starH = ((x * 374761393 + y * 668265263) ^ (x * 1274126177)) >>> 0;
        if ((starH & 511) === 0 && y < horizon * 0.75) {
          r = 235;
          g = 242;
          b = 255;
        }
      } else {
        // Dark wet avenue below horizon.
        r = 14;
        g = 16;
        b = 26;
      }
      data[p] = clamp(Math.round(r), 0, 255);
      data[p + 1] = clamp(Math.round(g), 0, 255);
      data[p + 2] = clamp(Math.round(b), 0, 255);
      data[p + 3] = 255;
    }
  }

  // Building definitions (wrapped horizontally with camera pan).
  const buildings = [
    { x: 0, bw: 28, bh: 0.48, tone: 20, neon: [255, 64, 150] },
    { x: 26, bw: 34, bh: 0.62, tone: 16, neon: [50, 220, 255] },
    { x: 58, bw: 24, bh: 0.42, tone: 24, neon: null },
    { x: 80, bw: 40, bh: 0.68, tone: 14, neon: [255, 195, 55] },
    { x: 118, bw: 30, bh: 0.52, tone: 22, neon: [90, 255, 175] },
    { x: 146, bw: 36, bh: 0.59, tone: 18, neon: [255, 90, 70] },
    { x: 180, bw: 26, bh: 0.45, tone: 21, neon: [130, 170, 255] },
  ];
  const worldW = 206;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const scaleX = w / 192;
    const xStartRaw = ((b.x * scaleX - pan) % (worldW * scaleX) + worldW * scaleX) % (worldW * scaleX);
    const bw = Math.round(b.bw * scaleX);
    const topY = Math.round(horizon - b.bh * h);

    for (const shift of [0, -Math.round(worldW * scaleX)]) {
      const bx0 = Math.round(xStartRaw + shift);
      const bx1 = bx0 + bw;
      if (bx1 <= 0 || bx0 >= w) continue;
      const x0 = Math.max(0, bx0);
      const x1 = Math.min(w, bx1);
      for (let y = topY; y < horizon; y++) {
        const row = y * w;
        for (let x = x0; x < x1; x++) {
          const p = (row + x) * 4;
          data[p] = b.tone;
          data[p + 1] = b.tone + 3;
          data[p + 2] = b.tone + 14;
          data[p + 3] = 255;
        }
      }
      // Lit windows grid.
      const cell = Math.max(4, Math.round(w / 38));
      for (let wy = topY + cell; wy < horizon - cell; wy += cell) {
        for (let wx = bx0 + 3; wx < bx1 - 4; wx += cell) {
          if (wx < 0 || wx + cell - 2 >= w) continue;
          const wh = ((i * 73 + wy * 19 + Math.round(wx - bx0) * 31) ^ 0x5a3) >>> 0;
          if ((wh % 5) < 2) continue;
          const warm = (wh & 3) !== 0;
          const cr = warm ? 255 : 150;
          const cg = warm ? 214 - (wh & 31) : 230;
          const cb = warm ? 112 : 255;
          for (let yy = wy; yy < wy + Math.max(2, cell - 2) && yy < horizon; yy++) {
            for (let xx = wx; xx < wx + Math.max(2, cell - 2) && xx < w; xx++) {
              const p = (yy * w + xx) * 4;
              data[p] = cr;
              data[p + 1] = cg;
              data[p + 2] = cb;
            }
          }
        }
      }
      // Neon rooftop or street sign bar.
      if (b.neon) {
        const ny0 = Math.min(horizon - 6, topY + Math.round((horizon - topY) * 0.72));
        for (let y = ny0; y < ny0 + 3 && y < horizon; y++) {
          for (let x = x0 + 2; x < x1 - 2; x++) {
            const p = (y * w + x) * 4;
            data[p] = b.neon[0];
            data[p + 1] = b.neon[1];
            data[p + 2] = b.neon[2];
          }
        }
      }
    }
  }

  // Wet street vertical reflections + moving car headlights/taillights.
  for (let y = horizon; y < h; y++) {
    const srcY = Math.max(0, horizon - 1 - Math.floor((y - horizon) * 1.4));
    const ripple = Math.round(Math.sin(y * 0.65 + step * 0.5) * 1.5);
    for (let x = 0; x < w; x++) {
      const sx = clamp(x + ripple, 0, w - 1);
      const sp = (srcY * w + sx) * 4;
      const dp = (y * w + x) * 4;
      blendPx(data, dp, data[sp], data[sp + 1], data[sp + 2], 0.42);
    }
  }

  // Two moving car light pairs on the avenue.
  const car1X = Math.round(((step * 9) % (w + 40)) - 20);
  const car2X = Math.round(w - ((step * 7 + 50) % (w + 40)) + 20);
  const drawLamp = (lx, ly, r, g, b, rad) => {
    for (let dy = -rad; dy <= rad; dy++) {
      const yy = ly + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -rad * 2; dx <= rad * 2; dx++) {
        const xx = lx + dx;
        if (xx < 0 || xx >= w) continue;
        const dist = Math.hypot(dx * 0.5, dy) / rad;
        if (dist < 1) {
          blendPx(data, (yy * w + xx) * 4, r, g, b, (1 - dist) * 0.92);
        }
      }
    }
  };
  const roadY = Math.min(h - 6, horizon + Math.round((h - horizon) * 0.48));
  drawLamp(car1X, roadY, 255, 245, 200, Math.max(3, Math.round(h / 28)));
  drawLamp(car1X + 12, roadY, 255, 245, 200, Math.max(3, Math.round(h / 28)));
  drawLamp(car2X, roadY + 5, 255, 45, 65, Math.max(3, Math.round(h / 28)));
  drawLamp(car2X + 12, roadY + 5, 255, 45, 65, Math.max(3, Math.round(h / 28)));

  return { data, w, h };
}

// Tiny 5x7 uppercase/symbol bitmap font for row labels (no external deps).
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00100', '00100'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
};

function drawText(rgb, sheetW, sheetH, x0, y0, str, r, g, b) {
  const s = String(str).toUpperCase();
  let cx = x0;
  for (let i = 0; i < s.length; i++) {
    const gl = FONT[s[i]] || FONT[' '];
    for (let gy = 0; gy < 7; gy++) {
      const py = y0 + gy;
      if (py < 0 || py >= sheetH) continue;
      for (let gx = 0; gx < 5; gx++) {
        if (gl[gy][gx] !== '1') continue;
        const px = cx + gx;
        if (px < 0 || px >= sheetW) continue;
        const p = (py * sheetW + px) * 3;
        rgb[p] = r;
        rgb[p + 1] = g;
        rgb[p + 2] = b;
      }
    }
    cx += 6;
  }
}

function blitTile(rgb, sheetW, tx, ty, frame) {
  const d = frame.data;
  const fw = frame.w;
  const fh = frame.h;
  for (let y = 0; y < fh; y++) {
    const dstRow = ((ty + y) * sheetW + tx) * 3;
    const srcRow = y * fw * 4;
    for (let x = 0; x < fw; x++) {
      const dp = dstRow + x * 3;
      const sp = srcRow + x * 4;
      rgb[dp] = d[sp];
      rgb[dp + 1] = d[sp + 1];
      rgb[dp + 2] = d[sp + 2];
    }
  }
}

// Pure Node PNG encoder (RGB8, zlib deflate, CRC32).
const CRC_TAB = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TAB[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TAB[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const body = Buffer.concat([tag, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(rgb, w, h) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function encodePpm(rgb, w, h) {
  const head = Buffer.from(`P6\n${w} ${h}\n255\n`, 'ascii');
  return Buffer.concat([head, Buffer.from(rgb.buffer, rgb.byteOffset, rgb.byteLength)]);
}

/** Generate contact sheet RGB buffer covering reference + 16 effects + 10 wipes. */
export function buildSheet() {
  const totalRows = 1 + effects.SPECS.length + wipes.SPECS.length;
  const sheetW = LABEL_W + COLS * (TILE_W + GAP) + GAP;
  const sheetH = GAP + totalRows * (TILE_H + GAP);
  const rgb = new Uint8Array(sheetW * sheetH * 3);
  rgb.fill(18);

  // Pre-render 28 moving frames of Portrait and City.
  const portraits = [];
  const cities = [];
  for (let f = 0; f < 28; f++) {
    portraits.push(drawPortrait(TILE_W, TILE_H, f));
    cities.push(drawCity(TILE_W, TILE_H, f));
  }

  let row = 0;
  const rowY = r => GAP + r * (TILE_H + GAP);
  const colX = c => LABEL_W + GAP + c * (TILE_W + GAP);

  // Row 0: clean moving originals (3 portrait moments + 2 city moments).
  drawText(rgb, sheetW, sheetH, 8, rowY(row) + 46, 'CLEAN SOURCES', 220, 224, 232);
  drawText(rgb, sheetW, sheetH, 8, rowY(row) + 58, 'FACE + CITY', 140, 150, 165);
  blitTile(rgb, sheetW, colX(0), rowY(row), portraits[4]);
  blitTile(rgb, sheetW, colX(1), rowY(row), portraits[12]);
  blitTile(rgb, sheetW, colX(2), rowY(row), portraits[20]);
  blitTile(rgb, sheetW, colX(3), rowY(row), cities[8]);
  blitTile(rgb, sheetW, colX(4), rowY(row), cities[18]);
  row++;

  // Rows 1..16: all 16 effects (3 moments over Portrait + 2 moments over City).
  const pMoments = [4, 12, 20];
  const cMoments = [8, 18];
  for (const spec of effects.SPECS) {
    const inst = effects.make(spec.id, null, 2026);
    drawText(rgb, sheetW, sheetH, 8, rowY(row) + 44, spec.name, 240, 244, 248);
    drawText(rgb, sheetW, sheetH, 8, rowY(row) + 58, 'FX ' + spec.category, 125, 165, 215);

    const pCaptures = [];
    for (let f = 0; f <= 20; f++) {
      const out = inst.frame(portraits[f], f, 1);
      if (pMoments.includes(f)) {
        pCaptures.push({ data: new Uint8ClampedArray(out.data), w: out.w, h: out.h });
      }
    }
    inst.reset();
    const cCaptures = [];
    for (let f = 0; f <= 18; f++) {
      const out = inst.frame(cities[f], f, 1);
      if (cMoments.includes(f)) {
        cCaptures.push({ data: new Uint8ClampedArray(out.data), w: out.w, h: out.h });
      }
    }
    for (let c = 0; c < 3; c++) blitTile(rgb, sheetW, colX(c), rowY(row), pCaptures[c]);
    for (let c = 0; c < 2; c++) blitTile(rgb, sheetW, colX(3 + c), rowY(row), cCaptures[c]);
    row++;
  }

  // Rows 17..26: all 10 wipes at t = 0.00, 0.25, 0.50, 0.75, 1.00 (Portrait -> City).
  const wipeSteps = 20;
  const pickSteps = [0, 5, 10, 15, 20];
  for (const spec of wipes.SPECS) {
    const inst = wipes.make(spec.id, null, 2026);
    drawText(rgb, sheetW, sheetH, 8, rowY(row) + 44, spec.name, 248, 224, 168);
    drawText(rgb, sheetW, sheetH, 8, rowY(row) + 58, 'WIPE 0..1', 210, 155, 95);

    const caps = [];
    for (let s = 0; s <= wipeSteps; s++) {
      const out = inst.frame(portraits[s], cities[s], s / wipeSteps, 1);
      if (pickSteps.includes(s)) {
        caps.push({ data: new Uint8ClampedArray(out.data), w: out.w, h: out.h });
      }
    }
    for (let c = 0; c < 5; c++) blitTile(rgb, sheetW, colX(c), rowY(row), caps[c]);
    row++;
  }

  return { rgb, w: sheetW, h: sheetH };
}

/** The middle of every wipe: as it comes, then with each of its presets, the name over each picture. */
export function buildPresetSheet() {
  // Larger than the other sheet: a slip of a few pixels and a fine comb must be seen.
  const tileW = 320;
  const tileH = 180;
  const nameH = 14;
  const middle = 10;
  const cols = 1 + Math.max(...wipes.SPECS.map(spec => spec.presets.length));
  const sheetW = LABEL_W + cols * (tileW + GAP) + GAP;
  const sheetH = GAP + wipes.SPECS.length * (nameH + tileH + GAP);
  const rgb = new Uint8Array(sheetW * sheetH * 3);
  rgb.fill(18);
  const portraits = [];
  const cities = [];
  for (let f = 0; f <= middle; f++) {
    portraits.push(drawPortrait(tileW, tileH, f));
    cities.push(drawCity(tileW, tileH, f));
  }
  wipes.SPECS.forEach((spec, row) => {
    const y = GAP + row * (nameH + tileH + GAP);
    drawText(rgb, sheetW, sheetH, 8, y + nameH + tileH / 2, spec.name, 248, 224, 168);
    [{ name: 'Default', settings: {} }, ...spec.presets].forEach((preset, col) => {
      const x = LABEL_W + GAP + col * (tileW + GAP);
      const inst = wipes.make(spec.id, preset.settings, 2026);
      let out;
      // Played from the start, since some wipes build on the frames before.
      for (let s = 0; s <= middle; s++) out = inst.frame(portraits[s], cities[s], s / (middle * 2), 1);
      drawText(rgb, sheetW, sheetH, x, y + 3, preset.name, 240, 244, 248);
      blitTile(rgb, sheetW, x, y + nameH, out);
    });
  });
  return { rgb, w: sheetW, h: sheetH };
}

// CLI entry point.
const isMain = process.argv[1] && process.argv[1].endsWith('glitch_sheet.mjs');
if (isMain) {
  const outPath = process.argv[2];
  if (!outPath) {
    console.error('Usage: node tools/glitch_sheet.mjs OUT.ppm|OUT.png [--presets]');
    process.exit(1);
  }
  const t0 = performance.now();
  const { rgb, w, h } = process.argv.includes('--presets') ? buildPresetSheet() : buildSheet();
  const buf = outPath.toLowerCase().endsWith('.ppm') ? encodePpm(rgb, w, h) : encodePng(rgb, w, h);
  fs.writeFileSync(outPath, buf);
  console.log(`Wrote ${outPath} (${w}x${h}, ${(buf.length / 1024).toFixed(1)} KB) in ${(performance.now() - t0).toFixed(0)} ms`);
}
