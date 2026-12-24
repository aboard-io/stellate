import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
const browser=await chromium.launch();
try{
  const p=await browser.newPage({viewport:{width:1250,height:850}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.addInitScript(()=>{
    const access=new EventTarget(),keyboard=Object.assign(new EventTarget(),{id:'piano',name:'Test piano',state:'connected'});
    access.inputs=new Map([['controls',{id:'controls',name:'Test DAW'}],[keyboard.id,keyboard]]);
    Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>access});
    window.midiTest={access,keyboard,send(n,delta,velocity=90){
      const ev=new Event('midimessage');
      Object.defineProperties(ev,{timeStamp:{value:this.first+delta},data:{value:[144,n,velocity]}});
      keyboard.dispatchEvent(ev);
    }};
  });
  await p.goto(site);await p.getByText('Piano sight-reading',{exact:true}).click();
  const key=k=>p.locator('.sight [data-k="'+k+'"]'),tap=k=>key(k).click();
  await p.locator('.sr-bar svg').first().waitFor();
  const initial=await p.evaluate(()=>JSON.stringify(S88.song));
  const value=async(k,v)=>{await key(k).fill(String(v));await key(k).blur();};
  await value('bpm',1);await key('hands').selectOption('2');
  await tap('connect');await p.getByText('Listening to Test piano').waitFor();
  await p.getByLabel('Piano sound').uncheck();
  assert.equal(await p.locator('.sr-row').count(),2);
  const alignment=await p.evaluate(()=>{
    const r=document.querySelector('.score-note text').getBoundingClientRect();
    return Math.abs(r.x+r.width/2-document.querySelector('.sr-gate').getBoundingClientRect().left);
  });
  assert.ok(alignment<2,'notehead aligned at the downbeat '+alignment);
  await tap('first-key');
  await p.evaluate(()=>{
    midiTest.first=performance.now();
    midiTest.send(10,0);
  });
  assert.equal(await key('first-key').innerText(),'Cancel');
  await p.evaluate(()=>midiTest.send(+document.querySelector('.score-note').dataset.keys,30));
  assert.equal(await key('play').innerText(),'Pause');
  assert.match(await p.locator('.sr-strip').innerText(),/1 \/ .*0 extra/);
  await tap('restart');
  await p.waitForTimeout(100);
  await tap('play');
  assert.equal(await key('play').innerText(),'Resume');
  await tap('tempo');assert.equal(await key('bpm').inputValue(),'126');
  await value('bpm',120);await value('to',1);
  await p.evaluate(()=>{
    // Use the actual application clock for the simulated keyboard timestamps.
    midiTest.first=performance.now()+1500;
    document.querySelector('.sight [data-k=play]').click();
    const rows=[...document.querySelectorAll('.sr-row')];
    midiTest.notes=rows.map(el=>el.querySelector('.score-note').dataset.keys.split(',').map(Number));
  });
  await p.waitForTimeout(1540);
  await p.evaluate(()=>{
    const m=midiTest;
    m.send(m.notes[0][0],-45);
    m.send(m.notes[0][0],0,0);
    m.send(m.notes[1][0],25);
    m.send(10,0);
  });
  assert.equal(await p.locator('.score-note[data-state=hit]').count(),1);
  assert.equal(await p.locator('.sr-hit').count(),1);
  assert.match(await p.locator('.sr-strip').innerText(),/2 \/ .*1 extra/);
  await p.evaluate(()=>midiTest.notes[1].slice(1).forEach(n=>midiTest.send(n,55)));
  assert.equal(await p.locator('.score-note[data-state=hit]').count(),2);
  await p.locator('.sr-report:not(:empty)').waitFor();
  assert.match(await p.locator('.sr-report').innerText(),/4 matched/);
  await tap('play');await p.evaluate(()=>{midiTest.access.inputs.clear();midiTest.access.dispatchEvent(new Event('statechange'));});
  assert.equal(await key('play').innerText(),'Resume');
  for(const i of ['1','2','0']){
    await key('piece').selectOption(i);
    await p.waitForFunction(()=>!document.querySelector('.sight [data-k=play]').disabled);
    await tap('all');
    assert.ok(await p.locator('.sr-bar').count()>50);
  }
  assert.equal(await p.evaluate(()=>JSON.stringify(S88.song)),initial);
  await p.setViewportSize({width:390,height:844});
  assert.ok(await p.locator('.sight').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await tap('notation');
  await p.locator('.nt-guide').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Piano practice, MIDI timing, chords, disconnect, full scores, phone and song isolation OK');
}finally{await browser.close();}
