import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=new URL('?studio=acid',process.argv[2]||'http://localhost:8088/');
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const tap=id=>p.locator('#'+id).tap({timeout:10000});
  const shot=async name=>{
    await p.waitForTimeout(200);
    if(process.env.STUDIO_SHOTS) await p.screenshot({path:process.env.STUDIO_SHOTS+'/'+name+'.png'});
  };
  await p.goto(url.href);
  await tap('part2');await tap('fewerSteps');
  await tap('play');await tap('studios');
  await p.waitForSelector('#studio-tape:disabled');
  await shot('desk-busy');
  await tap('play');
  await p.waitForSelector('#studio-tape:enabled');
  await shot('desk');
  assert.deepEqual(await p.evaluate(()=>Array.from(S88K.lint.keys())),[]);
  await tap('studio-pulse');
  await p.waitForSelector('#pulse #studios');
  await tap('shorterPad');await tap('studios');await tap('studio-acid');
  await p.waitForSelector('#acid #part2');
  assert.deepEqual(await p.evaluate(()=>[S88C.ctx().t,S88C.ctx().pat.len]),[2,15]);
  for (const id of ['tape','osc','grains','loss']) {
    await tap('studios');await tap('studio-'+id);
    await p.waitForFunction(()=>window.S88V?.ready,null,{timeout:75000});
    await p.evaluate(()=>S88V.ready);
    await shot('desk-'+id);
    assert.deepEqual(await p.evaluate(()=>[S88.song.name,S88State.U.lo.card,S88C.ctx().t,S88.song.tracks[2].patterns[0].len]),
      ['ACID',id==='loss'?'looper':'studios',2,15]);
    if(id==='loss') assert(await p.evaluate(()=>!!S88State.U.looper.loss));
    else {
      const cards=await p.evaluate(()=>S88K.hits.filter(h=>h.cmd==='studio.put').map(h=>S88App.STUDIOS[h.args.card].id));
      assert.deepEqual([...new Set(cards)],[id]);
    }
    await p.goto(url.href);
    await p.waitForSelector('#acid #studios');
  }
  assert.deepEqual(errors,[]);
  console.log('Studio switch, protected playback, draft recall and four full editor destinations passed');
} finally { await browser.close(); }
