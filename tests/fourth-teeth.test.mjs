// Machine Builder's teeth as they are drawn (ui/machine-builder-teeth.js), set as its plate sets them (ui/os/core/machine-plate.js): two gears
// that mesh never stand in each other, at any angle, and never leave more than a hair between them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), T = need('../ui/machine-builder-teeth.js'), P = need('../ui/os/core/machine-plate.js');

test('no tooth stands in another, whatever the two have and wherever they are', () => {
  for (const [a, b] of [[8, 8], [8, 64], [9, 13], [12, 12], [16, 24], [24, 40], [64, 64]]) {
    let deep = -9, wide = 9; for (let i = 0; i < 160; ++i) { const d = T.overlap(a, b, i / 160 * 2 * Math.PI / a); deep = Math.max(deep, d); wide = Math.min(wide, d); }
    assert(deep < 0, `${a} in ${b}: ${deep} mm`); assert(wide > -0.06, `${a} and ${b} touch, or all but: ${wide}`);
  }
});

test('and the plate turns them so: every mesh of a train, over a bar', () => {
  const s = { parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 63 }, { id: 3, kind: 'gear', teeth: 40, by: 2, at: 7 }, { id: 4, kind: 'gear', teeth: 9, by: 3, at: 200 }, { id: 5, kind: 'gear', teeth: 15, by: 3, at: 301 }] }, V = P.plate(s);
  for (let k = 0; k <= 64; ++k) { const at = P.turns(V, k / 4); for (const v of V.order) {
    const up = V.parts.get(v.parent), way = Math.atan2(v.y - up.y, v.x - up.x), turn = q => (q.gear ? q.gear.turn : 0) + V.arbors[q.arbor].dir * at[q.arbor] * 2 * Math.PI, pitch = 2 * Math.PI / up.teeth, own = 2 * Math.PI / v.teeth;
    // (from the line between the two, how far on the one's tooth is, and the other's gap: the same share of a tooth, the other way)
    const a = P.mod((way - turn(up)) / pitch, 1), b = P.mod((way + Math.PI - turn(v)) / own, 1); const off = P.mod(a + b, 1) - 0.5; assert(Math.abs(off) < 1e-6, `${v.id} on ${up.id} at ${k / 4}: ${off} of a tooth`);
  } }
});
