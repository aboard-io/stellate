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
  for (const i of [3,2,1,0]) {
    await tap('deck'+i);await tap('send0');
    await tap('grid');
    const box=await p.locator('#length').boundingBox();
    await p.touchscreen.tap(box.x+box.width*(3+i)/63,box.y+15);
    await p.waitForFunction(i=>S88.song.loss[i].length===4+i,i,{timeout:2500});
  }
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks[0].lossSends),[50,50,50,50]);
  await tap('machine');await tap('set-medium');await tap('set-medium1');
  await tap('set-stock');await tap('set-stock2');await tap('set-copy');await tap('set-copy2');
  await tap('motion');await tap('set-target');await tap('set-target1');
  await tap('sends');await tap('play');await tap('capture');
  await wait(()=>S88App.loopOf(0).generation>=2);
  await tap('play');
  await wait(()=>S88App.loopOf(0).state==='STOP');
  const generation=await p.evaluate(()=>S88App.loopOf(0).generation);
  await tap('save');
  await wait(()=>document.querySelector('#loss').getAttribute('aria-description').includes('saved in Files'));
  assert.equal(await p.evaluate(()=>localStorage.getItem('stellate.acid.draft')),draft);
  assert.deepEqual(requests.filter(f=>/\.wav$|\/video\/|river\.json|dmaos-/.test(f)),[]);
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
  assert.deepEqual(errors,[]);
  console.log('Four Loss routes, beat capture, tape, LFO, saved generations, new page and isolated Acid draft passed');
} finally {await browser.close();}
