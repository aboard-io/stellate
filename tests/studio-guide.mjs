// Use the regular drum commands and let the worklet report both sections.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
  for (const slug of ['acid','pulse']) {
    const p=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    p.setDefaultTimeout(7000);
    const tap=async (...ids)=>{for(const id of ids){
      await p.locator('#'+id).tap();
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    }};
    const snap=async name=>{
      assert.deepEqual(await p.evaluate(()=>[...S88K.lint.keys()]),[]);
      if (process.env.STUDIO_SHOTS) await p.screenshot({path:process.env.STUDIO_SHOTS+'/'+slug+'-'+name+'.png'});
    };
    const info=()=>p.locator('#'+slug).getAttribute('aria-description');
    const state=()=>p.evaluate(()=>JSON.stringify(S88.song));
    const hits=()=>p.evaluate(()=>S88.song.sections.map((_,i)=>S88.song.tracks[0].patterns[S88Edits.sceneOf(S88.song,i).pats[0]].notes.length));
    await p.goto(new URL('?studio='+slug,process.argv[2]||'http://localhost:8088/').href);
    if (slug==='pulse') await tap('loop');
    await tap('song');
    const before=await state();
    await snap('learn');
    await tap('lesson');
    await snap('hit');
    assert.match(await info(),/1 of 4.*one part/);
    await tap('lessonNext');
    assert.equal(await state(),before);
    await tap('lesson','pad1','step0','step0');
    assert.match(await info(),/last hit is gone/);
    await tap('step0','lessonNext');
    await snap('copy');
    const linked=()=>p.evaluate(()=>S88.song.sections[0].scene===S88.song.sections[1].scene);
    if (slug==='pulse') {
      await tap('repeatSection');
      assert(await linked());
      assert.match(await info(),/Repeat links/);
      await snap('linked');
      await tap('unlinkPatterns');
    } else await tap('copy');
    assert.equal(await linked(),false);
    assert.deepEqual(await hits(),[1,1]);
    await tap('lessonNext','step0');
    assert.match(await info(),/rest on step 1/);
    await tap('step0','step1','step1');
    assert.match(await info(),/match again/);
    await snap('retry');
    await tap('step10');
    assert.deepEqual(await hits(),[1,2]);
    assert.match(await info(),/added Snare on step 11/);
    await tap('lessonNext');
    assert.match(await info(),/Snare on step 11/);
    assert.match(await p.locator('#hear0').getAttribute('aria-description'),/Snare .*Step 11 .*Rest/);
    assert.match(await p.locator('#hear1').getAttribute('aria-description'),/Snare .*Step 11 .*Hit/);
    await snap('listen');
    const history=()=>p.evaluate(()=>S88Doc.history.length);
    const count=await history();
    // The roll is still editing the copy. Its clock must not hide the
    // original's playhead when the original reaches the changed step.
    await p.evaluate(()=>{
      const fill=S88G.fill;
      window.markers=[];
      S88G.fill=(x,y,w,h,c)=>{
        if (w===29 && h===4 && c==='amber') window.markers.push([x,y]);
        fill(x,y,w,h,c);
      };
    });
    await tap('hear0');
    await p.waitForFunction(()=>document.querySelector('#hear0').getAttribute('aria-pressed')==='true');
    await p.waitForSelector('#hear0[aria-label*="Played"]');
    await p.waitForFunction(()=>window.markers.some(([x])=>x===87));
    await tap('hear1');
    await snap('queued');
    await p.waitForSelector('#hear1[aria-label*="Listening"]');
    assert.match(await p.locator('#lessonNext').getAttribute('aria-label'),/Skip/);
    await p.waitForSelector('#lessonNext[aria-label="Finish"]');
    await p.waitForFunction(()=>new Set(window.markers.filter(([x])=>x===87).map(([,y])=>y)).size===2);
    await snap('finish');
    assert.equal(await history(),count);
    await tap('lessonNext');
    assert(await p.evaluate(()=>S88App.playing()));
    assert.equal(await p.evaluate(()=>S88App.chart().state),slug==='pulse'?'LOOPING SCENE':'PLAYING');
    await tap('play','undo');
    assert.deepEqual(await hits(),[1,1]);
    await tap('undo','undo','undo','undo'); // Each test edit on steps 1 and 2
    if (slug==='pulse') { await tap('undo'); assert(await linked()); }
    await tap('undo');assert.deepEqual(await hits(),[1]);
    if (slug==='pulse') {
      await tap('blank','part0','partSteps','lengthSteps256','song','sectionBars','sectionBars1','lesson');
      const bottom=async()=>Math.round((await p.locator('#lessonNext').boundingBox()).y);
      const y=await bottom();
      assert(y>=515 && y<=526,'Keep guidance at the bottom of the phone');
      await tap('step255');
      assert.equal(await bottom(),y);
      await p.locator('#pulse').evaluate(el=>el.scrollTop=el.scrollHeight);
      await p.waitForFunction(()=>document.querySelector('#pulse section canvas').getBoundingClientRect().top===0);
      const last=await p.locator('#step255').boundingBox();
      assert(last.y+last.height<=(await p.locator('#pulse footer').boundingBox()).y);
      assert.match(await info(),/ends at step 16/);
      assert.match(await p.locator('#lessonNext').getAttribute('aria-label'),/Skip/);
      await snap('late');
      await tap('step15');
      assert.equal(await bottom(),y);
      await tap('lessonNext');
      assert.match(await info(),/section 2.*section 3/);
      await tap('copy','lessonNext','step255');
      assert.match(await info(),/after step 16/);
      await tap('step0');
      assert.match(await info(),/added .* on step 1\./);
      await p.setViewportSize({width:480,height:300});
      await p.waitForSelector('footer[hidden]',{state:'attached'});
      await tap('lessonNext');
      assert.match(await info(),/4 of 4/);
    }
    assert.deepEqual(errors,[]);
    await p.close();
    console.log(slug+' guide, retry, live comparison, return and Undo passed');
  }
} finally {await browser.close();}
