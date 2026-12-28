import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { song } from '../tools/turns.mjs';
const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
for (const file of ['fx-shapes','fx-labs','fx-face']) require('../ui/kit/'+file+'.js');
require('../ui/mod-table.js');
const {S88:M,S88Doc:D,S88C:C,S88Labs:B,S88FxFace:defs} = window;
for (const type of Object.keys(M.LABS)) {
  assert.ok(D.load(song()));
  const at={t:0,slot:0}, get=()=>M.song.tracks[0].inserts[0];
  assert.notEqual(C.exec('insert.add',{...at,type}),false);
  const x=get(), sheet=defs.sheetOf(x,M.song);
  assert.equal(sheet.presets.length,type==='BEATLAB'?10:type==='PITCHLAB'?14:type==='LIMITLAB'?4:type==='FUZZLAB'?24:type==='FILTERLAB'?20:16);
  assert.equal(M.INS_COST[type],M.labCost(type,x.p));
  assert.equal(M.dspLoad({mix:{inserts:[x]}}).load,M.INS_COST[type]);
  const test=sheet.params.map((q,k)=>sheet.presets[2].values[k] ?? x.p[k]);
  const mix=sheet.presets[2].mix;
  assert.equal(mix,{FUZZLAB:75,FILTERLAB:59,LIMITLAB:81,FREQLAB:100,DELAYLAB:16,VERBLAB:24,MODLAB:80,PITCHLAB:100,BEATLAB:70}[type]);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:test,mix}),false);
  assert.equal(get().mix,mix);
  assert.deepEqual(get().p,test);
  const cycle=test.slice(), row=sheet.lab.matrix;
  cycle.splice(row,6,1,65,80,2,64,90);
  assert.equal(C.exec('insert.lab',{...at,type,p:cycle}),false);
  assert.equal(get().labRecall,1);
  const labClock=[1,2+8,3+16+128+1024,4];
  assert.equal(C.exec('insert.lab',{...at,type,p:test,labClock:[7,0,0,0]}),false);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:test,labClock,recall:0}),false);
  assert.equal(get().labRecall,1);
  assert.deepEqual(B.decode(type,B.encode(get())).labClock,labClock);
  assert.deepEqual(defs.snapshot(get()).labClock,labClock);
  D.undo();
  const saved=B.encode(get()), doc=JSON.stringify(M.song);
  assert.deepEqual(B.decode(type,saved).p,test);
  assert.throws(()=>B.decode(type,saved+'\nsong.new'));
  D.undo();
  assert.deepEqual(get().p,x.p);
  assert.equal(get().mix,x.mix);
  assert.ok(D.load(JSON.parse(doc)));
  assert.deepEqual(get().p,test);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:x.p,mix:x.mix}),false);
  if(type==='BEATLAB') {
    const rows=['100_ . 20/ 80?60','','','7 . -12','','','','2 1 4 3'];
    assert.notEqual(C.exec('insert.lab',{...at,type,p:x.p,rows}),false);
    assert.deepEqual(B.decode(type,B.encode(get())).rows,rows);
    assert.ok(D.load(JSON.parse(JSON.stringify(M.song))));
    assert.deepEqual(get().rows,rows);
  }
  if(type==='VERBLAB') {
    const p=x.p.slice();
    p[4]=91; p[53]=100;
    assert.notEqual(C.exec('insert.lab',{...at,type,p,ir:'Hallway'}),false);
    assert.equal(B.decode(type,B.encode(get())).ir,'Hallway');
    assert.equal(defs.snapshot(get()).ir,'Hallway');
    D.undo();
    assert.deepEqual(get().p,x.p);
  }
  // Run the real board handlers, with a small element tree in place of a browser.
  const shown=[], h=(tag,attrs,...children)=>({tag,...attrs,children,classList:{toggle(){}},
    append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},
    focus(){document.activeElement=this;},
    getAttribute(k){return this[k];},
    contains(n){return n===this||this.children.some(c=>c?.contains?.(n));},
    querySelectorAll(){return this.children.flatMap(c=>[c,...(c?.querySelectorAll?.()||[])]).filter(c=>c?.tag);},
    setAttribute(k,v){this[k]=v;}});
  const ctx={sheet, x:get, full:()=>get().p.slice(), host:{paint(){},run:(id,args)=>C.exec(id,{...at,...args})},
    refresh:()=>shown.forEach(c=>c.show())};
  const board=B.board({ctx,sheet,h,shown,control:k=>({k,show(){}}),status:s=>assert.equal(s,'')});
  if(type==='MODLAB') {
    ctx.choosePart(9,58);
    assert.deepEqual(get().p.slice(9,13),[58,0,26,16]);
    assert.equal(get().p[16],0);
    const [front,detail]=board.children;
    assert.ok(!detail.children[0].children.some(e=>e.tag==='select'));
    detail.children[0].children.find(e=>e.children[0]==='Output').onclick();
    assert.ok(detail.children[1].children.some(e=>e.k===209));
    D.undo();
    assert.deepEqual(front.children.slice(0,4).map(c=>c.k),[0,1,2,3]);
  }
  ctx.choose(1);
  assert.equal(ctx.selected,1);
  const tabs=board.children[1].children[0];
  const group=tabs.children.find(e=>e.class==='lab-order');
  assert.match(group.children[0].children[0],/^B ·/);
  if(type==='DELAYLAB') {
    tabs.children.find(e=>e.children[0]==='Output').onclick();
    const snap=board.children[1].children[1].children.find(e=>e['aria-label']==='Snap taps');
    snap.onchange({target:{value:4}});
    assert.ok(Math.abs(get().p[11]-100/6)<.001);
    assert.equal(get().p[16],x.p[16],'an inactive tap stays put');
    assert.deepEqual(get().labClock,x.labClock);
  } else {
    const earlier=group.children.find(e=>e.title==='Earlier');
    assert.equal(earlier.children[0],'←');
    earlier.onclick();
    assert.ok(get().p[sheet.lab.matrix-1]>0);
  }
  D.undo();
  const atRoute=sheet.lab.matrix;
  const targetField=type==='BEATLAB'?17:type==='PITCHLAB'?19:type==='FREQLAB'?21:18;
  // Exercise the pointer handler against a picture handle and a plain slider.
  const chip=board.children[0].children.find(e=>e.class==='lab-waves').children[3];
  const hold=window.S88Hold, oldDocument=global.document;
  let gesture;
  window.S88Hold={start:(e,g)=>{gesture=g;}};
  ctx.host.id='tracks.0.inserts.0';
  board.closest=()=>({contains:()=>true});
  let stopClick,targets=0;
  chip.addEventListener=(_,fn)=>stopClick=fn;
  chip.removeEventListener=()=>stopClick=null;
  function drag(dataset,cancel=false) {
    const target={dataset,classList:{add(){targets++;},remove(){}}};
    global.document={elementFromPoint:()=>({closest:()=>target})};
    chip.onpointerdown({clientX:10,clientY:10});
    gesture.move({clientX:80,clientY:110});
    if (cancel) gesture.cancel(); else gesture.end();
  }
  drag({k:ctx.host.id+'.move.0'});
  assert.equal(targets,0);
  await H.wait(32);
  let stopped=false;
  stopClick?.({detail:1,stopImmediatePropagation(){stopped=true;}});
  assert.ok(stopped);
  drag({song:'tracks.0.inserts.1.p.18'});
  drag({k:ctx.host.id+'.p.18'},true);
  assert.equal(get().p[atRoute],0);
  drag({k:ctx.host.id+'.p.0'});
  assert.deepEqual(get().p.slice(atRoute,atRoute+3),[4,0,60]);
  D.undo();
  drag({song:ctx.host.id+'.p.'+targetField});
  global.document=oldDocument;
  window.S88Hold=hold;
  assert.deepEqual(get().p.slice(atRoute,atRoute+3),[4,targetField,60]);
  assert.deepEqual(ctx.localReach(targetField,50),[30,70]);
  board.dropWave(3,'mix');
  assert.deepEqual(get().p.slice(atRoute+3,atRoute+6),[3,99,60]);
  board.dropWave(2,atRoute+2);
  assert.equal(get().p[atRoute+7],64);
  board.dropWave(1,9);
  assert.equal(get().p[atRoute+9],0,'part choice stays discrete');
  D.undo(); D.undo(); D.undo();
  ctx.more(true);
  const pane=board.children[1].children[1];
  // The matrix stays open across continuous edits, clock edits and undo.
  const pick=label=>pane.children.find(e=>e['aria-label']===label);
  const setClock=value=>pick('Clock').onchange({target:{value}});
  ctx.host.at=at;
  C.exec('insert.param',{...at,k:0,value:17});
  ctx.refresh();
  const active=pick('Clock');
  global.document={activeElement:active};
  setClock(3);
  const changed=get().p[0], focused=document.activeElement===pick('Clock');
  global.document=oldDocument;
  const trackSources=pick('Clock source').children[0].length;
  const snap=defs.snapshot(get());
  D.undo();ctx.refresh();
  const undone=!pick('Clock source');
  D.undo();
  const owners=[];
  for(const place of [{g:-1},{g:0},{t:0,pad:1},{loss:0}]) {
    ctx.host.at=place;
    setClock(3);
    owners.push(pick('Clock source')?.children[0].length??0);
    D.undo();ctx.refresh();
  }
  ctx.host.at=at;
  ctx.drafts={on:'b',b:snap,audio:{changed(){}}};
  ctx.recall(get().p,{labClock});
  const draft=snap.labClock?.slice();
  ctx.drafts=null;
  const controls=()=>pane.children.map(e=>e.k);
  tabs.children.at(-1).onclick();
  const even=controls().includes(sheet.lab.matrix-2);
  ctx.choose(0);
  const weights=[];
  if(type==='FUZZLAB') for(const part of [14,25,26,27,28,22,23,24]) {
    const p=ctx.full();p[9]=100*part/28;
    ctx.recall(p,{recall:0});
    weights.push(controls().includes(13));
    D.undo();
  }
  ctx.more(true);

  assert.equal(changed,17);
  assert.equal(focused,true);
  assert.equal(trackSources,5);
  assert.ok(owners.every(n=>n<=1));
  assert.ok(undone);
  assert.deepEqual(draft,labClock);
  assert.equal(even,['FUZZLAB','FILTERLAB'].includes(type));
  if(weights.length) assert.deepEqual(weights,[true,true,true,true,true,false,false,false]);
  const add=()=>pane.children.find(e=>e.children?.[0]==='Add route').onclick();
  add();
  const m=sheet.lab.matrix;
  assert.deepEqual(get().p.slice(m,m+3),[1,0,60]);
  add();
  assert.equal(get().p[m+3],0);
  pane.children.find(e=>e.class==='lab-wire').children.at(-1).onclick();
  assert.deepEqual(get().p.slice(m,m+3),[0,0,50]);
  D.undo();
  assert.equal(get().p[m],1);
  assert.equal(C.exec('mod.wire',{src:2,dst:'INSERT 1 P10',amt:25}),false);
  assert.notEqual(C.exec('mod.wire',{src:2,dst:'INSERT 1 P12',amt:25}),false);
  if (type==='FUZZLAB') {
    const before=get().p.slice(), heavy=test.slice();
    for (let i=9;i<37;i+=7) heavy[i]=46;
    assert.ok(M.labCost(type,heavy)>1536);
    assert.equal(C.exec('insert.lab',{...at,type,p:heavy}),false);
    assert.deepEqual(get().p,before);
  }
  if (['FILTERLAB','FREQLAB','DELAYLAB','MODLAB'].includes(type)) {
    const face={sheet,p:ctx.full,selected:()=>ctx.selected,done(){},
      put:(k,value,merge)=>C.exec('insert.param',{...at,k,value},{merge})};
    const shape=B.shape(face);
    shape.look(310,180);
    if(type==='DELAYLAB') C.exec('insert.param',{...at,k:12,value:55});
    const before=ctx.full();
    for (const handle of shape.handles.filter(h=>h.bind && (type==='FILTERLAB' || !h.part))) {
      const events={}, k=handle.k;
      const attrs={};
      handle.bind({setAttribute(k,v){attrs[k]=v;},focus(){},addEventListener:(name,fn)=>events[name]=fn},
        {style:{},addEventListener:(name,fn)=>events[name]=fn,
          getBoundingClientRect:()=>({width:310}),offsetWidth:310},()=>{});
      assert.equal(attrs['aria-valuemin'],'0');
      assert.equal(attrs['aria-valuemax'],'100');
      const press={target:{closest:()=>null},preventDefault(){},stopPropagation(){},clientX:80,clientY:120};
      window.S88Hold={start:(e,g)=>{gesture=g;}};
      events.pointerdown(press);
      gesture.move({clientX:95,clientY:96});
      gesture.move({clientX:110,clientY:91});
      gesture.end();
      assert.ok(get().p[k]>before[k] && get().p[k+1]>before[k+1]);
      assert.deepEqual(ctx.full().filter((_,j)=>j!==k&&j!==k+1),before.filter((_,j)=>j!==k&&j!==k+1));
      D.undo();
      assert.deepEqual(ctx.full(),before);
      events.pointerdown(press);
      gesture.move({clientX:70,clientY:90}); gesture.cancel();
      assert.deepEqual(ctx.full(),before);
      for (const key of ['ArrowRight','ArrowUp']) {
        events.keydown({...press,key});
        assert.ok(get().p[k+Number(key==='ArrowUp')]>before[k+Number(key==='ArrowUp')]);
        D.undo();
        assert.deepEqual(ctx.full(),before);
      }
      window.S88Hold=hold;
    }
  } else if(type==="FUZZLAB") {
    ctx.host.song=()=>({bpm:120});
    const q=B.field(ctx,158);
    for (const [s,hz] of [['A2',110],['500 ms',2],['1/8',4],['220 Hz',220]])
      assert.ok(Math.abs(1000**(defs.typed(q,s)/100)-hz)<1e-6,s);
    assert.equal(defs.typed(q,'0.2 ms'),null);
  }
  const storage=new Map();
  global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  global.confirm=()=>true;
  let name='Mine';
  global.prompt=()=>name;
  const menu=()=>B.library(ctx,s=>assert.equal(s,''));
  const choose=label=>menu().find(o=>o.label===label).go();
  const mine=ctx.full();
  choose('Save as');
  name='My preset';
  choose('Rename · Mine');
  assert.notEqual(C.exec('insert.mix',{...at,value:10}),false);
  assert.notEqual(C.exec('insert.param',{...at,k:1,value:8}),false);
  choose('My preset');
  assert.deepEqual(get().p,mine);
  assert.equal(get().mix,x.mix);
  D.undo();
  assert.equal(get().mix,10);
  assert.equal(get().p[1],8);
  choose('Delete · My preset');
  assert.ok(!menu().some(o=>o.label==='My preset'));
  console.log('ok  ',type,'matrix, local bank', 'presets, file, one undo, reopen');
}
// Opening the owner's document is the only place that recognises a retired insert.
const rack=window.S88RackCase.shelves({case:{}},{all:[],song:M.song});
for (const name of Object.keys(M.LABS)) {
  assert.ok(M.offeredInserts().some(x=>x.name===name),name);
  assert.ok(rack.some(x=>x.title==='EURO '+name),name);
}
for (const [query,type,k,value] of [
  ['tape echo','DELAYLAB',5,33], ['plate','VERBLAB',4,9],
  ['de-esser','LIMITLAB',9,57], ['phaser','MODLAB',9,33],
  ['pitch fix','PITCHLAB',9,11],['harmonizer','PITCHLAB',9,22],
  ['chopper','BEATLAB',9,17],['noise gate','LIMITLAB',9,14],
  ['resonator','PITCHLAB',9,56],['vocoder','PITCHLAB',9,67]
]) {
  const i=M.labIndex(type,query);
  assert.ok(i>=0,query);
  assert.equal(Math.round(M.labPart(type,i)[k]),value);
}
const moves=[];
const say=window.S88Host.say;
window.S88Host.say=text=>moves.push(text);
for (const [type,lab] of Object.entries({
  DRIVE:'FUZZLAB', FILTER:'FILTERLAB', COMPRESSOR:'LIMITLAB', 'SURGICAL EQ':'FREQLAB',
  'TAPE ECHO':'DELAYLAB', PLATE:'VERBLAB', PHASER:'MODLAB',
  'TRANCE GATE':'BEATLAB',CHOPPER:'BEATLAB','NOISE GATE':'LIMITLAB',
  CAMSHAFT:'BEATLAB',SAWMILL:'BEATLAB',GRANULAR:'BEATLAB','SPONSOR DUCK':'BEATLAB',
  HARMONIZER:'PITCHLAB', VOCODER:'PITCHLAB', RESONATOR:'PITCHLAB',
  'PITCH FIX':'PITCHLAB', 'AUTO-TALENT':'PITCHLAB'
})) {
  assert.ok(!M.INSERT_TYPES.some(t=>t.name===type));
  assert.ok(!rack.some(t=>t.title==='EURO '+type));
  const old={'PITCH FIX':[3,2,0,40,55,80,50,0], 'AUTO-TALENT':[2,0,5,100],
    HARMONIZER:[19,0,0,20], VOCODER:[15,10,0,50], RESONATOR:[2,0,70,40]};
  const x={type,p:old[type]||[25,65,25,50],mix:38};
  assert.ok(D.load(song({inserts:[x,{...x}]})));
  const result=M.song.tracks[0].inserts[0];
  assert.equal(result.type,lab);
  if(type==='PITCH FIX' || type==='AUTO-TALENT') {
    assert.equal(result.p[4],100);
    assert.deepEqual(result.p.slice(201,213),[0,100,100,0,100,0,100,100,0,100,0,100]);
  }
  assert.equal(result.p.length,M.insert({type:lab}).p.length);
  assert.equal(result.mix,38);
  assert.deepEqual(moves.splice(0),[type+' → '+lab]);
  assert.ok(D.load(structuredClone(M.song)));
  assert.equal(moves.length,0);
}
window.S88Host.say=say;
assert.deepEqual([...window.S88L10n.missing.keys()].filter(k=>k.includes('/labs-')),[]);
assert.deepEqual(H.errors,[]);

// An alternate kit has the same sidechain references as the main one.
const other=song({mode:3,kit:[{}],sounds:[{kit:[{strip:{inserts:[{type:'LIMITLAB',key:1}]}}]}]});
other.tracks.push(M.newTrack(1));
other.tracks[0].freeze={media:1};
const remap=window.S88App.remapInserts(other,x=>x?.key===1?{...x,key:0}:x);
const edited=structuredClone(other);
edited.tracks[1].level=13;
const stale=D.rules.flatMap(fn=>fn(other,edited)||[]).filter(op=>op.path?.at(-1)==='stale');
console.log('alternate kit remap and freeze',remap.length,stale.length);
assert.equal(remap.length,1);
assert.equal(stale.length,1);
await C.exec('song.init',{},{confirmed:true});
C.exec('studio.put',{t:0,name:'TAPE LOOP'});
const tapeSong=structuredClone(M.song), original=tapeSong.tracks[0].inserts[0];
const drums=tapeSong.tracks[1];
drums.mode=3;
drums.sounds=[{kit:[{strip:{inserts:[original]}}]}];
D.load(tapeSong);
assert.notEqual(C.exec('insert.duration',{t:0,slot:0,value:16}),false);
assert.notEqual(M.song.tracks[0].inserts[0].prog,original.prog);
