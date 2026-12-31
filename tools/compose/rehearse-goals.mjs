// Rehearse a small genre projection. Use the band's resolved genres, including
// additive and free time. A genre can advise on pace without owning it.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import headless from '../../tests/headless.js';
await headless.boot().ready;
/** @type {StudioWindow & {S88:{band:GoalBand}}} */
const {S88C:C,S88:M}=Reflect.get(Object(globalThis),'window');
const G=C.goals,B=M.band;
/** @typedef {{free?:unknown,meter:string,bpm:number,bpmLo?:number,bpmHi?:number}} GoalGenre */
/** @typedef {{genre(name:string):GoalGenre,pulse(meter:string):{name:string}}} GoalBand */
/** What a check looks at @typedef {Pick<StudioSong,'bpm'|'meter'>} Timed */
/** @type {{genres:{name:string}[]}} */
const catalog=JSON.parse(readFileSync(new URL('../../ui/genres.json',import.meta.url),'utf8'));
const names=catalog.genres.map(g=>g.name);

/** @param {string} name */
function pulse(name) {
  const g=B.genre(name);
  const label=g.free?'free':B.pulse(g.meter).name;
  const meter='pulse:'+label, tempo='pace:'+name;
  const [top='',bottom]=label.split('/'), groups=top.split('+').map(Number);
  const timed={
    num:groups.reduce((n,v)=>n+v,0),den:Number(bottom),groups:groups.length>1?groups:[],unmetered:0
  };
  const args=g.free?{unmetered:1}:timed;
  /** @type {Record<string,(s:Timed)=>boolean>} */
  const checks={
    [meter]:s=>{
      const m=s.meter||{num:4,den:4};
      if(g.free)return !!m.unmetered;
      return !m.unmetered && m.num===timed.num && m.den===timed.den &&
        (!timed.groups.length || String(m.groups)===String(timed.groups));
    },
    [tempo]:s=>s.bpm>=(g.bpmLo??g.bpm) && s.bpm<=(g.bpmHi??g.bpm)
  };
  return {
    spec:{id:name,dimensions:{pulse:label},must:[meter],prefer:g.free?[]:[tempo]},
    actions:[{id:meter,command:'song.meter',args,gives:[meter]}],
    checks
  };
}

const labels=new Set();
for(const name of names){
  const {spec,actions,checks}=pulse(name);
  labels.add(spec.dimensions.pulse);
  const goal=G.compose([spec],actions);
  assert.equal(G.measure(goal).shortest,1,name);
  const report=G.assess(goal,f=>checks[f]?.(M.song));
  assert(['ready','complete'].includes(report.status),name+' '+report.status);
}
console.log(names.length,'genre pulse plans across',labels.size,'meter or free-time choices');

// The specific Bayati preset is one tuning decision. It says nothing about
// whether a phrase sounds idiomatic, or how a different player intones it.
const bayati={id:'bayati-on-d',dimensions:{mode:'D Bayati'},must:['scale'],review:['phrasing']};
const tune={id:'choose-bayati',command:'scale.write',args:{text:'D Bayati'},gives:['scale']};
const house=pulse('HOUSE'), minuet=pulse('MINUET');
assert.throws(()=>G.compose([house.spec,minuet.spec],[]),/Incompatible pulse/);
assert.equal(house.checks['pace:HOUSE']?.({bpm:126}),true);
assert.equal(house.checks['pace:HOUSE']?.({bpm:88}),false);
assert.equal(G.assess(G.compose([bayati],[tune]),()=>undefined).status,'unknown');

for(const name of ['HOUSE','MINUET','ANADOLUROCK','TAQSIM']){
  const {spec,actions,checks}=pulse(name);
  const goal=G.compose([spec,bayati],[...actions,tune]);
  const tempo=M.song.bpm;
  const observe=(/** @type {string} */ f)=>f==='scale'?M.song.key===2 && M.song.tuning?.name==='Bayati' &&
    M.song.tuning?.scale?.[1]===150:checks[f]?.(M.song);
  let edits=0, result=G.assess(goal,observe);
  while(result.status==='ready'){
    assert(++edits<=2,'failed to converge');
    const a=result.next;
    assert(a);
    assert.equal(C.exec(a.command,a.args),true);
    result=G.assess(goal,observe);
  }
  assert.equal(result.status,'review');
  assert.deepEqual(result.pending,['phrasing']);
  assert.equal(M.song.bpm,tempo);
  assert.equal(G.assess(goal,f=>f==='phrasing'?true:observe(f)).status,'complete');
  console.log(name,spec.dimensions.pulse,'+ D Bayati, correct tuning, awaiting musical review');
  while(edits-->0)assert.equal(C.exec('edit.undo'),true);
  assert.equal(G.assess(goal,observe).status,'ready');
}
