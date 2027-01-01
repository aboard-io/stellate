// node tools/compose/inspect-genre.mjs "ACID HOUSE" 25 filter
// Inspect one musical bar of the rehearsal take. Never execute the suggested edit.
import {openEditor,sure} from './genre-stage.mjs';
import {scoreView,suggestions} from './genre-score.mjs';

const [name,number,...words]=process.argv.slice(2),at=Number(number);
if(!name||!Number.isInteger(at)||at<1) throw Error('Expected GENRE BAR [search words], counting from bar 1');
const {open,win}=await openEditor();
const genre=sure(win.S88.band.genres().find(g=>g.name.toLowerCase()===name.toLowerCase()),'genre '+name);
const map=await open(genre.name);
const start=await map.run('studio-hear');
if(!start.ok) throw Error(start.why);
try{
  const view=scoreView(map),bars=map.voices(),bar=sure(bars[at-1],'bar '+at+' of '+bars.length);
  const pick=sure(map.read().find(i=>i.enabled&&i.meta.index===bar.index),'section');
  const result=await map.run(pick.key);
  if(!result.ok) throw Error(result.why);
  const hits=view.between(at,at).map(b=>b.item);
  console.log(genre.name,'·',bar.section,'· bar',at,'of',bars.length,'·',view.steps,'steps ·',pick.key);
  if(!hits.length) console.log('Rest');
  for(const {seat,name} of view.rows){
    const part=hits.filter(i=>i.seat===seat);
    const here=part[0];
    if(!here) continue;
    const sung=part.map(i=>i.note.w).filter(Boolean).join(' ');
    console.log([name,part.length+(part.length===1?' note':' notes'),here.sweeping&&'cutoff automation',sung].filter(Boolean).join(' · '));
  }
  if(words.length){
    const best=suggestions(map,hits,words.join(' ')).slice(0,3);
    if(!best.length) console.log('No matching controls for the parts playing here');
    for(const i of best) console.log('  ',i.key,'·',i.label);
  }
}finally{
  const stop=await map.run('studio-stop');
  if(!stop.ok) throw Error(stop.why);
}
