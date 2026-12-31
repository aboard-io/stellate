import required from '../tools/compose/required.cjs';
// Both the downloaded singers and their SUNG fallback must honour the track's intervals.
import assert from 'node:assert/strict';
import M from '../ui/model.js';
import { start, patchOf } from '../tools/sing/engine/hear.mjs';

const bayati = {root:62,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
const straight = {scoop:0, scatter:0, overshoot:0};
async function sing(/** @type {number} */ id, /** @type {string[]} */ cards, song = {}, track = {}, touch = {}) {
  const e = await start({cards});
  const n = id < 3 ? 64 : 52;
  const patch = patchOf({...M.SINGER_DEFAULTS, engine:cards.length?6:5, scoop:40, overshoot:40, scatter:40, singer:id, voiceType:M.SINGERS[id].voiceType, ...touch},{glide:35});
  const notes = [{s:0,n,l:7,v:80,w:'ah',ph:'AA'}];
  const tr = {mode:1, patch, patterns:[{len:16,notes}], ...track};
  assert.equal(e.call('setSong',JSON.stringify({v:5,bpm:120,tracks:[tr],...song})),true);
  e.call('transport',{mode:'PATTERN'});
  e.call('play');
  const x = e.process(48000)[0];
  assert(x);
  assert(x.every(Number.isFinite) && x.some(v=>Math.abs(v)>.001));
  return x;
}
function same(/** @type {Float32Array} */ a,/** @type {Float32Array} */ b) { return a.every((v,i)=>v===b[i]); }
for (const [id,{name}] of M.SINGERS.entries()) {
  const cards = ['singer-'+name.toLowerCase()];
  const x = await sing(id,cards,{tuning:bayati});
  // Move the altered interval away from our test key. The pitch is now
  // identical to ET, but automatic scoops should still be suppressed.
  const other = {tuning:{...bayati,root:60}};
  assert(!same(await sing(id,cards,other),await sing(id,cards)),name);
  // Search for the strongest periodicity within one semitone of the half-flat.
  const period = 48000/(440*2**(((id<3?63.5:51.5)-69)/12));
  let best = -Infinity, lag = 0;
  for (let d=Math.floor(period*.94);d<=Math.ceil(period*1.06);d++) {
    let a=0,b=0,c=0;
    for(let i=9600;i<24000;i++) { a+=required(x[i])**2; b+=required(x[i+d])**2; c+=required(x[i])*required(x[i+d]); }
    const score=c/Math.sqrt(a*b);
    if(score>best) {best=score; lag=d;}
  }
  const cents=1200*Math.log2(period/lag);
  console.log(name,cents.toFixed(1),'cents');
  assert(best>.7 && Math.abs(cents)<15,name);
}
const micro = {tuning:bayati};
const auto = await sing(0,[],micro);
assert(same(auto,await sing(0,[],{},micro,straight)));
assert(same(auto,await sing(0,[],micro,{}, {scoop:90,overshoot:90,scatter:90})));
const equal = await sing(0,[]);
assert(same(equal,await sing(0,[],micro,{tuning:{scale:[]}})));
for (const song of [{},{ref:{n:69,hz:432}}]) {
  assert(!same(await sing(0,[],song),await sing(0,[],song,{},straight)));
}
