import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { material } from '../../tools/instruments/core.mjs';

/** @param {string} id @param {string} key @param {number} count @param {number} expected @param {number} tolerance */
export async function remix(id, key, count, expected, tolerance) {
  const parts = readParts(id), stock = assemble(parts);
  assert.equal(stock.voices.length,count);
  assert(Math.abs(stock.grams-expected)<tolerance);
  assert(drawing(stock).every(q=>!q.motion || q.colour==='blue'));
  const v = stock.voices.find((/** @type {{part:string}} */ q)=>q.part===key);
  const before = performance(stock,v.note).patch;
  part(parts, key).diameter *= 1.06;
  const changed = assemble(parts), after = performance(changed,v.note).patch;
  assert(changed.grams>stock.grams);
  const a = before.ops[0], b = after.ops[0];
  assert(Math.abs(b.fine-a.fine+1200*Math.log2(1.06))<1e-8);
  assert(a.type==='PHYS' ? b.damp>a.damp && b.posY>a.posY : b.damp<a.damp && b.pos<a.pos);
  assert.equal(changed.voices.filter((/** @type {{ratio:number}} */ q)=>q.ratio!==1).length,1);
  const sound = async (/** @type {object} */ patch) => (await playPatch(patch, v.note, .32)).L;
  // Same pull, scale and diameter. Compare the result with the
  // square root of the ratio of linear densities.
  const swap = readParts(id);
  const original = part(swap, key).of;
  const replacement = original==='gut' ? 'nylon' : 'brass';
  part(swap, key).of = replacement;
  const other = assemble(swap), mapped = performance(other,v.note).patch;
  const density = material(original).density/material(replacement).density;
  assert(Math.abs(mapped.ops[0].fine-a.fine-600*Math.log2(density))<1e-8);
  assert(density>1 ? other.grams<stock.grams : other.grams>stock.grams);
  const brighter = density>1;
  const c = mapped.ops[0];
  assert.equal(c.damp>a.damp,a.type==='PHYS' ? !brighter : brighter);
  assert.equal(a.type==='PHYS' ? c.posY<a.posY : c.pos>a.pos,brighter);
  const clean = await sound(before);
  for (const patch of [after,mapped]) {
    const edited = await sound(patch);
    assert(edited.every(Number.isFinite));
    assert(maxDelta(edited, clean)>1e-5);
  }
}
