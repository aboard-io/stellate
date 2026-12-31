// The same lesson binder and note commands as the card, without loading a page.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import headless from '../../tests/headless.js';
const require=createRequire(import.meta.url);
await headless.boot().ready;
require('../../ui/daw-blank.js');
require('../../ui/tutorials/card.js');
/** @type {StudioWindow} */
const win=Reflect.get(Object(globalThis),'window');
const {S88C:C,S88Lesson:L,S88Doc:D,S88:M}=win;
const G=C.goals;
assert(['minuet','club'].includes(process.argv[2]??''));
const dance=process.argv[2]==='minuet';
const dir='build/'+(dance?'minuet':'club');
mkdirSync(dir,{recursive:true});
for(const id of dance?['minuet']:['drop','bigger']){
  const lesson=await L.read(readFileSync('ui/tutorials/'+id+'.spl','utf8'));
  if(!lesson.song) assert(D.load(L.prepared(win.S88DawBlank(),lesson.start)));
  const goal=L.compile(lesson,id), controls=C.map({goal}), metrics=G.measure(goal);
  assert.deepEqual(metrics.stuck,[]);
  assert.deepEqual(metrics.unused,[]);
  const step=(/** @type {string} */ f)=>{
    const found=lesson.steps.find(s=>s.fact===f);
    assert(found,'no step '+f);
    return found;
  };
  /** @type {string[]} */
  const visited=[];
  const heard=new Set();
  /** @type {Buffer|undefined} */
  let wav;
  assert(controls.every(x=>x.title && x.title!==x.messages?.title && x.instruction && x.recap));
  if(dance){
    const requires=(/** @type {string} */ id)=>controls.find(d=>d.action===id)?.requires.slice().sort();
    assert.deepEqual(requires('copy'),['bass','inner']);
    assert.deepEqual(requires('compare'),['home','resolve']);
    assert.deepEqual(requires('answer'),['copy']);
    // Combine decisions independently. Two of these paths never appeared in the plans.
    const {edges,finishes}=G.explore(goal,[]);
    for(const left of [['bass','inner'],['inner','bass']]){
      for(const right of [['home','resolve'],['resolve','home']]){
        let node=0;
        for(const move of ['meter','theme','hear','question',...left,'copy','answer',...right,'compare']){
          const edge=edges.find(e=>e.from===node && e.action.id===move);
          assert(edge,'missing path through '+move);
          node=edge.to;
        }
        assert(finishes.has(node));
      }
    }
  }
  const holds=(/** @type {string} */ f)=>L.achieved(step(f),M.song,heard.has(f));
  const gesture=(/** @type {StudioAction} */ a)=>{
    const move=L.gesture(step(a.id),M.song);
    assert(move,a.id);
    return move;
  };
  const execute=async (/** @type {StudioAction} */ a)=>{
    const {front,commands}=gesture(a);
    if(front) C.front(front);
    for(const command of commands){
      const {id,args}=command;
      assert(C.when(id,args),id+' '+C.whyNot(id,args));
      assert.notEqual(await C.exec(id,args),false,id);
      if(id==='cell.copyNotes') C.front(gesture(a).front);
    }
    if(step(a.id).check.listen){
      const job=win.S88ExportPage.plan(M.song,{mix:true,tail:0,format:'16',rate:44100});
      assert(!job.error,job.error);
      const audio=await win.S88App.renderOffline(job);
      assert(audio.peak>0.001 && audio.seconds>0,'no audible output');
      wav=Buffer.from(await audio.blob.arrayBuffer());
      heard.add(a.id);
    }
  };
  for(;;){
    const plan=L.assess(goal,lesson,M.song,holds);
    if(plan.status==='complete') break;
    assert.equal(plan.status,'ready',JSON.stringify(plan.missing));
    assert(plan.ranked);
    const actions=plan.ranked.map(r=>r.action);
    /** @type {Parameters<typeof G.render<StudioControl>>[2]} */
    const kit={action:{min:140,draw:info=>info}};
    const rows=G.render(actions,280,kit);
    assert.deepEqual(rows.flat(),G.render(actions,640,kit).flat());
    assert(rows.every(row=>row.length===1));
    const hand=rows.flat().at(-1);
    const a=actions.find(x=>x.id===hand?.action);
    assert(hand && a);
    assert(hand.label && hand.title && hand.instruction && hand.title!==hand.messages?.title);
    assert(!visited.includes(a.id),'repeat '+a.id);
    console.log(id,hand.title,hand.id);
    await execute(a);
    assert(holds(a.id),'missing '+a.id);
    if(a.id==='theme'||a.id==='pulse'){
      assert(C.exec('edit.undo'));
      assert(!holds(a.id));
      if(dance){
        // Held-out plan. Write a different opening by hand after undoing the suggestion.
        assert.equal(L.assess(goal,lesson,M.song,holds).next?.id,'theme');
        assert(C.exec('notes.put',{notes:[67,74,71].map((n,i)=>({n,s:i*4,l:4,v:94-i*9}))}));
        assert(holds(a.id));
      } else await execute(a);
    }
    visited.push(a.id);
  }
  assert.equal(visited.length,metrics.shortest);
  writeFileSync(dir+'/'+id+'.json',JSON.stringify(M.song));
  console.log(visited.join(' → '));

  assert(wav,'nothing was heard');
  const pcm=wav;
  writeFileSync(dir+'/'+id+'.wav',wav);
  assert.equal(wav.readUInt32LE(24),44100);
  assert.equal(wav.readUInt16LE(22),2);
  assert.equal(wav.readUInt16LE(34),16);
  const offset=wav.indexOf('data')+8, samples=2*44100*60/(dance?96:126);
  const db=(/** @type {number} */ beat)=>{
    let energy=0;
    for(let i=beat*samples;i<(beat+1)*samples;i++)energy+=(pcm.readInt16LE(offset+2*i)/32768)**2;
    return Math.round(10*Math.log10(energy/samples+1e-12));
  };
  if(dance){
    const song=M.song;

    assert.deepEqual(visited,['meter','theme','hear','question','inner','bass','copy','answer','resolve','home','compare']);
    assert.equal(song.meter?.num,3);
    assert.equal(song.meter.den,4);
    assert.equal(song.key,7);
    assert.equal(song.bpm,96);
    const phrases=song.sections.map(sec=>{
      assert.equal(sec.bars*16,48);
      const scene=song.scenes.find(s=>s.id===sec.scene);
      assert(scene);
      return [1,2,3].map(t=>{
        const pattern=song.tracks[t]?.patterns[scene.pats[t]??-1];
        assert(pattern);
        return pattern.notes.slice().sort((a,b)=>a.s-b.s);
      });
    });
    assert.deepEqual(phrases.map(voices=>voices.map(ns=>ns.at(-1)?.n)),[[38,69,62],[43,67,59]]);
    const [first,second]=phrases.map(voices=>voices[1]?.slice(0,3));
    assert(first);
    assert.deepEqual(first.map(n=>n.n),[67,74,71]);
    assert.deepEqual(first,second);
    const bars=Array.from({length:8},(_,i)=>db(i*3));
    assert(bars.every(x=>Number.isFinite(x)&&x>-55),'silent downbeat '+bars);
    console.log('Both cadences and eight downbeats',bars);
    writeFileSync(dir+'/minuet-evidence.json',JSON.stringify({metrics,visited,bars,artisticReview:"unrated"},null,2));

    continue;
  }
  const roll=db(14),gap=db(15),impact=db(16);
  console.log(id,'roll, gap, return (dBFS)',roll,gap,impact);
  assert(roll>-38 && gap<roll-15 && impact>gap+24,'audible build, one beat clear, strong return');
  if(id==='bigger'){
    assert(impact>db(1)+4,'contrast with the opening pulse');
    for(let i=16;i<32;i++)assert(db(i)>-27,'lost the groove on beat '+(i+1));
  }
  writeFileSync(dir+'/'+id+'-evidence.json',JSON.stringify({
    metrics, visited, audioDbFS:{roll,gap,impact},
    artisticReview:'unrated'
  },null,2));
}
