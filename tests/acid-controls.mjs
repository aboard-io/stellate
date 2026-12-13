// Exercise note entry through the real keyboard hits at the narrowest layout.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('?studio=acid',process.argv[2]||'http://localhost:8088/').href);
  const tap=async id=>{
    await p.locator('#'+id).tap({timeout:6000});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  };
  const pitch=()=>p.evaluate(()=>S88C.ctx().pat.notes[0]?.n);
  await p.waitForSelector('#acid #part1');
  assert((await p.locator('#acid header').boundingBox()).height<=46);
  assert.equal(await p.locator('#acid header button').count(),5);
  assert.match(await p.locator('#cut').getAttribute('title'),/303 A/);
  assert.equal(await p.locator('#mute2').getAttribute('title'),'Mute 303 B');
  await tap('mute2');
  assert.deepEqual(await p.evaluate(()=>[S88C.ctx().t,!!S88.song.tracks[2].mute]),[1,true]);
  await tap('mute2');await tap('solo');
  assert(await p.evaluate(()=>S88.song.tracks[1].solo));
  await tap('solo');
  // The narrow white shoulders share the black keys' vertical space.
  // Check the real browser targets, including the repeated C at the right.
  await p.locator('#k73').evaluate(el=>el.scrollIntoView({block:'start'}));
  const keys=await p.evaluate(()=>{
    const nodes=[...document.querySelectorAll('#acid button')].filter(el=>/^k[0-9]/.test(el.id));
    const boxes=nodes.map(el=>el.getBoundingClientRect());
    const misses=nodes.filter((el,i)=>{
      const {x,y,width,height}=boxes[i];
      return document.elementFromPoint(x+width/2,y+height/2)!==el;
    });
    return {count:nodes.length,misses:misses.map(el=>el.id),
      height:Math.max(...boxes.map(b=>b.bottom))-Math.min(...boxes.map(b=>b.top))};
  });
  assert.deepEqual(keys,{count:105,misses:[],height:150});
  for (const n of [24,36,48,60,72,84,25,37,49,61,73]) {
    await tap('k'+n);assert.equal(await pitch(),n);
  }
  await tap('step0');assert.equal(await pitch(),undefined);
  await tap('part2');await tap('k48');await tap('step0');
  await tap('part1');await tap('step0');assert.equal(await pitch(),73);
  await tap('part2');await tap('step0');assert.equal(await pitch(),48);
  await tap('step0');await p.reload();await tap('step0');assert.equal(await pitch(),48);
  const settings=()=>p.evaluate(()=>S88.song.tracks.slice(1,3).map(({patch:x})=>[x.menv.d,x.ops[0].env.d,x.fenv]));
  const original=await settings();
  const increment=async id=>{await p.locator('#'+id).focus();await p.keyboard.press('ArrowRight');};
  await increment('filterd');await increment('fenv');
  await tap('env-amp');await increment('ampd');
  assert.deepEqual(await settings(),[original[0],original[1].map(v=>v+1)]);
  await tap('undo');
  assert.equal((await settings())[1][1],original[1][1]);
  await tap('env-filter');await tap('filterd');
  assert.equal((await settings())[1][0],2500);
  await tap('record');await p.waitForFunction(()=>S88App.playStep(2)!=null);
  await tap('fenv');await tap('record');
  assert(await p.evaluate(()=>S88C.ctx().pat.lanes.some(l=>l.dst==='ENV'&&l.vals.some(v=>v>=0))));
  await tap('play');
  assert.deepEqual(await p.evaluate(()=>[...S88K.lint.keys()]),[]);
  assert.deepEqual(errors,[]);
  console.log('Acid octave bands, rests, track switches, envelope isolation and recording passed');
} finally {await browser.close()}
