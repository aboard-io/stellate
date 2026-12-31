// node tools/compose/layali-strings.cjs --write
// A string orchestra over the Layali rhythm section. The written E sounds
// half-flat. Each desk breathes before the next attack and lands on D together.
'use strict';
/** @typedef {[string, string, number, number, number, number]} StringDeskRow */
/** @type {Record<number, StringDeskRow>} */
const sections = {
  7: ['Violin section, model','First violins',88,-20,14,0],
  8: ['Cello section, model','Cellos',73,15,10,0],
  10:['Viola section, model','Violas',75,22,12,0],
  11:['Violin section, model','Second violins',68,6,10,0],
  12:['Cello, model','Solo cello',65,-6,9,0]
};
/** @typedef {[number, number, number]} LayaliNoteTuple */
// Durations in sixteenths. The held G is answered an octave lower.
/** @type {LayaliNoteTuple[][]} */
const theme = [
  [[0,74,4],[4,77,1.6],[6,79,5.6],[12,81,1],[13,79,1],[14,77,2]],
  [[0,79,3],[3,77,1],[4,76,2.6],[7,74,6]],
  [[0,81,2.8],[3,82,1],[4,81,2],[6,79,4],[10,77,1.8],[12,79,4]],
  [[0,77,3.5],[4,76,2],[6,77,.85],[7,76,1],[8,74,7]]
];
/** @type {LayaliNoteTuple[][]} */
const sweep = [
  [[0,81,2],[2,82,2],[4,84,3],[7,86,5],[12,84,2],[14,82,2]],
  [[0,81,4],[4,79,2],[6,77,1],[7,79,6]],
  [[0,79,2],[2,81,2],[4,82,2],[6,81,1],[7,79,3],[10,77,2],[12,79,3]],
  theme[3] ?? []
];
/** @type {LayaliNoteTuple[][]} */
const danceTune = [
  [[0,79,2],[3,79,1],[4,81,2],[6,82,1],[7,81,3],[10,79,2],[12,77,2],[14,79,2]],
  [[0,77,3],[3,76,1],[4,74,3],[8,74,1.7],[10,72,1.7],[12,74,3]],
  [[0,79,2],[3,79,1],[4,81,2],[6,82,1],[7,84,3],[10,82,2],[12,81,2],[14,79,2]],
  [[0,77,2],[2,79,2],[4,77,3],[7,76,1],[8,74,6]]
];
/** @param {(t: number, s: number, n: number, l?: number, v?: number, w?: string) => void} hit @param {number} k @param {number} b @param {boolean} dance @param {boolean} lift */
function play(hit,k,b,dance,lift) {
  const cut=lift&&b===3, quiet=k===7||k===13, verse=[1,2,8].includes(k);
  const line=([5,9,11].includes(k)?sweep:dance||lift?danceTune:theme)[b] ?? [];
  const root=b===2&&!quiet?43:38;
  if(!quiet) {
    hit(8,0,root,cut?3:b%2?2:6,98);
    if(!cut) hit(8,8,root+12,b===3?7:4,86);
    if(!dance&&!cut&&b%2===0) hit(12,6,root+12,5,72);
  }
  for(const [i,[s,n,d]] of line.entries()) {
    if(cut&&s>=7) break;
    const half=n===76, v=d<=1?76:i===0?116:d>=4?108:93;
    const len=d*(d>=3 ? .96 : .87);
    if(quiet) {
      hit(k===7?12:7,s,n-(k===7?24:12),len,v);
      if(k===13&&!half&&d>=3) hit(8,s,n-24,len,79);
      continue;
    }
    // The middle register takes the verse. Strings answer in full on the cadence.
    if(verse&&b%2===0) {
      hit(k===1?6:9,s,n-12,len,v-9,k===1?'':['ya','lay','lee','ah'][i%4]);
      if(d>=3) hit(10,s,n-12,len,v-20);
    } else {
      hit(7,s,n,len,v);
      if(!half) hit(10,s,n-12,len,v-9);
      if(!half&&(d>=3||k===12)) hit(11,s,n-12,len*.93,v-16);
      if(dance&&!half&&d>=2) hit(4,s,n-12,1.45,101);
      if(k>=10&&!half&&d>=3) hit(13,s,n-12,len,75,'ah');
    }
  }
  if(!quiet&&!cut&&b===1) for(const [i,n] of [74,77,76,74].entries()) hit(5,13+i*.67,n,.59,87-i*3);
  if(verse&&b%2===0) for(const s of [0,6,12]) hit(4,s,s===6?57:50,1.6,85);
  if(cut) hit(9,8,62,4,86,'ya');
}
require('./layali.cjs')(play,{sections});
