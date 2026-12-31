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
/** @param {{lab:{matrix:number}}} sheet @param {number[]} settings @param {number[]} row @param {string} type */
function asSet(sheet,settings,row,type) {
  const p=settings.map((/** @type {number} */ v,/** @type {number} */ k)=>B.position(sheet,row,k)??v);
  if(type==='FILTERLAB'||type==='FUZZLAB') p[0]=(p[0]??0)+(row.at(-4)??0)*((p[3]??50)-50)*(type==='FUZZLAB'?.5:8/Math.log2(1000));
  if(type==='FREQLAB' && p[1]) for(let j=0;j<8;j++) p[12+j*10]=(p[12+j*10]??0)+(row.at(j-12)??0)*5000/36/p[1];
  p.fill(0,sheet.lab.matrix,sheet.lab.matrix+96);
  return p;
}
const X=require('../ui/kit/fx-measure.js');
{
  const x=M.insert({type:'PITCHLAB'}), s={...M.song,ref:{n:69,hz:440}};
  const face={sheet:F.sheetOf(x,s),p:()=>x.p,song:()=>s};
  const mounted=B.shape(face), draw=(shape=mounted)=>shape.look(310,180).html;
  let before=draw();
  for (const setting of [{ref:{n:69,hz:432}},{tuning:{scale:[240,480,720,960,1200]}}]) {
    Object.assign(s,setting);
    const fresh=draw(B.shape(face));
    assert.ok(fresh!==before);
    assert.ok(draw()===fresh,'Pitch plot stale after '+JSON.stringify(setting));
    before=fresh;
  }
}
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
      const p=asSet(sheet,x.p,row,type);
      const hand=B.shape({...face,sheet,p:()=>p,mix:()=>row[2]}).look(310,180);
      assert.deepEqual(d.at,hand.at,type+' follows engine');
      assert.equal(d.ink.replace(/^<g class="lab-home">.*?<\/g>/,''),hand.ink,type+' response and fill');
      live.push(d.html);
    }
  }
  off.forEach(stop=>stop());
  shape.reset();
  assert.equal(shape.look(310,180,'').word,'settings');
  assert.ok(new Set(live).size>1,type+' live overlay must move');
  console.log(type,'engine positions match hand settings');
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
  const p=asSet(sheet,x.p,row,type);
  const hand=B.shape({sheet,p:()=>p,place}).look(310,180);
  assert.deepEqual(pos.at,hand.at);
  stop();
}

// Exercise the pointer bindings at both board sizes. A reading while
// dragging must not change the grip scale or the edit.
const {loaded}=await import('./browser/fixtures/lab-patches.mjs');
for(const [type,patch] of Object.entries(loaded)) {
  const x=M.insert({type}),sheet=F.sheetOf(x,M.song);
  const {count,stride}=sheet.lab;
  let tested=0,maxError=0;
  for(const [width,height] of [[366,224],[602,288]]) for(const live of [false,true]) {
    assert.ok(width && height);
    const initial=Object.assign(x.p.slice(),patch);
    const row=[0,0,100,...initial,...Array(16).fill(0)];
    if(type==='LOOPLAB') {
      if(live) for(let i=0;i<4;i++) row.splice(55+4*i,4,2,120,3,75);
    } else {
      initial.fill(0,sheet.lab.matrix,sheet.lab.matrix+96);
      row[row.length-1]=count;
      if(count<=4) {
        for(let k=0;k<4;k++) row[row.length-16+k]=initial[k];
        for(let i=0;i<count;i++) for(let j=0;j<2;j++) row[row.length-12+i*2+j]=initial[11+stride*i+j];
      }
    }
    M.status={mix:{insertNow:[row]}};
    let selected=0,p=initial.slice();
    const face={sheet,p:()=>p,place:{t:0,slot:0},selected:()=>selected,
      put:(k,v)=>{p[k]=Math.round(v*1e4)/1e4;},done(){},value:(_,v)=>String(v)};
    const shape=B.shape(face),draw=()=>shape.look(width,height,live?'live':'');
    if(type==='LOOPLAB' && live) {
      const before=draw();
      row[57]++;
      assert.notEqual(draw().html,before.html);
      assert.deepEqual(draw().at,before.at);
      const samples=Array(192).fill(0);
      M.status.mix.loopPictures=[[0,0,0,1,samples]];
      assert.deepEqual(Object.keys(before.at),['level5','level17','level29','level41']);
      const silent=draw().html;
      samples[2]=32767;
      M.status.mix.loopPictures[0][3]++;
      assert.notEqual(draw().html,silent);
      const heard=draw().html;
      M.status.mix.loopPictures[0][3]++;
      samples[4]=127;
      assert.notEqual(draw().html,heard);
      for(const k of [3,4,9,10]) {
        const was=draw().html;
        p[k]+=3;
        assert.equal(draw().html,was);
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
        /** @type {Record<string,(event:object)=>void>} */
        const events={};
        const e={setAttribute(){},focus(){},sees(){},dataset:{axis:''},style:{},
          addEventListener:(/** @type {string} */ k,/** @type {(event:object)=>void} */ f)=>events[k]=f};
        /** @typedef {{move:(q:object)=>void,end:()=>void}} Gesture */
        const drag=(/** @type {number} */ a,/** @type {number} */ b)=>{
          const hold=Reflect.get(window,'S88Hold');
          /** @type {Gesture[]} */
          const gestures=[];
          Reflect.set(window,'S88Hold',{start:(/** @type {unknown} */ _ev,/** @type {Gesture} */ g)=>gestures.push(g)});
          try { events.pointerdown?.({clientX:a,clientY:b,timeStamp:0,preventDefault(){},stopPropagation(){}}); }
          finally { Reflect.set(window,'S88Hold',hold); }
          assert.ok(gestures[0]);
          return gestures[0];
        };
        handle.bind(e,{getBoundingClientRect:()=>({width,left:0,top:0}),offsetWidth:width});
        e.sees();
        const [x,y]=start;
        if (handle.role==='length') {
          const n=p[handle.k],key=(/** @type {string} */ key)=>events.keydown?.({key,preventDefault(){},stopPropagation(){}});
          key('End'); assert.equal(p[handle.k],64);
          key('Home'); assert.equal(p[handle.k],1);
          key('ArrowRight'); assert.equal(p[handle.k],5);
          p[handle.k]=16;
          const [east,cy]=draw().at['length'+handle.k],cx=(width/2+48)/2+(handle.part%2)*width/2;
          const gesture=drag(east,cy);
          gesture.move({clientX:cx,clientY:cy+east-cx,timeStamp:20});
          assert.equal(p[handle.k],32);
          gesture.move({clientX:cx-(east-cx)*Math.tan(Math.PI/32),clientY:cy+east-cx,shiftKey:true,timeStamp:30});
          assert.equal(p[handle.k],33);
          gesture.end();
          p[handle.k]=n;
          tested++;
          continue;
        }
        const dx=e.dataset.axis.includes('x')?(x<width/2?5:-5):0;
        const dy=e.dataset.axis.includes('y')?(y<height/2?5:-5):0;
        const gesture=drag(x,y);
        for(const scale of [.5,1]) {
          gesture.move({clientX:x+dx*scale,clientY:y+dy*scale});
          const [a,b]=draw().at[key],error=Math.hypot(dx?a-x-dx*scale:0,dy?b-y-dy*scale:0);
          assert.ok(error<=2,[type,key,e.dataset.axis,x,y,a,b,error].join(' '));
          maxError=Math.max(maxError,error);
        }
        const end=draw().at[key];
        gesture.end();
        if(!live) assert.deepEqual(draw().at[key],end);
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
    assert.equal(Object.keys(d.at).length,8,'LOOPLAB needs 4 level and 4 length handles');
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

// 1. Delay FB prints real units (0..95%), not normalized 0..100%.
{
  const x=M.insert({type:'DELAYLAB'}), sheet=F.sheetOf(x,M.song);
  const shape=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100});
  assert.match(shape.look(366,224,'').html,/>[^<]*FB 24%/,'default Delay FB should format val(1)=24%');
  x.p[1]=100;
  assert.match(shape.look(366,224,'').html,/>[^<]*FB 95%/,'max Delay FB should format val(1)=95%');
}

// 2. Badges key to actual parameter IDs: EVEN lights EVEN on Fuzz/Filter (never 2×), not on Limit.
for(const type of ['FUZZLAB','FILTERLAB','LIMITLAB']) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  const m=sheet.lab.matrix;
  x.p[m-3]=100; x.p[m-2]=100;
  const html=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100}).look(366,224,'').html;
  assert.doesNotMatch(html,/>2×</,type+' must never light 2× for EVEN');
  assert.match(html,/>SAFE</,type+' SAFE badge');
  if(type==='LIMITLAB') assert.doesNotMatch(html,/>EVEN</,'LIMITLAB must not show EVEN badge');
  else assert.match(html,/>EVEN</,type+' EVEN badge');
}

// 3. Filter Notch readout reflects the notch's own response at cutoff, not resonance-only gain;
//    Limit identifies its synthetic input curve as a reference curve.
{
  const x=M.insert({type:'FILTERLAB'}), sheet=F.sheetOf(x,M.song);
  x.p[9]=Math.round(4*100/57); // KIND1 = Notch (id=4)
  x.p[14]=100; // 100% wet
  const notchFull=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100}).look(366,224,'').html;
  assert.match(notchFull,/lab-read[^>]*>[^<]*−∞ dB/,'100% wet notch readout should show −∞ dB');
  x.p[14]=50; // 50% wet -> 0.5 gain -> -6.0 dB
  const notchHalf=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100}).look(366,224,'').html;
  assert.match(notchHalf,/lab-read[^>]*>[^<]*−6\.0 dB/,'50% wet notch readout should show −6.0 dB');

  const lx=M.insert({type:'LIMITLAB'}), lsheet=F.sheetOf(lx,M.song);
  const lhtml=B.shape({sheet:lsheet,p:()=>lx.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100}).look(366,224,'').html;
  assert.match(lhtml,/class="fs-in lab-ref"/,'Limit reference pulse must carry lab-ref class');
  assert.match(lhtml,/>REF</,'Limit reference pulse must be visibly tagged REF');
}

// 4. All 10 Labs fit their header titles, readouts, and badges at 320×210 with zero measured overlap.
for(const type of Object.keys(loaded)) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  if(type!=='LOOPLAB') {
    const m=sheet.lab.matrix;
    x.p[m-3]=100; x.p[m-2]=100;
    if(type==='LIMITLAB') { x.p[m+97]=100; x.p[m+98]=90; }
  }
  /** @type {string} */
  const html=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100}).look(320,210,'').html;
  /** @type {Array<{ text: string; y: number; x0: number; x1: number }>} */
  const boxes=[];
  /** @type {Array<[number, number]>} */
  const stack=[[0,0]];
  for(const m of html.matchAll(/<g\b([^>]*)>|<\/g>|<text\b([^>]*)>([^<]*)<\/text>/g)) {
    if(m[0]==='</g>') { if(stack.length>1) stack.pop(); continue; }
    const top=stack[stack.length-1]||[0,0];
    if(m[1]!=null) {
      const tr=/transform="translate\(([\d.-]+)\s+([\d.-]+)\)"/.exec(m[1]);
      stack.push(tr?[top[0]+Number(tr[1]),top[1]+Number(tr[2])]:[top[0],top[1]]);
      continue;
    }
    const attrStr=m[2]||'';
    const attrs=Object.fromEntries([...attrStr.matchAll(/([\w-]+)="([^"]*)"/g)].map(a=>[a[1]||'',a[2]||'']));
    const [ox,oy]=top;
    const y=Number(attrs.y)+oy;
    if(y>30 && oy===0) continue;
    const cls=attrs.class||'', text=m[3]||'';
    const size=cls.includes('lab-tag')?8.5:9.5;
    const tracking=cls.includes('lab-hdr')?.08:cls.includes('lab-tag')?.05:.01;
    const w=B.measureText(text,size,tracking);
    const ax=Number(attrs.x)+ox, anchor=attrs['text-anchor']||'start';
    const x0=anchor==='end'?ax-w:anchor==='middle'?ax-w/2:ax;
    const x1=x0+w;
    assert.ok(x0>=0 && x1<=320.5,`${type} header "${text}" overflows 320px: [${x0.toFixed(1)}, ${x1.toFixed(1)}]`);
    boxes.push({text,y,x0,x1});
  }
  for(let i=0;i<boxes.length;i++) for(let j=i+1;j<boxes.length;j++) {
    const a=boxes[i], b=boxes[j];
    if(!a || !b || Math.abs(a.y-b.y)>=10) continue;
    assert.ok(a.x1<=b.x0+1 || b.x1<=a.x0+1,
      `${type} header overlap at 320px: "${a.text}" [${a.x0.toFixed(1)},${a.x1.toFixed(1)}] vs "${b.text}" [${b.x0.toFixed(1)},${b.x1.toFixed(1)}]`);
  }
}

// 5. EQ spectrum maps Taps.cpp center frequencies (20 Hz..20 kHz, i/95) onto 20 Hz..18 kHz and clips >18 kHz.
{
  const x=M.insert({type:'FREQLAB'}), sheet=F.sheetOf(x,M.song);
  const shape=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100});
  const bins=new Array(96).fill(-90);
  const bin1k=Math.round(95*Math.log(1000/20)/Math.log(1000));
  bins[bin1k]=0; // 1 kHz peak
  bins[95]=0; // 20 kHz peak (outside 18 kHz EQ axis)
  const row=[0,0,100,...x.p,...Array(15).fill(0),sheet.lab.count];
  M.status={mix:{insertNow:[row]}};
  shape.look(320,210,'');
  shape.hear('spectrum',{in:bins,out:bins});
  /** @type {{ live: string }} */
  const d=shape.look(320,210,'live');
  const strokeMatch=d.live.match(/class="lab-live"[^>]*d="([^"]+)"/);
  assert.ok(strokeMatch && strokeMatch[1],'EQ live spectrum stroke must exist');
  /** @type {Array<[number, number]>} */
  const pts=[...strokeMatch[1].matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map(m=>[Number(m[1]),Number(m[2])]);
  const X0=58, w=320-X0-28;
  const maxX=Math.max(...pts.map(q=>q[0]));
  assert.ok(maxX<=X0+w+0.02,'EQ spectrum must clip at 18 kHz edge X(1)='+(X0+w)+', got '+maxX);
  assert.ok(Math.abs(maxX-(X0+w))<0.1,'EQ spectrum must reach 18 kHz edge cleanly');
  const firstPt=pts[0]||[0,0];
  const peak=pts.reduce((best,q)=>q[1]<best[1]?q:best,firstPt);
  const expected1k=X0+w*Math.log(1000/20)/Math.log(900);
  assert.ok(Math.abs(peak[0]-expected1k)<3,`1 kHz peak at x=${peak[0]}, expected ~${expected1k.toFixed(1)}`);
}

// 6. Playback reuses cached static base and only updates compact live overlay; no .lab-cue sentences in CSS/JS.
{
  const x=M.insert({type:'FREQLAB'}), sheet=F.sheetOf(x,M.song);
  const shape=B.shape({sheet,p:()=>x.p,place:{t:0,slot:0},selected:()=>0,mix:()=>100});
  const row=[0,0,100,...x.p,...Array(15).fill(0),sheet.lab.count];
  M.status={mix:{insertNow:[row]}};
  shape.hear('level',{in:[-18],out:[-12]});
  const first=shape.look(320,210,'live');
  shape.hear('level',{in:[-10],out:[-6]});
  const second=shape.look(320,210,'live');
  assert.equal(second.base,first.base,'static base SVG must be reused across live frames');
  assert.notEqual(second.live,first.live,'live overlay must update with new levels');
  assert.ok(second.live.length<first.base.length/4,'live overlay must stay small compared to full base');
  const {readFileSync}=await import('node:fs');
  assert.doesNotMatch(readFileSync('ui/kit/fx-face.css','utf8'),/\.lab-cue\b/,'no .lab-cue sentence banner in CSS');
  assert.doesNotMatch(readFileSync('ui/kit/fx-labs.js','utf8'),/lab-cue/,'no .lab-cue sentence banner in JS');
}
console.log('ok   scientific framing, small thumbnails, 3D desk rect safety, real units, badges, notch, 320px fit, EQ axis, and live reuse for all 10 Labs');

// The meters sit on top of the axis labels. Keep a gap to both bars and
// between the last frequency and the output caption on either layout.
for(const width of [320,590]) {
  const x=M.insert({type:'FILTERLAB'}),sheet=F.sheetOf(x,M.song);
  const html=String(B.shape({sheet,p:()=>x.p}).look(width,230).html);
  const labels=new Map([...html.matchAll(/<text[^>]* x="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map(m=>[m[2]?.toLowerCase(),Number(m[1])]));
  assert.ok(labels.get('0 db')-B.measureText('0 dB',11)>18,'0 dB clear of In');
  const out=labels.get('out'), last=labels.get('20k');
  assert.ok(out-last>(B.measureText('20k',11)+B.measureText('Out',10))/2+3,'20k clear of Out');
  assert.ok(out+B.measureText('Out',10)/2<width);
}
