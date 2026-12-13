// Run against a local ui/ server with node tests/acid-phone.mjs [URL].
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

// The studio wires components to commands. Drawing and hit geometry stay in the toolkit.
assert.doesNotMatch(readFileSync(new URL('../ui/studios/loop.js',import.meta.url),'utf8'),
  /createElement|innerHTML|\.style\b|\.getContext\(|\bG\.|\b(?:confirm|alert|prompt)\(|\.onpointer/);
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[],requests=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  p.on('request',r=>requests.push(new URL(r.url()).pathname));
  const tap=async id=>{
    await p.locator('#acid #'+id).tap({timeout:5000});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  };
  const ready=()=>p.waitForSelector('#acid #play',{timeout:75000});
  const wait=fn=>p.waitForFunction(fn,null,{timeout:6500});
  const notes=()=>p.evaluate(()=>S88C.ctx().pat.notes);
  const lanes=()=>p.evaluate(()=>S88C.ctx().pat.lanes);
  const parts=()=>p.evaluate(()=>S88.song.sections.map((part,i)=>{
    const scene=S88Edits.sceneOf(S88.song,i);
    return [part.bars,...S88.song.tracks.slice(0,3).map((tr,t)=>tr.patterns[scene.pats[t]].notes.length)];
  }));
  const arrow=async id=>{await p.locator('#'+id).focus();await p.keyboard.press('ArrowRight');};
  await p.goto(process.argv[2]||'http://localhost:8088/');
  await ready();
  assert.deepEqual(requests.filter(f=>/\.wav$|\/video\/|river\.json|dmaos-|vse88/.test(f)),[]);
  assert.deepEqual(await notes(),[]);
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks.slice(1,3).map(t=>[t.patch.name,t.follow])),[['ACID BOX','OFF'],['ACID BOX','OFF']]);
  // Isolated key input and the live status reported by the worklet.
  await tap('k37');
  assert.equal((await notes())[0].n,37);
  for(const id of ['slide','accent','tie']) await tap(id);
  const [n]=await notes();
  assert.deepEqual([n.g,n.a,n.l],[1,1,2]);
  await arrow('tempo');await arrow('cut');await arrow('drive');await arrow('send0');await arrow('send2');
  assert.deepEqual(await p.evaluate(()=>[S88.song.bpm,S88C.ctx().tr.patch.cut,S88C.ctx().tr.sends]),[121,47,[1,0,1]]);
  await tap('part2');
  assert.deepEqual(await notes(),[]);
  await tap('record');
  await wait(()=>S88App.playStep(2)!=null);
  await tap('cut');await tap('res');await tap('record');
  assert.deepEqual((await lanes()).map(l=>[l.dst,l.vals.some(v=>v>=0)]),[['CUTOFF',true],['RESONANCE',true]]);
  await tap('undo');assert.deepEqual(await lanes(),[]);
  await tap('redo');assert.equal((await lanes()).length,2);
  await tap('erase');assert.deepEqual(await lanes(),[]);
  await tap('undo');
  await tap('part1');
  await wait(()=>document.querySelector('#k37')?.getAttribute('aria-pressed')==='true');
  assert.deepEqual(await lanes(),[]);
  await tap('part0');
  assert.equal(await p.locator('[id^=pad]').count(),8);
  await tap('pad1');await tap('step0');
  assert.equal((await notes())[0].n,1);
  await tap('undo');assert.deepEqual(await notes(),[]);await tap('redo');
  await tap('play');
  await p.reload();await ready();
  assert.equal(await p.locator('#pad1').getAttribute('aria-pressed'),'true');
  await tap('part1');assert.deepEqual(await notes(),[n]);
  for(const id of ['mangles','addMangle','add-THIN','bypass0']) await tap(id);
  assert.equal(await p.evaluate(()=>S88C.ctx().pat.mangles[0].on),0);
  await tap('remove0');await tap('mangles');
  for(const id of ['harmony','addChord','addChord0','quality','quality1','follow1','follow13']) await tap(id);
  assert.deepEqual(await p.evaluate(()=>[S88.song.progs[0].chords[0].q,S88.song.tracks[1].follow]),['MIN','CHORD TONES']);
  await tap('harmony');
  assert(await p.locator('#blank').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  await tap('blank');
  assert.deepEqual(await parts(),[[8,1,1,0],[8,0,0,0]]);
  assert.equal(await p.locator('#section1').getAttribute('aria-pressed'),'true');
  await tap('part2');assert.deepEqual(await lanes(),[]);
  await tap('undo');assert.deepEqual(await parts(),[[8,1,1,0]]);
  await tap('part1');
  await tap('copy');await tap('shorter');await tap('step0');
  assert.deepEqual(await parts(),[[8,1,1,0],[7,1,0,0]]);
  await tap('earlier');await tap('remove');
  assert.deepEqual(await parts(),[[8,1,1,0]]);
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks.slice(0,3).map(t=>t.patterns.length)),[1,1,1]);
  await tap('undo');await tap('section0');await tap('transition');await tap('tx1');await tap('length0');
  assert(await p.evaluate(()=>S88.song.sections[0].transition?.mode===S88.REMIX_MODES[0]));
  await tap('transition');
  for(const name of ['ACID','ACID 2']) {
    await tap('save');
    await p.waitForFunction(name=>document.querySelector('#acid').getAttribute('aria-description')===name+' in Files',name,{timeout:5000});
  }
  await p.setViewportSize({width:320,height:568});
  assert(await p.evaluate(()=>{const r=document.querySelector('#acid');return r.scrollWidth<=r.clientWidth;}));
  await tap('fresh');await tap('confirm');await wait(()=>S88.song.sections.length===1);
  await tap('open');await tap('file0');await tap('import1');
  assert.deepEqual(await parts(),[[8,0,0,0],[8,1,1,0]]);
  await tap('open');await tap('file0');await tap('replace');await tap('confirm');
  await wait(()=>S88.song.sections[0].transition);
  assert.deepEqual(await parts(),[[7,1,0,0],[8,1,1,0]]);
  await tap('play');await wait(()=>S88App.playing());
  await p.evaluate(()=>{
    window.interruptions=0;
    const stop=S88.stop;
    S88.stop=function(...args){interruptions++;return stop.apply(this,args);};
  });
  await tap('section1');await tap('part0');await tap('part2');
  await wait(()=>S88App.sectionOfScene(S88App.playingScene())===1);
  await tap('loop');await tap('loop');
  await wait(()=>S88.transport.mode==='SONG');
  await p.evaluate(()=>S88C.exec('section.bars',{k:1,bars:1}));
  await wait(()=>S88App.sectionOfScene(S88App.playingScene())===0);
  assert.equal(await p.evaluate(()=>S88C.ctx().p===S88Edits.sceneOf(S88.song,1).pats[2]),true);
  assert.equal(await p.evaluate(()=>interruptions),0);
  assert.deepEqual(await p.evaluate(()=>S88Schema.validate(S88.song)),[]);
  await tap('play');
  await p.locator('#full').tap();await p.waitForFunction(()=>window.S88V?.ready,null,{timeout:75000});
  await p.evaluate(()=>S88V.ready);
  assert.deepEqual(await p.evaluate(()=>[S88.song.name,S88C.ctx().t,S88.song.sections.length]),['ACID',2,2]);
  assert.deepEqual(errors,[]);
  console.log('Acid phone, keyboard lights, automation, sections, saves, playback and handoff passed');
} finally {await browser.close();}
