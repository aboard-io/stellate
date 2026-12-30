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
  const test=shape.look(310,180,'',{see:()=>assert.fail('waiting for a render')});
  assert.deepEqual(test,stopped);
  assert.doesNotMatch(test.html,/NaN|Infinity/);
  if(type==='BEATLAB') {
    assert.deepEqual(Object.keys(test.at),['cut186','chance2']);
    face.cut=()=>15;
    assert.deepEqual(Object.keys(shape.look(310,180).at),['cut200','chance2']);
  }
  if(type==='LIMITLAB') assert.deepEqual(Object.keys(test.at),['threshold0','ratio1']);
  if(type==='MODLAB') {
    for(let n=1;n<=4;n++) {
      x.p[9]=33;
      x.p[14]=Math.round((n-1)*100/3);
      const d=shape.look(310,180);
      assert.equal(d.html.match(/class="fs-out" [^>]*d="M[^"]{800}/g).length,n);
      x.p[11]+=10;
      assert.ok(shape.look(310,180).at.x11[1]<d.at.x11[1]);
    }
    x.p=M.insert({type}).p;
  }
  if(type==='VERBLAB') {
    const response=X.measure(engine,{...x,view:'decay'});
    assert.equal(response.low.length,200);
    assert.notDeepEqual(response.low,response.top);
    x.p[6]=x.p[5];
    const {at}=shape.look(310,180);
    assert.equal(at.edge5[0],at.edge6[0]);
    assert.ok(at.edge5[1]-at.edge6[1]>=44);
    x.p[7]=100;
    assert.ok(!shape.look(310,180).at.edge2);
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
    assert.match(test.html,/-36<.*-18<.*dB<.*24</);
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
  const live=[],fixed=shape.look(310,180).at;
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
      assert.deepEqual(d.at,fixed,type+' meter moved a setting');
      assert.match(d.html,/lab-live|var\(--move\)/);
      live.push(d.html);
    }
  }
  off.forEach(stop=>stop());
  shape.reset();
  assert.equal(shape.look(310,180,'').word,'settings');
  assert.ok(new Set(live).size>1,type+' live overlay must move');
  console.log(type,'steady settings with moving engine overlay');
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
  assert.notEqual(pos.html,shape.look(310,180,'').html);
  assert.deepEqual(pos.at,shape.look(310,180,'').at);
  stop();
}

// Exercise the very same pointer bindings at both board sizes. With a stale
// live row the blue reading must diverge, but the dragged point must not.
const {loaded}=await import('./browser/fixtures/lab-patches.mjs');
for(const [type,patch] of Object.entries(loaded)) {
  const x=M.insert({type}),sheet=F.sheetOf(x,M.song);
  const {count,stride}=sheet.lab;
  let tested=0,maxError=0;
  for(const [width,height] of [[366,224],[602,288]]) for(const live of [false,true]) {
    const initial=Object.assign(x.p.slice(),patch);
    const row=[0,0,100,...initial,...Array(16).fill(0)];
    if(type==='LOOPLAB') {
      if(live) for(let i=0;i<4;i++) row.splice(51+4*i,4,2,120,3,75);
    } else row[row.length-1]=count;
    M.status={mix:{insertNow:[row]}};
    let selected=0,p=initial.slice();
    const face={sheet,p:()=>p,place:{t:0,slot:0},selected:()=>selected,
      put:(k,v)=>{p[k]=Math.round(v*1e4)/1e4;},done(){},value:(_,v)=>String(v)};
    const shape=B.shape(face),draw=()=>shape.look(width,height,live?'live':'');
    if(type==='LOOPLAB' && live) {
      const before=draw();
      row[53]++;
      assert.notEqual(draw().html,before.html);
      assert.deepEqual(draw().at,before.at);
      for(const k of [3,4,9,10]) {
        const was=draw().html;
        p[k]+=3;
        assert.notEqual(draw().html,was);
        p[k]-=3;
      }
    }
    const seen=new Set();
    for(selected=0;selected<count;selected++) {
      if(type!=='LOOPLAB' && !initial[9+selected*stride]) continue;
      for(const handle of shape.handles) {
        p=initial.slice();
        const key=handle.role+handle.k,start=draw().at[key];
        if(!start || seen.has(key)) continue;
        seen.add(key);
        const events={},e={setAttribute(){},focus(){},dataset:{},style:{},addEventListener:(k,f)=>events[k]=f};
        handle.bind(e,{getBoundingClientRect:()=>({width}),offsetWidth:width});
        e.sees();
        const [x,y]=start;
        const dx=e.dataset.axis.includes('x')?(x<width/2?5:-5):0;
        const dy=e.dataset.axis.includes('y')?(y<height/2?5:-5):0;
        let gesture;
        const hold=window.S88Hold;
        window.S88Hold={start:(ev,g)=>gesture=g};
        events.pointerdown({clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
        window.S88Hold=hold;
        for(const scale of [.5,1]) {
          gesture.move({clientX:x+dx*scale,clientY:y+dy*scale});
          const [a,b]=draw().at[key],error=Math.hypot(dx?a-x-dx*scale:0,dy?b-y-dy*scale:0);
          assert.ok(error<=2,[type,key,e.dataset.axis,x,y,a,b,error].join(' '));
          maxError=Math.max(maxError,error);
        }
        const end=draw().at[key];
        gesture.end();
        assert.deepEqual(draw().at[key],end);
        assert.deepEqual(shape.look(width,height,'').at[key],end);
        tested++;
      }
    }
  }
  assert.ok(tested);
  console.log(type,tested,'drags, largest axis error',maxError.toFixed(3),'px');
}

for(const type of Object.keys(loaded)) {
  const x=M.insert({type}),sheet=F.sheetOf(x,M.song);
  const full=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>x.mix??100});
  const thumb=B.shape({sheet,p:()=>x.p,small:true,selected:()=>0,mix:()=>x.mix??100});
  const size=type==='LOOPLAB'?[470,272]:[366,224];
  const d=full.look(...size,'');
  const s=thumb.look(128,48,'');
  assert.match(d.html,/lab-frame/,type+' missing lab-frame');
  if(type==='LOOPLAB') {
    assert.equal((d.html.match(/class="fs-floor lab-frame"/g)||[]).length,4,'LOOPLAB needs 4 deck frames');
    assert.equal(Object.keys(d.at).length,4,'LOOPLAB needs 4 level handles');
    assert.doesNotMatch(s.html,/<text\b/,'LOOPLAB small thumbnail must omit text');
  } else {
    assert.match(d.html,/lab-hdr/,type+' missing lab-hdr');
    assert.match(d.html,/lab-read/,type+' missing lab-read');
    assert.match(d.html,/lab-meter-bg/,type+' missing lab-meter-bg');
    assert.doesNotMatch(s.html,/lab-hdr|lab-read/,type+' small thumbnail must omit header/readout');
  }
  // ui/room/machine.js only skips <rect> elements with opacity < 0.35 or class /fs-(grid|floor|note)/.
  const desk=full.look(460,230,'').html;
  for(const [,attrs] of desk.matchAll(/<rect\b([^>]*)>/g)) {
    const q=Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>m.slice(1)));
    assert.ok(/fs-(grid|floor|note)/.test(q.class||'') || Number(q.opacity)<.35,type+' unsafe rect for 3D desk: '+attrs);
  }
}
console.log('ok   scientific framing, small thumbnails, and 3D desk rect safety for all 10 Labs');
