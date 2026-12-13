// A single probe hit verifies the engine clock without listening to audio.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://localhost:8088/?studio=acid');
  const tap=async (...ids)=>{
    for(const id of ids) {
      await p.locator('#'+id).tap({timeout:6000});
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    }
  };
  const lengths=()=>p.evaluate(()=>S88.song.sections.map((_,i)=>
    S88.song.tracks[0].patterns[S88Edits.sceneOf(S88.song,i).pats[0]].padSteps?.[1]||0));
  const positions=()=>p.evaluate(async()=>(await S88.render(0,0,3)).map(n=>n.s));
  const bars=()=>p.evaluate(()=>S88.song.sections[0].bars);
  await tap('part0','pad1','drumLength','drumLength256');
  assert.deepEqual(await lengths(),[256]);
  assert.equal(await bars(),16);
  await tap('undo');
  assert.deepEqual(await lengths(),[0]);
  assert.equal(await bars(),8);
  assert.equal(await p.locator('#drumLength256').count(),0);
  await tap('drumLength');
  await tap('drumLength256','stepPage7','step255');
  assert(await p.locator('#longerPad').isDisabled());
  const lastHit=bars=>p.evaluate(async b=>(await S88.render(0,0,b)).map(n=>n.s),bars);
  assert.deepEqual(await lastHit(0),[255]);
  assert.deepEqual(await lastHit(16),[255]);
  assert.deepEqual(await lastHit(32),[255,511]);
  if (process.env.REVIEW) await p.screenshot({path:'build/review/long-drum.png'});
  await tap('shorterPad');
  assert.deepEqual(await lastHit(16),[]);
  await tap('undo','undo','undo');
  assert.deepEqual(await lengths(),[0]);
  await tap('shorterPad','step0');
  assert.deepEqual(await positions(),[0,15,30,45]);
  assert.deepEqual(await lengths(),[15]);
  await tap('step0','partSteps','play');
  await p.waitForFunction(()=>S88.status?.playPass?.[0]===1 && S88.playSteps[0]===0 &&
    document.querySelector('#step1').getAttribute('aria-label').includes('playing') &&
    document.querySelector('#cyclePad1').getAttribute('aria-label')==='808 / Snare, 15 steps, playing step 2' &&
    document.querySelector('#cyclePart0').getAttribute('aria-label').endsWith('playing step 1'),null,{timeout:8000});
  await tap('cyclePad1');
  assert.equal(await p.locator('#drumLength').getAttribute('aria-pressed'),'true');
  assert(await p.evaluate(()=>S88App.playing()));
  await tap('drumLength');
  await tap('play','step0','pad0');
  assert.equal(await p.locator('#step15').count(),1);
  await tap('pad1','partSteps');
  assert.match(await p.locator('#fitLoops').getAttribute('aria-label'),/every 15 bars/);
  await tap('partSteps','followKit');
  assert.deepEqual(await positions(),[0,16,32]);
  await tap('partSteps');
  assert.equal(await p.locator('#cyclePad1').count(),0);
  await tap('partSteps');
  await tap('undo','longerPad','longerPad','step0','step16');
  assert.deepEqual(await positions(),[16,33]);
  await tap('shorterPad');
  assert.deepEqual(await positions(),[]);
  await tap('undo');
  assert.deepEqual(await positions(),[16,33]);
  await tap('copy','pad1','drumLength','drumLength8');
  assert.deepEqual(await lengths(),[17,8]);
  await tap('drumLength','drumLength256','stepPage7','step255','save');
  await p.waitForFunction(()=>document.querySelector('#acid').getAttribute('aria-description').includes('in Files'));
  await tap('blank','open','file0','replace','confirm');
  await p.waitForFunction(()=>S88.song.sections.length===2);
  assert.deepEqual(await lengths(),[17,256]);
  assert.deepEqual(await p.evaluate(async()=> (await S88.render(0,S88Edits.sceneOf(S88.song,1).pats[0],16)).map(n=>n.s)),[16,255]);
  assert.deepEqual(await positions(),[16,33]);
  assert.deepEqual(errors,[]);
  console.log('Independent drum clock, kit link, long rows, hidden hits, undo, copy, and file recall passed');
} finally {await browser.close()}
