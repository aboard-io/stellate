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
  assert.equal(sheet.presets.length,12);
  assert.equal(M.INS_COST[type],M.labCost(type,x.p));
  assert.equal(M.dspLoad({mix:{inserts:[x]}}).load,M.INS_COST[type]);
  const test=sheet.params.map((q,k)=>sheet.presets[2].values[k] ?? x.p[k]);
  const mix=sheet.presets[2].mix;
  assert.equal(mix,type==='FUZZLAB'?75:100);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:test,mix}),false);
  assert.equal(get().mix,mix);
  assert.deepEqual(get().p,test);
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
  const storage=new Map();
  global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  global.confirm=()=>true;
  let name='Mine';
  global.prompt=()=>name;
  const menu=()=>B.library(ctx,s=>assert.equal(s,''));
  const choose=label=>menu().find(o=>o.label===label).go();
  choose('Save as');
  name='My preset';
  choose('Rename · Mine');
  assert.notEqual(C.exec('insert.mix',{...at,value:10}),false);
  choose('My preset');
  assert.equal(get().mix,x.mix);
  choose('Delete · My preset');
  assert.ok(!menu().some(o=>o.label==='My preset'));
  console.log('ok  ',type,'matrix, local bank', 'presets, file, one undo, reopen');
}
assert.deepEqual(H.errors,[]);
