// A dry single-track song for the instrument builders' audio comparisons.
import assert from 'node:assert/strict';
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
/** @typedef {{of?:string, colour?:string, size?:number[], rod?:number[], rings?:[Point,Point,...Point[]], line?:[Point,...Point[]], arch?:[number,number,number,number,number][], motion?:{rpm?:number, vector?:number, roll?:number, turn?:unknown, channel?:number}}} Piece */
/** @param {{draw:Piece[]}} spec */
export const drawing = spec => spec.draw;
