// Play the source through an insert without entering a pattern or changing Undo.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(8000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const tap=id=>p.locator('#'+id).tap();
  const song=()=>p.evaluate(()=>JSON.stringify(S88.song));
  const shot=async name=>{
    await p.waitForTimeout(160);
    assert.deepEqual(await p.evaluate(()=>[...S88K.lint.keys()]),[]);
    if(process.env.STUDIO_SHOTS) await p.screenshot({path:process.env.STUDIO_SHOTS+'/'+name+'.png'});
  };
  const open=async query=>{
    await p.goto(new URL('?studio='+query,process.argv[2]||'http://localhost:8088/').href);
    await p.waitForSelector('#toolAdd');
    await p.evaluate(()=>{
      window.notes=[];
      for(const key of ['liveNoteOn','liveNoteOff']) {
        const send=S88[key];
        S88[key]=(t,n,...rest)=>{notes.push([key,t,n]);return send(t,n,...rest);};
      }
    });
  };
  const notes=()=>p.evaluate(()=>notes.splice(0));
  await open('tape');
  await shot('play-tape');
  const before=await song();
  await tap('live1-k36');
  assert.deepEqual(await notes(),[['liveNoteOn',1,36],['liveNoteOff',1,36]]);
  assert.equal(await song(),before);
  await tap('toolAdd');
  await p.waitForSelector('#toolKnob0');
  const unit=k=>p.locator('#toolKnob'+k).getAttribute('aria-valuetext');
  assert.equal(await unit(0),'401ms');
  assert.equal(await unit(1),'57%');
  assert.equal(await p.locator('#compare0').getAttribute('aria-label'),'Short gaps, LENGTH 144ms');
  const patched=await song();
  await p.locator('#live1-k36').evaluate(el=>el.scrollIntoView({block:'center'}));
  await shot('play-loop');
  const box=await p.locator('#live1-k36').boundingBox();
  // A second finger can change the chip while the first sustains a key.
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const slider=await p.locator('#toolKnob0').boundingBox();
  const key={x:box.x+10,y:box.y+10,id:1};
  const knob={x:slider.x+slider.width*.5,y:slider.y+20,id:2};
  await touch('touchStart',key);
  await touch('touchStart',key,knob);
  await touch('touchMove',key,{...knob,x:slider.x+slider.width*.8});
  await p.waitForFunction(()=>S88App.inserts(S88.song.tracks[1])[0].p[0]===80);
  assert.deepEqual(await notes(),[['liveNoteOn',1,36]]);
  await touch('touchCancel');
  assert.deepEqual(await notes(),[['liveNoteOff',1,36]]);
  await tap('undo');assert.equal(await song(),patched);
  await p.mouse.move(box.x+10,box.y+10);
  await p.mouse.down();
  await p.waitForFunction(()=>S88.status?.heldNotes?.[1]?.includes(36));
  assert.deepEqual(await notes(),[['liveNoteOn',1,36]]);
  await p.locator('#toolPart2').evaluate(el=>el.click());
  await p.waitForSelector('#live2-k36');
  await p.mouse.up();
  assert.deepEqual(await notes(),[['liveNoteOff',1,36]]);
  assert.equal(await song(),patched);
  await tap('oct5');await tap('live2-k60');
  assert.deepEqual(await notes(),[['liveNoteOn',2,60],['liveNoteOff',2,60]]);
  await tap('toolPart0');await tap('pad1');
  assert.deepEqual(await notes(),[['liveNoteOn',0,37],['liveNoteOff',0,37]]);
  assert.equal(await song(),patched);
  await tap('undo');assert.equal(await song(),before);
  await tap('pattern');await p.waitForSelector('#part0');
  await open('osc');
  await shot('play-osc');
  await tap('toolChoice1');await tap('toolAdd');
  assert.equal(await unit(2),'0.74Hz');
  await shot('play-wobble');
  await open('grains&from=pulse');
  await p.waitForSelector('#pulse #pad1');
  await shot('play-grains');
  const pulse=await song();
  await tap('pad1');assert.equal(await song(),pulse);
  assert.deepEqual(await notes(),[['liveNoteOn',0,37],['liveNoteOff',0,37]]);
  await tap('toolAdd');
  assert.equal(await unit(1),'1x');
  assert.equal(await unit(0),'104ms');
  await shot('play-fragments');
  assert.deepEqual(errors,[]);
  console.log('Direct studio links, sustained keys, release across tracks, pads and non-writing auditions passed');
} finally {await browser.close();}
