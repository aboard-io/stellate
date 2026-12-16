// What the STUDIOS rooms sound like in the browser, through the real engine: node tests/studio-audio.mjs [url]
// (ui/ served at the url, default http://localhost:8088/). Everything the page sends to the speakers is recorded too.
// GRAINS and TAPE play their study, whose lanes move a tool's knobs each step: no sample may jump far above its
// neighbours (a knob that moved a tape head at once clicked on every step). LOSS: two loops aged in turn both sound.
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
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
