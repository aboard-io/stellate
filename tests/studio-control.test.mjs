// No transport or audio device. Exercise the same controls as the touch editor.
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {stroke,createHost,captureCast}=require('../ui/studio/lib/studio-control.js');
const band=require('../ui/stellate.js');
band.setGenres(require('../ui/genres.json'));
band.usePresets({patches:require('../ui/presets/patches.json'),kits:require('../ui/presets/kits.json')});
const seeds=new Map();
let project={tracks:[{name:'Lead',level:65,patch:{cut:80,filter:1}}],sections:[{scene:'A',bars:4}],
  automation:[{id:'mine',target:{track:0,param:'level'}}]};
const host=createHost({band,read:()=>project,replace:next=>{project=next;},
  set:([key],v)=>{project[key]=v;},storage:{getItem:k=>seeds.get(k),setItem:(k,v)=>seeds.set(k,v)}});
assert.equal(host.composerCurve('HOUSE'),undefined);
host.composerCurve('HOUSE','RISE');
host.composerCurve('JAZZ','ARC');
assert.equal(host.composerGenre(),'JAZZ');
assert.equal(host.composerCurve('HOUSE'),'RISE');
assert.equal(host.composerCurve('HOUSE','UNKNOWN'),'RISE');
assert.equal(host.composerCurve('JAZZ'),'ARC');
assert.equal(host.composerCurve('HOUSE','AUTO'),'AUTO');
const drawn=[0,.75,.14,.92,.31,1];
host.composerCurve('HOUSE',drawn);
const reopened=createHost({band,storage:{getItem:key=>seeds.get(key)}});
assert.deepEqual(reopened.composerCurve('HOUSE'),drawn);
host.composerCurve('HOUSE')[0]=1;
assert.equal(host.composerCurve('HOUSE')[0],0);
assert.equal(reopened.composerCurve('JAZZ'),'ARC');
assert.deepEqual(band.sectionLevels([0,1],[{bars:1},{bars:3}]),[13,63]);
assert.deepEqual(band.sectionLevels([0,1,0],[{bars:1},{bars:2},{bars:1}]),[25,75,25]);
const map=band.formOf('HOUSE',201,null,drawn);
assert.deepEqual(map.secs.map(s=>s.level),band.sectionLevels(drawn,map.secs));
assert.ok(map.secs.some(s=>s.level!==map.secs[0].level));
host.guideSeed('HOUSE',201);
host.guideSeed('SYNTHWAVE',99);
assert.equal(host.guideSeed('HOUSE'),201);
assert.equal(host.guideSeed('SYNTHWAVE'),99);
const curve=Array(5).fill(.5);
stroke(curve,{x:4,y:1},{x:0,y:0});
assert.deepEqual(curve,[0,.25,.5,.75,1]);
assert.equal(host.apply(host.plan(curve,[0],['level','cutoff'])),1);
assert.equal(project.automation[0].id,'mine');
assert.equal(project.automation[1].points[2].val,80/127);
const long=host.plan(Array(300).fill(.4),[0],['cutoff']);
assert.equal(long.lanes.length,2);
assert.equal(long.written[0].points.length,256);
assert.equal(long.written[0].points.at(-1).bar,299);
for(const score of host.describe().scores){
  host.arrange(score.name,'SYNTHWAVE',99,curve);
  assert.equal(project.band.study.edition,score.edition);
  const repeated=band.arrangeStudy(score.name,'SYNTHWAVE',99,curve);
  assert.deepEqual(project.tracks.map(t=>t.patterns),repeated.tracks.map(t=>t.patterns));
  const quiet=band.arrangeStudy(score.name,'SYNTHWAVE',99,[0,0]);
  const loud=band.arrangeStudy(score.name,'SYNTHWAVE',99,[1,1]);
  const notes=p=>p.tracks.flatMap(t=>t.patterns.flatMap(pattern=>pattern.notes));
  assert.ok(notes(loud).length>notes(quiet).length);
  const old=band.playStudy(band.studies.find(row=>row.name===score.name),99);
  project.sections.forEach(({scene},i)=>{
    const orig=old.scenes.find(s=>s.id===old.sections[i].scene);
    const source=new Set(old.tracks[0].patterns[orig.pats[0]].notes.map(n=>[n.s,n.n].join()));
    assert.equal(project.scenes[i].id,scene);
    const onsets=new Set(old.tracks[0].patterns[orig.pats[0]].notes.map(n=>n.s));
    for(const t of project.tracks)for(const n of t.patterns[i].notes){
      if(t.mode===3)assert.ok(n.n<8 && onsets.has(n.s));
      else assert.ok(source.has([n.s,n.n].join()));
    }
  });
}
host.arrange('MAPLE LEAF RAG','SYNTHWAVE',99,[0,0,0,1,1,1,0,0,0,0]);
assert.deepEqual(project.sections.map(s=>s.transition?.mode).filter(Boolean),['BUILD','ECHO OUT']);
const cast=project.tracks.map(t=>t.sound);
host.arrange('MAPLE LEAF RAG','HOUSE',99,curve);
assert.notDeepEqual(project.tracks.map(t=>t.sound),cast);
assert.ok(project.tracks.find(t=>t.mode===3)?.patterns.some(p=>p.notes.length));
// A Lab profile can bring in the kit first, use the project's voices and
// suppress transitions without changing the printed material.
const saved=captureCast(project);
assert.deepEqual(Object.keys(saved),['0','1','2','3']);
assert.equal(saved[1].patterns,undefined);
assert.equal(captureCast({tracks:[{name:'Solo',mode:0,patch:{name:'Flute'}}]})[3].name,'Flute');
const profile={id:'demo',name:'NORTH',base:'SYNTHWAVE',bpm:115,keys:80,drums:25,transitions:0,cast:saved};
const score=band.studies[0];
const choices=band.studyDynamics(score,'custom/demo',99,profile);
assert.equal(choices.threshold,.8);
assert.equal(choices.drumEntry,.25);
host.arrange(score.name,'custom/demo',99,[.1,.5,.9,.1],profile);
assert.equal(project.bpm,115);
assert.equal(project.band.energyProfile.id,'demo');
assert.ok(project.sections.every(s=>!s.transition));
const byRole=i=>project.tracks[project.band.members[i]];
assert.deepEqual(byRole(1).patch,saved[1].patch);
assert.deepEqual(byRole(0).kit,saved[0].kit);
assert.notEqual(byRole(1).patch,saved[1].patch);
assert.equal(byRole(2).patterns[3].notes.length,0);
assert.ok(byRole(0).patterns[3].notes.length>0);
assert.ok(byRole(2).patterns[5].notes.length>0);
// Project-local entries override the Lab defaults, including a zero entry.
const entries={keys:0,drums:100};
host.arrange(score.name,'custom/demo',99,[.5,.5],profile,entries);
assert.ok(byRole(2).patterns.some(p=>p.notes.length));
assert.ok(byRole(0).patterns.every(p=>!p.notes.length));
const restored=JSON.parse(JSON.stringify(project.band));
assert.deepEqual(restored.energyEntries,entries);
assert.equal(restored.energyProfile.keys,80);
assert.notEqual(project.band.energyProfile.cast,saved);
const replay=band.arrangeStudy(score.name,restored.genre,restored.seed,restored.energy,
  restored.energyProfile,restored.energyEntries);
assert.deepEqual(replay.tracks.map(t=>t.patterns),project.tracks.map(t=>t.patterns));
const dynamics=band.studyDynamics(score,'HOUSE',99,undefined,{keys:50,drums:90});
assert.equal(band.studyTransition(.45,.53,dynamics,99).mode,'BUILD');
assert.equal(band.studyTransition(.53,.45,dynamics,99).mode,'ECHO OUT');
assert.equal(band.studyTransition(.55,.63,dynamics,99),undefined);
assert.equal(band.energyBase({family:'DANCE'}),'HOUSE');
const window={matchMedia:()=>({matches:false})};
for(const file of ['studio-components','model-kit'])runInNewContext(readFileSync(new URL('../ui/studio/lib/'+file+'.js',import.meta.url),'utf8'),{window});
const {lfoActive}=window.S88Studio;
const patch={mod:[{src:13,dst:'CUTOFF',amt:50}]};
assert.equal(lfoActive(patch,3),true);
assert.equal(lfoActive(patch,1),false);
patch.mod[0].amt=0;
assert.equal(lfoActive(patch,3),false);
const kit=window.S88ModelKit;
const ops=[0,42,85,127].map(pos=>({type:'TABLE',table:'BASICS',pos,posY:64}));
assert.equal(new Set(kit.makeCube(ops).materialCorners.map(row=>JSON.stringify(row))).size,4);
console.log('Studio controls, score adaptations, LFO activity and classic corners passed.');
