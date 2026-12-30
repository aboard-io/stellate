// Contracts for the keyboard tests and listening examples at the VM boundary.
import assert from 'node:assert/strict';
import * as harness from './harness.mjs';
/**
 * @typedef {{
 *  initSong(n:number):object, newPattern(id:string,n:number):{notes:object[]},
 *  note(values:object):object, newTrack(slot:number,options:object):object,
 *  patch(values:object):object, op(values:object):object, insert(values:object):object, MIX_DEFAULTS():object
 * }} Model
 * @typedef {{kind:string, pins?:number[][]|undefined}} Thing
 * @typedef {{kind(id:string):{strings:number[]}, state(input:object):{things:Thing[]},
 *   asked(dial:unknown,value:number):number,dial(kind:object,id:string):unknown}} Table
 * @param {unknown} value
 * @returns {value is Model}
 */
function model(value) {
  return !!value && typeof value === 'object' && 'initSong' in value && 'op' in value && 'newTrack' in value;
}
/** @param {unknown} value @returns {value is Table} */
function tabletop(value) {
  return !!value && typeof value === 'object' && 'kind' in value && 'state' in value && 'asked' in value;
}
assert(model(harness.M) && tabletop(harness.T));
export const M = harness.M, T = harness.T;
