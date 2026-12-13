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
  await swipe(54,19,52,false);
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
  assert.deepEqual(errors,[]);
  console.log('Background swipes scroll. Line and handle drags edit without scrolling.');
} finally {await browser.close()}
