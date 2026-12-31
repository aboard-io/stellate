// Rehearse a small genre projection. Use the band's resolved genres, including
// additive and free time. A genre can advise on pace without owning it.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const h=require('../../tests/headless.js').boot();
await h.ready;
const C=window.S88C,G=C.goals,B=h.M.band;
const names=require('../../ui/genres.json').genres.map(g=>g.name);

function pulse(name) {
  const g=B.genre(name);
  const label=g.free?'free':B.pulse(g.meter).name;
  const meter='pulse:'+label, tempo='pace:'+name;
  const [top,bottom]=label.split('/'), groups=top.split('+').map(Number);
  const args=g.free?{unmetered:1}:{
    num:groups.reduce((n,v)=>n+v,0),den:Number(bottom),groups:groups.length>1?groups:[],unmetered:0
  };
  return {
    destination:{id:name,dimensions:{pulse:label},must:[meter],prefer:g.free?[]:[tempo]},
    actions:[{id:meter,command:'song.meter',args,gives:[meter]}],
    checks:{
      [meter]:s=>{
        const m=s.meter||{num:4,den:4};
        if(g.free)return !!m.unmetered;
        return !m.unmetered && m.num===args.num && m.den===args.den &&
          (!args.groups.length || String(m.groups)===String(args.groups));
      },
      [tempo]:s=>s.bpm>=(g.bpmLo??g.bpm) && s.bpm<=(g.bpmHi??g.bpm)
    }
  };
}

const labels=new Set();
for(const name of names){
  const {destination,actions,checks}=pulse(name);
  labels.add(destination.dimensions.pulse);
  const goal=G.compose([destination],actions);
  assert.equal(G.measure(goal).shortest,1,name);
  const report=G.assess(goal,f=>checks[f](h.M.song));
  assert(['ready','complete'].includes(report.status),name+' '+report.status);
}
console.log(names.length,'genre pulse plans across',labels.size,'meter or free-time choices');

// The specific Bayati preset is one tuning decision. It says nothing about
// whether a phrase sounds idiomatic, or how a different player intones it.
const bayati={id:'bayati-on-d',dimensions:{mode:'D Bayati'},must:['scale'],review:['phrasing']};
const tune={id:'choose-bayati',command:'scale.write',args:{text:'D Bayati'},gives:['scale']};
const house=pulse('HOUSE'), minuet=pulse('MINUET');
assert.throws(()=>G.compose([house.destination,minuet.destination],[]),/Incompatible pulse/);
assert.equal(house.checks['pace:HOUSE']({bpm:126}),true);
assert.equal(house.checks['pace:HOUSE']({bpm:88}),false);
assert.equal(G.assess(G.compose([bayati],[tune]),()=>undefined).status,'unknown');

for(const name of ['HOUSE','MINUET','ANADOLUROCK','TAQSIM']){
  const {destination,actions,checks}=pulse(name);
  const goal=G.compose([destination,bayati],[...actions,tune]);
  const tempo=h.M.song.bpm;
  const observe=f=>f==='scale'?h.M.song.key===2 && h.M.song.tuning?.name==='Bayati' &&
    h.M.song.tuning?.scale?.[1]===150:checks[f]?.(h.M.song);
  let edits=0, result=G.assess(goal,observe);
  while(result.status==='ready'){
    assert(++edits<=2,'failed to converge');
    const a=result.next;
    assert.equal(C.exec(a.command,a.args),true);
    result=G.assess(goal,observe);
  }
  assert.equal(result.status,'review');
  assert.deepEqual(result.pending,['phrasing']);
  assert.equal(h.M.song.bpm,tempo);
  assert.equal(G.assess(goal,f=>f==='phrasing'?true:observe(f)).status,'complete');
  console.log(name,destination.dimensions.pulse,'+ D Bayati, correct tuning, awaiting musical review');
  while(edits-->0)assert.equal(C.exec('edit.undo'),true);
  assert.equal(G.assess(goal,observe).status,'ready');
}
