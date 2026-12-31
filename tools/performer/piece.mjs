import required from '../compose/required.cjs';
// A window after rain. Twelve bars in D minor. One voice per hand.
export const bpm = 76;
/** @type {(StudyNote & {hand:number})[]} */
export const notes = [];
/** @type {[number[],number[]][]} */
const bars = [
  [[38,45,53,57,52,57], [69,6, 72,2, 76,4, 74,4]],
  [[34,41,50,57,53,50], [72,2, 69,2, 65,6, 67,2, 69,4]],
  [[43,50,58,62,57,50], [70,4, 74,3, 72,1, 69,6, 67,2]],
  [[33,40,49,55,52,49], [65,3, 64,1, 61,4, 64,6]],
  [[38,45,53,57,52,57], [69,6, 72,2, 76,3, 77,1, 81,4]],
  [[36,43,52,58,55,52], [79,2, 76,2, 72,2, 74,2, 76,4, 79,4]],
  [[34,41,50,57,53,50], [77,6, 76,1, 74,1, 72,3, 69,1, 70,4]],
  [[31,38,46,53,50,46], [67,4, 65,2, 62,2, 69,6]],
  [[40,46,55,62,58,55], [70,3, 69,1, 67,2, 70,2, 74,4, 77,4]],
  [[33,40,49,55,52,49], [76,6, 73,2, 69,3, 67,1, 64,4]],
  [[34,41,50,57,53,50], [65,6, 69,2, 72,4, 67,2, 65,2]],
  [[38,45,53,57,62,65], [64,3, 65,1, 74,11]],
];
for (const [bar,[bass,line]] of bars.entries()) {
  const start = bar*16;
  bass.forEach((n,i)=>notes.push({n,s:start+required([0,2,4,6,10,12][i]),l:required([6,4,5,4,3,3][i]),v:64,hand:2}));
  let s=start;
  for(let i=0;i<line.length;i+=2){
    notes.push({s,n:required(line[i]),l:required(line[i+1]),v:64,hand:1});
    s+=required(line[i+1]);
  }
}
notes.sort((a,b)=>a.s-b.s || b.n-a.n);
