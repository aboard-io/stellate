// Let a silent song run on the browser audio clock. First and last use the same scene.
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
    S88C.exec('song.bpm',{value:120});
    S88C.exec('section.copy',{k:0});
    S88C.exec('section.append',{i:0});
    for(let k=0;k<3;k++) S88C.exec('section.bars',{k,bars:1});
    S88C.exec('go.arrange');
    S88C.exec('arrange.zoom',{d:1});
    const result=await S88App.splRun('tutorial("Hear it",{page:"arrange"})\nwatch("section.launch","Play from section one.",{args:{k:0},listen:["Opening","Contrast","Return"]})');
    if (!result.ok) throw Error(result.error);
    S88.start();
    S88C.exec('section.launch',{k:0});
  });
  const positions=[];
  for (const cue of ['Opening','Contrast','Return']) {
    // The renderer can be one frame behind the latest engine packet.
    await p.waitForFunction(({cue,last})=>{
      const rect=S88V.arrangeFocus?.rect;
      return rect?.h>100 && rect.x>last && S88App.help.listening()?.hint===cue;
    },{cue,last:positions.at(-1)??0},{timeout:10000});
    const state=await p.evaluate(()=>[S88.status.section,S88V.arrangeFocus?.rect?.x,S88App.help.stepReady()]);
    assert.equal(state[0],positions.length);
    assert.equal(state[2],false);
    positions.push(state[1]);
    if (process.env.REVIEW && cue==='Contrast') await p.screenshot({path:'build/review/listening.png'});
  }
  assert(positions[0]<positions[1] && positions[1]<positions[2],JSON.stringify(positions));
  await p.waitForFunction(()=>S88App.help.stepReady(),null,{timeout:4000});
  assert.deepEqual(errors,[]);
  console.log('The song clock moved the lesson spotlight through three sections before Next.');
} finally {await browser.close();}
