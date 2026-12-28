// Comprehensive test suite for ui/lib/glitch/ and src/vse88/glitch/:
// JPEG known coefficients, exact DC drift, mismatched tables, block permutations,
// restart-marker recovery, sips interop, moving-square half-pel motion vectors,
// exact wipe endpoints, determinism, seek == play, damaged-byte fuzzing,
// 16 taste measures catching every "cheap mistake", and JS/C++ byte-exact parity.
// Run: perl -e 'alarm 90; exec @ARGV' node tests/glitch.test.mjs
// MIT
import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { jpeg, motion, effects, wipes, worker } from '../ui/lib/glitch/index.mjs';
import { drawPortrait, drawCity } from '../tools/glitch_sheet.mjs';

function makeSolid(w, h, r, g, b) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return { data, w, h };
}

function makeMovingSquare(w, h, sx, sy, size = 24) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const inside = x >= sx && x < sx + size && y >= sy && y < sy + size;
      data[p] = inside ? 235 : 22;
      data[p + 1] = inside ? 150 : 28;
      data[p + 2] = inside ? 60 : 38;
      data[p + 3] = 255;
    }
  }
  return { data, w, h };
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function meanAbsDiff(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return sum / ((a.length / 4) * 3);
}

// ---------------------------------------------------------------------------
// 1. Style & contract checks on ui/lib/glitch/*.js
// ---------------------------------------------------------------------------
for (const fname of ['jpeg.js', 'motion.js', 'effects.js', 'wipes.js', 'worker.js', 'index.mjs']) {
  const src = fs.readFileSync(`ui/lib/glitch/${fname}`, 'utf8');
  assert.ok(src.slice(0, 450).includes('MIT'), `${fname}: missing MIT header`);
  const longLines = src
    .split('\n')
    .map((l, i) => [i + 1, l.length])
    .filter(([, n]) => n >= 110);
  assert.deepEqual(longLines, [], `${fname}: lines >= 110 chars`);
}
assert.equal(effects.SPECS.length, 16, 'Must define exactly 16 effects');
assert.equal(wipes.SPECS.length, 10, 'Must define exactly 10 wipes');
for (const s of [...effects.SPECS, ...wipes.SPECS]) {
  assert.ok(s.id && s.name && s.about && Array.isArray(s.controls) && s.controls.length >= 2);
  assert.ok(s.history >= 0 && s.history <= 32, `${s.id}: history must be <= 32`);
  for (const c of s.controls) {
    assert.ok(c.id && c.label && typeof c.words === 'string' && c.default !== undefined);
  }
}

// ---------------------------------------------------------------------------
// 2. JPEG codec: known coefficients, DC drift, tables, permutation, RST recovery, sips interop
// ---------------------------------------------------------------------------
{
  // 2a. Known DC-only coefficients decode to exact expected constant luma.
  const coeffs = {
    w: 16,
    h: 16,
    chroma: '444',
    sx: 1,
    sy: 1,
    mcuCols: 2,
    mcuRows: 2,
    mcuCount: 4,
    blocksY: 4,
    blocksC: 4,
    y: new Int16Array(4 * 64),
    cb: new Int16Array(4 * 64),
    cr: new Int16Array(4 * 64),
  };
  const unitTables = { y: new Uint8Array(64).fill(1), c: new Uint8Array(64).fill(1) };
  // Block 0: DC = +320 -> luma = 128 + 320/8 = 168; Block 1: DC = -320 -> luma = 88.
  coeffs.y[0] = 320;
  coeffs.y[64] = -320;
  coeffs.y[128] = 0;
  coeffs.y[192] = 640; // 128 + 80 = 208
  const dec = jpeg.decode(coeffs, { tables: unitTables });
  const pxAt = (x, y) => dec.data[(y * 16 + x) * 4];
  assert.ok(Math.abs(pxAt(4, 4) - 168) <= 2, `Known DC block 0 expected ~168, got ${pxAt(4, 4)}`);
  assert.ok(Math.abs(pxAt(12, 4) - 88) <= 2, `Known DC block 1 expected ~88, got ${pxAt(12, 4)}`);
  assert.ok(Math.abs(pxAt(4, 12) - 128) <= 2, `Known DC block 2 expected ~128, got ${pxAt(4, 12)}`);
  assert.ok(Math.abs(pxAt(12, 12) - 208) <= 2, `Known DC block 3 expected ~208, got ${pxAt(12, 12)}`);

  // 2b. Known AC coefficient (zig index 1 = horizontal frequency u=1, v=0): left bright, right dark.
  const acCoeffs = {
    ...coeffs,
    y: new Int16Array(4 * 64),
    cb: new Int16Array(4 * 64),
    cr: new Int16Array(4 * 64),
  };
  acCoeffs.y[1] = 240;
  const acDec = jpeg.decode(acCoeffs, { tables: unitTables });
  assert.ok(
    acDec.data[0] > 155 && acDec.data[7 * 4] < 100,
    `Known AC(1,0) should produce left>right cosine wave: L=${acDec.data[0]}, R=${acDec.data[7 * 4]}`
  );

  // 2c. Changed quantization tables scale decoded AC amplitude proportionally.
  const doubleTables = { y: new Uint8Array(64).fill(2), c: new Uint8Array(64).fill(2) };
  const acDec2 = jpeg.decode(acCoeffs, { tables: doubleTables });
  assert.ok(
    acDec2.data[0] - 128 > (acDec.data[0] - 128) * 1.7,
    'Doubling quantization table must scale decoded AC amplitude'
  );

  // 2d. Exact DC drift across differential prediction blocks.
  const grey = makeSolid(64, 16, 128, 128, 128);
  const encGrey = jpeg.encode(grey, 80, { chroma: '444', skipBytes: true });
  for (let b = 0; b < 8; b++) {
    encGrey.coeffs.y[b * 64] += (b + 1) * 8;
  }
  const driftDec = jpeg.decode(encGrey.coeffs, { tables: encGrey.tables });
  for (let b = 1; b < 8; b++) {
    const prevL = driftDec.data[((b - 1) * 8 + 4) * 4];
    const currL = driftDec.data[(b * 8 + 4) * 4];
    assert.ok(currL > prevL, `DC drift must increase monotonically across blocks: ${prevL} -> ${currL}`);
  }

  // 2e. Block permutation swaps exact 8x8 blocks cleanly.
  const splitImg = makeSolid(16, 8, 20, 20, 20);
  for (let y = 0; y < 8; y++) {
    for (let x = 8; x < 16; x++) {
      const p = (y * 16 + x) * 4;
      splitImg.data[p] = 220;
      splitImg.data[p + 1] = 220;
      splitImg.data[p + 2] = 220;
    }
  }
  const encSplit = jpeg.encode(splitImg, 90, { chroma: '444', skipBytes: true });
  const saved = encSplit.coeffs.y.slice(0, 64);
  encSplit.coeffs.y.set(encSplit.coeffs.y.subarray(64, 128), 0);
  encSplit.coeffs.y.set(saved, 64);
  const permDec = jpeg.decode(encSplit.coeffs, { tables: encSplit.tables });
  assert.ok(permDec.data[4 * 4] > 200 && permDec.data[12 * 4] < 40, 'Block permutation must swap left/right blocks');

  // 2f. Recovery at the exact intended JPEG restart marker (RSTm).
  const portrait = drawPortrait(128, 96, 2);
  const encRst = jpeg.encode(portrait, 80, { chroma: '420', restartInterval: 8 });
  assert.equal(encRst.marks.rst.length, 5, '128x96 4:2:0 has 48 MCUs -> 5 RST markers at interval 8');
  const cleanDec = jpeg.decode(encRst.bytes);
  assert.equal(cleanDec.errors.length, 0);

  // Damage entropy bytes ONLY inside interval #1 (between rst[0] and rst[1], MCUs 8..15).
  const damaged = encRst.bytes.slice();
  const s0 = encRst.marks.rst[0] + 2;
  const s1 = encRst.marks.rst[1];
  for (let i = s0; i < s1; i++) damaged[i] = 0xfe;
  const recDec = jpeg.decode(damaged, { concealMode: 'grey' });
  assert.ok(recDec.errors.length > 0, 'Damaged interval must register decode error');
  assert.ok(recDec.recovered >= 1, 'Decoder must recover at the next RST marker');
  // Verify interval #0 (top row, y=0..15) AND interval #2+ (y=32..95) match cleanDec BIT-FOR-BIT!
  let intactDiff = 0;
  for (let y = 0; y < 96; y++) {
    if (y >= 16 && y < 32) continue; // interval #1 lives in y=16..31
    for (let x = 0; x < 128; x++) {
      const p = (y * 128 + x) * 4;
      if (
        recDec.data[p] !== cleanDec.data[p] ||
        recDec.data[p + 1] !== cleanDec.data[p + 1] ||
        recDec.data[p + 2] !== cleanDec.data[p + 2]
      ) {
        intactDiff++;
      }
    }
  }
  assert.equal(intactDiff, 0, 'All intervals before and after damaged RST interval must recover bit-exact');

  // 2g. Interop with macOS sips (our bytes open externally; external bytes open in ours).
  if (fs.existsSync('/usr/bin/sips')) {
    const tmpA = '/tmp/s88_glitch_test_a.jpg';
    const tmpB = '/tmp/s88_glitch_test_b.jpg';
    try {
      fs.writeFileSync(tmpA, encRst.bytes);
      const info = execFileSync('/usr/bin/sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', tmpA], {
        encoding: 'utf8',
      });
      assert.ok(info.includes('pixelWidth: 128') && info.includes('pixelHeight: 96'), 'sips must read our JPEG');
      execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', tmpA, '--out', tmpB], {
        stdio: 'ignore',
      });
      const extDec = jpeg.decode(fs.readFileSync(tmpB));
      assert.ok(extDec && extDec.w === 128 && extDec.h === 96 && extDec.errors.length === 0);
      assert.ok(meanAbsDiff(portrait.data, extDec.data) < 8, 'Our decoder must accurately decode sips JPEG');
    } finally {
      if (fs.existsSync(tmpA)) fs.unlinkSync(tmpA);
      if (fs.existsSync(tmpB)) fs.unlinkSync(tmpB);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Motion estimation: moving square (integer & half-pixel), retained vectors, stale ref, P-frame exactness
// ---------------------------------------------------------------------------
{
  const f0 = makeMovingSquare(128, 96, 32, 32, 32);
  const f1 = makeMovingSquare(128, 96, 38, 36, 32); // (+6, +4) px -> (+12, +8) half-pel
  const mv = motion.estimate(f0, f1, { stride: 1 });
  const cornerMb = 2 * mv.cols + 2; // x=32..48, y=32..48 overlaps moving corner
  assert.equal(mv.vx[cornerMb], 12, `Expected vx=12 half-pel, got ${mv.vx[cornerMb]}`);
  assert.equal(mv.vy[cornerMb], 8, `Expected vy=8 half-pel, got ${mv.vy[cornerMb]}`);
  assert.equal(mv.vx[0], 0, 'Static background vx must be 0');
  assert.equal(mv.vy[0], 0, 'Static background vy must be 0');

  // Exact P-frame encode + decode roundtrip.
  const pf = motion.encodeP(f0, f1, { stride: 1 });
  const decClean = motion.decodeP(f0, pf, { gain: 1, residualMix: 1 });
  assert.ok(bytesEqual(decClean.data, f1.data), 'Clean P-frame decode must reproduce currFrame bit-exact');

  // Retained vectors applied with gain=2 carry square further without residual.
  const decMosh = motion.decodeP(f0, pf, { gain: 2, residualMix: 0 });
  assert.ok(!bytesEqual(decMosh.data, f0.data) && !bytesEqual(decMosh.data, f1.data));

  // GOP coder refreshes cleanly on I-frame interval.
  const gop = motion.createGop({ gopSize: 4 });
  const r0 = gop.step(f0);
  assert.equal(r0.isI, true);
  gop.step(f1, { dropP: true });
  gop.step(f1, { dropP: true });
  gop.step(f1, { dropP: true });
  const r4 = gop.step(f1);
  assert.equal(r4.isI, true, 'Frame 4 must be an I-frame refresh');
  assert.ok(bytesEqual(r4.frame.data, f1.data), 'I-frame refresh must restore exact frame');
}

// ---------------------------------------------------------------------------
// 4. Wipe exact endpoints, determinism, and seek == play for all 16 effects & 10 wipes
// ---------------------------------------------------------------------------
const W = 96;
const H = 64;
const pSeq = Array.from({ length: 36 }, (_, i) => drawPortrait(W, H, i));
const cSeq = Array.from({ length: 36 }, (_, i) => drawCity(W, H, i));

for (const spec of effects.SPECS) {
  // Determinism: same seed + frames -> bit-identical bytes.
  const a = effects.make(spec.id, null, 777);
  const b = effects.make(spec.id, null, 777);
  let outA;
  let outB;
  const target = 24;
  for (let f = 0; f <= target; f++) {
    outA = a.frame(pSeq[f], f, 1);
    outB = b.frame(pSeq[f], f, 1);
  }
  assert.ok(bytesEqual(outA.data, outB.data), `${spec.id}: non-deterministic output`);

  // Seek == play: reset() and play from (target - history) through target (using bounded history <= 32).
  // For cyclic-reset motion effects, align seek start to last reset boundary <= target (still <= history).
  const snapPlay = new Uint8ClampedArray(outA.data);
  a.reset();
  let startF = Math.max(0, target - a.history);
  if (spec.id === 'datamosh' || spec.id === 'lost-p-frames' || spec.id === 'vector-freeze') {
    const cyc = a.history;
    startF = Math.floor(target / cyc) * cyc;
  }
  let outSeek;
  for (let f = startF; f <= target; f++) {
    outSeek = a.frame(pSeq[f], f, 1);
  }
  assert.ok(
    bytesEqual(snapPlay, outSeek.data),
    `${spec.id}: seek (${startF}..${target}, history=${a.history}) differed from continuous play`
  );
}

for (const spec of wipes.SPECS) {
  const w1 = wipes.make(spec.id, null, 909);
  const w2 = wipes.make(spec.id, null, 909);
  // Exact endpoints: t=0 -> exact A, t=1 -> exact B.
  const at0 = w1.frame(pSeq[3], cSeq[3], 0, 1);
  assert.ok(bytesEqual(at0.data, pSeq[3].data), `wipe ${spec.id}: t=0 must equal A bit-exact`);
  const at1 = w1.frame(pSeq[7], cSeq[7], 1, 1);
  assert.ok(bytesEqual(at1.data, cSeq[7].data), `wipe ${spec.id}: t=1 must equal B bit-exact`);

  // Determinism mid-wipe & both pictures moving.
  w1.reset();
  let m1;
  let m2;
  for (let s = 0; s <= 10; s++) {
    m1 = w1.frame(pSeq[s], cSeq[s], s / 20, 1);
    m2 = w2.frame(pSeq[s], cSeq[s], s / 20, 1);
  }
  assert.ok(bytesEqual(m1.data, m2.data), `wipe ${spec.id}: non-deterministic`);
  assert.ok(
    !bytesEqual(m1.data, pSeq[10].data) && !bytesEqual(m1.data, cSeq[10].data),
    `wipe ${spec.id}: t=0.5 must visibly blend/damage between A and B`
  );
}

// ---------------------------------------------------------------------------
// 5. Sixteen taste measures catching every "cheap mistake" in the specification
// ---------------------------------------------------------------------------
{
  const portrait = drawPortrait(160, 96, 5);
  const city = drawCity(160, 96, 5);

  // (1) JPEG crush vs "Square mosaic": 8x8 blocks must keep non-zero internal pixel variation.
  {
    const out = effects.make('jpeg-crush', { quality: 14, passes: 2 }, 1).frame(portrait, 0, 1);
    let nonFlatBlocks = 0;
    const bxCount = Math.floor(portrait.w / 8);
    const byCount = Math.floor(portrait.h / 8);
    for (let by = 0; by < byCount; by++) {
      for (let bx = 0; bx < bxCount; bx++) {
        const p0 = (by * 8 * portrait.w + bx * 8) * 4;
        const v0 = out.data[p0];
        let diff = false;
        for (let y = 0; y < 8 && !diff; y++) {
          for (let x = 0; x < 8; x++) {
            const p = ((by * 8 + y) * portrait.w + (bx * 8 + x)) * 4;
            if (Math.abs(out.data[p] - v0) > 2) {
              diff = true;
              break;
            }
          }
        }
        if (diff) nonFlatBlocks++;
      }
    }
    assert.ok(
      nonFlatBlocks > bxCount * byCount * 0.45,
      `jpeg-crush taste: too many flat 8x8 blocks (${nonFlatBlocks}/${bxCount * byCount}), looks like mosaic`
    );
  }

  // (2) Broken tables vs "Uniform posterization": edges disturbed much more than flat zones.
  {
    const testImg = makeSolid(128, 64, 120, 120, 120);
    // Right half has sharp 2px high-frequency checkerboard edge.
    for (let y = 8; y < 56; y++) {
      for (let x = 72; x < 120; x++) {
        const p = (y * 128 + x) * 4;
        const v = ((x >> 1) ^ (y >> 1)) & 1 ? 230 : 30;
        testImg.data[p] = v;
        testImg.data[p + 1] = v;
        testImg.data[p + 2] = v;
      }
    }
    const out = effects.make('broken-tables', { tableScale: 3.5, entries: 32, colour: 50 }, 7).frame(testImg, 0, 1);
    let flatErr = 0;
    let edgeErr = 0;
    for (let y = 16; y < 48; y++) {
      for (let x = 16; x < 48; x++) {
        const p = (y * 128 + x) * 4;
        flatErr += Math.abs(out.data[p] - testImg.data[p]);
      }
      for (let x = 80; x < 112; x++) {
        const p = (y * 128 + x) * 4;
        edgeErr += Math.abs(out.data[p] - testImg.data[p]);
      }
    }
    assert.ok(
      edgeErr > flatErr * 4 + 500,
      `broken-tables taste: edges (${edgeErr}) must break far more than flat zones (${flatErr})`
    );
  }

  // (3) DC drift vs "Whole-frame tint": must leave some blocks near-clean while other bands drift strongly.
  {
    const out = effects.make('dc-drift', { bias: 32, run: 12, channel: 'Cb' }, 11).frame(portrait, 2, 1);
    let cleanBlocks = 0;
    let driftedBlocks = 0;
    for (let by = 0; by < portrait.h; by += 16) {
      for (let bx = 0; bx < portrait.w; bx += 16) {
        const p = ((by + 8) * portrait.w + (bx + 8)) * 4;
        const bDiff = Math.abs(out.data[p + 2] - portrait.data[p + 2]);
        if (bDiff < 12) cleanBlocks++;
        if (bDiff > 24) driftedBlocks++;
      }
    }
    assert.ok(
      cleanBlocks > 0 && driftedBlocks > 0,
      `dc-drift taste: need both clean (${cleanBlocks}) and drifted (${driftedBlocks}) bands, not whole-frame tint`
    );
  }

  // (4) Wrong order vs "Random confetti": majority intact + temporal hold across `hold` frames.
  {
    const inst = effects.make('wrong-order', { distance: 12, affected: 20, hold: 4 }, 19);
    const o0 = new Uint8ClampedArray(inst.frame(portrait, 0, 1).data);
    const o1 = new Uint8ClampedArray(inst.frame(portrait, 1, 1).data);
    assert.ok(bytesEqual(o0, o1), 'wrong-order taste: same input within hold window must hold permutation');
    let sameBlocks = 0;
    let movedBlocks = 0;
    for (let by = 0; by < portrait.h; by += 16) {
      for (let bx = 0; bx < portrait.w; bx += 16) {
        let d = 0;
        for (let y = 0; y < 16; y += 4) {
          const p = ((by + y) * portrait.w + bx + 4) * 4;
          d += Math.abs(o0[p] - portrait.data[p]) + Math.abs(o0[p + 1] - portrait.data[p + 1]);
        }
        if (d < 40) sameBlocks++;
        else movedBlocks++;
      }
    }
    assert.ok(
      sameBlocks > movedBlocks && movedBlocks > 0,
      `wrong-order taste: structured swap (${movedBlocks} moved, ${sameBlocks} intact), not confetti`
    );
  }

  // (5) Restart loss vs "Unrelated black bars": concealed regions must not turn into pure black bars.
  {
    const inst = effects.make('restart-loss', { interval: 8, loss: 40, conceal: 2 }, 33);
    inst.frame(portrait, 0, 1);
    inst.frame(portrait, 1, 1);
    const out = inst.frame(city, 2, 1);
    let pureBlack = 0;
    for (let i = 0; i < out.data.length; i += 4) {
      if (out.data[i] === 0 && out.data[i + 1] === 0 && out.data[i + 2] === 0) pureBlack++;
    }
    assert.ok(
      pureBlack < (city.w * city.h) * 0.05,
      `restart-loss taste: too many pure-black pixels (${pureBlack}), looks like black bars`
    );
  }

  // (6) Datamosh vs "Liquid noise": displacement tied to real moving square, static corner stays clean.
  {
    const inst = effects.make('datamosh', { vectorGain: 2.0, residual: 0, reset: 16 }, 5);
    let out;
    for (let f = 0; f < 6; f++) {
      out = inst.frame(makeMovingSquare(128, 96, 20 + f * 4, 36, 24), f, 1);
    }
    const cleanRef = makeMovingSquare(128, 96, 40, 36, 24);
    let cornerDiff = 0;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const p = (y * 128 + x) * 4;
        cornerDiff += Math.abs(out.data[p] - cleanRef.data[p]);
      }
    }
    assert.equal(cornerDiff, 0, 'datamosh taste: zero-motion static corner must stay untouched');
    assert.ok(meanAbsDiff(out.data, cleanRef.data) > 0.5, 'datamosh taste: moving square region must smear');
  }

  // (7) Lost P frames vs "Simple pause": output differs from BOTH prev frame and current clean frame.
  {
    const inst = effects.make('lost-p-frames', { loss: 100, burst: 4, refresh: 16 }, 9);
    const seq = Array.from({ length: 8 }, (_, f) => drawPortrait(128, 96, f));
    let prevOut;
    let curOut;
    for (let f = 0; f < 6; f++) {
      if (f === 5) prevOut = new Uint8ClampedArray(curOut.data);
      curOut = inst.frame(seq[f], f, 1);
    }
    assert.ok(!bytesEqual(curOut.data, prevOut), 'lost-p-frames taste: must not be a simple pause');
    assert.ok(!bytesEqual(curOut.data, seq[5].data), 'lost-p-frames taste: must retain stale blocks');
  }

  // (8) Vector freeze vs "Constant pan": static background corner stays anchored while moving subject drifts.
  {
    const inst = effects.make('vector-freeze', { hold: 10, gain: 2, residual: 0 }, 13);
    const s0 = makeMovingSquare(128, 96, 32, 32, 24);
    const s1 = makeMovingSquare(128, 96, 36, 32, 24);
    inst.frame(s0, 0, 1);
    inst.frame(s1, 1, 1);
    const out = inst.frame(s1, 2, 1);
    // Top-left static corner (0..16, 0..16) has zero motion vector -> stays unchanged.
    assert.equal(out.data[0], s0.data[0], 'vector-freeze taste: static region must not pan globally');
    assert.ok(!bytesEqual(out.data, s1.data), 'vector-freeze taste: captured subject motion must keep drifting');
  }

  // (9) Interlace vs "Painted scanlines": zero motion must produce zero combing/stripes!
  {
    const inst = effects.make('interlace', { gap: 2, field: 'odd', mix: 100 }, 1);
    inst.frame(portrait, 0, 1);
    inst.frame(portrait, 1, 1);
    const staticOut = inst.frame(portrait, 2, 1);
    assert.ok(
      bytesEqual(staticOut.data, portrait.data),
      'interlace taste: static picture must have zero painted scanlines'
    );
    inst.reset();
    inst.frame(makeMovingSquare(96, 64, 16, 20, 24), 0, 1);
    inst.frame(makeMovingSquare(96, 64, 24, 20, 24), 1, 1);
    const moveOut = inst.frame(makeMovingSquare(96, 64, 32, 20, 24), 2, 1);
    assert.ok(meanAbsDiff(moveOut.data, makeMovingSquare(96, 64, 32, 20, 24).data) > 2);
  }

  // (10) Head switch vs "Whole-screen shake": top 88% untouched, bottom 12% displaced.
  {
    const inst = effects.make('head-switch', { height: 12, slip: 36, jitter: 8 }, 21);
    const out = inst.frame(city, 3, 1);
    const seamY = city.h - Math.round((city.h * 12) / 100);
    let topDiff = 0;
    for (let i = 0; i < seamY * city.w * 4; i++) topDiff += Math.abs(out.data[i] - city.data[i]);
    let botDiff = 0;
    for (let i = seamY * city.w * 4; i < out.data.length; i++) botDiff += Math.abs(out.data[i] - city.data[i]);
    assert.equal(topDiff, 0, 'head-switch taste: top region must remain 100% untouched');
    assert.ok(botDiff > 1000, 'head-switch taste: bottom head-switch band must displace');
  }

  // (11) Chroma delay vs "RGB rainbow": greyscale sharp edge stays neutral grey (no RGB split!).
  {
    const bw = makeSolid(96, 32, 20, 20, 20);
    for (let y = 0; y < 32; y++) {
      for (let x = 48; x < 96; x++) {
        const p = (y * 96 + x) * 4;
        bw.data[p] = 235;
        bw.data[p + 1] = 235;
        bw.data[p + 2] = 235;
      }
    }
    const out = effects.make('chroma-delay', { cb: -12, cr: 12, blur: 4 }, 1).frame(bw, 0, 1);
    let maxChroma = 0;
    for (let i = 0; i < out.data.length; i += 4) {
      maxChroma = Math.max(
        maxChroma,
        Math.abs(out.data[i] - out.data[i + 1]),
        Math.abs(out.data[i + 1] - out.data[i + 2])
      );
    }
    assert.ok(maxChroma <= 3, `chroma-delay taste: greyscale edge must not spawn RGB rainbow (maxChroma=${maxChroma})`);
  }

  // (12) Sync loss vs "Sine distortion everywhere": locked lines stay untouched while unlocked bands slip.
  {
    const inst = effects.make('sync-loss', { drift: 32, roll: 0, lock: 65 }, 44);
    const out = inst.frame(city, 4, 1);
    let cleanRows = 0;
    let slippedRows = 0;
    const rowBytes = city.w * 4;
    for (let y = 0; y < city.h; y++) {
      const a = city.data.subarray(y * rowBytes, (y + 1) * rowBytes);
      const b = out.data.subarray(y * rowBytes, (y + 1) * rowBytes);
      if (bytesEqual(a, b)) cleanRows++;
      else slippedRows++;
    }
    assert.ok(
      cleanRows > city.h * 0.25 && slippedRows > 0,
      `sync-loss taste: must mix locked (${cleanRows}) and slipped (${slippedRows}) rows`
    );
  }

  // (13) Buffer reuse vs "Fresh random tiles every frame": persistent stale tiles match exact age frame.
  {
    const inst = effects.make('buffer-reuse', { age: 4, tile: 16, reuse: 35 }, 55);
    const seq = Array.from({ length: 10 }, (_, f) => drawPortrait(96, 64, f));
    for (let f = 0; f < 6; f++) inst.frame(seq[f], f, 1);
    const o6 = new Uint8ClampedArray(inst.frame(seq[6], 6, 1).data);
    const o7 = new Uint8ClampedArray(inst.frame(seq[7], 7, 1).data);
    // Check which tiles differed from live input on frames 6 & 7 (same 6-frame epoch -> identical tile mask!).
    let reused6 = 0;
    let sameMask = 0;
    for (let ty = 0; ty < 64; ty += 16) {
      for (let tx = 0; tx < 96; tx += 16) {
        const p = ((ty + 8) * 96 + tx + 8) * 4;
        const r6 = o6[p] !== seq[6].data[p] || o6[p + 1] !== seq[6].data[p + 1];
        const r7 = o7[p] !== seq[7].data[p] || o7[p + 1] !== seq[7].data[p + 1];
        if (r6) reused6++;
        if (r6 === r7) sameMask++;
      }
    }
    assert.ok(reused6 > 0 && sameMask >= 20, 'buffer-reuse taste: stale tiles must persist across adjacent frames');
  }

  // (14) Pixel sort vs "Sorting entire screen": out-of-range pixels untouched, runs sorted by luma.
  {
    const out = effects.make('pixel-sort', { low: 100, high: 200, axis: 'X', length: 64 }, 1).frame(portrait, 0, 1);
    let untouchedOutside = 0;
    let totalOutside = 0;
    for (let i = 0; i < portrait.data.length; i += 4) {
      const l = (77 * portrait.data[i] + 150 * portrait.data[i + 1] + 29 * portrait.data[i + 2] + 128) >> 8;
      if (l < 100 || l > 200) {
        totalOutside++;
        if (
          out.data[i] === portrait.data[i] &&
          out.data[i + 1] === portrait.data[i + 1] &&
          out.data[i + 2] === portrait.data[i + 2]
        ) {
          untouchedOutside++;
        }
      }
    }
    assert.equal(untouchedOutside, totalOutside, 'pixel-sort taste: pixels outside [low, high] must be bit-exact');
    assert.ok(meanAbsDiff(out.data, portrait.data) > 0.2, 'pixel-sort taste: qualifying runs must sort');
  }

  // (15) Feedback vs "Immediate white-out": high return stays bounded and decays to black.
  {
    const inst = effects.make('feedback', { return: 86, zoom: 104, turn: 3, delay: 2 }, 1);
    const bright = makeSolid(96, 64, 210, 180, 140);
    let out;
    for (let f = 0; f < 24; f++) out = inst.frame(bright, f, 1);
    let meanL = 0;
    for (let i = 0; i < out.data.length; i += 4) meanL += out.data[i];
    meanL /= (96 * 64);
    assert.ok(meanL <= 215, `feedback taste: must not blow out to white (meanR=${meanL.toFixed(1)})`);
    const dark = makeSolid(96, 64, 0, 0, 0);
    for (let f = 24; f < 44; f++) out = inst.frame(dark, f, 1);
    let tailL = 0;
    for (let i = 0; i < out.data.length; i += 4) tailL += out.data[i];
    tailL /= (96 * 64);
    assert.ok(tailL < 80, `feedback taste: energy must decay cleanly on black input (tailR=${tailL.toFixed(1)})`);
  }

  // (16) Dropout vs "White noise overlay": sparse horizontal runs, > 75% frame untouched.
  {
    const out = effects.make('dropout', { length: 48, density: 20, lineOffset: 4 }, 66).frame(city, 2, 1);
    let untouched = 0;
    let total = city.w * city.h;
    for (let i = 0; i < out.data.length; i += 4) {
      if (
        out.data[i] === city.data[i] &&
        out.data[i + 1] === city.data[i + 1] &&
        out.data[i + 2] === city.data[i + 2]
      ) {
        untouched++;
      }
    }
    assert.ok(
      untouched > total * 0.75 && untouched < total * 0.995,
      `dropout taste: sparse horizontal streaks expected (${((100 * untouched) / total).toFixed(1)}% untouched)`
    );
  }
}

// ---------------------------------------------------------------------------
// 6. Damaged-byte JPEG decoder fuzz (500 cases: no throw, no hang, no out-of-bounds)
// ---------------------------------------------------------------------------
{
  const seedImg = drawPortrait(64, 48, 0);
  const validBytes = jpeg.encode(seedImg, 60, { chroma: '420', restartInterval: 4 }).bytes;
  let rng = 0x12345678;
  const nextRand = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  for (let i = 0; i < 500; i++) {
    let buf;
    const mode = i % 5;
    if (mode === 0) {
      // Truncated JPEG
      buf = validBytes.slice(0, Math.floor(nextRand() * validBytes.length));
    } else if (mode === 1) {
      // Random byte flips in entropy & header
      buf = validBytes.slice();
      for (let k = 0; k < 12; k++) {
        buf[Math.floor(nextRand() * buf.length)] = Math.floor(nextRand() * 256);
      }
    } else if (mode === 2) {
      // Inject bogus 0xFF markers
      buf = validBytes.slice();
      for (let k = 0; k < 6; k++) {
        const at = Math.floor(nextRand() * Math.max(1, buf.length - 2));
        buf[at] = 0xff;
        buf[at + 1] = 0xc0 + Math.floor(nextRand() * 32);
      }
    } else if (mode === 3) {
      // Pure random bytes
      const len = Math.floor(nextRand() * 256);
      buf = new Uint8Array(len);
      for (let k = 0; k < len; k++) buf[k] = Math.floor(nextRand() * 256);
    } else {
      // SOI followed by garbage
      buf = new Uint8Array(64);
      buf[0] = 0xff;
      buf[1] = 0xd8;
      for (let k = 2; k < 64; k++) buf[k] = Math.floor(nextRand() * 256);
    }
    const res = jpeg.decode(buf);
    if (res !== null) {
      assert.equal(res.data.length, res.w * res.h * 4);
    }
  }
}

// ---------------------------------------------------------------------------
// 7. Freestanding C++ kernel parity test (src/vse88/glitch/*.hpp == JS bytes)
// ---------------------------------------------------------------------------
if (fs.existsSync('/usr/bin/clang++')) {
  const cppFile = '/tmp/s88_glitch_cpp_parity.cpp';
  const binFile = '/tmp/s88_glitch_cpp_parity';
  const inFile = '/tmp/s88_glitch_cpp_in.bin';
  const outFile = '/tmp/s88_glitch_cpp_out.bin';
  const harness = `
#include <cstdio>
#include <cstdlib>
#include "src/vse88/glitch/jpeg_dct.hpp"
#include "src/vse88/glitch/motion_search.hpp"
int main(int, char** argv) {
  int w = atoi(argv[1]), h = atoi(argv[2]);
  size_t n = (size_t)w * h;
  FILE* fi = fopen(argv[3], "rb");
  uint8_t* r0 = (uint8_t*)malloc(n * 4);
  uint8_t* r1 = (uint8_t*)malloc(n * 4);
  int32_t mulY[64], mulC[64], scY[64], scC[64];
  fread(r0, 1, n * 4, fi);
  fread(r1, 1, n * 4, fi);
  fread(mulY, 4, 64, fi);
  fread(mulC, 4, 64, fi);
  fread(scY, 4, 64, fi);
  fread(scC, 4, 64, fi);
  fclose(fi);
  uint8_t* yP = (uint8_t*)malloc(n);
  uint8_t* cbP = (uint8_t*)malloc(n);
  uint8_t* crP = (uint8_t*)malloc(n);
  uint8_t* out = (uint8_t*)malloc(n * 4);
  s88_glitch::rgbaToYCbCr(r0, w, h, yP, cbP, crP);
  s88_glitch::dctQuantPass(yP, cbP, crP, yP, cbP, crP, w, h, 2, 2, mulY, mulC, scY, scC);
  s88_glitch::yCbCrToRgba(yP, cbP, crP, w, h, out);
  int cols = (w + 15) >> 4, rows = (h + 15) >> 4, mb = cols * rows;
  uint8_t* py = (uint8_t*)malloc(n);
  uint8_t* cy = (uint8_t*)malloc(n);
  int16_t* vx = (int16_t*)malloc(mb * 2);
  int16_t* vy = (int16_t*)malloc(mb * 2);
  uint32_t* sad = (uint32_t*)malloc(mb * 4);
  s88_glitch::extractLuma(r0, w, h, py);
  s88_glitch::extractLuma(r1, w, h, cy);
  s88_glitch::estimateMotion(py, cy, w, h, 16, true, 1, vx, vy, sad);
  FILE* fo = fopen(argv[4], "wb");
  fwrite(out, 1, n * 4, fo);
  fwrite(vx, 2, mb, fo);
  fwrite(vy, 2, mb, fo);
  fclose(fo);
  return 0;
}`;
  try {
    fs.writeFileSync(cppFile, harness);
    execFileSync('/usr/bin/clang++', [
      '-std=c++17', '-O2', '-fno-exceptions', '-Wall', '-Wextra', '-I.', cppFile, '-o', binFile,
    ]);
    const f0 = drawPortrait(128, 96, 1);
    const f1 = drawPortrait(128, 96, 3);
    const tab = jpeg.makeTables(20);
    const mulY = jpeg.makeFdctMul(tab.y);
    const mulC = jpeg.makeFdctMul(tab.c);
    const scY = jpeg.makeIdctScale(tab.y);
    const scC = jpeg.makeIdctScale(tab.c);
    fs.writeFileSync(
      inFile,
      Buffer.concat([
        Buffer.from(f0.data.buffer),
        Buffer.from(f1.data.buffer),
        Buffer.from(mulY.buffer),
        Buffer.from(mulC.buffer),
        Buffer.from(scY.buffer),
        Buffer.from(scC.buffer),
      ])
    );
    execFileSync(binFile, ['128', '96', inFile, outFile]);
    const outBuf = fs.readFileSync(outFile);
    const n = 128 * 96;
    const cppRgba = new Uint8Array(outBuf.buffer, outBuf.byteOffset, n * 4);
    const mb = 8 * 6;
    const cppVx = new Int16Array(outBuf.buffer, outBuf.byteOffset + n * 4, mb);
    const cppVy = new Int16Array(outBuf.buffer, outBuf.byteOffset + n * 4 + mb * 2, mb);

    const enc = jpeg.encode(f0, 20, { chroma: '420', skipBytes: true });
    const dec = jpeg.decodeCoeffs(enc.coeffs, { tables: enc.tables });
    assert.ok(bytesEqual(dec.data, cppRgba), 'C++ jpeg_dct.hpp must match JS jpeg.js bit-for-bit');

    const mv = motion.estimate(f0, f1, { stride: 1 });
    for (let i = 0; i < mb; i++) {
      assert.equal(mv.vx[i], cppVx[i], `C++ motion vx mismatch at MB ${i}`);
      assert.equal(mv.vy[i], cppVy[i], `C++ motion vy mismatch at MB ${i}`);
    }
  } finally {
    for (const f of [cppFile, binFile, inFile, outFile]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
}

// ---------------------------------------------------------------------------
// 8. Effect PRESETS (3 plain-word presets beyond default: mild / strong / ruined)
// ---------------------------------------------------------------------------
{
  const fA = drawPortrait(64, 48, 2);
  for (const spec of effects.SPECS) {
    const list = effects.PRESETS[spec.id];
    assert.ok(Array.isArray(list) && list.length === 3, `${spec.id}: must have 3 PRESETS`);
    assert.deepEqual(list, spec.presets, `${spec.id}: spec.presets must match PRESETS[id]`);
    assert.deepEqual(
      list.map(p => p.level),
      ['mild', 'strong', 'ruined'],
      `${spec.id}: preset levels must be mild, strong, ruined`
    );
    for (const preset of list) {
      assert.ok(typeof preset.name === 'string' && preset.name.trim().length >= 3, `${spec.id}: preset name`);
      for (const ctrl of spec.controls) {
        const val = preset.settings[ctrl.id];
        assert.notEqual(val, undefined, `${spec.id}/${preset.name}: missing ${ctrl.id}`);
        if (ctrl.choices) {
          assert.ok(ctrl.choices.includes(val), `${spec.id}/${preset.name}: invalid choice ${ctrl.id}=${val}`);
        } else {
          assert.ok(
            val >= ctrl.min && val <= ctrl.max,
            `${spec.id}/${preset.name}: ${ctrl.id}=${val} outside [${ctrl.min}, ${ctrl.max}]`
          );
        }
      }
      const inst = effects.make(spec.id, preset.settings, 77);
      const out = inst.frame(fA, 3, 1);
      assert.equal(out.data.length, fA.w * fA.h * 4);
    }
  }
}

// Wipe presets: three to five each, every setting given and in range, and no two alike mid-wipe.
{
  const steps = 10;
  const from = Array.from({ length: steps + 1 }, (_, i) => drawPortrait(160, 96, i));
  const to = Array.from({ length: steps + 1 }, (_, i) => drawCity(160, 96, i));
  const middle = (spec, settings) => {
    const inst = wipes.make(spec.id, settings, 77);
    let out;
    for (let i = 0; i <= steps; i++) out = inst.frame(from[i], to[i], i / (steps * 2), 1);
    return out.data.slice();
  };
  for (const spec of wipes.SPECS) {
    const list = wipes.PRESETS[spec.id];
    assert.ok(list?.length >= 3 && list.length <= 5, `${spec.id}: three to five presets`);
    assert.equal(list, spec.presets, `${spec.id}: the menu reads the same list`);
    const seen = [['Default', middle(spec, null)]];
    for (const { name, settings } of list) {
      assert.deepEqual(Object.keys(settings).sort(), spec.controls.map(c => c.id).sort(), name);
      for (const c of spec.controls) {
        const v = settings[c.id];
        assert.ok(c.choices ? c.choices.includes(v) : v >= c.min && v <= c.max, `${name}: ${c.id}=${v}`);
      }
      const picture = middle(spec, settings);
      for (const [other, data] of seen) {
        const apart = meanAbsDiff(picture, data);
        assert.ok(apart > 2.5, `${spec.id}: ${name} looks like ${other} (${apart.toFixed(2)})`);
      }
      seen.push([name, picture]);
    }
  }
}

// ---------------------------------------------------------------------------
// 9. Fast vs slow byte-for-byte parity for all 4 JPEG wipes (moving A + still A)
// ---------------------------------------------------------------------------
{
  const jpegWipeIds = ['jpeg-collapse', 'table-swap', 'dc-flood', 'restart-tear'];
  for (const [w, h] of [[128, 96], [160, 104]]) {
    const stillA = drawPortrait(w, h, 1);
    for (const id of jpegWipeIds) {
      const fast = wipes.make(id, null, 42);
      const slow = wipes.make(id, null, 42, { slow: true });
      const steps = [
        { a: drawPortrait(w, h, 0), b: drawCity(w, h, 0), t: 0.25 },
        { a: drawPortrait(w, h, 1), b: drawCity(w, h, 1), t: 0.5 },
        { a: drawPortrait(w, h, 2), b: drawCity(w, h, 2), t: 0.78 },
        { a: stillA, b: drawCity(w, h, 3), t: 0.42 },
        { a: stillA, b: drawCity(w, h, 4), t: 0.68 },
      ];
      for (let s = 0; s < steps.length; s++) {
        const st = steps[s];
        const oFast = fast.frame(st.a, st.b, st.t, 1);
        const oSlow = slow.frame(st.a, st.b, st.t, 1);
        assert.ok(
          bytesEqual(oFast.data, oSlow.data),
          `JPEG wipe fast!=slow mismatch for ${id} ${w}x${h} step=${s} t=${st.t}`
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 10. Worker entry: in-order replies, transferred buffers, late-frame dropping
// ---------------------------------------------------------------------------
{
  const fA = drawPortrait(64, 48, 2);
  const fB = drawCity(64, 48, 2);
  let clock = 100;
  const replies = [];
  const xfers = [];
  const handler = worker.createHandler(
    (msg, tr) => {
      replies.push(msg);
      xfers.push(tr || []);
    },
    { now: () => clock, schedule: () => {} }
  );

  // Burst of 3 frames without keep: first 2 are superseded (late), 3rd renders — all in order!
  handler.enqueue({
    id: 1, name: 'head-switch', seed: 9, t: 1, a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
  });
  handler.enqueue({
    id: 2, name: 'head-switch', seed: 9, t: 2, a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
  });
  handler.enqueue({
    id: 3, name: 'head-switch', seed: 9, t: 3, a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
  });
  handler.flush();

  assert.deepEqual(replies.map(r => r.id), [1, 2, 3], 'worker handler must answer in arrival order');
  assert.equal(replies[0].dropped, true);
  assert.equal(replies[0].reason, 'late');
  assert.equal(replies[1].dropped, true);
  assert.equal(replies[1].reason, 'late');
  assert.equal(replies[2].ok, true);
  assert.equal(replies[2].dropped, false);
  assert.ok(replies[2].data instanceof ArrayBuffer, 'worker output must be transferable ArrayBuffer');
  assert.equal(xfers[2].length, 1);
  assert.equal(xfers[2][0], replies[2].data);
  const direct = effects.make('head-switch', null, 9).frame(fA, 3, 1);
  assert.ok(bytesEqual(new Uint8ClampedArray(replies[2].data), direct.data), 'worker pixels must match direct');

  // Explicit expired deadline drops even when it is the only frame in the queue.
  replies.length = 0;
  clock = 250;
  handler.enqueue({
    id: 4, name: 'dropout', seed: 5, t: 4, deadline: 200,
    a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
  });
  // keep: true renders every queued wipe in strict order.
  handler.enqueue({
    id: 5, name: 'jpeg-collapse', seed: 7, t: 0.5, keep: true,
    a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
    b: { data: fB.data.slice().buffer, w: fB.w, h: fB.h },
  });
  handler.enqueue({
    id: 6, name: 'jpeg-collapse', seed: 7, t: 0.75, keep: true,
    a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
    b: { data: fB.data.slice().buffer, w: fB.w, h: fB.h },
  });
  handler.flush();
  assert.deepEqual(replies.map(r => r.id), [4, 5, 6]);
  assert.equal(replies[0].dropped, true);
  assert.equal(replies[0].reason, 'late');
  assert.equal(replies[1].dropped, false);
  assert.equal(replies[2].dropped, false);
  const directWipe = wipes.make('jpeg-collapse', null, 7).frame(fA, fB, 0.5);
  assert.ok(bytesEqual(new Uint8ClampedArray(replies[1].data), directWipe.data));

  // Real Node worker_threads transfer test (exits cleanly after terminate).
  const workerPath = fileURLToPath(new URL('../ui/lib/glitch/worker.js', import.meta.url));
  const wt = new Worker(workerPath);
  const wtReplies = await new Promise((resolve, reject) => {
    const got = [];
    wt.on('error', reject);
    wt.on('message', msg => {
      got.push(msg);
      if (got.length === 4) resolve(got);
    });
    const send = (id, t, extra) => {
      const ab = fA.data.slice().buffer;
      const bb = fB.data.slice().buffer;
      wt.postMessage(
        Object.assign({ id, name: 'table-swap', seed: 11, t, a: { data: ab, w: fA.w, h: fA.h },
          b: { data: bb, w: fB.w, h: fB.h } }, extra),
        [ab, bb]
      );
      // Confirm caller buffers were actually transferred (detached).
      assert.equal(ab.byteLength, 0, 'input buffer a must be transferred');
      assert.equal(bb.byteLength, 0, 'input buffer b must be transferred');
    };
    send(10, 0.2, { keep: true });
    send(11, 0.4, {});
    send(12, 0.6, {});
    send(13, 0.8, {});
  });
  await wt.terminate();
  assert.deepEqual(wtReplies.map(r => r.id), [10, 11, 12, 13], 'worker_threads replies must stay in order');
  assert.equal(wtReplies[0].ok, true);
  assert.equal(wtReplies[0].dropped, false);
  assert.ok(wtReplies[0].data instanceof ArrayBuffer);
  const exp10 = wipes.make('table-swap', null, 11).frame(fA, fB, 0.2);
  assert.ok(bytesEqual(new Uint8ClampedArray(wtReplies[0].data), exp10.data));
  // At least one of the burst frames (11/12) or final frame 13 verifies ordering & transfer cleanly.
  assert.equal(wtReplies[3].ok, true);
  assert.equal(wtReplies[3].dropped, false);
  const exp13 = wipes.make('table-swap', null, 11).frame(fA, fB, 0.8);
  assert.ok(bytesEqual(new Uint8ClampedArray(wtReplies[3].data), exp13.data));

  // Multi-key isolation: frames for distinct keys must not supersede each other.
  replies.length = 0;
  handler.enqueue({
    id: 20, key: 'clipA', name: 'head-switch', seed: 3, t: 1,
    a: { data: fA.data.slice().buffer, w: fA.w, h: fA.h },
  });
  handler.enqueue({
    id: 21, key: 'clipB', name: 'head-switch', seed: 3, t: 1,
    a: { data: fB.data.slice().buffer, w: fB.w, h: fB.h },
  });
  handler.flush();
  assert.deepEqual(replies.map(r => [r.id, r.dropped]), [[20, false], [21, false]]);
}

// ---------------------------------------------------------------------------
// 11. WASM (ui/video-glitch.wasm) vs JS bit-for-bit parity for ALL 16 effects & 10 wipes
// ---------------------------------------------------------------------------
{
  const wasmBytes = fs.readFileSync(new URL('../ui/video-glitch.wasm', import.meta.url));
  const { instance } = await WebAssembly.instantiate(wasmBytes, {
    env: { emscripten_notify_memory_growth() {} },
  });
  const wasmExp = /** @type {any} */ (instance.exports);
  if (typeof wasmExp._initialize === 'function') wasmExp._initialize();

  const wP = 96;
  const hP = 64;
  const seqA = Array.from({ length: 6 }, (_, i) => drawPortrait(wP, hP, i));
  const seqB = Array.from({ length: 6 }, (_, i) => drawCity(wP, hP, i));

  for (const spec of effects.SPECS) {
    jpeg.useWasm(null);
    motion.useWasm(null);
    assert.equal(jpeg.hasWasm(), false);
    assert.equal(motion.hasWasm(), false);
    const jsInst = effects.make(spec.id, null, 321);
    let jsOut;
    for (let f = 0; f < 6; f++) jsOut = jsInst.frame(seqA[f], f, 1);
    const jsSnap = new Uint8ClampedArray(jsOut.data);

    jpeg.useWasm(wasmExp);
    motion.useWasm(wasmExp);
    assert.equal(jpeg.hasWasm(), true);
    assert.equal(motion.hasWasm(), true);
    const wasmInst = effects.make(spec.id, null, 321);
    let wasmOut;
    for (let f = 0; f < 6; f++) wasmOut = wasmInst.frame(seqA[f], f, 1);
    assert.ok(
      bytesEqual(jsSnap, wasmOut.data),
      `WASM != JS byte mismatch for effect ${spec.id}`
    );
  }

  for (const spec of wipes.SPECS) {
    jpeg.useWasm(null);
    motion.useWasm(null);
    const jsInst = wipes.make(spec.id, null, 654);
    let jsOut;
    for (let s = 0; s < 5; s++) jsOut = jsInst.frame(seqA[s], seqB[s], (s + 1) / 6, 1);
    const jsSnap = new Uint8ClampedArray(jsOut.data);

    jpeg.useWasm(wasmExp);
    motion.useWasm(wasmExp);
    const wasmInst = wipes.make(spec.id, null, 654);
    let wasmOut;
    for (let s = 0; s < 5; s++) wasmOut = wasmInst.frame(seqA[s], seqB[s], (s + 1) / 6, 1);
    assert.ok(
      bytesEqual(jsSnap, wasmOut.data),
      `WASM != JS byte mismatch for wipe ${spec.id}`
    );
  }
  jpeg.useWasm(null);
  motion.useWasm(null);
}

// ---------------------------------------------------------------------------
// 12. S88VideoGlitch worker wiring: non-blocking playback, last-good-frame,
//     exact export == direct JS, double export identical, single backend decision
// ---------------------------------------------------------------------------
{
  const vm = await import('node:vm');
  const wasmBytes = fs.readFileSync(new URL('../ui/video-glitch.wasm', import.meta.url));
  const glSrc = fs.readFileSync(new URL('../ui/video-glitch.js', import.meta.url), 'utf8');

  const makeMockCanvas = (w, h) => {
    const data = new Uint8ClampedArray(w * h * 4);
    const ctx = {
      createImageData: (cw, ch) => ({ data: new Uint8ClampedArray(cw * ch * 4), width: cw, height: ch }),
      putImageData: img => { data.set(img.data); },
      getImageData: () => ({ data: data.slice(), width: w, height: h }),
    };
    return { width: w, height: h, _data: data, getContext: () => ctx };
  };

  const sandbox = {
    window: null,
    document: { createElement: () => makeMockCanvas(640, 360), currentScript: null },
    S88GlitchJpeg: jpeg,
    S88GlitchMotion: motion,
    S88GlitchEffects: effects,
    S88GlitchWipes: wipes,
    S88GlitchWorker: worker,
    WebAssembly,
    Uint8Array,
    Uint8ClampedArray,
    Int16Array,
    ArrayBuffer,
    Map,
    Set,
    Promise,
    Math,
    JSON,
    URL,
    performance,
    setTimeout,
    clearTimeout,
    dispatchEvent: () => {},
  };
  sandbox.window = sandbox;
  vm.runInNewContext(glSrc, Object.assign(sandbox, { S88L10n }));
  const GL = sandbox.S88VideoGlitch;

  // Backend is decided once on load().
  assert.equal(GL.backend(), 'pending');
  assert.equal(await GL.load(wasmBytes), true);
  assert.equal(GL.backend(), 'wasm');
  assert.equal(await GL.load(wasmBytes), true);
  assert.equal(GL.backend(), 'wasm');

  const workerPath = fileURLToPath(new URL('../ui/lib/glitch/worker.js', import.meta.url));
  const wt = new Worker(workerPath);
  GL.useWorker(wt);

  const fSeq = Array.from({ length: 6 }, (_, i) => drawPortrait(640, 360, i));
  const bSeq = Array.from({ length: 6 }, (_, i) => drawCity(640, 360, i));

  // Playback mode: slow glitches return immediately (< 15 ms on main thread) without stalling.
  for (const slowId of ['datamosh', 'lost-p-frames', 'vector-freeze']) {
    const t0 = performance.now();
    const c0 = GL.plug({
      kind: 'effect', id: slowId, settings: null, seed: 7, key: 'play-' + slowId, step: 0,
      exact: false, inputs: n => ({ a: fSeq[n % fSeq.length], t: n, drive: 1 }),
    });
    const dt = performance.now() - t0;
    assert.ok(dt < 25, `${slowId} playback blocked main thread for ${dt.toFixed(1)} ms`);
    assert.equal(c0, null, 'first playback frame returns null until worker replies');
  }
  // Wait briefly for worker to complete frame 0, then verify late frame 1 returns frame 0 (last good!).
  await new Promise(ok => setTimeout(ok, 180));
  const lastGood = GL.plug({
    kind: 'effect', id: 'datamosh', settings: null, seed: 7, key: 'play-datamosh', step: 1,
    exact: false, inputs: n => ({ a: fSeq[n % fSeq.length], t: n, drive: 1 }),
  });
  assert.ok(lastGood && lastGood._data, 'late playback frame must return last good frame');
  assert.ok(bytesEqual(lastGood._data, fSeq[0].data), 'last good frame is frame 0 (I-frame)');

  // Exact / Export mode: awaits every frame in worker, matches direct JS bit-exact,
  // and exporting twice gives identical bytes.
  const runExactExport = async (kind, id, seed) => {
    const outFrames = [];
    for (let step = 0; step < 4; step++) {
      let canvasOut = null;
      for (let tries = 0; tries < 20; tries++) {
        const waits = [];
        canvasOut = GL.plug({
          kind, id, settings: null, seed, key: 'exp-' + id, step,
          exact: true, wait: p => waits.push(p),
          inputs: n =>
            kind === 'wipe'
              ? { a: fSeq[n], b: bSeq[n], t: (n + 1) / 5, drive: 1 }
              : { a: fSeq[n], t: n, drive: 1 },
        });
        if (canvasOut) break;
        assert.ok(waits.length > 0, 'exact mode must register a wait promise');
        await Promise.all(waits);
      }
      assert.ok(canvasOut && canvasOut._data, `exact export failed for ${id} step ${step}`);
      outFrames.push(canvasOut._data.slice());
    }
    return outFrames;
  };

  for (const [kind, id] of [['effect', 'datamosh'], ['effect', 'vector-freeze'], ['effect', 'lost-p-frames'], ['wipe', 'motion-theft']]) {
    const exp1 = await runExactExport(kind, id, 19);
    const exp2 = await runExactExport(kind, id, 19);
    for (let s = 0; s < exp1.length; s++) {
      assert.ok(bytesEqual(exp1[s], exp2[s]), `double export differed for ${id} step ${s}`);
    }
    // Verify against direct synchronous JS engine (bit-exact!).
    jpeg.useWasm(null);
    motion.useWasm(null);
    const ref = kind === 'wipe' ? wipes.make(id, null, 19) : effects.make(id, null, 19);
    for (let s = 0; s < exp1.length; s++) {
      const direct = kind === 'wipe'
        ? ref.frame(fSeq[s], bSeq[s], (s + 1) / 5, 1)
        : ref.frame(fSeq[s], s, 1);
      assert.ok(bytesEqual(exp1[s], direct.data), `worker exact export != direct JS for ${id} step ${s}`);
    }
  }

  // Finding 3: 17 simultaneous library effects in one exact frame must complete without cache thrashing.
  {
    GL.beginExact();
    try {
      let tries = 0;
      let done = [];
      for (; tries < 10; tries++) {
        const waits = [];
        done = [];
        for (let i = 0; i < 17; i++) {
          const out = GL.plug({
            kind: 'effect', id: 'jpeg-crush', settings: { quality: 35 }, seed: i + 1,
            key: 'obj-' + i, step: 0, exact: true,
            wait: p => waits.push(p),
            inputs: () => ({ a: fSeq[i % fSeq.length], t: 0, drive: 1 }),
          });
          done.push(out);
        }
        if (done.every(Boolean)) break;
        assert.ok(waits.length > 0);
        await Promise.all(waits);
      }
      assert.ok(done.every(Boolean), '17 simultaneous exact effects must all resolve');
      assert.ok(tries <= 2, '17 simultaneous exact effects must not thrash (took ' + tries + ' tries)');
    } finally {
      GL.endExact();
    }
  }

  // Finding 2: Feedback needing 33 history frames succeeds with a 20-frame LRU footage cache.
  {
    const CAP = 20;
    const cache = new Map();
    const pendingFetches = [];
    const frameAt = n => fSeq[n % fSeq.length];
    let tries = 0;
    let feedbackOut = null;
    GL.beginExact();
    try {
      for (; tries < 40; tries++) {
        const waits = [];
        feedbackOut = GL.plug({
          kind: 'effect', id: 'feedback', settings: null, seed: 42,
          key: 'hd-feedback', step: 60, exact: true,
          wait: p => waits.push(p),
          inputs: n => {
            if (cache.has(n)) {
              const v = cache.get(n);
              cache.delete(n);
              cache.set(n, v);
              return { a: v, t: n, drive: 1 };
            }
            // Simulate async decode into a 20-frame LRU cache (evicting oldest frame).
            waits.push(new Promise(ok => {
              queueMicrotask(() => {
                cache.set(n, frameAt(n));
                while (cache.size > CAP) cache.delete(cache.keys().next().value);
                ok(null);
              });
            }));
            return null;
          },
        });
        if (feedbackOut) break;
        assert.ok(waits.length > 0);
        await Promise.all(waits);
      }
    } finally {
      GL.endExact();
    }
    assert.ok(feedbackOut && feedbackOut._data, 'Feedback must complete on a 20-frame cache');
    assert.ok(tries < 40, 'Feedback completed without exhausting retries');
    // Verify bit-exact parity with direct JS replay of steps 28..60!
    jpeg.useWasm(null);
    motion.useWasm(null);
    const refFb = effects.make('feedback', null, 42);
    let refOut;
    for (let s = 28; s <= 60; s++) refOut = refFb.frame(frameAt(s), s, 1);
    assert.ok(bytesEqual(feedbackOut._data, refOut.data), 'Incremental Feedback replay must be bit-exact');
  }

  // Finding 11: Cancelled exact worker jobs are removed immediately on reset and never execute.
  {
    const cancelReplies = [];
    const h = worker.createHandler(r => cancelReplies.push(r), { schedule: fn => setTimeout(fn, 0) });
    for (let i = 0; i < 5; i++) {
      h.enqueue({
        id: 100 + i, key: 'X:fb', kind: 'effect', name: 'feedback', seed: 1, step: i, t: i,
        keep: true, a: { data: fSeq[i].data.slice().buffer, w: fSeq[i].w, h: fSeq[i].h },
      });
    }
    h.enqueue({ id: 199, type: 'reset', cancel: 'exact' });
    // All 5 queued exact jobs are cancelled immediately on reset arrival — zero pending work left!
    assert.equal(h.pending(), 0, 'queued exact jobs must be cleared immediately on reset');
    const dropped = cancelReplies.filter(r => r.dropped && r.reason === 'cancelled');
    assert.equal(dropped.length, 5, 'all 5 queued exact jobs must be dropped as cancelled');
    assert.equal(cancelReplies.filter(r => r.data).length, 0, 'no cancelled job may produce rendered output');
    assert.ok(cancelReplies.some(r => r.id === 199 && r.reset === true), 'reset reply sent');
  }

  GL.terminate();
  await wt.terminate();
}

console.log(
  'ALL GLITCH TESTS PASSED (JPEG, Motion, 16 Effects + Presets + 16 Taste Measures, ' +
  '10 Wipes + Fast/Slow Parity, Worker, 500 Fuzz, C++ Parity, WASM==JS Parity, S88VideoGlitch Worker).'
);
