// Use an empty song to test the Acid filter lesson against a live transport.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:1120,height:760}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://localhost:8088/');
  await p.waitForFunction(()=>window.S88V?.ready,null,{timeout:75000});
  await p.evaluate(async()=>{
    await S88V.ready; S88BootScreen.input();
    await S88C.exec('song.init',{}, {confirmed:true});
    S88C.exec('track.select',{t:1});
    S88C.exec('patch.value',{key:'cut',value:40});
    S88C.exec('cube.view',{id:'v.cube',v:'wire'}); // (the filter's cube as it opens: its point, CUT along it)
    const acid=S88App.help.tuts.find(t=>t.key==='acid');
    S88App.help.preview({...acid,page:'sound',steps:acid.steps.filter(s=>s.sweep)});
    S88C.exec('transport.play');
  });
  await p.waitForFunction(()=>S88App.playing() && S88K.byId('v.cube.wire.pt'),null,{timeout:8000});
  // where the point is now, on the page (it moves: each drag sets out from it), and a bar's length
  const point=()=>p.evaluate(()=>{
    const h=S88K.byId('v.cube.wire.pt'), box=document.querySelector('#scr').getBoundingClientRect();
    return {x:box.left+(h.x+h.w/2)*box.width/1024,y:box.top+(h.y+h.h/2)*box.height/640,w:160*box.width/1024};
  });
  let {x,y,w}=await point();
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.mouse.move(x+w*.31,y,{steps:12});
  await p.mouse.up();
  const goal=()=>p.evaluate(()=>S88App.help.sweepGoal());
  if (process.env.REVIEW) await p.screenshot({path:'build/review/cut.png'});
  assert.equal((await goal()).direction,1,JSON.stringify(await goal()));
  assert.equal(await p.evaluate(()=>S88App.help.stepReady()),false);
  assert.equal(await p.evaluate(()=>S88State.U.help.mistake),'','RES moved with CUT by the point: no mistake');
  ({x,y,w}=await point());
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.mouse.move(x-w*.3,y,{steps:10});
  await p.mouse.up();
  assert(await p.evaluate(()=>S88App.help.stepReady()));
  assert.deepEqual(errors,[]);
  console.log('Acid filter drag and return passed on the browser transport.');
} finally {await browser.close();}
