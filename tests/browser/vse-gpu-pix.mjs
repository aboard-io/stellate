// Live browser verification for S88PixShader + S88VideoGPU compiled PixProg pipelines.
// Tests BOTH WebGL2 (GLSL ES 3.00) AND WebGPU (WGSL, when navigator.gpu is available) on live Chromium:
//   - real SPL pictures (lava.spl at full 320x200, tunnel.spl with black:true)
//   - exact 32-bit integer arithmetic across all opcodes (HASH, HASHLOW, HASHMOD, ANGLE, DIST, SIN,
//     MOD, DIV, MULS, AVG, ABS, ROLL, SHR, SHRU, SHL, RAMP, MUL, I_SEED, LT, SEL, INT32_MIN/MAX)
//   - PX_READ FX (MIRROR + out-of-bounds shift) and PX_BOX2 FX (MONITOR WALL)
//   - PX_WIPE multi-slot + PX_FIT full signed range
//   - renderPix 2D canvas blit + renderPixChain (LAVA -> MIRROR) + LRU pipeline cache (cap 32)
//   NODE_PATH=<playwright> node tests/browser/vse-gpu-pix.mjs
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

async function runSuite(browser, forceBackend) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (forceBackend === 'WEBGL2') {
    await ctx.addInitScript(() => {
      try { Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true }); } catch {}
    });
  }
  const page = await ctx.newPage();
  const errors = [];
  const warnings = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  page.on('console', m => {
    if (m.type() === 'error') { errors.push('console.error: ' + m.text()); console.error(`[${forceBackend}]`, m.text()); }
    else if (m.type() === 'warning' && /S88VideoGPU|GLSL|WGSL|shader|WebGPU|Dawn/i.test(m.text())) {
      warnings.push(m.text());
      console.warn(`[${forceBackend}] WARN:`, m.text());
    }
  });

  await page.goto(home());
  await page.waitForFunction(() => !!(window.S88Pix && window.S88PixShader), null, { timeout: 60000 });
  await page.addScriptTag({ path: new URL('../../ui/video-gpu.js', import.meta.url).pathname });
  await page.waitForFunction(() => !!window.S88VideoGPU, null, { timeout: 10000 });

  const report = await page.evaluate(async (expectedBackend) => {
    const Pix = window.S88Pix;
    const PS = window.S88PixShader;
    const GPU = window.S88VideoGPU;
    const OP = Object.fromEntries(Pix.OPS.map((o, i) => [o[0], i]));

    GPU.ensureInit();
    await new Promise(r => setTimeout(r, 200));
    const info = GPU.getInfo();
    if (!info.ready) return { skipped: true, reason: 'no GPU backend' };
    if (expectedBackend === 'WEBGPU' && info.backend !== 'WEBGPU') return { skipped: true, reason: 'WebGPU unavailable' };
    if (expectedBackend === 'WEBGL2' && info.backend !== 'WEBGL2') throw new Error('Expected WEBGL2, got ' + info.backend);

    const results = [];
    const expectExactRGBA = async (label, prog, pctx, w, h, expectedFn) => {
      const got = await GPU.readPix(prog, Object.assign({}, pctx, { w, h, output: 'rgba' }), w, h);
      if (!got || got.length !== w * h * 4) throw new Error(label + ': readPix returned bad buffer');
      let bad = 0, first = null;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const exp = expectedFn(x, y);
          const o = (y * w + x) * 4;
          if (got[o] !== exp[0] || got[o + 1] !== exp[1] || got[o + 2] !== exp[2] || got[o + 3] !== exp[3]) {
            if (!first) first = { x, y, got: [got[o], got[o + 1], got[o + 2], got[o + 3]], exp };
            bad++;
          }
        }
      }
      results.push({ label, pixels: w * h, bad });
      if (bad > 0) throw new Error(label + ' had ' + bad + ' mismatched pixels; first=' + JSON.stringify(first));
    };

    const expectExactI32 = async (label, prog, pctx, w, h) => {
      const got = await GPU.readPix(prog, Object.assign({}, pctx, { w, h, output: 'i32' }), w, h);
      if (!got || got.length !== w * h * 4) throw new Error(label + ': readPix(i32) bad buffer');
      let bad = 0, first = null;
      const cpuSrc = pctx.src instanceof Uint8Array ? (sx, sy) => pctx.src[sy * w + sx] : pctx.src;
      const c = Object.assign({}, pctx, { w, h, src: cpuSrc });
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const exp = Pix.run(prog, c, x, y) | 0;
          const o = (y * w + x) * 4;
          const g = (got[o] | (got[o + 1] << 8) | (got[o + 2] << 16) | (got[o + 3] << 24)) | 0;
          if (g !== exp) {
            if (!first) first = { x, y, got: g, exp, gotBytes: [got[o], got[o + 1], got[o + 2], got[o + 3]] };
            bad++;
          }
        }
      }
      results.push({ label, pixels: w * h, bad });
      if (bad > 0) throw new Error(label + ' had ' + bad + ' mismatched i32 pixels; first=' + JSON.stringify(first));
    };

    // 1. Real ui/spl/pictures/lava.spl at full 320x200
    const lava = Pix.compile(Pix.GEN_OWN.LAVA.graph, 'LAVA').prog;
    const lavaCtx = { t: 17, note: 62, speed: 64, seed: 42, k: [160, 60, 250, 0, 0, 0, 0, 0], w: 320, h: 200 };
    const lavaPal = PS.paletteRGBA(lava, lavaCtx);
    await expectExactRGBA('lava.spl 320x200 RGBA', lava, lavaCtx, 320, 200, (x, y) => {
      const idx = Pix.run(lava, lavaCtx, x, y) & 255;
      const o = idx * 4;
      return [lavaPal[o], lavaPal[o + 1], lavaPal[o + 2], lavaPal[o + 3]];
    });

    // Verify renderPix canvas blit (WebGL2 synchronous readback; headless SwiftShader WebGPU returns
    // blank on drawImage(webgpuCanvas) even for opaque clears, so WebGPU pixel equality uses readPix above).
    const target = document.createElement('canvas');
    target.width = 320; target.height = 200;
    const drawn = GPU.renderPix(lava, lavaCtx, target);
    if (!drawn) throw new Error('renderPix returned null');
    if (info.backend === 'WEBGL2') {
      const id = target.getContext('2d').getImageData(0, 0, 320, 200).data;
      for (let i = 0; i < 64000; i += 257) {
        const x = i % 320, y = (i / 320) | 0;
        const idx = Pix.run(lava, lavaCtx, x, y) & 255;
        const o = i * 4, p = idx * 4;
        if (id[o] !== lavaPal[p] || id[o + 1] !== lavaPal[p + 1] || id[o + 2] !== lavaPal[p + 2] || id[o + 3] !== 255) {
          throw new Error('renderPix canvas blit mismatch at ' + x + ',' + y);
        }
      }
      results.push({ label: 'renderPix 2D canvas blit', pixels: 250, bad: 0 });
    }

    // 2. Real TUNNEL (black: true) at 160x100
    const tunnel = Pix.compile(Pix.GEN_OWN.TUNNEL.graph, 'TUNNEL').prog;
    const tunCtx = { t: 9, note: 60, speed: 64, seed: 7, k: [20, 20, 0, 0, 0, 0, 0, 0], w: 160, h: 100 };
    const tunPal = PS.paletteRGBA(tunnel, tunCtx);
    await expectExactRGBA('tunnel.spl black:true 160x100', tunnel, tunCtx, 160, 100, (x, y) => {
      const idx = Pix.run(tunnel, tunCtx, x, y) & 255;
      return [tunPal[idx * 4], tunPal[idx * 4 + 1], tunPal[idx * 4 + 2], tunPal[idx * 4 + 3]];
    });

    // 3. HASH + HASHLOW + HASHMOD + ANGLE + DIST + SIN + floored MOD (negative divisor) as exact i32
    const mathProg = {
      pix: 1, kind: 'GEN', pal: 0,
      px: [
        [OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1],
        [OP.CONST, 3, 0, 0, 32], [OP.SUB, 4, 1, 3, 0],
        [OP.CONST, 5, 0, 0, 20], [OP.SUB, 6, 2, 5, 0],
        [OP.DIST, 7, 4, 6, 0], [OP.ANGLE, 8, 4, 6, 0], [OP.SIN, 9, 8, 0, 0],
        [OP.HASH, 10, 4, 6, 0], [OP.HASHLOW, 11, 4, 6, 0], [OP.HASHMOD, 12, 4, 6, 73],
        [OP.CONST, 13, 0, 0, -17], [OP.MOD, 14, 9, 13, 0],
        [OP.ADD, 15, 7, 8, 0], [OP.ADD, 15, 15, 10, 0],
        [OP.ADD, 15, 15, 11, 0], [OP.ADD, 15, 15, 12, 0], [OP.ADD, 0, 15, 14, 0],
      ],
    };
    await expectExactI32('HASH/ANGLE/DIST/SIN/MOD i32 64x40', mathProg, { t: 3, seed: 0x9ABCDEF0, k: [0, 0, 0, 0, 0, 0, 0, 0] }, 64, 40);

    // 4. 32-bit wrapping & extreme edge cases split across two <=64-instruction programs
    const edgeProgA = {
      pix: 1, kind: 'GEN', pal: 0,
      px: [
        [OP.IN, 1, 0, 0, 0],
        [OP.CONST, 2, 0, 0, -2147483648],
        [OP.CONST, 3, 0, 0, 2147483647],
        [OP.CONST, 4, 0, 0, -1],
        [OP.CONST, 5, 0, 0, 0],
        [OP.CONST, 6, 0, 0, 1],
        [OP.CONST, 7, 0, 0, -257],
        [OP.DIV, 0, 3, 5, 0],
        [OP.CONST, 15, 0, 0, 0], [OP.LT, 14, 15, 1, 0],
        [OP.DIV, 13, 2, 4, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 1], [OP.LT, 14, 15, 1, 0],
        [OP.MOD, 13, 3, 5, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 2], [OP.LT, 14, 15, 1, 0],
        [OP.MOD, 13, 2, 4, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 3], [OP.LT, 14, 15, 1, 0],
        [OP.MULS, 13, 7, 6, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 4], [OP.LT, 14, 15, 1, 0],
        [OP.MULS, 13, 2, 3, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 5], [OP.LT, 14, 15, 1, 0],
        [OP.AVG, 13, 2, 6, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 6], [OP.LT, 14, 15, 1, 0],
        [OP.AVG, 13, 3, 3, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 7], [OP.LT, 14, 15, 1, 0],
        [OP.AVG, 13, 4, 7, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 8], [OP.LT, 14, 15, 1, 0],
        [OP.AVG, 13, 2, 3, 0], [OP.SEL, 0, 13, 0, 14],
      ],
    };
    const edgeProgB = {
      pix: 1, kind: 'GEN', pal: 0,
      px: [
        [OP.IN, 1, 0, 0, 0],
        [OP.IN, 8, 0, 0, 1],
        [OP.CONST, 2, 0, 0, -2147483648],
        [OP.CONST, 3, 0, 0, 2147483647],
        [OP.CONST, 4, 0, 0, -1],
        [OP.CONST, 7, 0, 0, -257],
        [OP.ABS, 0, 2, 0, 0],
        [OP.CONST, 15, 0, 0, 0], [OP.LT, 14, 15, 1, 0],
        [OP.ROLL, 13, 3, 0, 3], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 1], [OP.LT, 14, 15, 1, 0],
        [OP.SHR, 13, 7, 0, 2], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 2], [OP.LT, 14, 15, 1, 0],
        [OP.SHRU, 13, 7, 0, 2], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 3], [OP.LT, 14, 15, 1, 0],
        [OP.RAMP, 13, 8, 0, 2 | (9 << 8) | ((-120 & 0xFFFF) << 16)], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 4], [OP.LT, 14, 15, 1, 0],
        [OP.CONST, 13, 0, 0, 256], [OP.MOD, 13, 4, 13, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 5], [OP.LT, 14, 15, 1, 0],
        [OP.MUL, 13, 3, 3, 0], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 6], [OP.LT, 14, 15, 1, 0],
        [OP.IN, 13, 0, 0, 7], [OP.SEL, 0, 13, 0, 14],
        [OP.CONST, 15, 0, 0, 7], [OP.LT, 14, 15, 1, 0],
        [OP.SHL, 13, 4, 0, 31], [OP.SEL, 0, 13, 0, 14],
      ],
    };
    await expectExactI32('32-bit edge cases A (DIV/MOD/MULS/AVG)', edgeProgA, { t: 0, seed: 0xFEDCBA98 }, 12, 16);
    await expectExactI32('32-bit edge cases B (ABS/ROLL/SHR/SHRU/RAMP/MUL/SEED)', edgeProgB, { t: 0, seed: 0xFEDCBA98 }, 12, 16);

    // 5. PX_READ FX (MIRROR + out-of-bounds shift) and PX_BOX2 FX (MONITOR WALL)
    const fw = 64, fh = 40;
    const srcIdx = new Uint8Array(fw * fh);
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) srcIdx[y * fw + x] = (x * 7 + y * 13) & 255;
    const srcFn = (x, y) => srcIdx[y * fw + x];
    const mirrorFx = Pix.compile(Pix.FX_OWN.MIRROR.graph, 'MIRROR').prog;
    const fxPal = PS.paletteRGBA(lava, lavaCtx);
    await expectExactRGBA('PX_READ FX MIRROR 64x40', mirrorFx, { src: srcIdx, palette: fxPal, w: fw, h: fh }, fw, fh, (x, y) => {
      const idx = Pix.run(mirrorFx, { src: srcFn, w: fw, h: fh }, x, y) & 255;
      return [fxPal[idx * 4], fxPal[idx * 4 + 1], fxPal[idx * 4 + 2], fxPal[idx * 4 + 3]];
    });

    const shiftReadFx = {
      pix: 1, kind: 'FX', pal: 0,
      px: [
        [OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1],
        [OP.CONST, 3, 0, 0, 10],
        [OP.SUB, 1, 1, 3, 0], [OP.SUB, 2, 2, 3, 0],
        [OP.READ, 0, 1, 2, 0],
      ],
    };
    await expectExactI32('PX_READ FX out-of-bounds 64x40', shiftReadFx, { src: srcIdx }, fw, fh);

    const wallFx = Pix.compile(Pix.FX_OWN['MONITOR WALL'].graph, 'MONITOR WALL').prog;
    await expectExactI32('PX_BOX2 FX MONITOR WALL 64x40', wallFx, { src: srcIdx }, fw, fh);

    // 6. PX_WIPE & PX_FIT (INT32_MIN..wrapping)
    const wipeFn = (id, x, y) => ((x * 3 + y * 5 + id * 11) & 255);
    const wipeProg = {
      pix: 1, kind: 'WIPE', pal: 0,
      px: [[OP.WIPE, 1, 0, 0, 8], [OP.WIPE, 2, 0, 0, 21], [OP.AVG, 0, 1, 2, 0]],
    };
    await expectExactI32('PX_WIPE multi-slot 64x40', wipeProg, { wipe: wipeFn }, fw, fh);

    const fitProg = {
      pix: 1, kind: 'WIPE', pal: 0,
      px: [
        [OP.IN, 1, 0, 0, 0],
        [OP.CONST, 2, 0, 0, -2147483648],
        [OP.CONST, 3, 0, 0, 100000000],
        [OP.MUL, 4, 1, 3, 0],
        [OP.ADD, 4, 4, 2, 0],
        [OP.FIT, 0, 4, 0, 0],
      ],
    };
    const fitCtx = { w: 48, h: 16 };
    const [lo, hi] = PS.fitBounds(fitProg, fitCtx);
    await expectExactRGBA('PX_FIT INT32_MIN..wrapping 48x16', fitProg, Object.assign({}, fitCtx, { fit: [lo, hi] }), 48, 16, (x, y) => {
      const v = (Math.imul(x, 100000000) + (-2147483648)) | 0;
      const s = lo === hi ? 0 : Math.max(0, Math.min(255, Number((BigInt(v) - BigInt(lo)) * 255n / (BigInt(hi) - BigInt(lo)))));
      return [s, s, s, 255];
    });

    // 7. renderPixChain: LAVA (GEN) -> MIRROR (FX)
    const chainCanvas = document.createElement('canvas');
    chainCanvas.width = 64; chainCanvas.height = 40;
    const chainRes = GPU.renderPixChain(lava, mirrorFx, Object.assign({}, lavaCtx, { w: 64, h: 40 }), chainCanvas);
    if (!chainRes) throw new Error('renderPixChain returned null');
    if (info.backend === 'WEBGL2') {
      const cdata = chainCanvas.getContext('2d').getImageData(0, 0, 64, 40).data;
      const lavaSmallCtx = Object.assign({}, lavaCtx, { w: 64, h: 40 });
      let cbad = 0;
      for (let y = 0; y < 40; y++) {
        for (let x = 0; x < 64; x++) {
          const idx = Pix.run(mirrorFx, { w: 64, h: 40, src: (sx, sy) => Pix.run(lava, lavaSmallCtx, sx, sy) & 255 }, x, y) & 255;
          const o = (y * 64 + x) * 4, p = idx * 4;
          if (cdata[o] !== lavaPal[p] || cdata[o + 1] !== lavaPal[p + 1] || cdata[o + 2] !== lavaPal[p + 2] || cdata[o + 3] !== 255) cbad++;
        }
      }
      if (cbad) throw new Error('renderPixChain LAVA->MIRROR had ' + cbad + ' mismatches');
      results.push({ label: 'renderPixChain LAVA->MIRROR 64x40', pixels: 2560, bad: 0 });
    }

    // 8. LRU pipeline cache reuse & cap (32 entries max)
    const c1 = GPU.compilePix(lava);
    const c2 = GPU.compilePix(Object.assign({}, lava, { name: 'LAVA_COPY', pal: 4 }));
    if (c1 !== c2) throw new Error('Expected LRU cache hit for identical signature');
    for (let i = 0; i < 40; i++) {
      GPU.compilePix({ pix: 1, kind: 'GEN', pal: 0, px: [[OP.CONST, 0, 0, 0, i]] });
    }
    const afterInfo = GPU.getInfo();
    if (afterInfo.pixCacheSize > 32) throw new Error('LRU cache exceeded 32: ' + afterInfo.pixCacheSize);

    return { skipped: false, backend: info.backend, adapterName: info.adapterName, cacheSize: afterInfo.pixCacheSize, results };
  }, forceBackend);

  await ctx.close();
  assert.deepEqual(warnings, [], `${forceBackend} shader warnings: ` + warnings.join('; '));
  assert.deepEqual(errors, [], `${forceBackend} page/console errors: ` + errors.join('; '));
  if (report.skipped) {
    console.log(`SKIP vse-gpu-pix [${forceBackend}]: ${report.reason}`);
    return false;
  }
  console.log(`PASS vse-gpu-pix [${report.backend}: ${report.adapterName}, cache=${report.cacheSize}]`);
  for (const r of report.results) console.log(`  ok   ${r.label} (${r.pixels} px exact)`);
  return true;
}

const browser = await chromium.launch({
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--enable-unsafe-webgpu',
  ],
});

try {
  const ranGL = await runSuite(browser, 'WEBGL2');
  assert.ok(ranGL, 'WebGL2 suite must execute');
  await runSuite(browser, 'WEBGPU');
} finally {
  await browser.close();
}
