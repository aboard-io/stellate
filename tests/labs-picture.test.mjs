import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import offline from '../tools/spl-engine.js';
import {song} from '../tools/turns.mjs';
const require=createRequire(import.meta.url);
process.env.S88_ENGINE_DIR='build/mine';
const H=require('./headless.js').boot();
await H.ready;
for (const f of ['fx-shapes','fx-furnace','fx-face','fx-labs','fx-measure']) require('../ui/kit/'+f+'.js');
const {S88:M,S88Labs:B,S88FxFace:F}=window;
const X=require('../ui/kit/fx-measure.js');
for (const type of Object.keys(M.LABS)) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  const face={sheet,p:()=>x.p,place:{t:0,slot:0},unit:o=>({...x,...o})};
  const shape=B.shape(face), engine=await offline(44100);
  const stopped=shape.look(310,180);
  assert.equal(stopped.word,'settings');
  const test=shape.look(310,180,'',{see:u=>X.measure(engine,u)});
  assert.equal(test.word,'test');
  assert.notEqual(test.html,stopped.html);
  assert.doesNotMatch(test.html,/NaN|Infinity/);
  if (type==='FILTERLAB') assert.match(test.html,/A Q.*B Q/);
  x.p.splice(sheet.lab.matrix,3,1,0,62);
  assert.equal(engine.call('setSong',JSON.stringify(song({inserts:[x]}))),true);
  assert.deepEqual([...sheet.live].sort(),[...shape.kinds].sort());
  const off=sheet.live.map(kind=>engine.watch(face.place,kind,v=>shape.hear(kind,v)));
  engine.call('play');
  const live=[];
  for(let i=0;i<160;i++) {
    engine.process(128);
    if (i%40===39) {
      M.status=engine.status();
      const d=shape.look(310,180,'live');
      const row=M.status.mix.insertNow.find(r=>r[0]===0&&r[1]===0);
      assert.ok(Number.isFinite(B.position(sheet,row,0)));
      assert.equal(B.position(sheet,row,18),row.at(-10));
      assert.equal(d.word,'live');
      assert.doesNotMatch(d.html,/NaN|Infinity/);
      assert.match(d.html,type==='FILTERLAB'?/class="fs-in" d="M[^"]{800}/:/<circle cx=/);
      live.push(d.at.x0[0]);
    }
  }
  off.forEach(stop=>stop());
  shape.reset();
  assert.equal(shape.look(310,180,'').word,'settings');
  assert.ok(Math.max(...live)-Math.min(...live)>3,JSON.stringify(live));
  console.log(type,'engine-driven x positions',live.map(Math.round));
}
