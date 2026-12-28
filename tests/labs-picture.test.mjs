import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import offline from '../tools/spl-engine.js';
import {song} from '../tools/turns.mjs';
const require=createRequire(import.meta.url);
process.env.S88_ENGINE_DIR ||= 'ui';
const H=require('./headless.js').boot();
await H.ready;
for (const f of ['fx-shapes','fx-face','fx-labs','fx-measure']) require('../ui/kit/'+f+'.js');
const {S88:M,S88Labs:B,S88FxFace:F}=window;
const X=require('../ui/kit/fx-measure.js');
for (const type of Object.keys(M.LABS)) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  const face={sheet,p:()=>x.p,place:{t:0,slot:0},unit:o=>({...x,...o})};
  const shape=B.shape(face), engine=await offline(44100);
  const stopped=shape.look(310,180);
  assert.equal(stopped.word,'settings');
  const test=shape.look(310,180,'',{see:u=>X.measure(engine,u)});
  if(type==='BEATLAB') {
    assert.equal(test.word,'settings');
    assert.deepEqual(Object.keys(test.at),['cut186','chance2']);
    face.cut=()=>15;
    assert.deepEqual(Object.keys(shape.look(310,180).at),['cut200','chance2']);
  } else if(type==='LIMITLAB') {
    assert.equal(test.word,'settings');
    assert.deepEqual(Object.keys(test.at),['x0','y1']);
  } else {
    assert.equal(test.word,'test');
    assert.notEqual(test.html,stopped.html);
  }
  assert.doesNotMatch(test.html,/NaN|Infinity/);
  if(type==='MODLAB') {
    assert.match(stopped.html,/>5<.*>15 ms</);
    assert.equal(stopped.html.match(/<circle/g).length,4);
    for(let n=1;n<=4;n++) {
      x.p[9]=33;
      x.p[14]=Math.round((n-1)*100/3);
      const d=shape.look(310,180);
      assert.equal(d.html.match(/<circle/g).length,n);
      assert.match(d.html,/class="fs-out" d="M[^"]{800}/);
      assert.ok(!d.html.includes('Q'));
      const old=d.at.x11[0];
      x.p[11]+=10;
      assert.ok(shape.look(310,180).at.x11[0]>old);
    }
    x.p[9]=58;
    assert.match(shape.look(310,180).html,/>L<.*>R</);
    x.p=M.insert({type}).p;
  }
  if(type==='VERBLAB') {
    const response=X.measure(engine,{...x,view:'decay'});
    assert.equal(response.low.length,200);
    assert.notDeepEqual(response.low,response.top);
    x.p[6]=x.p[5];
    const {at}=shape.look(310,180);
    assert.equal(at.x5[0],at.x6[0]);
    assert.ok(at.x5[1]-at.x6[1]>=44);
    x.p[7]=100;
    assert.ok(!shape.look(310,180).at.x2);
    x.p[4]=91; x.p[53]=100;
    assert.equal(shape.look(310,180,'',{see:()=>assert.fail()}).word,'settings');
    x.p=M.insert({type}).p;
  }
  if (type==='FREQLAB') {
    const curve=X.measure(engine,{...x,view:'response'}).curves[0];
    assert.ok(Math.abs(curve[36]+3.5)<.2,curve[36]);
    assert.ok(Math.abs(curve[82])<.1);
    x.p[4]=100; x.p[5]=75; x.p[9]=0;
    assert.notEqual(shape.look(310,180).html,stopped.html);
    x.p=M.insert({type}).p;
  }
  if (type==='FILTERLAB') {
    assert.match(test.html,/\+12<.*0 dB<.*-24<.*-48</);
    assert.doesNotMatch(test.html,/ Q<|%/);
    assert.deepEqual(Object.keys(test.at),['x11','x18']);
    const curve=p=>X.measure(engine,{...x,p,view:'response'}).curves[0];
    const first=curve(x.p), changed=x.p.slice();
    changed[42]=85; changed[44]=100; changed[142]=100;
    changed.splice(46,6,1,99,0,2,42,100);
    assert.deepEqual(curve(changed),first);
    assert.ok(Math.abs(first[44])<.1 && first[81]<-22);
    for(let i=1;i<22;i++) assert.ok(first[i]>first[i-1],'rising low end');
  }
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
      if(sheet.lab.count>4) assert.equal(B.position(sheet,row,11),row[14]);
      else assert.equal(B.position(sheet,row,18),row.at(-10));
      assert.equal(d.word,'live');
      assert.doesNotMatch(d.html,/NaN|Infinity/);
      if(type==='BEATLAB') {
        assert.match(d.html,/<rect/);
        live.push(row.at(-12)*20);
        continue;
      }
      if(type==='PITCHLAB') {
        assert.match(d.html,/fs-note/);
        live.push(d.html.length);
        continue;
      }
      assert.match(d.html,type==='MODLAB'||type==='VERBLAB'||type==='DELAYLAB'||type==='FREQLAB'?/fs-out/:type==='LIMITLAB'?/class="fs-out"/:type==='FILTERLAB'?/class="fs-in" d="M[^"]{800}/:/<circle cx=/);
      live.push(type==='MODLAB'?+d.html.match(/<circle cx="([^"]+)/)[1]:d.at[type==='VERBLAB'?'x5':sheet.lab.count===3||sheet.lab.count===4?'x0':'x11'][0]);
    }
  }
  off.forEach(stop=>stop());
  shape.reset();
  assert.equal(shape.look(310,180,'').word,'settings');
  assert.ok(Math.max(...live)-Math.min(...live)>3,JSON.stringify(live));
  console.log(type,'engine-driven x positions',live.map(Math.round));
}

// A rack has settings and a test probe, with no live insert address.
assert.equal(F.meterPlace({rack:true,at:{}}),null);

// The bridge must watch the same strip that supplies slider positions.
for(const type of ['FILTERLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB']) for(const g of [-1,0]) {
  const place=F.meterPlace({at:{g,slot:0}});
  assert.deepEqual(place,{bus:g,slot:0});
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  x.p.splice(sheet.lab.matrix,3,1,0,75);
  const s=song({out:g+1});
  if(g===0)s.buses=[{name:'Bus',level:100,inserts:[x]}];
  else s.mix.inserts=[x];
  const e=await offline(48000);
  assert.ok(e.call('setSong',JSON.stringify(s)));
  const shape=B.shape({sheet,p:()=>x.p,place});
  const stop=e.watch(place,'level',v=>shape.hear('level',v));
  e.call('play');
  for(let i=0;i<60;i++)e.process(128);
  M.status=e.status();
  const row=window.S88FxShapes.insertRow(place);
  assert.equal(row[0],g===0?-1:-17);
  assert.notEqual(B.position(sheet,row,0),x.p[0]);
  const pos=shape.look(310,180,'live');
  assert.equal(pos.word,'live');
  if(type==='MODLAB') assert.notEqual(pos.html,shape.look(310,180,'').html);
  else assert.notDeepEqual(pos.at,shape.look(310,180,'').at);
  stop();
}
