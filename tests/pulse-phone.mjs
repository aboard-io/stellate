// A drum-only SPL studio uses the same surface, song commands and disk as Acid.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=new URL('?studio=pulse',process.argv[2]||'http://localhost:8088/');
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>requests.push(new URL(r.url()).pathname));
  const tap=async id=>{
    await p.locator('#pulse #'+id).tap({timeout:5000});
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  };
  const hits=()=>p.evaluate(()=>S88C.ctx().pat.notes.map(({s,n,a,v})=>[s,n,a,v]));
  const ready=()=>p.waitForSelector('#pulse #swing');
  await p.goto(url.href);
  await ready();
  assert.deepEqual(requests.filter(f=>/\.wav$|patches\.json|\/video\/|river\.json|dmaos-/.test(f)),[]);
  assert.equal(await p.locator('#harmony,#part1,#part2,#cut').count(),0);
  assert.deepEqual(await hits(),[]);
  await p.evaluate(()=>{
    const play=S88.liveNoteOn;
    window.taps=[];
    S88.liveNoteOn=(...args)=>{window.taps.push(args);return play(...args);};
  });
  await tap('pad1');
  assert.deepEqual(await p.evaluate(()=>window.taps),[[0,37,110]]);
  assert.deepEqual(await hits(),[]);
  await tap('step0');await tap('tool-accent');await tap('step0');
  assert.deepEqual(await hits(),[[0,1,1,100]]);
  assert(await p.locator('#step1').isDisabled());
  await tap('tool-velocity');await tap('step0');await tap('velocity');
  const velocity=(await hits())[0][3];
  assert(velocity>=62&&velocity<=65);
  await tap('undo');assert.deepEqual(await hits(),[[0,1,1,100]]);
  await tap('redo');
  await tap('swing');
  const swing=await p.evaluate(()=>S88.song.swing);
  assert(swing>50);
  await tap('song');await tap('copy');await tap('part0');await tap('tool-hit');await tap('step0');
  assert.deepEqual(await hits(),[]);
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks.slice(0,3).map(t=>t.patterns.length)),[2,1,1]);
  await tap('save');
  await p.waitForFunction(()=>document.querySelector('#pulse').getAttribute('aria-description')==='PULSE in Files');
  await tap('fresh');await tap('confirm');await tap('open');await tap('file0');await tap('replace');await tap('confirm');
  await p.waitForFunction(()=>S88.song.sections.length===2);
  assert.deepEqual(await hits(),[[0,1,1,velocity]]);
  await p.reload();await ready();
  assert.deepEqual(await hits(),[[0,1,1,velocity]]);
  assert.equal(await p.evaluate(()=>S88.song.swing),swing);
  assert.equal(await p.evaluate(()=>localStorage.getItem('stellate.acid.draft')),null);
  assert.deepEqual(await p.evaluate(()=>S88Schema.validate(S88.song)),[]);
  assert.deepEqual(errors,[]);
  console.log('Pulse pad audition, hit editing, swing, private patterns, file recall and draft isolation passed');
} finally {await browser.close();}
