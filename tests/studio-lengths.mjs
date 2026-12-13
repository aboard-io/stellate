// Exercise real worklet counters with silent patterns in three different meters.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch();
try {
  const p=await b.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://localhost:8088/?studio=acid',{waitUntil:'domcontentloaded'});
  const tap=async (...ids)=>{
    for(const id of ids) {
      await p.locator('#'+id).tap({timeout:10000});
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    }
  };
  const wait=fn=>p.waitForFunction(fn,null,{timeout:8500});
  const lengths=()=>p.evaluate(()=>S88.song.sections.map((_,i)=>[1,2,0].map(t=>
    S88.song.tracks[t].patterns[S88Edits.sceneOf(S88.song,i).pats[t]].len)));
  await tap('partSteps','lengthSteps15','part2','partSteps','lengthSteps12');
  assert.deepEqual(await lengths(),[[15,12,16]]);
  assert.equal(await p.locator('#step12').count(),0);
  await tap('partSteps');
  assert.match(await p.locator('#fitLoops').getAttribute('aria-label'),/every 15 bars.*section 1 to 15 bars/);
  await tap('fitLoops');
  assert.equal(await p.evaluate(()=>S88.song.sections[0].bars),15);
  assert.equal(await p.locator('#fitLoops').count(),0);
  assert.deepEqual(await lengths(),[[15,12,16]]);
  await tap('undo','partSteps');
  assert.equal(await p.evaluate(()=>S88.song.sections[0].bars),8);
  await tap('song','sectionBars','sectionBars4');
  const summary=id=>p.locator('#cyclePart'+id).getAttribute('aria-label');
  assert.match(await summary(1),/15 steps, 4 loops \+ 4 steps/);
  assert.match(await summary(2),/12 steps, 5 loops \+ 4 steps/);
  assert.match(await summary(0),/16 steps, 4 loops$/);
  await tap('fitLoops');
  assert.match(await summary(1),/16 loops$/);
  await tap('undo','undo','cyclePart2');
  assert.equal(await p.evaluate(()=>S88.song.sections[0].bars),8);
  assert.equal(await p.locator('#partSteps').getAttribute('aria-pressed'),'true');
  await tap('partSteps','play');
  await wait(()=>S88.playSteps[0]===1 && S88.playSteps[1]===2 && S88.playSteps[2]===5);
  await tap('moreSteps');
  assert.deepEqual(await lengths(),[[15,13,16]]);
  assert(await p.evaluate(()=>S88App.playing()));
  await tap('play','undo');
  assert.deepEqual(await lengths(),[[15,12,16]]);
  await tap('copy','part0','partSteps','lengthSteps64');
  assert(await p.locator('#moreSteps').isDisabled());
  await tap('step63','fewerSteps');
  assert.equal(await p.locator('#step63').count(),0);
  await tap('moreSteps');
  assert.equal(await p.locator('#step63').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await lengths(),[[15,12,16],[15,12,64]]);
  await tap('part1','record');
  await wait(()=>S88App.playStep(1)>=6);
  await tap('cut','record','play');
  const lane=()=>p.evaluate(()=>S88C.ctx().pat.lanes[0]?.vals);
  const take=await lane();
  assert.equal(take.length,15);
  assert(take.slice(4).some(x=>x>=0));
  await tap('partSteps','lengthSteps4','cancel');
  assert.deepEqual(await lane(),take);
  await tap('lengthSteps4','confirm');
  assert.equal((await lane()).length,4);
  await tap('undo');
  assert.deepEqual(await lane(),take);
  await tap('cutSteps','cutSteps4');
  assert.equal((await lane()).length,4);
  await tap('cutSteps16');
  assert.deepEqual((await lane()).slice(0,15),take);
  await tap('cutStepsLess','cutStepsLess');
  assert.equal((await lane()).length,14);
  await tap('cutSteps','partSteps','play');
  await wait(()=>S88.status.playPass[1]===1 && S88.playSteps[1]===0 &&
    document.querySelector('#cut').getAttribute('aria-valuetext').includes('step 2,') &&
    document.querySelector('#cycle1-cut').getAttribute('aria-label').endsWith('playing step 2'));
  await tap('cyclePart2');
  assert.equal(await p.evaluate(()=>S88C.ctx().t),2);
  await tap('cycle1-cut');
  assert.equal(await p.locator('#cutSteps').getAttribute('aria-pressed'),'true');
  assert(await p.evaluate(()=>S88App.playing()));
  await tap('play','save');
  await wait(()=>document.querySelector('#acid').getAttribute('aria-description').includes('in Files'));
  await tap('blank');
  assert.deepEqual(await lengths(),[[15,12,16],[15,12,64],[16,16,16]]);
  await tap('open','file0','replace','confirm');
  await wait(()=>S88.song.sections.length===2);
  assert.deepEqual(await lengths(),[[15,12,16],[15,12,64]]);
  await tap('jump1');
  await wait(()=>S88C.ctx().pat?.lanes?.[0]?.steps===14);
  assert.deepEqual(await lane(),take.slice(0,14));
  await tap('cutSteps','cutStepsFollow');
  assert.equal((await lane()).length,15);
  assert.deepEqual(errors,[]);
  console.log('Independent cycles, section copy, hidden hits, take trimming, undo and saved lengths passed');
} finally {await b.close()}
