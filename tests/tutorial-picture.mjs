// Check the Paint lesson with real canvas gestures and history.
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
    S88C.exec('go.vid'); await S88App.vid.load();
    S88C.exec('paint.new');
    const picture=S88App.help.tuts.find(t=>t.key==='mirror');
    S88App.help.preview({...picture,page:'vid',steps:picture.steps.filter(s=>s.mark)});
  });
  await p.evaluate(()=>S88C.exec('vid.view',{value:8}));
  await p.waitForFunction(()=>S88K.byId('paint.canvas'),null,{timeout:8000});
  const {x,y,w,h}=await p.evaluate(()=>{
    const r=S88K.byId('paint.canvas'), box=document.querySelector('#scr').getBoundingClientRect();
    return {x:box.left+r.x*box.width/1024,y:box.top+r.y*box.height/640,
      w:r.w*box.width/1024,h:r.h*box.height/640};
  });
  const stroke=async start=>{
    await p.mouse.move(x+w*start,y+h*.25);
    await p.mouse.down();
    await p.mouse.move(x+w*(start+.15),y+h*.75,{steps:12});
    await p.mouse.up();
  };
  const ready=()=>p.evaluate(()=>S88App.help.stepReady());
  await stroke(.6);
  if (process.env.REVIEW) await p.screenshot({path:'build/review/picture.png'});
  assert.equal(await ready(),false);
  assert.equal(await p.evaluate(()=>S88App.help.markGoal().hint),'Clear the right half.');
  await p.evaluate(()=>S88C.exec('edit.undo'));
  await stroke(.15);
  assert(await ready());
  await p.evaluate(()=>S88C.exec('edit.undo'));
  assert.equal(await ready(),false);
  await p.evaluate(()=>S88C.exec('edit.redo'));
  assert(await ready());
  await p.evaluate(()=>{
    const picture=S88App.help.tuts.find(t=>t.key==='mirror');
    S88App.help.preview({...picture,page:'vid',steps:picture.steps.slice(-2)});
    S88C.exec('vid.view',{value:11});
    S88C.exec('vid.solo',{ch:0});
    for (const bar of [0,2]) S88C.exec('vid.place',{bar,ch:0,slot:S88App.paint.ui().slot});
    S88C.exec('vid.mangle',{k:1,value:1+S88App.clipTools.findIndex(t=>t.name==='11-mirror')});
    S88C.exec('vid.join',{k:1,value:1});
    S88C.exec('vid.scrub',{step:40});
  });
  await p.waitForFunction(()=>S88K.byId('vid.tl.trim0.0.out'),null,{timeout:8000});
  const grip=await p.evaluate(()=>{
    const r=S88K.byId('vid.tl.trim0.0.out'), box=document.querySelector('#scr').getBoundingClientRect();
    return {x:box.left+(r.x+r.w/2)*box.width/1024,y:box.top+(r.y+r.h/2)*box.height/640,
      unit:r.trimEdge.unit*box.width/1024};
  });
  if (process.env.REVIEW) await p.screenshot({path:'build/review/trim.png'});
  assert.equal(await ready(),false);
  await p.mouse.move(grip.x,grip.y);
  await p.mouse.down();
  await p.mouse.move(grip.x-grip.unit,grip.y,{steps:12});
  await p.mouse.up();
  assert(await ready(),JSON.stringify(await p.evaluate(()=>S88App.help.trimGoal())));
  await p.evaluate(()=>S88C.exec('edit.undo'));
  assert.equal(await ready(),false);
  await p.evaluate(()=>S88C.exec('edit.redo'));
  assert(await ready());
  await p.evaluate(()=>S88C.exec('tutorial.skip'));
  assert.equal(await p.evaluate(()=>S88App.help.guideBar()),2);
  const midpoint=await p.evaluate(()=>{
    const r=S88K.byId('vid.tl.ruler'), box=document.querySelector('#scr').getBoundingClientRect();
    return {x:box.left+(r.x+(1.5-r.videoRuler.first)*r.videoRuler.unit)*box.width/1024,
      y:box.top+(r.y+6)*box.height/640};
  });
  await p.mouse.click(midpoint.x,midpoint.y);
  if (process.env.REVIEW) await p.screenshot({path:'build/review/fade.png'});
  assert(await ready());
  await p.evaluate(()=>S88C.exec('vid.cueBeats',{k:1,value:16}));
  assert.equal(await ready(),false);
  assert.equal(await p.evaluate(()=>S88App.help.guideBar()),4);
  await p.evaluate(()=>S88C.exec('edit.undo'));
  assert(await ready());
  assert.deepEqual(errors,[]);
  console.log('One Picture checked painting, dragging the shared edge, Undo, Redo and the earlier dissolve.');
} finally {await browser.close();}
