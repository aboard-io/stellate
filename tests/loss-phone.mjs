// Use a silent draft to check the engine clocks, capture and audio disk round trip.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=new URL('?studio=acid',process.argv[2]||'http://localhost:8088/');
const browser=await chromium.launch();
try {
  const ctx=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  const errors=[],requests=[];
  ctx.on('weberror',e=>errors.push(e.error().message));
  ctx.on('request',r=>requests.push(new URL(r.url()).pathname));
  const p=await ctx.newPage();
  const tap=async id=>{
    await p.locator('#'+id).tap({timeout:8000});
    await p.waitForTimeout(75);
  };
  const wait=fn=>p.waitForFunction(fn,null,{timeout:12000});
  await p.goto(url.href);
  await tap('part2');await tap('fewerSteps');await tap('studios');await tap('studio-loss');
  await p.waitForSelector('#loss #send0');
  const draft=await p.evaluate(()=>localStorage.getItem('stellate.acid.draft'));
  assert.equal(await p.evaluate(()=>S88.song.tracks[2].patterns[0].len),15);
  await p.evaluate(()=>{S88.audioInput=()=>{throw Error('Requested microphone');};});
  const shot=async name=>{
    assert.deepEqual(await p.evaluate(()=>[...S88K.lint.keys()]),[]);
    if(process.env.REVIEW) await p.screenshot({path:'build/review/loss-'+name+'.png'});
  };
  await shot('first');
  assert.equal(await p.evaluate(()=>!!S88.song.loss?.[0]?.on),false);
  assert(await p.locator('#capture').isDisabled());
  await tap('duration');await tap('duration32');
  assert.equal(await p.evaluate(()=>S88.song.loss[0].length),32);
  assert(await p.locator('#capture').isDisabled());
  await tap('deck1');await tap('grid');
  assert.equal(await p.evaluate(()=>S88.song.loss[1].grid),4);
  await tap('grid');await tap('deck0');
  await tap('machine');
  for (const i of [2,3,4,0]) {
    await tap('set-medium');await tap('set-medium'+i);
    assert.equal(await p.evaluate(()=>S88.song.loss[0].medium),i);
    await shot('medium'+i);
  }
  // an insert on the loop: Add insert, FILTER; Recopy comes on with it. None takes it off
  await tap('insert0');await tap('insert03');
  assert.deepEqual(await p.evaluate(()=>S88.song.loss[0].inserts.map(x=>x.type)),['FILTER']);
  assert.equal(await p.evaluate(()=>S88.song.loss[0].copy),2);
  await p.waitForSelector('#insertKnob0');
  await shot('insert');
  await tap('insert0');await tap('insert00');
  assert.equal(await p.evaluate(()=>S88.song.loss[0].inserts),undefined);
  await p.evaluate(()=>S88C.exec('loss.set',{k:0,key:'copy',value:0}));
  for (const i of [3,2,1,0]) {
    await tap('deck'+i);await tap('send0');
    await tap('grid');
    await tap('duration');
    if (i===0) {
      await shot('duration');await tap('duration32');
      assert.equal(await p.locator('#duration').getAttribute('aria-label'),'Record / 2 bars');
      assert.equal(await p.evaluate(()=>S88.song.loss[0].grid),4);
      await tap('duration');await tap('duration4');
    } else if (i===2) await tap('duration6');
    else {
      await p.locator('#length').scrollIntoViewIfNeeded();
      const box=await p.locator('#length').boundingBox();
      await p.touchscreen.tap(box.x+box.width*(3+i)/63,box.y+15);
      await tap('duration');
    }
    await p.waitForFunction(i=>S88.song.loss[i].length===4+i,i,{timeout:2500});
  }
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks[0].lossSends),[50,50,50,50]);
  assert.deepEqual(await p.evaluate(()=>S88App.lossGroup().names),'1+2+3+4');
  assert.equal(await p.evaluate(()=>S88App.lossGroup().grid),'beat');
  await shot('tracks');
  await tap('machine');await tap('set-medium');await tap('set-medium1');
  assert.equal(await p.locator('#set-speed').getAttribute('role'),'slider');
  assert.equal(await p.locator('#set-speed').getAttribute('aria-valuetext'),'7.5 ips');
  await p.locator('#set-speed').press('ArrowLeft');
  await wait(()=>S88.song.loss[0].speed===375);
  const speed=await p.locator('#set-speed').boundingBox();
  const touch=await ctx.newCDPSession(p);
  const scroll=()=>p.locator('#loss').evaluate(el=>el.scrollTop);
  const top=await scroll();
  for (const [type,x,y] of [['touchStart',.25,16],['touchMove',.28,44],['touchMove',.76,55],['touchEnd']]) {
    await touch.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x:speed.x+speed.width*x,y:speed.y+y}]});
    await p.waitForTimeout(40);
  }
  assert.equal(await scroll(),top,'Changing tape speed must not scroll the deck');
  await wait(()=>S88.song.loss[0].speed===1500);
  assert.equal(await p.locator('#set-speed').getAttribute('aria-valuetext'),'15 ips');
  await shot('deck');
  await tap('set-stock');await tap('set-stock2');await tap('set-copy');await tap('set-copy2');
  await tap('motion');await tap('set-target');await tap('set-target6');
  assert.equal(await p.evaluate(()=>S88.song.loss[0].target),6);
  await shot('bend');
  await tap('set-target');await tap('set-target1');
  await shot('wave');
  await tap('sends');
  await p.evaluate(()=>{
    const peaks=S88.audioPeaks;
    window.peakReads=[];
    S88.audioPeaks=(...args)=>{window.peakReads.push(args);return peaks(...args);};
  });
  assert.equal(await p.evaluate(()=>S88App.playing()),false);
  await p.evaluate(()=>S88C.exec('loss.send',{k:0,t:1,value:100}));
  await tap('capture');
  await wait(()=>S88App.playing() && S88App.loopOf(0).state==='REC' && S88App.loopProgress(0)>.1);
  assert.equal(await p.evaluate(()=>S88.transport.mode),'SONG');
  assert(await p.locator('#solo').isDisabled());
  // Single test pulse, with no notes in the song to mask a silent return.
  await p.evaluate(()=>S88.liveNoteOn(1,60,104));
  await p.waitForTimeout(65);
  await p.evaluate(()=>S88.liveNoteOff(1,60));
  await shot('recording');
  await wait(()=>S88App.loopOf(0).generation>=2);
  await tap('machine');await tap('set-copy');await tap('set-copy0');await tap('age');
  await wait(()=>S88App.loopOf(0).peak>.001);
  assert.equal(await p.locator('#set-playback').getAttribute('aria-valuetext'),'100%');
  assert.equal(await p.evaluate(()=>S88.song.loss[0].solo),1);
  await shot('running');
  assert.equal(await p.locator('#songVolume').getAttribute('aria-valuetext'),'0%');
  const vol=await p.locator('#songVolume').boundingBox();
  await p.touchscreen.tap(vol.x+vol.width*.25,vol.y+20);
  await wait(()=>!S88.song.loss[0].solo && S88.song.lossDry>15 && S88.song.lossDry<35);
  const dry=await p.evaluate(()=>S88.song.lossDry);
  assert.equal(await p.evaluate(()=>S88App.loopOf(0).level),100);
  await shot('blend');
  assert.deepEqual(await p.evaluate(()=>window.peakReads.map(a=>[a[0]===S88App.loopOf(0).media,a[3]])),[[true,300]]);
  await tap('set-copy');await tap('set-copy0');
  for (const listen of [1,2,0]) {
    await tap('set-listen'+listen);
    assert.equal(await p.evaluate(()=>S88.song.loss[0].listen),listen);
  }
  await tap('reset');await tap('cancel');
  assert(await p.evaluate(()=>S88App.loopOf(0).generation>=2));
  await tap('deck1');await tap('capture');
  await wait(()=>S88App.loopOf(1).state==='PLAY');
  assert.equal(await p.evaluate(()=>S88App.loopOf(1).steps),5);
  await wait(()=>document.querySelector('#solo').disabled);
  await wait(()=>S88App.loopCycle()?.left===0);
  assert.equal(await p.evaluate(()=>S88App.loopCycle().period),20);
  await shot('meeting');
  assert.equal(await p.evaluate(()=>S88App.loopOf(0).state),'PLAY');
  await tap('deck0');
  await tap('play');
  await wait(()=>!S88App.playing() && S88App.loopOf(0).state==='STOP');
  await tap('bypass');
  await p.evaluate(()=>S88C.exec('loop.level',{k:0,value:0}));
  await tap('solo');
  await wait(()=>S88App.playing() && S88App.loopOf(0).state==='PLAY' && S88App.loopOf(0).peak>.001);
  assert.equal(await p.evaluate(()=>S88.song.loss[0].bypass),0);
  await tap('machine');
  await p.locator('#set-playback').press('ArrowRight');
  await wait(()=>S88.song.loss[0].playback===105);
  await tap('play');
  await wait(()=>!S88App.playing());
  const generation=await p.evaluate(()=>S88App.loopOf(0).generation);
  await tap('save');
  await wait(()=>document.querySelector('#loss').getAttribute('aria-description').includes('saved in Files'));
  assert.equal(await p.evaluate(()=>localStorage.getItem('stellate.acid.draft')),draft);
  assert.deepEqual(requests.filter(f=>/\.wav$|\/video\/|river\.json|dmaos-/.test(f)),[]);
  await tap('files');
  await wait(()=>document.querySelector('#file0')?.disabled===false);
  await tap('file0');
  await wait(()=>S88App.loopOf(0).generation===S88.song.loops[0].passCount && !!document.querySelector('#send0'));
  await p.close();
  const q=await ctx.newPage();
  await q.goto(new URL('?studio=loss',url).href);
  await q.locator('#file0').tap({timeout:8000});
  await q.waitForSelector('#loss #send0',{timeout:8000});
  await q.waitForFunction(()=>S88App.loopOf(0).frames>0,null,{timeout:8000});
  assert.deepEqual(await q.evaluate(()=>{
    const {medium,stock,target,length}=S88.song.loss[0], l=S88App.loopOf(0);
    return [medium,stock,target,length,l.steps,l.generation,l.state];
  }),[1,2,1,4,4,generation,'STOP']);
  assert.equal(await q.evaluate(()=>S88.song.loss[0].speed),1500);
  assert.equal(await q.evaluate(()=>S88.song.loss[0].playback),105);
  assert.equal(await q.evaluate(()=>S88.song.lossDry),dry);
  await q.locator('#clear').tap();await q.locator('#confirm').tap();
  await q.waitForFunction(()=>!S88.song.loss[0].solo&&!S88App.loopOf(0).frames,null,{timeout:3000});
  await q.locator('#deck2').tap();
  await q.locator('#captureGroup').tap();
  await q.waitForFunction(()=>[0,2,3].every(i=>S88App.loopOf(i).state==='PLAY'),null,{timeout:5000});
  assert.deepEqual(await q.evaluate(()=>S88.looper.loops.map(l=>l.steps)),[4,5,6,7]);
  assert.equal(await q.evaluate(()=>S88App.loopOf(1).state),'STOP');
  assert.deepEqual(await q.evaluate(()=>[0,2,3].map(i=>S88App.loopOf(i).at)),[0,0,0]);
  assert.deepEqual(errors,[]);
  console.log('Four Loss routes, beat capture, tape, LFO, saved generations, new page and isolated Acid draft passed');
} finally {await browser.close();}
