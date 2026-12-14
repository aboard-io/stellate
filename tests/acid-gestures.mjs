// Use touch events so the browser decides which gesture belongs to scrolling.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('?studio=acid',process.argv[2]||'http://localhost:8088/').href);
  const finger=await p.context().newCDPSession(p);
  const graph=p.locator('#res');
  await graph.waitFor();
  for(const id of ['cut','res','drive','fenv']) {
    const el=p.locator('#'+id);
    assert.equal(await el.getAttribute('aria-valuemax'),'127');
    assert.equal(await el.getAttribute('aria-valuemin'),id==='fenv'?'-127':'0');
  }
  const frame=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const top=()=>p.locator('#acid').evaluate(el=>el.scrollTop);
  const state=()=>p.evaluate(()=>[S88C.ctx().tr.patch.res,S88C.ctx().pat.lanes,S88Doc.history.length]);
  const center=async()=>{
    await graph.evaluate(el=>el.scrollIntoView({block:'center'}));await frame();
    return graph.boundingBox();
  };
  const swipe=async(x,start,end,scroll)=>{
    const box=await center(), before=await top();
    for(let i=0;i<=6;i++){
      await finger.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
        touchPoints:[{x:box.x+x,y:box.y+start+(end-start)*i/6}]});
      await frame();
    }
    await p.waitForTimeout(100);
    await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await frame();
    const after=await top();
    if(scroll) assert(after>before+30,'Swipe on background should scroll the page');
    else assert.equal(after,before,'Dragging a control should keep the page still');
  };
  for (const shaped of [false,true]) {
    if (shaped) {
      const box=await center();
      for (let i=0;i<2;i++) await p.touchscreen.tap(box.x+44,box.y+45);
      await frame();
    }
    const before=await state();
    await swipe(150,69,-30,true);
    assert.deepEqual(await state(),before,'Scrolling must not write to the song or history');
    if (!shaped) {
      const y=69-62*before[0]/127;
      await swipe(44,y,12,false);
      assert((await state())[0]>before[0]);
    } else {
      await swipe(44,45,19,false);
      const after=await state();
      assert.equal(after[0],before[0]);
      assert.deepEqual(after[1][0].handles,[2]);
      assert(after[1][0].vals[2]>before[1][0].vals[2]);
    }
  }
  const tap=async id=>{await p.locator('#'+id).tap();await frame();};
  await tap('resSteps');await tap('resSteps64');await tap('resSteps');
  const read=async()=> (await state())[1][0];
  assert.deepEqual((await read()).handles,[8]);
  // Begin well off-centre. A vertical drag must stay on step nine.
  await swipe(61,19,52,false);
  assert.deepEqual((await read()).handles,[8]);
  const press=async key=>{await graph.press(key);await frame();};
  await center();
  await press('ArrowLeft');await press('Enter');
  assert.deepEqual((await read()).handles,[8,63]);
  const prior=(await read()).vals[63];
  await press('Shift+ArrowUp');
  assert.equal((await read()).vals[63],prior+8);
  assert.equal(await graph.getAttribute('aria-valuetext'),'Step 64 / '+(prior+8)+', handle');
  assert.equal(Number(await graph.getAttribute('aria-valuenow')),prior+8);
  await press('Delete');assert.deepEqual((await read()).handles,[8]);
  await tap('resStepsReset');await press('Enter');
  assert.deepEqual((await read()).handles,[0]);
  // Start a fresh linked pair. A private value and its split are one edit.
  await tap('resStepsReset');await tap('repeatSection');
  const scope=()=>p.locator('#resScope').getAttribute('aria-label');
  const scenes=()=>p.evaluate(()=>S88.song.sections.map(q=>q.scene));
  const pair=await scenes(), shared=(await state())[0];
  assert.equal(pair[0],pair[1]);
  assert.match(await scope(),/Part default/);
  await tap('resScope');await tap('resScopeUnlink');
  assert.match(await scope(),/Section 2/);
  assert.notEqual((await scenes())[1],pair[0]);
  assert.deepEqual((await read()).handles,[0]);
  assert.equal((await read()).vals[0],shared);
  await swipe(170,69-62*shared/127,60,false);
  assert.equal((await state())[0],shared);
  assert((await read()).vals.every(v=>v<shared));
  await tap('undo');assert.equal((await read()).vals[0],shared);
  await tap('undo');assert.deepEqual(await scenes(),pair);
  assert.equal(await read(),undefined);
  await tap('resScope');await tap('resScopeSet');
  assert.match(await scope(),/Sections 1, 2/);
  assert.match(await p.locator('#erase').getAttribute('title'),/Sections 1, 2/);
  await tap('resScope');await tap('resScopeUnlink');
  assert.equal((await state())[1].length,1);
  await tap('resStepsReset');assert.equal(await read(),undefined);
  await tap('jump0');assert.equal((await read()).vals[0],shared);
  await tap('resStepsReset');
  // A finger can start downwards, cross a neighbouring row, then turn
  // sideways. The original parameter owns that gesture until release.
  await p.evaluate(()=>{
    const draw=S88K.elide;
    window.dragLabels=[];
    S88K.elide=(id,x,y,w,text,...args)=>{
      if (id==='drag.value') window.dragLabels.push([text,y]);
      return draw(id,x,y,w,text,...args);
    };
  });
  const diagonal=async id=>{
    const bar=p.locator('#'+id);
    await bar.evaluate(el=>el.scrollIntoView({block:'center'}));await frame();
    const box=await bar.boundingBox(),before=await top(), old=await bar.getAttribute('aria-valuenow');
    const touch=async(type,x,y)=>{
      await finger.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[
        {x:box.x+x*box.width,y:box.y+box.height/2+y}
      ]});
      await frame();
    };
    await p.evaluate(()=>window.dragLabels=[]);
    await touch('touchStart',.25,0);
    await touch('touchMove',.26,27);
    await touch('touchMove',.5,50);
    await touch('touchMove',.90,52);
    const labels=await p.evaluate(()=>window.dragLabels);
    assert(labels.length>1);
    assert.equal(new Set(labels.map(l=>l[1])).size,1,'Keep digits steady across adjacent rows');
    const expected=await bar.getAttribute('aria-valuetext') || await bar.getAttribute('aria-valuenow');
    assert.equal(labels.at(-1)[0],expected);
    assert.deepEqual(await p.evaluate(()=>[...S88K.lint.keys()]),[]);
    if (process.env.REVIEW) await p.screenshot({path:'build/review/drag-'+id+'.png'});
    await touch('touchEnd');
    assert.equal(await top(),before,id+' drag scrolled the page');
    assert.notEqual(await bar.getAttribute('aria-valuenow'),old,id+' did not change');
    assert.equal(await p.evaluate(()=>!!S88K.drag),false);
  };
  await diagonal('filtera');
  await diagonal('level');
  // The envelope diagram is a generous scroll target among dense faders.
  const envelope=await p.locator('#filtera').boundingBox();
  const initial=await top(), song=await p.evaluate(()=>JSON.stringify(S88.song));
  for(let i=0;i<=6;i++){
    await finger.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
      touchPoints:[{x:160,y:envelope.y-24+i*14}]});
    await frame();
  }
  await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await frame();
  assert(await top()<initial-30,'Swipe the envelope to scroll back up');
  assert.equal(await p.evaluate(()=>JSON.stringify(S88.song)),song);
  assert.deepEqual(errors,[]);
  console.log('Background swipes scroll. Line and handle drags edit without scrolling.');
} finally {await browser.close()}
