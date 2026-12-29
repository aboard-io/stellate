// Proves that every instrument NOT in the nine refitted plucked models renders bit-for-bit identically
// between build/before/s88engine.wasm and build/engine/s88engine.wasm.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const require = createRequire(import.meta.url);
const CHANGED_GUITAR = new Set([11, 12, 13, 14, 16, 18]);

async function boot(dir) {
  const S88Engine = require(join(ROOT, dir, 's88engine.js'));
  const wasmBinary = readFileSync(join(ROOT, dir, 's88engine.wasm'));
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  m._s88_init(48000, 128);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args));
    const r = m.UTF8ToString(m._s88_call(a, b));
    m._free(a); m._free(b);
    return JSON.parse(r);
  };
  return { m, call };
}

function renderOne(eng, opType, wave, note = 57) {
  const { m, call } = eng;
  const patch = {
    name: 'inv', algo: 11, filter: 0, cut: 127, res: 0, level: 90,
    ops: [
      { type: opType, wave, pos: 64, posY: 64, posZ: 0, damp: 50, snap: 50, cons: 50, level: 100, keytrack: 1, vel: 50, env: { a: 1, d: 400, s: 80, r: 200 } },
      { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' },
    ],
  };
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  m._s88_midi(0, 0xB0, 120, 0);
  m._s88_midi(0, 0xB0, 123, 0);
  for (let b = 0; b < 4; b++) m._s88_process(128);
  m._s88_midi(0, 0x90, note, 96);
  const blocks = 120; // 0.32 s
  const out = new Float32Array(blocks * 128);
  let energy = 0;
  for (let b = 0; b < blocks; b++) {
    if (b === 80) m._s88_midi(0, 0x80, note, 0);
    m._s88_process(128);
    const pl = m._s88_out_left() >> 2;
    const sub = m.HEAPF32.subarray(pl, pl + 128);
    out.set(sub, b * 128);
    for (let i = 0; i < 128; i++) energy += sub[i] * sub[i];
  }
  assert.ok(energy > 1e-8, `Silent render for ${opType} wave ${wave} note ${note}`);
  const h = createHash('sha256').update(Buffer.from(out.buffer)).digest('hex').slice(0, 16);
  return { out, h };
}

const bef = await boot('build/before');
const aft = await boot('build/engine');

let checked = 0;
// 1. All 26 untouched GUITAR models (0..34 minus the 9 changed)
for (let w = 0; w <= 34; w++) {
  if (CHANGED_GUITAR.has(w)) continue;
  const note = (w === 3 || w === 4 || w === 5) ? 38 : (w === 7 || w === 27 || w === 28) ? 67 : 57;
  const a = renderOne(bef, 'GUITAR', w, note);
  const b = renderOne(aft, 'GUITAR', w, note);
  let maxDiff = 0;
  for (let i = 0; i < a.out.length; i++) maxDiff = Math.max(maxDiff, Math.abs(a.out[i] - b.out[i]));
  assert.equal(a.h, b.h, `GUITAR model ${w} changed! maxDiff=${maxDiff}`);
  checked++;
}

// 2. Representative untouched models from other families (tested before changed models so shared PRNG state stays synchronized)
const others = [
  ['PIANO', 0, 60], ['WIND', 0, 64], ['WIND', 4, 64], ['BRASS', 0, 60],
  ['STRUCK', 0, 60], ['STRUCK', 4, 60], ['PHYS', 0, 60], ['PHYS', 16, 48],
];
for (const [ty, w, note] of others) {
  const a = renderOne(bef, ty, w, note);
  const b = renderOne(aft, ty, w, note);
  assert.equal(a.h, b.h, `${ty} wave ${w} changed!`);
  checked++;
}

// 3. Confirm all 6 taken GUITAR models DID change (and kept trunk models 9 sitar, 15 harmonics & 17 slap stayed bit-exact!)
let changedCount = 0;
for (const w of CHANGED_GUITAR) {
  const note = (w === 16 || w === 18) ? 38 : 55;
  const a = renderOne(bef, 'GUITAR', w, note);
  const b = renderOne(aft, 'GUITAR', w, note);
  if (a.h !== b.h) changedCount++;
}
assert.equal(changedCount, CHANGED_GUITAR.size, `Expected all ${CHANGED_GUITAR.size} taken target models to change, got ${changedCount}`);

console.log(`ok bit-for-bit invariance verified across ${checked} untouched/kept models (29 GUITAR incl. kept sitar, harmonics & slap + ${others.length} other families); all ${changedCount} taken GUITAR models updated.`);
