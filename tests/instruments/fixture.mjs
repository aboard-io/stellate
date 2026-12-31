// A dry single-track song for the instrument builders' audio comparisons.
import assert from 'node:assert/strict';
import { carved } from '../../parts/plucked/carve.mjs';
import { engine } from '../table/harness.mjs';
import { performance } from '../../tools/instrument.mjs';

/** @param {object} patch @param {number} note @param {number} seconds */
export async function playPatch(patch, note, seconds, block = 17, velocity = 96) {
  const e = await engine(block);
  const song = { v: 5, tracks: [{ patch, midiCh: 1, sends: [], mode: 1 }] };
  assert.equal(e.call('setSong', JSON.stringify(song)), true, 'instrument song accepted');
  e.midi(0x90, note, velocity);
  return e.render(seconds);
}

/** @param {object} spec @param {number} note @param {number} seconds */
export function playNote(spec, note, seconds) {
  return playPatch(performance(spec, note).patch, note, seconds);
}

/** @param {Float32Array} a @param {Float32Array} b */
export function maxDelta(a, b) {
  assert.equal(a.length, b.length);
  return a.reduce((m, x, i) => {
    const y = b[i];
    assert(y !== undefined);
    return Math.max(m, Math.abs(x - y));
  }, 0);
}

/** @typedef {{of:string, bank:string, length:number, diameter:number, radius:number, x:number, [field:string]:string|number}} Part */
/** @param {Record<string, Part>} parts @param {string} name */
export function part(parts, name) {
  const p = parts[name];
  assert(p, 'expected part ' + name);
  return p;
}

/** @typedef {[number,number,number]} Point */
/** @typedef {{piece?:number, outline?:[number,number][], thickness?:number, edge?:number, of?:string, colour?:string, size?:number[], rod?:number[], rings?:[Point,Point,...Point[]], line?:[Point,...Point[]], arch?:[number,number,number,number,number][], motion?:{rpm?:number, vector?:number, roll?:number, turn?:unknown, channel?:number}}} Piece */
/** @param {{draw:Piece[]}} spec */
export const drawing = spec => spec.draw;

// The carved blank has a single rim and two caps, replacing the two
// separate arches. Require both full caps at the measured separation.
export function solidBody(/** @type {{draw:Piece[]}} */ spec, /** @type {string} */ wood, /** @type {number} */ thickness) {
  const body = drawing(spec).filter(q => q.piece === -1 && q.of === wood);
  assert.equal(body.length, 1);
  const [shell] = body;
  assert(shell?.outline && !shell.size && shell.edge && shell.edge > 0);
  assert.equal(shell.thickness, thickness);
  const { v, i } = carved({ outline:shell.outline, thickness, edge:shell.edge }, true);
  for (const side of [-1, 1]) {
    const face = side < 0 ? 0 : thickness;
    const onFace = (/** @type {number} */ k) => v[8*k+1] === face && v[8*k+4] === side;
    const rim = new Set(i.filter(onFace));
    assert(rim.size >= shell.outline.length);
    const triangles = i.filter((_, j) => j % 3 === 0 && i.slice(j, j+3).every(onFace));
    assert.equal(triangles.length, rim.size - 2);
  }
}
