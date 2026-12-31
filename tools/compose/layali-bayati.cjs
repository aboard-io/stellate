'use strict';
// node tools/compose/layali-bayati.cjs --write
// All E keys sound 150 cents
// above D. The upper phrases rest on G, the lower ones return through E to D.
/** @typedef {[number, number, number, number]} LayaliOpenNote */
/** @typedef {[number, number, number]} LayaliPhraseNote */
/** @type {LayaliOpenNote[][]} */
const opening = [
  [[0,50,4,114],[2.8,62,2.6,105],[5.5,65,.45,65],[6,67,3.3,111],
   [9.6,65,.45,64],[10.1,67,.55,89],[10.8,65,1.45,98],[12.5,64,2.5,90],[15.2,62,4,113]],
  [[5,50,4,76],[14,60,.91,71],[15,62,.81,89]],
  [[0,65,1.85,92],[2,67,2.3,118],[4.5,69,.5,65],[5.1,67,.65,77],
   [6,69,2.7,101],[9,70,.6,70],[9.7,69,1.2,88],[11,67,4.5,110]],
  [[0,55,3,78],[8.3,50,3,81],[13.6,62,.58,72],[14.3,62,1.5,89]]
];
/** @type {LayaliPhraseNote[][]} */
const call = [
  [[0,62,2],[2,65,2.6],[5,67,4],[9.5,69,.5],[10,67,2],[12,65,1.6],[14,67,2]],
  [[0,65,2],[2,64,2.3],[4.5,65,.55],[5.2,64,.7],[6,62,4]],
  [[0,67,2],[2,69,3.6],[6,70,1],[7,69,2],[10,67,5]],
  [[0,65,2.6],[3,64,2.7],[6,62,4]]
];
/** @type {LayaliPhraseNote[][]} */
const refrain = [
  [[0,67,2.6],[3,67,.85],[4,69,1.7],[6,70,1],[7,69,2.6],[10,67,2],[13,65,1],[14,67,2]],
  [[0,65,2],[2,64,1.8],[4,65,.75],[5,64,.85],[6,62,4],[12,60,1],[13,62,1],[14,65,2]],
  [[0,67,2.6],[3,67,.85],[4,69,1.7],[6,70,1],[7,72,2.6],[10,70,1],[11,69,1],[12,67,3]],
  [[0,69,1.8],[2,67,1.7],[4,65,2.5],[7,64,2.6],[10,62,5]]
];
/** @type {LayaliPhraseNote[][]} */
const answer = [
  [[0,74,3],[3,72,1],[4,70,2],[6,69,3],[10,70,.75],[11,69,.8],[12,67,3]],
  [[0,67,2],[2,65,1],[3,67,2],[5,65,1],[6,64,3],[9,62,4],[14,65,2]],
  [[0,67,2],[2,69,2],[4,70,2],[6,72,1],[7,74,3],[10,72,1],[11,70,1],[12,69,3]],
  refrain[3] ?? []
];
/** @param {(t: number, s: number, n: number, l?: number, v?: number, w?: string) => void} hit @param {number} k @param {number} b @param {boolean} dance @param {boolean} lift */
function play(hit,k,b,dance,lift) {
  const stop=lift && b===3;
  if(k===0) {
    for(const note of (opening[b] ?? [])) hit(4,...note);
    if(b===1) for(const [i,n] of [74,77,79,77,76,77,76,74].entries())
      hit(5,3+i*.94,n,i===7?3:.85,i%2?74:97);
    if(b===2) hit(8,0,50,10,52);
    if(b===3) {
      /** @type {LayaliPhraseNote[]} */
      const cadence=[[0,67,2.7],[3,65,2],[5,64,2.4],[7.5,65,.5],[8,64,1.7],[10,62,5]];
      for(const note of cadence) hit(6,...note);
    }
    return;
  }
  const phrase=dance||lift?([5,11].includes(k)?answer:refrain):call;
  for(const [i,[s,n,l]] of (phrase[b] ?? []).entries()) {
    if(stop&&s>=8) continue;
    const lean=n===64, v=l<1?68:s===0||l>=3?110:89;
    if(dance||lift) {
      // Only one soloist on the inflected note. Let the ensemble rejoin on D.
      const high=k===6||k===12;
      if(!lean||high||lift) hit(7,s,n+(high?12:0),l*.9,v-8);
      if(dance&&!high) hit(10,s,n,l*.87,v);
      if(dance&&high&&!lean) hit(4,s,n,l*.85,v);
      if(k>=10&&!lean&&b%2===0) hit(11,s,n+12,l*.65,v-21);
      if([5,11,12].includes(k)&&l>=2&&!lean) hit(13,s,n,l*.91,v-16,i%2?'ah':'ya');
    } else if(k===7||k===13) {
      hit(k===7?6:4,s,n,l*.96,v);
    } else if(b%2) {
      hit(k===8?6:4,s,n,l*.94,v);
    } else {
      hit(k===1?6:7,s,n+(k===1?12:0),l*.95,v);
      if(k===8||k===2) hit(9,s,n,l*.92,v-10,['ya','lay','lee','ah'][i%4]);
    }
  }
  if(stop) hit(9,8,62,4.5,95,'ya');
  if(b%2&&!stop&&k!==13&&k!==7&&(!dance&&!lift||b===3)) {
    for(const [i,n] of [74,77,76,77,76,74].entries()) hit(5,10.6+i*.73,n,i===5?1.5:.65,i%2?75:93);
  }
  if((dance||lift)&&b%2===0) for(const [i,n] of [79,81,82,81,79,77,79].entries())
    hit(5,[0,4,6,7,10,12,14][i] ?? 0,n,1.1,i%2?68:84);
}
require('./layali.cjs')(play);
