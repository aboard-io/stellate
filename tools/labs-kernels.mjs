// Lower the numerical candidates with the same compiler as Script.
import {writeFileSync} from 'node:fs';
import {lower,detectorSource} from './spl_labs.mjs';
const bodies=[
  'left = left * AMOUNT\nright = right * AMOUNT',
  'let lowL = svfLow(left, 1800, AMOUNT)\nlet lowR = svfLow(right, 1800, AMOUNT)\nleft = lowL\nright = lowR',
  'let wave = sinTurns(beatPhase(1))\nleft = left * wave\nright = right * wave',
  'let a = left * (1-AMOUNT) + right * AMOUNT\nright = right * (1-AMOUNT) + left * AMOUNT\nleft = a'
];
let text='';
for(const [i,body] of [...bodies,null].entries()){
  const prog=lower(body===null ? detectorSource : 'effect LAB\n  knob AMOUNT = 35\n  '+body.replaceAll('\n','\n  ')+'\nend');
  console.log(i,prog.cost);
  text+='R"json('+JSON.stringify(prog)+')json",\n';
}
writeFileSync('build/mine/bench.inc',text);
