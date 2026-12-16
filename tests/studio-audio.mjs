// What the STUDIOS rooms sound like in the browser, through the real engine: node tests/studio-audio.mjs [url]
// (ui/ served at the url, default http://localhost:8088/). Everything the page sends to the speakers is recorded too.
// GRAINS and TAPE play their study, whose lanes move a tool's knobs each step: no sample may jump far above its
// neighbours (a knob that moved a tape head at once clicked on every step). LOSS: two loops aged in turn both sound.
// LOSS INSERTS: the same tracks on two loops copied again and again, a low-pass on one: heard alone in turn, the one
// through the insert grows duller pass by pass and the other stays as it was.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

// A recorder beside the speakers: whatever is connected to them is also summed here, a block at a time.
const RECORD=()=>{
  const code=`registerProcessor('take',class extends AudioWorkletProcessor{constructor(){super();this.on=false;this.l=[];
    this.port.onmessage=e=>{this.on=e.data;if(!this.on){this.port.postMessage(this.l);this.l=[];}};}
    process(ins){const x=ins[0][0];if(this.on&&x)this.l.push(x.slice());return true;}});`;
  const url=URL.createObjectURL(new Blob([code],{type:'application/javascript'})), buses=new Map(), connect=AudioNode.prototype.connect;
  const bus=ctx=>{
    if (!buses.has(ctx)) {
      const sum=ctx.createGain(), b={sum,node:null};
      b.ready=ctx.audioWorklet.addModule(url).then(()=>{
        b.node=new AudioWorkletNode(ctx,'take');
        const quiet=ctx.createGain(); quiet.gain.value=0;
        connect.call(sum,b.node); connect.call(b.node,quiet); connect.call(quiet,ctx.destination);
      });
      buses.set(ctx,b);
    }
    return buses.get(ctx);
  };
  AudioNode.prototype.connect=function(to,...rest){
    const r=connect.call(this,to,...rest);
    if (to instanceof AudioDestinationNode) connect.call(this,bus(to.context).sum);
    return r;
  };
  window.takeStart=async()=>{for (const b of buses.values()) {await b.ready;b.node.port.postMessage(true);}};
  window.takeStop=()=>Promise.all([...buses.values()].map(b=>new Promise(res=>{
    b.node.port.onmessage=e=>{const out=[];for (const x of e.data) out.push(...x);res(out);};
    b.node.port.postMessage(false);
  }))).then(all=>all[0]||[]);
};
/** one-sample jumps far above the samples around them @param {number[]} x */
const jumps=x=>{
  const d=x.map((v,i)=>i?Math.abs(v-x[i-1]):0), at=[];
  for (let i=24;i<d.length-24;i++) {
    if (d[i]<.03) continue;
    let m=0;
    for (let j=i-24;j<=i+24;j++) if (j<i-2 || j>i+2) m=Math.max(m,d[j]);
    if (d[i]>4*m) {at.push(i);i+=24;}
  }
  return at;
};
const level=x=>Math.sqrt(x.reduce((a,v)=>a+v*v,0)/Math.max(1,x.length));
/** the spectrum in octaves, 63 Hz to 8 kHz: each band's share of the energy, in dB (a band-pass an octave wide at each
 * centre) @param {number[]} x */
const octaves=x=>{
  const e=[63,125,250,500,1000,2000,4000,8000].map(hz=>{
    const w=2*Math.PI*hz/48000, al=Math.sin(w)/(2*1.41), a0=1+al, b0=al/a0, a1=-2*Math.cos(w)/a0, a2=(1-al)/a0;
    let x1=0,x2=0,y1=0,y2=0,sum=0;
    for (const v of x) {const y=b0*v-b0*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;sum+=y*y;}
    return sum;
  }), all=e.reduce((s,v)=>s+v,0)||1;
  return e.map(v=>10*Math.log10(Math.max(1e-12,v/all)));
};
/** how far apart two spectra are: the mean of the bands' differences, in dB */
const apart=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
/** how much of the energy is above 1 kHz, in dB */
const top=s=>10*Math.log10(s.slice(4).reduce((a,v)=>a+10**(v/10),0));

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1400,height:900}});
  await context.addInitScript(RECORD);
  const p=await context.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(120000);
  await p.goto(new URL('index.html',process.argv[2]||'http://localhost:8088/').href);
  await p.waitForFunction(()=>window.S88App?.roomTiles && window.S88?.ready);
  await p.evaluate(async()=>{await window.S88.ready;await window.S88Web.banks();window.S88.start();});
  const listen=async secs=>{await p.evaluate(()=>window.takeStart());await p.waitForTimeout(secs*1000);return p.evaluate(()=>window.takeStop());};
  for (const id of ['grains','tape']) {
    await p.evaluate(id=>window.S88C.exec('studio.open',{name:id}),id);
    await p.waitForFunction(id=>window.S88App.toolStudio()===id,id);
    assert(await p.evaluate(()=>window.S88.song.tracks.some(t=>t.patterns.some(q=>q?.lanes?.some(l=>/^INSERT/.test(l.dst))))),id+': a lane moves a knob');
    await p.evaluate(()=>window.S88C.exec('transport.loop'));
    await p.waitForTimeout(1000);
    const x=await listen(6), at=jumps(x);
    assert(level(x)>.02,id+': it plays');
    assert(at.length<=1,id+': '+at.length+' clicks, the first at '+at.slice(0,6).map(i=>(i/48000).toFixed(3)+' s').join(', '));
    await p.evaluate(()=>window.S88C.exec('transport.stop'));
    console.log('ok  '+id+': '+x.length+' samples without a jump');
  }
  // LOSS: two loops captured, AGE on each in turn, the second stopped: the first still sounds
  await p.evaluate(()=>window.S88C.exec('studio.open',{name:'loss'}));
  await p.waitForFunction(()=>window.S88App.toolStudio()==='loss');
  await p.evaluate(()=>{const C=window.S88C;window.S88.song.tracks.forEach((_,t)=>{for (const k of [0,1]) C.exec('loss.send',{k,t,value:100});});C.exec('transport.play');});
  await p.waitForTimeout(400);
  await p.evaluate(()=>{for (const k of [0,1]) window.S88C.exec('loop.rec',{k});});
  await p.waitForFunction(()=>[0,1].every(k=>window.S88App.loopOf(k).state==='PLAY'),null,{polling:200});
  for (const k of [0,1]) {await p.evaluate(k=>window.S88C.exec('loss.age',{k}),k);await p.waitForTimeout(1500);}
  const both=level(await listen(3));
  await p.evaluate(()=>window.S88C.exec('loop.stop',{k:1}));
  await p.waitForFunction(()=>window.S88App.loopOf(1).state==='STOP',null,{polling:200});
  await p.waitForTimeout(300);
  const one=level(await listen(3));
  assert(both>.01 && one>both*.3,'loss: loop 1 heard beside loop 2 ('+both.toFixed(4)+') and alone ('+one.toFixed(4)+')');
  console.log('ok  loss: two loops '+both.toFixed(4)+', the first alone '+one.toFixed(4));
  // LOSS INSERTS: loops 3 and 4 take the same tracks, a beat long, both recopied; loop 4 through a low-pass FILTER
  await p.evaluate(()=>{
    const C=window.S88C,M=window.S88;
    for (const k of [0,1]) {if (M.song.loss[k]?.solo) C.exec('loss.listen',{k,key:'solo'}); C.exec('loop.clear',{k});}
    M.song.tracks.forEach((_,t)=>{for (const k of [2,3]) C.exec('loss.send',{k,t,value:100});});
    for (const k of [2,3]) {C.exec('loss.grid',{k}); C.exec('loss.length',{k,value:4});}
    C.exec('insert.add',{loss:3,type:'FILTER'});
    for (const [k,value] of [[0,55],[1,10],[2,0]]) C.exec('insert.param',{loss:3,slot:0,k,value}); // (a low-pass near 1 kHz, no resonance, no sweep)
    C.exec('loss.set',{k:2,key:'copy',value:2}); C.exec('loss.dry',{value:0});
    for (const k of [2,3]) C.exec('loop.rec',{k});
  });
  assert(await p.evaluate(()=>window.S88.song.loss[3].copy===2 && window.S88.song.loss[3].inserts?.length===1),'loss inserts: the insert on, Recopy with it');
  await p.waitForFunction(()=>[2,3].every(k=>window.S88App.loopOf(k).state==='PLAY'),null,{polling:200});
  // one loop heard: the other's return muted
  const alone=async k=>{
    await p.evaluate(k=>{const C=window.S88C,r=window.S88.song.loss;for (const i of [2,3]) if (!!r[i].bypass!==(i!==k)) C.exec('loss.listen',{k:i,key:'bypass'});},k);
    await p.waitForTimeout(250);
    return octaves(await listen(1.2));
  };
  const at=async gen=>{
    await p.waitForFunction(g=>[2,3].every(k=>window.S88App.loopOf(k).generation>=g),gen,{polling:200,timeout:60000});
    return [await alone(2),await alone(3)];
  };
  const early=await at(1), late=await at(10);
  const gens=await p.evaluate(()=>[2,3].map(k=>window.S88App.loopOf(k).generation));
  const same=apart(early[0],late[0]), before=apart(early[0],early[1]), after=apart(late[0],late[1]);
  assert(same<1.5,'loss inserts: the loop without one stays as it was (its octaves '+same.toFixed(2)+' dB apart)');
  assert(after>before+3 && top(late[1])<top(early[1])-4,'loss inserts: the two loops drift apart ('+before.toFixed(2)+' dB, then '+after.toFixed(2)+'), the filtered one losing its top ('+top(early[1]).toFixed(1)+' dB, then '+top(late[1]).toFixed(1)+')');
  console.log('ok  loss inserts: '+gens.join(' and ')+' copies; the loops '+before.toFixed(2)+' dB apart, then '+after.toFixed(2)+' dB; above 1 kHz through the FILTER '+top(early[1]).toFixed(1)+' dB, then '+top(late[1]).toFixed(1)+'; without it moved '+same.toFixed(2)+' dB');
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
