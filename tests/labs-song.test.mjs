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
  assert.equal(sheet.presets.length,type==='LIMITLAB'?4:type==='FUZZLAB'?24:20);
  assert.equal(M.INS_COST[type],M.labCost(type,x.p));
  assert.equal(M.dspLoad({mix:{inserts:[x]}}).load,M.INS_COST[type]);
  const test=sheet.params.map((q,k)=>sheet.presets[2].values[k] ?? x.p[k]);
  const mix=sheet.presets[2].mix;
  assert.equal(mix,type==='FUZZLAB'?75:100);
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
  // Run the real board handlers, with a small element tree in place of a browser.
  const shown=[], h=(tag,attrs,...children)=>({tag,...attrs,children,classList:{toggle(){}},
    append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},
    setAttribute(k,v){this[k]=v;}});
  const ctx={sheet, x:get, full:()=>get().p.slice(), host:{paint(){},run:(id,args)=>C.exec(id,{...at,...args})},
    refresh:()=>shown.forEach(c=>c.show())};
  const board=B.board({ctx,sheet,h,shown,control:k=>({k,show(){}}),status:s=>assert.equal(s,'')});
  ctx.choose(1);
  assert.equal(ctx.selected,1);
  const tabs=board.children[1].children[0];
  const group=tabs.children.find(e=>e.class==='lab-order');
  assert.match(group.children[0].children[0],/^B ·/);
  const earlier=group.children.find(e=>e.title==='Earlier');
  assert.equal(earlier.children[0],'←');
  earlier.onclick();
  assert.ok(get().p[sheet.lab.matrix-1]>0);
  D.undo();
  const atRoute=sheet.lab.matrix;
  // Exercise the pointer handler against a picture handle and a plain slider.
  const chip=board.children[0].children.at(-1).children[3];
  const hold=window.S88Hold, oldDocument=global.document;
  let gesture;
  window.S88Hold={start:(e,g)=>{gesture=g;}};
  ctx.host.id='tracks.0.inserts.0';
  board.closest=()=>({contains:()=>true});
  chip.addEventListener=chip.removeEventListener=()=>{};
  function drag(dataset,cancel=false) {
    const target={dataset,classList:{add(){},remove(){}}};
    global.document={elementFromPoint:()=>({closest:()=>target})};
    chip.onpointerdown({clientX:10,clientY:10});
    gesture.move({clientX:80,clientY:110});
    if (cancel) gesture.cancel(); else gesture.end();
  }
  drag({song:'tracks.0.inserts.1.p.18'});
  drag({k:ctx.host.id+'.p.18'},true);
  assert.equal(get().p[atRoute],0);
  drag({k:ctx.host.id+'.p.0'});
  assert.deepEqual(get().p.slice(atRoute,atRoute+3),[4,0,60]);
  D.undo();
  drag({song:ctx.host.id+'.p.18'});
  global.document=oldDocument;
  window.S88Hold=hold;
  assert.deepEqual(get().p.slice(atRoute,atRoute+3),[4,18,60]);
  assert.deepEqual(ctx.localReach(18,50),[30,70]);
  board.dropWave(3,'mix');
  assert.deepEqual(get().p.slice(atRoute+3,atRoute+6),[3,99,60]);
  board.dropWave(2,atRoute+2);
  assert.equal(get().p[atRoute+7],64);
  board.dropWave(1,9);
  assert.equal(get().p[atRoute+9],0,'part choice stays discrete');
  D.undo(); D.undo(); D.undo();
  ctx.more(true);
  const pane=board.children[1].children[1];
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
  if (type==='FILTERLAB') {
    const face={sheet,p:ctx.full,selected:()=>ctx.selected,done(){},
      put:(k,value,merge)=>C.exec('insert.param',{...at,k,value},{merge})};
    const shape=B.shape(face);
    shape.look(310,180);
    const before=ctx.full();
    for (const handle of shape.handles) {
      const events={}, k=handle.k;
      handle.bind({setAttribute(){},focus(){},addEventListener:(name,fn)=>events[name]=fn},
        {getBoundingClientRect:()=>({width:310}),offsetWidth:310},()=>{});
      const press={preventDefault(){},stopPropagation(){},clientX:80,clientY:120};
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
// The menu is smaller, the stored type and all its settings survive.
const rack=window.S88RackCase.shelves({case:{}},{all:[],song:M.song});
for (const name of ['FUZZLAB','FILTERLAB','MULTIMODE','SURGICAL EQ','DRIVE']) {
  assert.equal(M.offeredInserts().some(x=>x.name===name),name!=='MULTIMODE',name);
  assert.equal(rack.some(x=>x.title==='EURO '+name),name!=='MULTIMODE',name);
}
const old=M.insert({type:'MULTIMODE',mode:29,p:[62,30,40,33]});
assert.ok(D.load(song({inserts:[old]})));
assert.deepEqual(M.song.tracks[0].inserts[0],old);
assert.ok(window.S88RackFx.of(old.type));
assert.deepEqual([...window.S88L10n.missing.keys()].filter(k=>k.includes('/labs-')),[]);
assert.deepEqual(H.errors,[]);
