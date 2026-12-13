// A tall studio must fit on a small high-density screen, including after
// orientation changes. Exercise real document edits up to the pattern limit.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('?studio=acid',process.argv[2]||'http://localhost:8088/').href);
  await p.waitForSelector('#blank');
  const frames=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const tap=async id=>{await p.locator('#'+id).tap({timeout:4000});await frames();};
  const selected=()=>p.locator('#acid [id^="section"][aria-pressed="true"]').getAttribute('id');
  await tap('copy'); await tap('blank'); await tap('copy');
  assert.equal(await selected(),'section3');
  await tap('undo'); assert.equal(await selected(),'section2');
  await tap('redo'); assert.equal(await selected(),'section3');
  await tap('section1');
  const scene=await p.evaluate(()=>S88.song.sections[1].scene);
  await tap('remove'); assert.equal(await selected(),'section1');
  await tap('undo'); assert.equal(await selected(),'section1');
  assert.equal(await p.evaluate(()=>S88C.ctx().s.sections[1].scene),scene);
  await tap('redo'); await tap('section2'); await tap('part1');
  const count=await p.evaluate(async()=>{
    const limit=S88Edits.PATTERNS_MAX;
    for(let i=1;i<limit&&!document.querySelector('#blank').disabled;i++) {
      document.querySelector('#blank').click();
      await new Promise(done=>requestAnimationFrame(done));
    }
    return S88.song.sections.length;
  });
  assert(count>20);
  const visible=async id=>{
    await frames();
    const rect=await p.locator('#'+id).boundingBox();
    const head=await p.locator('#acid header').boundingBox();
    assert(rect.y>=head.height-1 && rect.y+rect.height<=p.viewportSize().height+1,id+' on screen');
  };
  const inHeader=async id=>{
    const control=p.locator('#acid header #'+id);
    const rect=await control.boundingBox();
    const head=await p.locator('#acid header').boundingBox();
    assert(rect && rect.y>=0 && rect.y+rect.height<=head.y+head.height+1,id+' in sticky header');
    assert(await control.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
    }),id+' unobstructed');
  };
  const checkSize=async()=>{
    await frames();
    const dims=await p.evaluate(()=>{
      const root=document.querySelector('#acid'),canvas=root.querySelector('section canvas');
      return [canvas.height,root.clientHeight*devicePixelRatio,root.scrollHeight];
    });
    assert(dims[0]<=dims[1]+6,JSON.stringify(dims));
    assert(dims[2]>dims[1]);
  };
  const end='section'+(count-1);
  await visible(end);await checkSize();
  await p.reload();await p.waitForSelector('#blank');
  await visible(end);
  await p.locator('#cut').tap();
  await visible('cut');
  const box=await p.locator('#cut').boundingBox();
  await p.mouse.move(box.x+30,box.y+10);await p.mouse.down();
  await p.mouse.move(box.x+30,box.y+38);await p.mouse.up();await frames();
  assert.equal(await p.evaluate(()=>S88C.ctx().tr.patch.cut),64);
  assert(await p.locator('#acid header #song').evaluate(el=>el.getBoundingClientRect().top>=0 && el.getBoundingClientRect().bottom<=innerHeight));
  await tap('song');
  await visible(end);await visible('blank');await visible('copy');await inHeader('song');
  assert.equal(await selected(),end);
  assert.equal(await p.locator('#cut').count(),0);
  await p.locator('#open').tap();
  await frames();
  assert.equal(await p.evaluate(()=>document.querySelector('#acid').scrollTop),0);
  await p.locator('#open').tap();await visible(end);
  await p.setViewportSize({width:390,height:844});
  await checkSize();
  await p.locator('#section0').tap();await visible('section0');
  await p.locator('#part1').tap();
  await p.locator('#copyPart').tap();
  await p.locator('#from'+(count-1)).scrollIntoViewIfNeeded();
  await checkSize();
  assert.deepEqual(errors,[]);
  console.log('Studio scroll and hit alignment passed with '+count+' sections at 3x density');
} finally {await browser.close();}
