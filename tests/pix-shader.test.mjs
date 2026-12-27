// Unit tests for S88PixShader (ui/os/video/pix-shader.js) and encoder.js prefer-hardware negotiation.
//   node tests/pix-shader.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// Minimal browser-like global so ui/os scripts load identically to ui/script.html.
globalThis.window = globalThis;
const loadUI = rel => new Function(readFileSync(join(root, 'ui', rel), 'utf8'))();

loadUI('os/core/micro-pix.js');
loadUI('os/core/micro-pictures.js');
loadUI('os/core/spl.js');
loadUI('os/video/pix-shader.js');

const Pix = globalThis.S88Pix;
const PS = globalThis.S88PixShader;
const Spl = globalThis.S88Spl;
const OP = Object.fromEntries(Pix.OPS.map((o, i) => [o[0], i]));

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok   ' + name); };

// 1. All 32 opcodes match C++ Pix.h order and compile to both WGSL and GLSL ES 3.00.
test('all 32 opcodes match S88Pix.OPS and compile to WGSL + GLSL', () => {
  assert.equal(PS.OP_NAMES.length, 32);
  assert.deepEqual(PS.OP_NAMES, Pix.OPS.map(o => o[0]));

  const genProg = {
    pix: 1, kind: 'GEN', pal: 1, black: true, name: 'ALLOPS_GEN',
    px: [
      [OP.CONST, 1, 0, 0, -2147483648], // INT32_MIN literal check
      [OP.IN, 2, 0, 0, 0],     // I_X
      [OP.IN, 3, 0, 0, 1],     // I_Y
      [OP.IN, 4, 0, 0, 2],     // I_T
      [OP.IN, 5, 0, 0, 3],     // I_NOTE
      [OP.IN, 6, 0, 0, 4],     // I_SPEED
      [OP.IN, 7, 0, 0, 5],     // I_W
      [OP.IN, 8, 0, 0, 6],     // I_H
      [OP.IN, 9, 0, 0, 7],     // I_SEED
      [OP.IN, 10, 0, 0, 8],    // I_K0
      [OP.IN, 11, 0, 0, 15],   // I_K7
      [OP.ADD, 12, 2, 3, 0],
      [OP.SUB, 13, 12, 4, 0],
      [OP.MUL, 14, 13, 6, 0],
      [OP.MULS, 14, 14, 10, 0],
      [OP.DIV, 14, 14, 5, 0],
      [OP.MOD, 14, 14, 7, 0],
      [OP.AND, 14, 14, 8, 0],
      [OP.OR, 14, 14, 9, 0],
      [OP.XOR, 14, 14, 11, 0],
      [OP.SHL, 14, 14, 0, 3],
      [OP.SHR, 14, 14, 0, 2],
      [OP.SHRU, 14, 14, 0, 1],
      [OP.MIN, 14, 14, 12, 0],
      [OP.MAX, 14, 14, 13, 0],
      [OP.ABS, 14, 1, 0, 0],
      [OP.SIN, 14, 14, 0, 0],
      [OP.DIST, 14, 2, 3, 0],
      [OP.ANGLE, 14, 2, 3, 0],
      [OP.HASH, 15, 2, 3, 0],
      [OP.HASHLOW, 15, 15, 3, 0],
      [OP.HASHMOD, 15, 15, 2, 97],
      [OP.ROLL, 15, 15, 0, 4],
      [OP.AVG, 15, 14, 15, 0],
      [OP.RAMP, 15, 15, 0, 10 | (15 << 8) | ((-120 & 0xFFFF) << 16)],
      [OP.LT, 12, 15, 14, 0],
      [OP.SEL, 13, 15, 14, 12],
      [OP.WIPE, 0, 0, 0, 8],
    ],
  };
  assert.equal(Pix.verify(genProg).ok, true);
  const wgsl = PS.toWGSL(genProg, { includeVert: true });
  const glsl = PS.toGLSL(genProg);

  assert.match(wgsl, /@vertex fn vs_main/);
  assert.match(wgsl, /@fragment fn fs_pix/);
  assert.match(wgsl, /const S88_SIN8: array<i32, 256>/);
  assert.match(wgsl, /bitcast<i32>\(0x80000000u\)/);
  assert.doesNotMatch(wgsl, /(?<!\w)-2147483648\b/);
  for (const fn of ['s88_in', 's88_muls', 's88_div', 's88_mod', 's88_shr', 's88_dist', 's88_angle', 's88_hash', 's88_roll', 's88_avg', 's88_ramp', 's88_wipe']) {
    assert.ok(wgsl.includes('fn ' + fn + '('), 'WGSL missing helper ' + fn);
    assert.ok(glsl.includes(fn + '('), 'GLSL missing helper ' + fn);
  }
  assert.match(glsl, /^#version 300 es\nprecision highp float;\nprecision highp int;/);
  assert.match(glsl, /const int S88_SIN8\[256\]/);
  assert.match(glsl, /\(-2147483647 - 1\)/);
  assert.doesNotMatch(glsl, /(?<!\w)-2147483648\b/);

  // Verify FX ops (READ, BOX2) and WIPE op (FIT).
  const fxRead = { kind: 'FX', pal: 0, px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.READ, 0, 1, 2, 0]] };
  const fxBox2 = { kind: 'FX', pal: 0, px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.BOX2, 0, 1, 2, 0]] };
  const wipeFit = { kind: 'WIPE', pal: 0, px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.ADD, 1, 1, 2, 0], [OP.FIT, 0, 1, 0, 0]] };
  assert.ok(PS.toWGSL(fxRead).includes('fn s88_read('));
  assert.ok(PS.toGLSL(fxRead).includes('int s88_read('));
  assert.ok(PS.toWGSL(fxBox2).includes('fn s88_box2('));
  assert.ok(PS.toGLSL(fxBox2).includes('int s88_box2('));
  assert.ok(PS.toWGSL(wipeFit).includes('fn s88_fit('));
  assert.ok(PS.toGLSL(wipeFit).includes('int s88_fit('));

  // Encoded integer array form (Pix.encode).
  const enc = Pix.encode(fxRead);
  assert.equal(PS.signature(enc), PS.signature(fxRead));
});

// 2. Signature stability & cache invalidation rules.
test('signature() is stable across metadata/palette changes and sensitive to code/kind/output', () => {
  const a = { kind: 'GEN', pal: 1, black: false, name: 'A', px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.XOR, 0, 1, 2, 0]] };
  const b = { kind: 'GEN', pal: 5, black: true, name: 'B', px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.XOR, 0, 1, 2, 0]] };
  const c = { kind: 'GEN', pal: 1, black: false, name: 'A', px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.AND, 0, 1, 2, 0]] };
  const d = { kind: 'WIPE', pal: 0, black: false, name: 'A', px: [[OP.IN, 1, 0, 0, 0], [OP.IN, 2, 0, 0, 1], [OP.XOR, 0, 1, 2, 0]] };
  assert.equal(PS.signature(a), PS.signature(b));
  assert.notEqual(PS.signature(a), PS.signature(c));
  assert.notEqual(PS.signature(a), PS.signature(d));
  assert.notEqual(PS.signature(a, { output: 'rgba' }), PS.signature(a, { output: 'i32' }));
  assert.notEqual(PS.signature(a, { output: 'rgba' }), PS.signature(a, { output: 'index' }));
});

// 3. Real SPL picture ui/spl/pictures/lava.spl parses and compiles to WGSL + GLSL.
test('ui/spl/pictures/lava.spl compiles identically to GEN_OWN.LAVA and emits WGSL + GLSL', () => {
  const src = readFileSync(join(root, 'ui', 'spl', 'pictures', 'lava.spl'), 'utf8');
  const parsed = Spl.parse(src);
  assert.equal(parsed.error, undefined);
  const cmd = parsed.prog.find(c => c.id === 'design.pixel');
  assert.ok(cmd, 'lava.spl has design.pixel');
  const args = Pix.literalArgs(cmd.args);
  const graph = Pix.patch(args);
  const built = Pix.compile(graph, args.name);
  assert.equal(built.ok, true, built.error);

  const ownBuilt = Pix.compile(Pix.GEN_OWN.LAVA.graph, 'LAVA');
  assert.equal(ownBuilt.ok, true);
  assert.equal(PS.signature(built.prog), PS.signature(ownBuilt.prog));

  const wgsl = PS.toWGSL(built.prog);
  const glsl = PS.toGLSL(built.prog);
  assert.ok(wgsl.includes('fn s88_roll(') && wgsl.includes('S88_SIN8') && wgsl.includes('fn s88_ramp('));
  assert.ok(glsl.includes('int s88_roll(') && glsl.includes('S88_SIN8') && glsl.includes('int s88_ramp('));
  assert.equal(PS.meta(built.prog).pal, 1); // FIRE

  // Also compile EVERY built-in GEN_OWN / FX_OWN / WIPE_OWN SPL picture.
  let total = 0;
  for (const [table, want] of [[Pix.GEN_OWN, 'GEN'], [Pix.FX_OWN, 'FX'], [Pix.WIPE_OWN, 'WIPE']]) {
    for (const [name, entry] of Object.entries(table)) {
      const r = Pix.compile(entry.graph, name, want === 'WIPE' ? 'WIPE' : undefined);
      assert.equal(r.ok, true, want + ' ' + name + ': ' + r.error);
      const w = PS.toWGSL(r.prog), g = PS.toGLSL(r.prog);
      assert.ok(w.includes('@fragment fn fs_pix') && g.includes('#version 300 es'), name);
      total++;
    }
  }
  assert.ok(total >= 20, 'compiled ' + total + ' SPL pictures');
});

// 4. Palette, black reservation, hue rotation, and all 256 SIN8 values match vse88.wasm.
const VSE88 = require(join(root, 'ui', 'vse88.js'));
const vse = await VSE88({ wasmBinary: readFileSync(join(root, 'ui', 'vse88.wasm')), print() {}, printErr() {} });

test('SIN8 LUT, paletteRGBA, black index, and packUniforms match Pix/vse88.wasm', () => {
  // Verify all 256 SIN8 entries against vse88.wasm via PX_SIN.
  for (let i = 0; i < 256; i++) {
    const p = { kind: 'GEN', pal: 0, px: [[OP.CONST, 1, 0, 0, i], [OP.SIN, 0, 1, 0, 0]] };
    const enc = Pix.encode(p);
    vse.HEAP32.set(enc, vse._vse_ibuf() >> 2);
    assert.equal(vse._vse_pix_eval(enc.length, 0, 0, 0), PS.SIN8[i], 'SIN8[' + i + ']');
  }

  // Verify black reservation overrides index 0 after note hue rotation.
  const progBlack = { kind: 'GEN', pal: 2, black: true, px: [[OP.CONST, 0, 0, 0, 0]] };
  const pBlack = PS.paletteRGBA(progBlack, { seed: 7, note: 65 });
  assert.deepEqual([...pBlack.subarray(0, 4)], [0, 0, 0, 255]);
  const progNoBlack = { kind: 'GEN', pal: 2, black: false, px: [[OP.CONST, 0, 0, 0, 0]] };
  const pNoBlack = PS.paletteRGBA(progNoBlack, { seed: 7, note: 65 });
  assert.notEqual(pNoBlack[0] + pNoBlack[1] + pNoBlack[2], 0);

  // Verify full 32-bit seed preservation for PX_ROLL while I_SEED masks to 31 bits.
  const u = new Int32Array(20);
  PS.packUniforms(u, progBlack, { t: 9, note: 60, speed: 96, seed: 0x9ABCDEF0, k: [1, 2, 3, 4, 5, 6, 7, 8], w: 320, h: 200 });
  assert.equal(u[0], 9);
  assert.equal(u[1], 60);
  assert.equal(u[2], 96);
  assert.equal(u[3] >>> 0, 0x9ABCDEF0);
  assert.equal(u[4], 320);
  assert.equal(u[5], 200);
  assert.deepEqual([...u.subarray(8, 16)], [1, 2, 3, 4, 5, 6, 7, 8]);

  // Verify PX_FIT bounds across full signed range [INT32_MIN, INT32_MAX].
  const extremeFit = {
    kind: 'WIPE', pal: 0,
    px: [
      [OP.IN, 1, 0, 0, 0],
      [OP.CONST, 2, 0, 0, -2147483648],
      [OP.CONST, 3, 0, 0, 2147483647],
      [OP.SEL, 4, 3, 2, 1],
      [OP.FIT, 0, 4, 0, 0],
    ],
  };
  assert.deepEqual(PS.fitBounds(extremeFit, { w: 4, h: 2 }), [-2147483648, 2147483647]);

  // Verify lava.spl palette + pixel match against vse88.wasm on a frame.
  const lava = Pix.compile(Pix.GEN_OWN.LAVA.graph, 'LAVA').prog;
  const lavaEnc = Pix.encode(lava);
  vse._vse_size(0);
  vse._vse_init(30);
  vse.HEAP32.set(lavaEnc, vse._vse_ibuf() >> 2);
  assert.equal(vse._vse_prog(0, 0, lavaEnc.length), 1);
  vse._vse_set(0, 0, 14); // GEN.USER
  vse._vse_set(0, 1, 1);  // SEED
  vse._vse_set(0, 2, 64); // SPEED
  vse._vse_set(0, 3, 255); // FADER
  vse._vse_set(0, 28, 160); // K0
  vse._vse_set(0, 29, 60);  // K1
  vse._vse_set(0, 30, 250); // K2
  vse._vse_master(8, 12);   // PREVIEW_FRAME = 12
  vse._vse_tick();
  const ptr = vse._vse_rgba();
  const wasmRgba = vse.HEAPU8.subarray(ptr, ptr + 320 * 200 * 4);
  const pal = PS.paletteRGBA(lava, { seed: 1, note: -1 });
  const ctx = { t: 12, note: -1, speed: 64, seed: 1, k: [160, 60, 250, 0, 0, 0, 0, 0], w: 320, h: 200 };
  for (let y = 0; y < 200; y += 17) {
    for (let x = 0; x < 320; x += 19) {
      const idx = Pix.run(lava, ctx, x, y) & 255;
      const o = (y * 320 + x) * 4;
      assert.deepEqual([wasmRgba[o], wasmRgba[o + 1], wasmRgba[o + 2], wasmRgba[o + 3]], [...pal.subarray(idx * 4, idx * 4 + 4)], `lava (${x},${y})`);
    }
  }
});

// 5. encoder.js hardwareAcceleration: 'prefer-hardware' negotiation & fallbacks.
async function runEncoderTest(name, opts) {
  const configured = [];
  const asked = [];
  const mockHost = {};
  const fakeWindow = {
    S88Host: mockHost,
    S88Mkv: { webm: (v, a) => v.codec === 'V_VP9' && a.codec === 'A_OPUS', mux: () => new Uint8Array([1, 2, 3]), opusHead: () => new Uint8Array(19) },
    VideoFrame: class { close() {} },
    AudioData: class { close() {} },
    AudioEncoder: class {
      static async isConfigSupported() { return { supported: true }; }
      configure() {}
      async flush() {}
      close() {}
    },
    // (each is tried with one picture first and closed, and another made for the film: what stays configured is what is not closed)
    VideoEncoder: class {
      constructor(on) { this.on = on; }
      static async isConfigSupported(cfg) {
        asked.push({ codec: cfg.codec, hw: cfg.hardwareAcceleration || null });
        return { supported: !!opts.support(cfg) };
      }
      configure(cfg) {
        if (opts.throwConfigure && opts.throwConfigure(cfg)) throw new Error('hw refused');
        configured.push(this.set = { codec: cfg.codec, hw: cfg.hardwareAcceleration || null });
      }
      encode() { if (opts.stops && opts.stops(this.set)) this.on.error(new Error('no picture')); else this.on.output({}, {}); }
      async flush() {}
      close() { if (configured.includes(this.set)) configured.splice(configured.indexOf(this.set), 1); }
    },
  };
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  globalThis.window = fakeWindow;
  globalThis.document = { createElement: () => ({}) };
  try {
    loadUI('os/host/encoder.js');
    const enc = await fakeWindow.S88Encoder.open({ w: 320, h: 200, fps: 30, rate: 48000 });
    assert.equal(enc.why, undefined, enc.why);
    opts.verify({ enc, asked, configured });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
  passed++;
  console.log('ok   ' + name);
}

await runEncoderTest('encoder prefers hardwareAcceleration on VP9 when supported', {
  support: cfg => cfg.codec === 'vp09.00.31.08' && cfg.hardwareAcceleration === 'prefer-hardware',
  verify: ({ enc, configured }) => {
    assert.equal(configured.length, 1);
    assert.equal(configured[0].codec, 'vp09.00.31.08');
    assert.equal(configured[0].hw, 'prefer-hardware');
    assert.equal(enc.kind, 'WEBM VP9 + OPUS');
  },
});

await runEncoderTest('encoder falls back cleanly to default config when prefer-hardware is refused', {
  support: cfg => !cfg.hardwareAcceleration && cfg.codec === 'vp09.00.31.08',
  verify: ({ configured, asked }) => {
    assert.ok(asked.some(a => a.hw === 'prefer-hardware'), 'asked for prefer-hardware first');
    assert.equal(configured.length, 1);
    assert.equal(configured[0].codec, 'vp09.00.31.08');
    assert.equal(configured[0].hw, null);
  },
});

await runEncoderTest('encoder keeps VP9 in software before H.264 in hardware, so the kind of film stays the same', {
  support: cfg => (cfg.codec === 'vp09.00.31.08' && !cfg.hardwareAcceleration) || (cfg.codec === 'avc1.42E01F' && cfg.hardwareAcceleration === 'prefer-hardware'),
  verify: ({ enc, configured }) => {
    assert.equal(configured.length, 1);
    assert.equal(configured[0].codec, 'vp09.00.31.08');
    assert.equal(configured[0].hw, null);
    assert.equal(enc.kind, 'WEBM VP9 + OPUS');
  },
});

await runEncoderTest('encoder retries default config if VideoEncoder.configure throws on prefer-hardware', {
  support: cfg => cfg.codec === 'vp09.00.31.08',
  throwConfigure: cfg => cfg.hardwareAcceleration === 'prefer-hardware',
  verify: ({ configured }) => {
    assert.equal(configured.length, 1);
    assert.equal(configured[0].codec, 'vp09.00.31.08');
    assert.equal(configured[0].hw, null);
  },
});

await runEncoderTest('encoder that says yes to the hardware and then codes no picture gives way to the default config', {
  support: cfg => cfg.codec === 'vp09.00.31.08',
  stops: set => set.hw === 'prefer-hardware',
  verify: ({ configured }) => assert.deepEqual(configured, [{ codec: 'vp09.00.31.08', hw: null }]),
});

console.log(`ALL ${passed} pix-shader tests passed`);
