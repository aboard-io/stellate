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
  assert.deepEqual(errors,[]);
  console.log('One Picture checked both halves, Undo and Redo.');
} finally {await browser.close();}
