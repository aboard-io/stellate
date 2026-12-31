// The subset of the headless application used by the two module listening tests.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const load = createRequire(import.meta.url);
/**
 * @typedef {{nodes:{id:string,p:{v:number}}[]}} Graph
 * @typedef {{name:string,graph:Graph,tool:string,error?:string,cost:number,wave:{code:number[],init:number[]}}} Design
 * @typedef {{patch:{ops:[{live:number,pos:number},{type:string,live:number}]},inserts:{type:string,p?:number[]}[]}} Track
 * @typedef {{micro:Design[],tracks:[Track,Track,Track,...Track[]]}} RackSong
 * @typedef {{name:string,face?:string,knobs:{name:string,value:number}[],jacks:{name:string}[]}} Module
 * @typedef {{boot(): {ready:Promise<void>,M:{song:RackSong},frames(n:number):void,clone(s:RackSong):RackSong,V:{selectTrack(n:number):void}}}} Harness
 * @typedef {{
 * S88App:{
 *   splRun(text:string):Promise<{ok:boolean,line:number,error:string}>,
 *   rackSay(g:Graph,tool:string):string[],rackOf(g:Graph,tool:string):{modules:Module[]},
 *   modularRacks():{id:string}[],modularModules():{lib:string,fn:string,title:string}[],designProg(song:RackSong):Design
 * },
 * S88Micro:{MAXLIVE:number,CAPACITY:number,compile(g:Graph,name:string):{prog:Design['wave']}},
 * S88C:{exec(id:string,args:object,options?:object):Promise<unknown>},
 * S88Schema:{validate(song:RackSong):unknown[]},S88Host:{go(name:string):void}
 * }} RackWorld
 */
/** @template T @param {T | undefined} value @returns {T} */
export function found(value) { assert(value !== undefined); return value; }
/** @param {unknown} value @returns {value is Harness} */
function harness(value) {
  return !!value && typeof value === 'object' && 'boot' in value && typeof value.boot === 'function';
}
/** @param {Window} w @returns {w is Window & RackWorld} */
function loaded(w) {
  return 'S88App' in w && 'S88C' in w && 'S88Micro' in w && 'S88Schema' in w && 'S88Host' in w;
}
const app = load('./headless.js');
assert(harness(app));
export const H = app.boot();
await H.ready;
assert(loaded(window));
export const world = window;
