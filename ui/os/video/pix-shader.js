// S88PixShader: compiles VSE-88 pixel microcode (PixProg, src/vse88/Pix.h / ui/os/core/micro-pix.js)
// to WebGPU WGSL and WebGL2 GLSL ES 3.00 fragment shaders with exact 32-bit wrapping integer semantics,
// matching Pix.cpp and micro-pix.js pixel for pixel across all 32 opcodes (PX_CONST..PX_RAMP).
'use strict';
(function () {
  const PIX = () => window.S88Pix;

  const OP_NAMES = [
    'CONST', 'IN', 'ADD', 'SUB', 'MUL', 'MULS', 'DIV', 'MOD',
    'AND', 'OR', 'XOR', 'SHL', 'SHR', 'SHRU', 'MIN', 'MAX',
    'ABS', 'SIN', 'DIST', 'ANGLE', 'HASH', 'LT', 'SEL', 'READ',
    'WIPE', 'BOX2', 'ROLL', 'AVG', 'HASHLOW', 'FIT', 'HASHMOD', 'RAMP',
  ];
  const OP = Object.fromEntries(OP_NAMES.map((name, i) => [name, i]));
  const KINDS = ['GEN', 'FX', 'WIPE'];
  const OUTPUTS = ['rgba', 'index', 'i32'];
  const REGS = 16;

  // Exact 256-entry integer sine table matching Vse88.cpp sin8() and micro-pix.js sin8().
  const SIN8 = Array.from({ length: 256 }, (_, i) => {
    const p = i & 255, h = p & 127;
    let v = (h * (128 - h)) >> 5;
    if (v > 127) v = 127;
    return (p < 128 ? v : -v) | 0;
  });

  // Fallback palette stops identical to ui/spl/libraries/palettes.spl and src/vse88/PaletteRom.inc
  // in case a standalone caller invokes paletteRGBA before micro-pictures.js runs.
  const FALLBACK_STOPS = [
    [0x000, 0xA00, 0xF80, 0xFF8], // FIRE
    [0x003, 0x06C, 0x8EF, 0xFFF], // ICE
    [0x020, 0x0F2, 0xF0F, 0x60A], // ACID
    [0x000, 0x444, 0xAAA, 0xFFF], // MONO
    [0x213, 0x926, 0xF73, 0xFD6], // SUNSET
    [0xF00, 0xFF0, 0x0F4, 0x08F], // RAINBOW
    [0x205, 0xF2A, 0x2EE, 0xFFF], // MIAMI
    [0x210, 0x652, 0x9A4, 0xEDA], // EARTH
  ];

  const fitCache = new WeakMap();

  /** @param {any} prog */
  function normalizeProg(prog) {
    let p = prog;
    if (Array.isArray(prog)) {
      if (prog.length < 3) throw new Error(S88L10n.t('ui-pix-shader-malformed-encoded-pixel-program-error'));
      const kindIdx = prog[0] | 0, palRaw = prog[1] | 0, n = prog[2] | 0;
      if (kindIdx < 0 || kindIdx > 2 || n < 1 || n > 64 || prog.length < 3 + n * 5) {
        throw new Error(S88L10n.t('ui-pix-shader-malformed-encoded-pixel-program-error'));
      }
      const px = [];
      for (let i = 0; i < n; i++) {
        const o = 3 + i * 5;
        px.push([prog[o] | 0, prog[o + 1] | 0, prog[o + 2] | 0, prog[o + 3] | 0, prog[o + 4] | 0]);
      }
      p = { pix: 1, kind: KINDS[kindIdx], pal: palRaw & ~16, black: (palRaw & 16) !== 0, px };
    }
    if (!p || typeof p !== 'object' || !Array.isArray(p.px)) throw new Error(S88L10n.t('ui-pix-shader-not-a-pixel-program-error'));
    const kind = typeof p.kind === 'number' ? KINDS[p.kind] : p.kind;
    if (!KINDS.includes(kind)) throw new Error(S88L10n.t('ui-pix-shader-unknown-pixel-program-kind-kind-error', { kind: String(p.kind) }));
    const norm = {
      kind,
      pal: Number.isInteger(p.pal) ? p.pal : (p.pal | 0),
      black: !!p.black,
      px: p.px.map((/** @type {number[]} */ q) => [q[0] | 0, q[1] | 0, q[2] | 0, q[3] | 0, (q[4] || 0) | 0]),
      name: p.name || '',
    };
    const S = PIX();
    if (S && typeof S.verify === 'function') {
      const v = S.verify(norm);
      if (!v.ok) throw new Error(S88L10n.t('ui-pix-shader-invalid-pixel-program-error-error', { error: String(v.error) }));
    } else if (!norm.px.length || norm.px.length > 64) {
      throw new Error(S88L10n.t('ui-pix-shader-pixel-program-must-have-1-to-error'));
    }
    return norm;
  }

  /** @param {any} opts */
  function normalizeOutput(opts) {
    const out = (opts && opts.output) || 'rgba';
    if (!OUTPUTS.includes(out)) throw new Error(S88L10n.t('ui-pix-shader-unknown-output-mode-out-error', { out: String(out) }));
    return out;
  }

  /** @param {any} prog @param {any} [opts] */
  function signature(prog, opts) {
    const p = normalizeProg(prog);
    const out = normalizeOutput(opts);
    const body = p.px.map(q => q[0] + ',' + q[1] + ',' + q[2] + ',' + q[3] + ',' + q[4]).join(';');
    return 'p1|' + p.kind + '|' + out + '|' + body;
  }

  /** @param {any} prog */
  function meta(prog) {
    const p = normalizeProg(prog);
    const wipeSet = new Set();
    const usedOps = new Set();
    let usesSrc = false, usesBox2 = false, usesFit = false, usesWipe = false;
    for (const q of p.px) {
      usedOps.add(q[0]);
      if (q[0] === OP.READ) usesSrc = true;
      else if (q[0] === OP.BOX2) { usesSrc = true; usesBox2 = true; }
      else if (q[0] === OP.FIT) usesFit = true;
      else if (q[0] === OP.WIPE) { usesWipe = true; wipeSet.add(q[4]); }
    }
    const wipeIds = [...wipeSet].sort((a, b) => a - b);
    const wipeSlot = new Map(wipeIds.map((id, i) => [id, i]));
    return {
      kind: p.kind,
      pal: p.pal,
      black: p.black,
      count: p.px.length,
      signature: signature(p),
      usesSrc,
      usesBox2,
      usesFit,
      usesWipe,
      wipeIds,
      wipeSlot,
      usedOps,
    };
  }

  // Exact integer literal formatting (avoids GLSL/WGSL overflow warning on unary -2147483648).
  /** @param {number} n */
  function wgslI32(n) {
    const v = n | 0;
    return v === -2147483648 ? 'bitcast<i32>(0x80000000u)' : String(v);
  }
  /** @param {number} n */
  function glslI32(n) {
    const v = n | 0;
    return v === -2147483648 ? '(-2147483647 - 1)' : String(v);
  }

  /** @param {number} id @param {number} seed */
  function fallbackPalette(id, seed) {
    const row = id ? FALLBACK_STOPS[id - 1] : null;
    if (id && !row) throw new Error(S88L10n.t('ui-pix-shader-no-such-video-palette-error'));
    const colours = new Uint16Array(256);
    if (!row) {
      let state = (seed >>> 0) || 1;
      for (const shift of [8, 4, 0]) {
        state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
        for (let i = 0; i < 256; i++) colours[i] |= (8 + Math.trunc(SIN8[(i + state) & 255] / 16)) << shift;
      }
    } else {
      for (let i = 0; i < 128; i++) {
        const u = i * 2, seg = Math.floor(u / 86), fr = u % 86;
        for (const shift of [8, 4, 0]) {
          const a = (row[seg] >> shift) & 15, b = (row[seg + 1] >> shift) & 15;
          colours[i] |= Math.floor((a * (85 - fr) + b * fr) / 85) << shift;
        }
        colours[255 - i] = colours[i];
      }
    }
    return Array.from(colours, c => [8, 4, 0].map(shift => {
      const gun = (c >> shift) & 15, wide = (gun << 1) | (gun >> 3);
      return (wide << 3) | (wide >> 2);
    }));
  }

  /** Build 256x1 RGBA palette matching Vse88.cpp userPalette + black + hueStep + widen.
   * @param {any} prog @param {any} [ctx] */
  function paletteRGBA(prog, ctx) {
    const p = normalizeProg(prog);
    const c = ctx || {};
    const out = new Uint8Array(256 * 4);
    if (c.palette && (c.palette instanceof Uint8Array || c.palette instanceof Uint8ClampedArray) && c.palette.length >= 1024) {
      out.set(c.palette.subarray(0, 1024));
      return out;
    }
    if (c.palette && c.palette.length >= 256) {
      for (let i = 0; i < 256; i++) {
        const entry = c.palette[i];
        if (typeof entry === 'number') {
          const r5 = ((entry >> 8) & 15) * 2 | (((entry >> 8) & 15) >> 3);
          const g5 = ((entry >> 4) & 15) * 2 | (((entry >> 4) & 15) >> 3);
          const b5 = (entry & 15) * 2 | ((entry & 15) >> 3);
          out[i * 4 + 0] = (r5 << 3) | (r5 >> 2);
          out[i * 4 + 1] = (g5 << 3) | (g5 >> 2);
          out[i * 4 + 2] = (b5 << 3) | (b5 >> 2);
          out[i * 4 + 3] = 255;
        } else {
          out[i * 4 + 0] = entry[0] & 255;
          out[i * 4 + 1] = entry[1] & 255;
          out[i * 4 + 2] = entry[2] & 255;
          out[i * 4 + 3] = entry.length > 3 ? entry[3] & 255 : 255;
        }
      }
      return out;
    }
    const seed = (c.seed == null ? 1 : c.seed) >>> 0;
    let base;
    const S = PIX();
    try {
      base = S && typeof S.palette === 'function' ? S.palette(p.pal, seed) : fallbackPalette(p.pal, seed);
    } catch (_) {
      base = fallbackPalette(p.pal, seed);
    }
    const note = c.note == null ? -1 : (c.note | 0);
    const hue = note >= 0 ? Math.trunc((note % 12) * 256 / 12) : 0;
    for (let i = 0; i < 256; i++) {
      const col = base[(i + hue) & 255];
      out[i * 4 + 0] = col[0] & 255;
      out[i * 4 + 1] = col[1] & 255;
      out[i * 4 + 2] = col[2] & 255;
      out[i * 4 + 3] = 255;
    }
    if (p.black && p.kind === 'GEN') {
      out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 255;
    }
    const step = ((c.hueStep || 0) | 0);
    if (step > 0) {
      const rot = step % 255;
      if (rot) {
        const copy = out.slice(4);
        for (let i = 0; i < 255; i++) {
          const src = ((i + rot) % 255) * 4;
          const dst = (i + 1) * 4;
          out[dst] = copy[src]; out[dst + 1] = copy[src + 1]; out[dst + 2] = copy[src + 2]; out[dst + 3] = copy[src + 3];
        }
      }
    }
    return out;
  }

  // Exact scalar CPU evaluator for computing PX_FIT [lo, hi] bounds when S88Pix.raw isn't exposed.
  /** @param {number} v */
  function isqrt(v) {
    let r = 0, x = v;
    for (let b = 1 << 28; b; b >>= 2) {
      if (x >= r + b) { x -= r + b; r = (r >> 1) + b; } else r >>= 1;
    }
    return r;
  }
  /** @param {number} x @param {number} y */
  function hashP(x, y) {
    let h = (Math.imul(x, 0x9E3779B1) ^ Math.imul((y + 0x7F4A7C15) | 0, 0x85EBCA77)) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h = (h ^ (h >>> 12)) >>> 0;
    return h;
  }
  /** @param {number} dx @param {number} dy */
  function angleP(dx, dy) {
    if (dx === 0 && dy === 0) return 0;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const oct = ax >= ay ? Math.trunc(32 * ay / ax) : 64 - Math.trunc(32 * ax / ay);
    return (dx >= 0 ? (dy < 0 ? 64 - oct : 64 + oct) : (dy >= 0 ? 192 - oct : 192 + oct)) & 255;
  }
  /** @param {number} v @param {number} lo @param {number} hi */
  const clampI = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  /** @param {any} p @param {any} c @param {number} x @param {number} y */
  function evalRaw(p, c, x, y) {
    const R = new Int32Array(REGS), W = (c.w || 320) | 0, H = (c.h || 200) | 0;
    const t = c.t | 0, note = c.note == null ? -1 : (c.note | 0);
    const speed = c.speed == null ? 64 : (c.speed | 0);
    const seedU = (c.seed == null ? 1 : c.seed) >>> 0;
    const knobs = c.k || c.knob || null;
    for (const q of p.px) {
      const op = q[0], a = R[q[2]], b = R[q[3]], imm = q[4] | 0;
      let v = 0;
      switch (op) {
        case OP.CONST: v = imm; break;
        case OP.IN:
          if (imm === 0) v = x;
          else if (imm === 1) v = y;
          else if (imm === 2) v = t;
          else if (imm === 3) v = note;
          else if (imm === 4) v = speed;
          else if (imm === 5) v = W;
          else if (imm === 6) v = H;
          else if (imm === 7) v = seedU & 0x7FFFFFFF;
          else v = knobs ? (knobs[imm - 8] | 0) : 0;
          break;
        case OP.ADD: v = (a + b) | 0; break;
        case OP.SUB: v = (a - b) | 0; break;
        case OP.MUL: v = Math.imul(a, b); break;
        case OP.MULS: v = Number((BigInt(a) * BigInt(b)) >> 8n) | 0; break;
        case OP.DIV: v = b === 0 ? 0 : b === -1 ? (-a) | 0 : Math.trunc(a / b) | 0; break;
        case OP.MOD: if (b === 0 || b === -1) v = 0; else { v = a % b; if (v !== 0 && ((v < 0) !== (b < 0))) v += b; } break;
        case OP.AND: v = a & b; break;
        case OP.OR: v = a | b; break;
        case OP.XOR: v = a ^ b; break;
        case OP.SHL: v = a << imm; break;
        case OP.SHR: v = a >> imm; break;
        case OP.SHRU: v = (a >>> imm) | 0; break;
        case OP.MIN: v = a < b ? a : b; break;
        case OP.MAX: v = a > b ? a : b; break;
        case OP.ABS: v = a < 0 ? (-a) | 0 : a; break;
        case OP.SIN: v = SIN8[a & 255]; break;
        case OP.DIST: { const dx = clampI(a, -23170, 23170), dy = clampI(b, -23170, 23170); v = isqrt(dx * dx + dy * dy); break; }
        case OP.ANGLE: v = angleP(clampI(a, -65535, 65535), clampI(b, -65535, 65535)); break;
        case OP.HASH: v = hashP(a, b) >>> 24; break;
        case OP.LT: v = a < b ? 1 : 0; break;
        case OP.SEL: v = R[imm] ? a : b; break;
        case OP.READ: v = typeof c.src === 'function' && a >= 0 && a < W && b >= 0 && b < H ? (c.src(a, b) | 0) : 0; break;
        case OP.WIPE: v = typeof c.wipe === 'function' ? (c.wipe(imm, x, y) | 0) : 0; break;
        case OP.BOX2:
          for (let j = 0; j < 4; j++) {
            const sx = (a + (j & 1)) >>> 0, sy = (b + (j >> 1)) >>> 0;
            if (typeof c.src === 'function' && sx < (W >>> 0) && sy < (H >>> 0)) v |= (c.src(sx, sy) & 255) << (8 * j);
          }
          break;
        case OP.ROLL: {
          let st = seedU || 1;
          for (let i = 0; i < imm; i++) { st ^= st << 13; st ^= st >>> 17; st ^= st << 5; }
          v = a > 0 ? ((st >>> 0) % (a >>> 0)) | 0 : 0;
          break;
        }
        case OP.AVG: v = Math.trunc((a + b) / 2) | 0; break;
        case OP.HASHLOW: v = hashP(a, b) & 255; break;
        case OP.FIT: return a;
        case OP.HASHMOD: v = (hashP(a, b) % (imm >>> 0)) | 0; break;
        case OP.RAMP: {
          const start = imm & 255, length = ((imm >>> 8) & 255) + 1, rise = imm >> 16;
          v = Math.trunc(clampI(a - start, 0, length) * rise / length) | 0;
          break;
        }
      }
      R[q[1]] = v;
    }
    return R[0];
  }

  /** Compute [lo, hi] bounds for a PX_FIT wipe program. @param {any} prog @param {any} [ctx] */
  function fitBounds(prog, ctx) {
    const p = normalizeProg(prog);
    const c = ctx || {};
    if (Array.isArray(c.fit) && c.fit.length >= 2) return [c.fit[0] | 0, c.fit[1] | 0];
    if (!p.px.length || p.px[p.px.length - 1][0] !== OP.FIT) return [0, 255];
    const w = (c.w || 320) | 0, h = (c.h || 200) | 0;
    const key = w + 'x' + h;
    const canCache = !c.wipe;
    if (canCache && prog && typeof prog === 'object' && prog.px) {
      let bySize = fitCache.get(prog.px);
      if (bySize && bySize.has(key)) return bySize.get(key);
      let lo = 2147483647, hi = -2147483648;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = evalRaw(p, { w, h }, x, y);
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      const pair = [lo, hi];
      if (!bySize) { bySize = new Map(); fitCache.set(prog.px, bySize); }
      bySize.set(key, pair);
      return pair;
    }
    let lo = 2147483647, hi = -2147483648;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = evalRaw(p, { w, h, wipe: c.wipe }, x, y);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    return [lo, hi];
  }

  /** Pack 20 signed 32-bit integers (80 bytes = 5 vec4<i32>) shared by WGSL and GLSL shaders.
   * u0: [t, note, speed, seed]
   * u1: [w, h, hasSrc, keyed]
   * u2: [k0, k1, k2, k3]
   * u3: [k4, k5, k6, k7]
   * u4: [fitLo, fitHi, numWipes, hasPal]
   * @param {Int32Array} out @param {any} prog @param {any} [ctx] @param {any} [opts] */
  function packUniforms(out, prog, ctx, opts) {
    const p = normalizeProg(prog);
    const m = meta(p);
    const c = ctx || {};
    const o = opts || {};
    const k = c.k || c.knob || [];
    const w = Math.max(1, (c.w || 320) | 0), h = Math.max(1, (c.h || 200) | 0);
    const fit = m.usesFit ? fitBounds(prog, { w, h, wipe: c.wipe, fit: c.fit }) : [0, 255];
    const hasSrc = !!(c.hasSrc || c.src);
    const keyed = !!(c.keyed != null ? c.keyed : o.keyed);
    const numWipes = c.numWipes != null ? (c.numWipes | 0) : m.wipeIds.length;

    out[0] = c.t | 0;
    out[1] = c.note == null ? -1 : (c.note | 0);
    out[2] = c.speed == null ? 64 : (c.speed | 0);
    out[3] = (c.seed == null ? 1 : c.seed) >>> 0;

    out[4] = w;
    out[5] = h;
    out[6] = hasSrc ? 1 : 0;
    out[7] = keyed ? 1 : 0;

    for (let i = 0; i < 8; i++) out[8 + i] = k[i] | 0;

    const noFlipY = !!(c.noFlipY || o.noFlipY);
    out[16] = fit[0] | 0;
    out[17] = fit[1] | 0;
    out[18] = numWipes | 0;
    out[19] = 1 | (noFlipY ? 2 : 0);
    return out;
  }

  // ======================================================================= WGSL (WebGPU)
  /** @param {any} prog @param {any} [opts] */
  function toWGSL(prog, opts) {
    const p = normalizeProg(prog);
    const m = meta(p);
    const outMode = normalizeOutput(opts);
    const ops = m.usedOps;
    const needShr = ops.has(OP.SHR) || ops.has(OP.AVG);
    const needDiv = ops.has(OP.DIV) || ops.has(OP.RAMP);
    const needHash = ops.has(OP.HASH) || ops.has(OP.HASHLOW) || ops.has(OP.HASHMOD);
    const lines = [];

    if (opts && opts.includeVert) {
      lines.push(
        'struct VSOut {',
        '  @builtin(position) pos: vec4f,',
        '  @location(0) uv: vec2f,',
        '};',
        '@vertex fn vs_main(@builtin(vertex_index) vid: u32) -> VSOut {',
        '  var pts = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));',
        '  let xy = pts[vid];',
        '  var o: VSOut;',
        '  o.pos = vec4f(xy, 0.0, 1.0);',
        '  o.uv = vec2f(xy.x * 0.5 + 0.5, 0.5 - xy.y * 0.5);',
        '  return o;',
        '}',
      );
    }

    lines.push(
      'struct PixParams {',
      '  u0: vec4<i32>,',
      '  u1: vec4<i32>,',
      '  u2: vec4<i32>,',
      '  u3: vec4<i32>,',
      '  u4: vec4<i32>,',
      '};',
      '@group(0) @binding(0) var<uniform> P: PixParams;',
      '@group(0) @binding(1) var texPal: texture_2d<f32>;',
      '@group(0) @binding(2) var texSrc: texture_2d<f32>;',
      '@group(0) @binding(3) var texWipe: texture_2d<f32>;',
    );

    if (ops.has(OP.SIN)) {
      lines.push('const S88_SIN8: array<i32, 256> = array<i32, 256>(' + SIN8.join(',') + ');');
    }
    if (ops.has(OP.IN)) {
      lines.push(
        'fn s88_in(id: i32, px: i32, py: i32) -> i32 {',
        '  switch id {',
        '    case 0: { return px; }',
        '    case 1: { return py; }',
        '    case 2: { return P.u0.x; }',
        '    case 3: { return P.u0.y; }',
        '    case 4: { return P.u0.z; }',
        '    case 5: { return P.u1.x; }',
        '    case 6: { return P.u1.y; }',
        '    case 7: { return bitcast<i32>(bitcast<u32>(P.u0.w) & 0x7FFFFFFFu); }',
        '    case 8: { return P.u2.x; }',
        '    case 9: { return P.u2.y; }',
        '    case 10: { return P.u2.z; }',
        '    case 11: { return P.u2.w; }',
        '    case 12: { return P.u3.x; }',
        '    case 13: { return P.u3.y; }',
        '    case 14: { return P.u3.z; }',
        '    case 15: { return P.u3.w; }',
        '    default: { return 0; }',
        '  }',
        '}',
      );
    }
    if (needShr) {
      lines.push(
        'fn s88_shr(a: i32, sh: u32) -> i32 {',
        '  if (sh == 0u) { return a; }',
        '  let fill: u32 = select(0u, 0xFFFFFFFFu << (32u - sh), a < 0);',
        '  return bitcast<i32>((bitcast<u32>(a) >> sh) | fill);',
        '}',
      );
    }
    if (ops.has(OP.MULS)) {
      lines.push(
        'fn s88_muls(a: i32, b: i32) -> i32 {',
        '  let ua: u32 = bitcast<u32>(a);',
        '  let ub: u32 = bitcast<u32>(b);',
        '  let a0: u32 = ua & 0xFFFFu;',
        '  let a1: u32 = ua >> 16u;',
        '  let b0: u32 = ub & 0xFFFFu;',
        '  let b1: u32 = ub >> 16u;',
        '  let p00: u32 = a0 * b0;',
        '  let p01: u32 = a0 * b1;',
        '  let p10: u32 = a1 * b0;',
        '  let p11: u32 = a1 * b1;',
        '  let mid: u32 = (p00 >> 16u) + (p01 & 0xFFFFu) + (p10 & 0xFFFFu);',
        '  let lo: u32 = (p00 & 0xFFFFu) | ((mid & 0xFFFFu) << 16u);',
        '  var hi: u32 = p11 + (p01 >> 16u) + (p10 >> 16u) + (mid >> 16u);',
        '  if (a < 0) { hi = hi - ub; }',
        '  if (b < 0) { hi = hi - ua; }',
        '  return bitcast<i32>((lo >> 8u) | (hi << 24u));',
        '}',
      );
    }
    if (needDiv) {
      lines.push(
        'fn s88_div(a: i32, b: i32) -> i32 {',
        '  if (b == 0) { return 0; }',
        '  let ua: u32 = select(bitcast<u32>(a), 0u - bitcast<u32>(a), a < 0);',
        '  let ub: u32 = select(bitcast<u32>(b), 0u - bitcast<u32>(b), b < 0);',
        '  let q: u32 = ua / ub;',
        '  return bitcast<i32>(select(q, 0u - q, (a < 0) != (b < 0)));',
        '}',
      );
    }
    if (ops.has(OP.MOD)) {
      lines.push(
        'fn s88_mod(a: i32, b: i32) -> i32 {',
        '  if (b == 0 || b == -1) { return 0; }',
        '  let ua: u32 = select(bitcast<u32>(a), 0u - bitcast<u32>(a), a < 0);',
        '  let ub: u32 = select(bitcast<u32>(b), 0u - bitcast<u32>(b), b < 0);',
        '  let r: u32 = ua % ub;',
        '  var v: i32 = bitcast<i32>(select(r, 0u - r, a < 0));',
        '  if (v != 0 && ((v < 0) != (b < 0))) { v = bitcast<i32>(bitcast<u32>(v) + bitcast<u32>(b)); }',
        '  return v;',
        '}',
      );
    }
    if (ops.has(OP.AVG)) {
      lines.push(
        'fn s88_avg(a: i32, b: i32) -> i32 {',
        '  let ua: u32 = bitcast<u32>(a);',
        '  let ub: u32 = bitcast<u32>(b);',
        '  let xr: i32 = a ^ b;',
        '  var f: u32 = bitcast<u32>(a & b) + bitcast<u32>(s88_shr(xr, 1u));',
        '  let odd: bool = (xr & 1) != 0;',
        '  let sumNeg: bool = (a < 0 && b < 0) || (a < 0 && (0u - ua) > ub) || (b < 0 && (0u - ub) > ua);',
        '  if (odd && sumNeg) { f = f + 1u; }',
        '  return bitcast<i32>(f);',
        '}',
      );
    }
    if (ops.has(OP.DIST)) {
      lines.push(
        'fn s88_dist(a: i32, b: i32) -> i32 {',
        '  let dx: i32 = clamp(a, -23170, 23170);',
        '  let dy: i32 = clamp(b, -23170, 23170);',
        '  var v: u32 = u32(dx * dx + dy * dy);',
        '  var r: u32 = 0u;',
        '  var bit: u32 = 1u << 28u;',
        '  while (bit != 0u) {',
        '    if (v >= r + bit) { v = v - (r + bit); r = (r >> 1u) + bit; }',
        '    else { r = r >> 1u; }',
        '    bit = bit >> 2u;',
        '  }',
        '  return i32(r);',
        '}',
      );
    }
    if (ops.has(OP.ANGLE)) {
      lines.push(
        'fn s88_angle(a: i32, b: i32) -> i32 {',
        '  let dx: i32 = clamp(a, -65535, 65535);',
        '  let dy: i32 = clamp(b, -65535, 65535);',
        '  if (dx == 0 && dy == 0) { return 0; }',
        '  let ax: i32 = select(dx, -dx, dx < 0);',
        '  let ay: i32 = select(dy, -dy, dy < 0);',
        '  var oct: i32 = 0;',
        '  if (ax >= ay) { oct = (32 * ay) / ax; }',
        '  else { oct = 64 - (32 * ax) / ay; }',
        '  var ang: i32 = 0;',
        '  if (dx >= 0) { ang = select(64 + oct, 64 - oct, dy < 0); }',
        '  else { ang = select(192 + oct, 192 - oct, dy >= 0); }',
        '  return ang & 255;',
        '}',
      );
    }
    if (needHash) {
      lines.push(
        'fn s88_hash(x: u32, y: u32) -> u32 {',
        '  var h: u32 = (x * 0x9E3779B1u) ^ ((y + 0x7F4A7C15u) * 0x85EBCA77u);',
        '  h = h ^ (h >> 15u);',
        '  h = h * 0x2C1B3C6Du;',
        '  h = h ^ (h >> 12u);',
        '  return h;',
        '}',
      );
    }
    if (ops.has(OP.ROLL)) {
      lines.push(
        'fn s88_roll(a: i32, draws: i32) -> i32 {',
        '  if (a <= 0) { return 0; }',
        '  var st: u32 = bitcast<u32>(P.u0.w);',
        '  if (st == 0u) { st = 1u; }',
        '  for (var i: i32 = 0; i < draws; i = i + 1) {',
        '    st = st ^ (st << 13u);',
        '    st = st ^ (st >> 17u);',
        '    st = st ^ (st << 5u);',
        '  }',
        '  return bitcast<i32>(st % bitcast<u32>(a));',
        '}',
      );
    }
    if (ops.has(OP.RAMP)) {
      lines.push(
        'fn s88_ramp(a: i32, imm: i32) -> i32 {',
        '  let u: u32 = bitcast<u32>(imm);',
        '  let start: i32 = i32(u & 255u);',
        '  let len: i32 = i32((u >> 8u) & 255u) + 1;',
        '  let rise: i32 = i32((u >> 16u) ^ 0x8000u) - 32768;',
        '  if (a <= start) { return 0; }',
        '  if (a >= start + len) { return rise; }',
        '  return s88_div((a - start) * rise, len);',
        '}',
      );
    }
    if (ops.has(OP.READ)) {
      lines.push(
        'fn s88_read(a: i32, b: i32) -> i32 {',
        '  if (P.u1.z == 0 || a < 0 || a >= P.u1.x || b < 0 || b >= P.u1.y) { return 0; }',
        '  let c: f32 = textureLoad(texSrc, vec2<i32>(a, b), 0).r;',
        '  return i32(c * 255.0 + 0.5) & 255;',
        '}',
      );
    }
    if (ops.has(OP.BOX2)) {
      lines.push(
        'fn s88_box2(a: i32, b: i32) -> i32 {',
        '  if (P.u1.z == 0) { return 0; }',
        '  let ua: u32 = bitcast<u32>(a);',
        '  let ub: u32 = bitcast<u32>(b);',
        '  let uw: u32 = bitcast<u32>(max(0, P.u1.x));',
        '  let uh: u32 = bitcast<u32>(max(0, P.u1.y));',
        '  var samples: u32 = 0u;',
        '  for (var j: u32 = 0u; j < 4u; j = j + 1u) {',
        '    let sx: u32 = ua + (j & 1u);',
        '    let sy: u32 = ub + (j >> 1u);',
        '    if (sx < uw && sy < uh) {',
        '      let c: f32 = textureLoad(texSrc, vec2<i32>(i32(sx), i32(sy)), 0).r;',
        '      let idx: u32 = u32(c * 255.0 + 0.5) & 255u;',
        '      samples = samples | (idx << (8u * j));',
        '    }',
        '  }',
        '  return bitcast<i32>(samples);',
        '}',
      );
    }
    if (ops.has(OP.WIPE)) {
      lines.push(
        'fn s88_wipe(slot: i32, px: i32, py: i32) -> i32 {',
        '  if (slot < 0 || slot >= P.u4.z || px < 0 || px >= P.u1.x || py < 0 || py >= P.u1.y) { return 0; }',
        '  let c: f32 = textureLoad(texWipe, vec2<i32>(px, py + slot * P.u1.y), 0).r;',
        '  return clamp(i32(c * 255.0 + 0.5), 0, 255);',
        '}',
      );
    }
    if (ops.has(OP.FIT)) {
      lines.push(
        'fn s88_fit(v: i32, lo: i32, hi: i32) -> i32 {',
        '  if (lo >= hi || v <= lo) { return 0; }',
        '  if (v >= hi) { return 255; }',
        '  let diff: u32 = bitcast<u32>(v) - bitcast<u32>(lo);',
        '  let span: u32 = bitcast<u32>(hi) - bitcast<u32>(lo);',
        '  var rLo: u32 = diff << 8u;',
        '  var rHi: u32 = diff >> 24u;',
        '  let b0: u32 = select(0u, 1u, rLo < diff);',
        '  rLo = rLo - diff;',
        '  rHi = rHi - b0;',
        '  var q: u32 = 0u;',
        '  for (var i: i32 = 7; i >= 0; i = i - 1) {',
        '    let sh: u32 = u32(i);',
        '    var tHi: u32 = 0u;',
        '    if (sh > 0u) { tHi = span >> (32u - sh); }',
        '    let tLo: u32 = span << sh;',
        '    if (rHi > tHi || (rHi == tHi && rLo >= tLo)) {',
        '      let br: u32 = select(0u, 1u, rLo < tLo);',
        '      rLo = rLo - tLo;',
        '      rHi = rHi - tHi - br;',
        '      q = q | (1u << sh);',
        '    }',
        '  }',
        '  return i32(q);',
        '}',
      );
    }

    lines.push(
      '@fragment fn fs_pix(@location(0) uv: vec2f) -> @location(0) vec4f {',
      '  let wmax: i32 = max(1, P.u1.x) - 1;',
      '  let hmax: i32 = max(1, P.u1.y) - 1;',
      '  let px: i32 = clamp(i32(floor(uv.x * f32(P.u1.x))), 0, wmax);',
      '  let py: i32 = clamp(i32(floor(uv.y * f32(P.u1.y))), 0, hmax);',
      '  var R = array<i32, 16>();',
    );

    for (const [op, d, a, b, imm] of p.px) {
      const ra = 'R[' + a + ']', rb = 'R[' + b + ']', rd = 'R[' + d + ']';
      switch (op) {
        case OP.CONST: lines.push('  ' + rd + ' = ' + wgslI32(imm) + ';'); break;
        case OP.IN: lines.push('  ' + rd + ' = s88_in(' + imm + ', px, py);'); break;
        case OP.ADD: lines.push('  ' + rd + ' = bitcast<i32>(bitcast<u32>(' + ra + ') + bitcast<u32>(' + rb + '));'); break;
        case OP.SUB: lines.push('  ' + rd + ' = bitcast<i32>(bitcast<u32>(' + ra + ') - bitcast<u32>(' + rb + '));'); break;
        case OP.MUL: lines.push('  ' + rd + ' = bitcast<i32>(bitcast<u32>(' + ra + ') * bitcast<u32>(' + rb + '));'); break;
        case OP.MULS: lines.push('  ' + rd + ' = s88_muls(' + ra + ', ' + rb + ');'); break;
        case OP.DIV: lines.push('  ' + rd + ' = s88_div(' + ra + ', ' + rb + ');'); break;
        case OP.MOD: lines.push('  ' + rd + ' = s88_mod(' + ra + ', ' + rb + ');'); break;
        case OP.AND: lines.push('  ' + rd + ' = ' + ra + ' & ' + rb + ';'); break;
        case OP.OR: lines.push('  ' + rd + ' = ' + ra + ' | ' + rb + ';'); break;
        case OP.XOR: lines.push('  ' + rd + ' = ' + ra + ' ^ ' + rb + ';'); break;
        case OP.SHL: lines.push('  ' + rd + ' = bitcast<i32>(bitcast<u32>(' + ra + ') << ' + (imm & 31) + 'u);'); break;
        case OP.SHR: lines.push('  ' + rd + ' = s88_shr(' + ra + ', ' + (imm & 31) + 'u);'); break;
        case OP.SHRU: lines.push('  ' + rd + ' = bitcast<i32>(bitcast<u32>(' + ra + ') >> ' + (imm & 31) + 'u);'); break;
        case OP.MIN: lines.push('  ' + rd + ' = min(' + ra + ', ' + rb + ');'); break;
        case OP.MAX: lines.push('  ' + rd + ' = max(' + ra + ', ' + rb + ');'); break;
        case OP.ABS: lines.push('  ' + rd + ' = select(' + ra + ', bitcast<i32>(0u - bitcast<u32>(' + ra + ')), ' + ra + ' < 0);'); break;
        case OP.SIN: lines.push('  ' + rd + ' = S88_SIN8[bitcast<u32>(' + ra + ') & 255u];'); break;
        case OP.DIST: lines.push('  ' + rd + ' = s88_dist(' + ra + ', ' + rb + ');'); break;
        case OP.ANGLE: lines.push('  ' + rd + ' = s88_angle(' + ra + ', ' + rb + ');'); break;
        case OP.HASH: lines.push('  ' + rd + ' = i32(s88_hash(bitcast<u32>(' + ra + '), bitcast<u32>(' + rb + ')) >> 24u);'); break;
        case OP.LT: lines.push('  ' + rd + ' = select(0, 1, ' + ra + ' < ' + rb + ');'); break;
        case OP.SEL: lines.push('  ' + rd + ' = select(' + rb + ', ' + ra + ', R[' + imm + '] != 0);'); break;
        case OP.READ: lines.push('  ' + rd + ' = s88_read(' + ra + ', ' + rb + ');'); break;
        case OP.WIPE: lines.push('  ' + rd + ' = s88_wipe(' + (m.wipeSlot.get(imm) ?? -1) + ', px, py);'); break;
        case OP.BOX2: lines.push('  ' + rd + ' = s88_box2(' + ra + ', ' + rb + ');'); break;
        case OP.ROLL: lines.push('  ' + rd + ' = s88_roll(' + ra + ', ' + imm + ');'); break;
        case OP.AVG: lines.push('  ' + rd + ' = s88_avg(' + ra + ', ' + rb + ');'); break;
        case OP.HASHLOW: lines.push('  ' + rd + ' = i32(s88_hash(bitcast<u32>(' + ra + '), bitcast<u32>(' + rb + ')) & 255u);'); break;
        case OP.FIT: lines.push('  R[0] = s88_fit(' + ra + ', P.u4.x, P.u4.y);'); break;
        case OP.HASHMOD: lines.push('  ' + rd + ' = i32(s88_hash(bitcast<u32>(' + ra + '), bitcast<u32>(' + rb + ')) % ' + (imm >>> 0) + 'u);'); break;
        case OP.RAMP: lines.push('  ' + rd + ' = s88_ramp(' + ra + ', ' + wgslI32(imm) + ');'); break;
      }
      if (op === OP.FIT) break;
    }

    if (outMode === 'i32') {
      lines.push(
        '  let rv: u32 = bitcast<u32>(R[0]);',
        '  return vec4f(f32(rv & 255u), f32((rv >> 8u) & 255u), f32((rv >> 16u) & 255u), f32((rv >> 24u) & 255u)) / 255.0;',
      );
    } else if (outMode === 'index') {
      if (p.kind === 'WIPE') {
        lines.push('  let g: f32 = f32(clamp(R[0], 0, 255)) / 255.0;', '  return vec4f(g, g, g, 1.0);');
      } else if (m.usesBox2) {
        lines.push(
          '  let rv: u32 = bitcast<u32>(R[0]);',
          '  return vec4f(f32(rv & 255u), f32((rv >> 8u) & 255u), f32((rv >> 16u) & 255u), f32((rv >> 24u) & 255u)) / 255.0;',
        );
      } else {
        lines.push('  let g: f32 = f32(bitcast<u32>(R[0]) & 255u) / 255.0;', '  return vec4f(g, g, g, 1.0);');
      }
    } else if (p.kind === 'WIPE') {
      lines.push('  let g: f32 = f32(clamp(R[0], 0, 255)) / 255.0;', '  return vec4f(g, g, g, 1.0);');
    } else if (m.usesBox2) {
      lines.push(
        '  let packed: u32 = bitcast<u32>(R[0]);',
        '  var sr: i32 = 0; var sg: i32 = 0; var sb: i32 = 0; var sn: i32 = 0;',
        '  for (var j: u32 = 0u; j < 4u; j = j + 1u) {',
        '    let idx: i32 = i32((packed >> (8u * j)) & 255u);',
        '    if (P.u1.w != 0 && idx == 0) { continue; }',
        '    let c = textureLoad(texPal, vec2<i32>(idx, 0), 0);',
        '    sr = sr + (i32(c.r * 255.0 + 0.5) >> 3u);',
        '    sg = sg + (i32(c.g * 255.0 + 0.5) >> 3u);',
        '    sb = sb + (i32(c.b * 255.0 + 0.5) >> 3u);',
        '    sn = sn + 1;',
        '  }',
        '  if (sn == 0) { return vec4f(0.0, 0.0, 0.0, 0.0); }',
        '  let r5: i32 = (sr + sn / 2) / sn;',
        '  let g5: i32 = (sg + sn / 2) / sn;',
        '  let b5: i32 = (sb + sn / 2) / sn;',
        '  let r8: f32 = f32((r5 << 3u) | (r5 >> 2u)) / 255.0;',
        '  let g8: f32 = f32((g5 << 3u) | (g5 >> 2u)) / 255.0;',
        '  let b8: f32 = f32((b5 << 3u) | (b5 >> 2u)) / 255.0;',
        '  return vec4f(r8, g8, b8, select(1.0, f32(sn) * 0.25, P.u1.w != 0));',
      );
    } else {
      lines.push(
        '  let idx: i32 = i32(bitcast<u32>(R[0]) & 255u);',
        p.kind === 'FX' ? '  if (P.u1.w != 0 && idx == 0) { return vec4f(0.0, 0.0, 0.0, 0.0); }' : '',
        '  return textureLoad(texPal, vec2<i32>(idx, 0), 0);',
      );
    }
    lines.push('}');
    return lines.filter(l => l !== '').join('\n') + '\n';
  }

  // ======================================================================= GLSL ES 3.00 (WebGL2)
  /** @param {any} prog @param {any} [opts] */
  function toGLSL(prog, opts) {
    const p = normalizeProg(prog);
    const m = meta(p);
    const outMode = normalizeOutput(opts);
    const ops = m.usedOps;
    const needShr = ops.has(OP.SHR) || ops.has(OP.AVG);
    const needDiv = ops.has(OP.DIV) || ops.has(OP.RAMP);
    const needHash = ops.has(OP.HASH) || ops.has(OP.HASHLOW) || ops.has(OP.HASHMOD);
    const lines = [
      '#version 300 es',
      'precision highp float;',
      'precision highp int;',
      'in vec2 vUv;',
      'out vec4 outCol;',
      'uniform ivec4 u0;',
      'uniform ivec4 u1;',
      'uniform ivec4 u2;',
      'uniform ivec4 u3;',
      'uniform ivec4 u4;',
      'uniform sampler2D texPal;',
      'uniform sampler2D texSrc;',
      'uniform sampler2D texWipe;',
    ];

    if (ops.has(OP.SIN)) {
      lines.push('const int S88_SIN8[256] = int[256](' + SIN8.join(',') + ');');
    }
    if (ops.has(OP.IN)) {
      lines.push(
        'int s88_in(int id, int px, int py) {',
        '  if (id == 0) return px;',
        '  if (id == 1) return py;',
        '  if (id == 2) return u0.x;',
        '  if (id == 3) return u0.y;',
        '  if (id == 4) return u0.z;',
        '  if (id == 5) return u1.x;',
        '  if (id == 6) return u1.y;',
        '  if (id == 7) return int(uint(u0.w) & 0x7FFFFFFFu);',
        '  if (id == 8) return u2.x;',
        '  if (id == 9) return u2.y;',
        '  if (id == 10) return u2.z;',
        '  if (id == 11) return u2.w;',
        '  if (id == 12) return u3.x;',
        '  if (id == 13) return u3.y;',
        '  if (id == 14) return u3.z;',
        '  if (id == 15) return u3.w;',
        '  return 0;',
        '}',
      );
    }
    if (needShr) {
      lines.push(
        'int s88_shr(int a, uint sh) {',
        '  if (sh == 0u) return a;',
        '  uint fill = a < 0 ? (0xFFFFFFFFu << (32u - sh)) : 0u;',
        '  return int((uint(a) >> sh) | fill);',
        '}',
      );
    }
    if (ops.has(OP.MULS)) {
      lines.push(
        'int s88_muls(int a, int b) {',
        '  uint ua = uint(a), ub = uint(b);',
        '  uint a0 = ua & 0xFFFFu, a1 = ua >> 16u;',
        '  uint b0 = ub & 0xFFFFu, b1 = ub >> 16u;',
        '  uint p00 = a0 * b0, p01 = a0 * b1, p10 = a1 * b0, p11 = a1 * b1;',
        '  uint mid = (p00 >> 16u) + (p01 & 0xFFFFu) + (p10 & 0xFFFFu);',
        '  uint lo = (p00 & 0xFFFFu) | ((mid & 0xFFFFu) << 16u);',
        '  uint hi = p11 + (p01 >> 16u) + (p10 >> 16u) + (mid >> 16u);',
        '  if (a < 0) hi -= ub;',
        '  if (b < 0) hi -= ua;',
        '  return int((lo >> 8u) | (hi << 24u));',
        '}',
      );
    }
    if (needDiv) {
      lines.push(
        'int s88_div(int a, int b) {',
        '  if (b == 0) return 0;',
        '  uint ua = a < 0 ? (0u - uint(a)) : uint(a);',
        '  uint ub = b < 0 ? (0u - uint(b)) : uint(b);',
        '  uint q = ua / ub;',
        '  return int(((a < 0) != (b < 0)) ? (0u - q) : q);',
        '}',
      );
    }
    if (ops.has(OP.MOD)) {
      lines.push(
        'int s88_mod(int a, int b) {',
        '  if (b == 0 || b == -1) return 0;',
        '  uint ua = a < 0 ? (0u - uint(a)) : uint(a);',
        '  uint ub = b < 0 ? (0u - uint(b)) : uint(b);',
        '  uint r = ua % ub;',
        '  int v = int(a < 0 ? (0u - r) : r);',
        '  if (v != 0 && ((v < 0) != (b < 0))) v = int(uint(v) + uint(b));',
        '  return v;',
        '}',
      );
    }
    if (ops.has(OP.AVG)) {
      lines.push(
        'int s88_avg(int a, int b) {',
        '  uint ua = uint(a), ub = uint(b);',
        '  int xr = a ^ b;',
        '  uint f = uint(a & b) + uint(s88_shr(xr, 1u));',
        '  bool odd = (xr & 1) != 0;',
        '  bool sumNeg = (a < 0 && b < 0) || (a < 0 && (0u - ua) > ub) || (b < 0 && (0u - ub) > ua);',
        '  if (odd && sumNeg) f += 1u;',
        '  return int(f);',
        '}',
      );
    }
    if (ops.has(OP.DIST)) {
      lines.push(
        'int s88_dist(int a, int b) {',
        '  int dx = clamp(a, -23170, 23170);',
        '  int dy = clamp(b, -23170, 23170);',
        '  uint v = uint(dx * dx + dy * dy);',
        '  uint r = 0u, bit = 1u << 28u;',
        '  while (bit != 0u) {',
        '    if (v >= r + bit) { v -= r + bit; r = (r >> 1u) + bit; }',
        '    else r >>= 1u;',
        '    bit >>= 2u;',
        '  }',
        '  return int(r);',
        '}',
      );
    }
    if (ops.has(OP.ANGLE)) {
      lines.push(
        'int s88_angle(int a, int b) {',
        '  int dx = clamp(a, -65535, 65535);',
        '  int dy = clamp(b, -65535, 65535);',
        '  if (dx == 0 && dy == 0) return 0;',
        '  int ax = dx < 0 ? -dx : dx;',
        '  int ay = dy < 0 ? -dy : dy;',
        '  int oct = ax >= ay ? (32 * ay) / ax : 64 - (32 * ax) / ay;',
        '  int ang = dx >= 0 ? (dy < 0 ? 64 - oct : 64 + oct) : (dy >= 0 ? 192 - oct : 192 + oct);',
        '  return ang & 255;',
        '}',
      );
    }
    if (needHash) {
      lines.push(
        'uint s88_hash(uint x, uint y) {',
        '  uint h = (x * 0x9E3779B1u) ^ ((y + 0x7F4A7C15u) * 0x85EBCA77u);',
        '  h ^= h >> 15u;',
        '  h *= 0x2C1B3C6Du;',
        '  h ^= h >> 12u;',
        '  return h;',
        '}',
      );
    }
    if (ops.has(OP.ROLL)) {
      lines.push(
        'int s88_roll(int a, int draws) {',
        '  if (a <= 0) return 0;',
        '  uint st = uint(u0.w);',
        '  if (st == 0u) st = 1u;',
        '  for (int i = 0; i < draws; ++i) {',
        '    st ^= st << 13u;',
        '    st ^= st >> 17u;',
        '    st ^= st << 5u;',
        '  }',
        '  return int(st % uint(a));',
        '}',
      );
    }
    if (ops.has(OP.RAMP)) {
      lines.push(
        'int s88_ramp(int a, int imm) {',
        '  uint u = uint(imm);',
        '  int start = int(u & 255u);',
        '  int len = int((u >> 8u) & 255u) + 1;',
        '  int rise = int((u >> 16u) ^ 0x8000u) - 32768;',
        '  if (a <= start) return 0;',
        '  if (a >= start + len) return rise;',
        '  return s88_div((a - start) * rise, len);',
        '}',
      );
    }
    if (ops.has(OP.READ)) {
      lines.push(
        'int s88_read(int a, int b) {',
        '  if (u1.z == 0 || a < 0 || a >= u1.x || b < 0 || b >= u1.y) return 0;',
        '  float c = texelFetch(texSrc, ivec2(a, b), 0).r;',
        '  return int(c * 255.0 + 0.5) & 255;',
        '}',
      );
    }
    if (ops.has(OP.BOX2)) {
      lines.push(
        'int s88_box2(int a, int b) {',
        '  if (u1.z == 0) return 0;',
        '  uint ua = uint(a), ub = uint(b);',
        '  uint uw = uint(max(0, u1.x)), uh = uint(max(0, u1.y));',
        '  uint samples = 0u;',
        '  for (uint j = 0u; j < 4u; ++j) {',
        '    uint sx = ua + (j & 1u);',
        '    uint sy = ub + (j >> 1u);',
        '    if (sx < uw && sy < uh) {',
        '      float c = texelFetch(texSrc, ivec2(int(sx), int(sy)), 0).r;',
        '      uint idx = uint(c * 255.0 + 0.5) & 255u;',
        '      samples |= idx << (8u * j);',
        '    }',
        '  }',
        '  return int(samples);',
        '}',
      );
    }
    if (ops.has(OP.WIPE)) {
      lines.push(
        'int s88_wipe(int slot, int px, int py) {',
        '  if (slot < 0 || slot >= u4.z || px < 0 || px >= u1.x || py < 0 || py >= u1.y) return 0;',
        '  float c = texelFetch(texWipe, ivec2(px, py + slot * u1.y), 0).r;',
        '  return clamp(int(c * 255.0 + 0.5), 0, 255);',
        '}',
      );
    }
    if (ops.has(OP.FIT)) {
      lines.push(
        'int s88_fit(int v, int lo, int hi) {',
        '  if (lo >= hi || v <= lo) return 0;',
        '  if (v >= hi) return 255;',
        '  uint diff = uint(v) - uint(lo);',
        '  uint span = uint(hi) - uint(lo);',
        '  uint rLo = diff << 8u;',
        '  uint rHi = diff >> 24u;',
        '  uint b0 = rLo < diff ? 1u : 0u;',
        '  rLo -= diff;',
        '  rHi -= b0;',
        '  uint q = 0u;',
        '  for (int i = 7; i >= 0; --i) {',
        '    uint sh = uint(i);',
        '    uint tHi = sh > 0u ? (span >> (32u - sh)) : 0u;',
        '    uint tLo = span << sh;',
        '    if (rHi > tHi || (rHi == tHi && rLo >= tLo)) {',
        '      uint br = rLo < tLo ? 1u : 0u;',
        '      rLo -= tLo;',
        '      rHi -= tHi + br;',
        '      q |= 1u << sh;',
        '    }',
        '  }',
        '  return int(q);',
        '}',
      );
    }

    lines.push(
      'void main() {',
      '  vec2 uv = (u4.w & 2) != 0 ? vUv : vec2(vUv.x, 1.0 - vUv.y);',
      '  int wmax = max(1, u1.x) - 1;',
      '  int hmax = max(1, u1.y) - 1;',
      '  int px = clamp(int(floor(uv.x * float(u1.x))), 0, wmax);',
      '  int py = clamp(int(floor(uv.y * float(u1.y))), 0, hmax);',
      '  int R[16];',
      '  for (int ri = 0; ri < 16; ++ri) R[ri] = 0;',
    );

    for (const [op, d, a, b, imm] of p.px) {
      const ra = 'R[' + a + ']', rb = 'R[' + b + ']', rd = 'R[' + d + ']';
      switch (op) {
        case OP.CONST: lines.push('  ' + rd + ' = ' + glslI32(imm) + ';'); break;
        case OP.IN: lines.push('  ' + rd + ' = s88_in(' + imm + ', px, py);'); break;
        case OP.ADD: lines.push('  ' + rd + ' = int(uint(' + ra + ') + uint(' + rb + '));'); break;
        case OP.SUB: lines.push('  ' + rd + ' = int(uint(' + ra + ') - uint(' + rb + '));'); break;
        case OP.MUL: lines.push('  ' + rd + ' = int(uint(' + ra + ') * uint(' + rb + '));'); break;
        case OP.MULS: lines.push('  ' + rd + ' = s88_muls(' + ra + ', ' + rb + ');'); break;
        case OP.DIV: lines.push('  ' + rd + ' = s88_div(' + ra + ', ' + rb + ');'); break;
        case OP.MOD: lines.push('  ' + rd + ' = s88_mod(' + ra + ', ' + rb + ');'); break;
        case OP.AND: lines.push('  ' + rd + ' = ' + ra + ' & ' + rb + ';'); break;
        case OP.OR: lines.push('  ' + rd + ' = ' + ra + ' | ' + rb + ';'); break;
        case OP.XOR: lines.push('  ' + rd + ' = ' + ra + ' ^ ' + rb + ';'); break;
        case OP.SHL: lines.push('  ' + rd + ' = int(uint(' + ra + ') << ' + (imm & 31) + 'u);'); break;
        case OP.SHR: lines.push('  ' + rd + ' = s88_shr(' + ra + ', ' + (imm & 31) + 'u);'); break;
        case OP.SHRU: lines.push('  ' + rd + ' = int(uint(' + ra + ') >> ' + (imm & 31) + 'u);'); break;
        case OP.MIN: lines.push('  ' + rd + ' = min(' + ra + ', ' + rb + ');'); break;
        case OP.MAX: lines.push('  ' + rd + ' = max(' + ra + ', ' + rb + ');'); break;
        case OP.ABS: lines.push('  ' + rd + ' = ' + ra + ' < 0 ? int(0u - uint(' + ra + ')) : ' + ra + ';'); break;
        case OP.SIN: lines.push('  ' + rd + ' = S88_SIN8[uint(' + ra + ') & 255u];'); break;
        case OP.DIST: lines.push('  ' + rd + ' = s88_dist(' + ra + ', ' + rb + ');'); break;
        case OP.ANGLE: lines.push('  ' + rd + ' = s88_angle(' + ra + ', ' + rb + ');'); break;
        case OP.HASH: lines.push('  ' + rd + ' = int(s88_hash(uint(' + ra + '), uint(' + rb + ')) >> 24u);'); break;
        case OP.LT: lines.push('  ' + rd + ' = ' + ra + ' < ' + rb + ' ? 1 : 0;'); break;
        case OP.SEL: lines.push('  ' + rd + ' = R[' + imm + '] != 0 ? ' + ra + ' : ' + rb + ';'); break;
        case OP.READ: lines.push('  ' + rd + ' = s88_read(' + ra + ', ' + rb + ');'); break;
        case OP.WIPE: lines.push('  ' + rd + ' = s88_wipe(' + (m.wipeSlot.get(imm) ?? -1) + ', px, py);'); break;
        case OP.BOX2: lines.push('  ' + rd + ' = s88_box2(' + ra + ', ' + rb + ');'); break;
        case OP.ROLL: lines.push('  ' + rd + ' = s88_roll(' + ra + ', ' + imm + ');'); break;
        case OP.AVG: lines.push('  ' + rd + ' = s88_avg(' + ra + ', ' + rb + ');'); break;
        case OP.HASHLOW: lines.push('  ' + rd + ' = int(s88_hash(uint(' + ra + '), uint(' + rb + ')) & 255u);'); break;
        case OP.FIT: lines.push('  R[0] = s88_fit(' + ra + ', u4.x, u4.y);'); break;
        case OP.HASHMOD: lines.push('  ' + rd + ' = int(s88_hash(uint(' + ra + '), uint(' + rb + ')) % ' + (imm >>> 0) + 'u);'); break;
        case OP.RAMP: lines.push('  ' + rd + ' = s88_ramp(' + ra + ', ' + glslI32(imm) + ');'); break;
      }
      if (op === OP.FIT) break;
    }

    if (outMode === 'i32') {
      lines.push(
        '  uint rv = uint(R[0]);',
        '  outCol = vec4(float(rv & 255u), float((rv >> 8u) & 255u), float((rv >> 16u) & 255u), float((rv >> 24u) & 255u)) / 255.0;',
      );
    } else if (outMode === 'index') {
      if (p.kind === 'WIPE') {
        lines.push('  float g = float(clamp(R[0], 0, 255)) / 255.0;', '  outCol = vec4(g, g, g, 1.0);');
      } else if (m.usesBox2) {
        lines.push(
          '  uint rv = uint(R[0]);',
          '  outCol = vec4(float(rv & 255u), float((rv >> 8u) & 255u), float((rv >> 16u) & 255u), float((rv >> 24u) & 255u)) / 255.0;',
        );
      } else {
        lines.push('  float g = float(uint(R[0]) & 255u) / 255.0;', '  outCol = vec4(g, g, g, 1.0);');
      }
    } else if (p.kind === 'WIPE') {
      lines.push('  float g = float(clamp(R[0], 0, 255)) / 255.0;', '  outCol = vec4(g, g, g, 1.0);');
    } else if (m.usesBox2) {
      lines.push(
        '  uint packed = uint(R[0]);',
        '  int sr = 0, sg = 0, sb = 0, sn = 0;',
        '  for (uint j = 0u; j < 4u; ++j) {',
        '    int idx = int((packed >> (8u * j)) & 255u);',
        '    if (u1.w != 0 && idx == 0) continue;',
        '    vec4 c = texelFetch(texPal, ivec2(idx, 0), 0);',
        '    sr += int(c.r * 255.0 + 0.5) >> 3;',
        '    sg += int(c.g * 255.0 + 0.5) >> 3;',
        '    sb += int(c.b * 255.0 + 0.5) >> 3;',
        '    sn += 1;',
        '  }',
        '  if (sn == 0) { outCol = vec4(0.0, 0.0, 0.0, 0.0); } else {',
        '    int r5 = (sr + sn / 2) / sn, g5 = (sg + sn / 2) / sn, b5 = (sb + sn / 2) / sn;',
        '    outCol = vec4(float((r5 << 3) | (r5 >> 2)) / 255.0, float((g5 << 3) | (g5 >> 2)) / 255.0, float((b5 << 3) | (b5 >> 2)) / 255.0, u1.w != 0 ? float(sn) * 0.25 : 1.0);',
        '  }',
      );
    } else {
      lines.push(
        '  int idx = int(uint(R[0]) & 255u);',
        p.kind === 'FX' ? '  if (u1.w != 0 && idx == 0) { outCol = vec4(0.0, 0.0, 0.0, 0.0); return; }' : '',
        '  outCol = texelFetch(texPal, ivec2(idx, 0), 0);',
      );
    }
    lines.push('}');
    return lines.filter(l => l !== '').join('\n') + '\n';
  }

  window.S88PixShader = {
    OP_NAMES,
    SIN8,
    normalizeProg,
    meta,
    signature,
    paletteRGBA,
    fitBounds,
    packUniforms,
    toWGSL,
    toGLSL,
  };
})();
