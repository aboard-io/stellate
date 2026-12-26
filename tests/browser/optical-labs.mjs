import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const b=await chromium.launch(),errors=[],p=await room(b,'lab:film',{errors,viewport:{width:1280,height:930}});
p.setDefaultTimeout(15000);
try {
  const c=p.locator('.ws-view');
  await c.waitFor();
  await p.getByText('Pause',{exact:true}).click();
  await p.waitForTimeout(600);
  const box=await c.boundingBox();
  await p.mouse.move(box.x+100,box.y+30); await p.mouse.down(); await p.mouse.move(box.x+180,box.y+150,{steps:15}); await p.mouse.up();
  await p.getByText('Keep clip',{exact:true}).click();
  await p.getByText(/^Kept in/).waitFor();
  assert.ok(await p.evaluate(()=>window.S88Video.project().scenes[0].objects.at(-1).recipe.layers[0].marks.length));
  await p.getByLabel('Reopen print').selectOption({index:1});
  await p.getByText('Pause',{exact:true}).click();
  // the lab is the song's: a stroke and a dial are each one step, whatever else shows them follows
  const lab=()=>p.evaluate(()=>JSON.parse(JSON.stringify(window.S88LabStore.state('filmLab'))));
  assert.ok((await lab()).print,'the print opened again'); assert.equal((await lab()).layers[0].marks.length,1);
  await c.scrollIntoViewIfNeeded(); const b2=await c.boundingBox(); await p.mouse.move(b2.x+50,b2.y+40); await p.mouse.down(); await p.mouse.move(b2.x+90,b2.y+90,{steps:5}); await p.mouse.up();
  assert.equal((await lab()).layers[0].marks.length,2); await p.evaluate(()=>window.S88Doc.undo()); assert.equal((await lab()).layers[0].marks.length,1,'one stroke, one step');
  const exposure=p.getByRole('slider',{name:'Exposure',exact:true}).nth(1); await exposure.focus(); await p.keyboard.type('20'); await p.keyboard.press('Enter'); assert.equal((await lab()).layers[1].exposure,20); await p.evaluate(()=>window.S88Doc.undo()); assert.equal((await lab()).layers[1].exposure,55); assert.equal(await p.getByRole('slider',{name:'Exposure',exact:true}).nth(1).getAttribute('aria-valuenow'),'55','the page follows');
  await p.getByLabel('Print through').selectOption('multiply'); assert.equal((await lab()).blend,'multiply');
  await p.enter('lab:glitch');
  await p.getByText('Set incoming wipe').click();
  assert.equal(await p.evaluate(()=>window.S88Video.project().scenes[1].trans.mode),'ROW TEAR');
  const edges=await p.evaluate(()=>{
    const V=window.S88VideoEngine,make=color=>{const c=document.createElement('canvas');c.width=384;c.height=216;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,384,216);return c;};
    const a=make('red'),b=make('blue'),out=make('white');
    return V.faults.every(mode=>[0,.5,1].every(t=>{V.change(out,a,b,{mode},t);const f=out.toDataURL();return t===0?f===a.toDataURL():t===1?f===b.toDataURL():f!==b.toDataURL()&&f!==a.toDataURL();}));
  });
  // by commands: a print, and the same again from what it kept; and once the lab is closed they say why not
  if(await p.evaluate(()=>!!(window.S88C&&window.S88C.get('filmLab.keep')))) {
    const twice=await p.evaluate(async()=>{const C=window.S88C,at=i=>window.S88Video.project().scenes[i].objects.at(-1); C.exec('filmLab.clear',{});
      C.exec('filmLab.source',{strip:'b',value:'black'}); C.exec('filmLab.mark',{strip:'a',frame:3,tool:'CARMINE',points:[[20,20],[300,190]]}); C.exec('filmLab.set',{control:'to',value:3}); await C.exec('filmLab.keep',{}); const one=at(2);
      C.exec('filmLab.clear',{}); C.exec('filmLab.open',{value:one.id}); C.exec('filmLab.set',{control:'to',value:2}); await C.exec('filmLab.keep',{}); const two=at(1); return [one.printLab,one.recipe.layers[0].marks.length,one.tapePrint.length>50000,one.tapePrint===two.tapePrint];});
    assert.deepEqual(twice,['filmLab',1,true,true]);
    await p.out(); await p.page.waitForFunction(()=>!window.S88LabStore.screen('filmLab')); assert.ok(!await p.page.evaluate(()=>window.S88C.exec('filmLab.keep',{})));
  }
  const styles=await p.page.evaluate(()=>{
    const V=window.S88VideoEngine,c=document.createElement('canvas');
    c.width=384;c.height=216;
    return ['HIDDEN','CHROME','POSTER'].map(style=>{
      if(!V.still(c,V.makeScene(0,{objects:[V.makeObject('TORUS3D',0,{style})]}),.3,1)) throw Error(style);
      return c.toDataURL();
    });
  });
  assert.equal(new Set(styles).size,3);
  assert.ok(edges);
  // (the lab opened by its address while the video is still on its way: it waits, and has it)
  const late=await b.newPage({viewport:{width:1280,height:930}}); await late.route(/\/kit\/video\.js/,async r=>{await new Promise(ok=>setTimeout(ok,2500));await r.continue();});
  const q=await room(b,'lab:glitch',{errors,page:late}); await q.locator('.ws-view').waitFor(); await late.close();
  assert.deepEqual(errors,[]);console.log('Film print, emulsion, glitch seam and wipe endpoints OK');
} catch(e){console.log(errors,await p.page.evaluate(()=>document.body.innerText.slice(-360)));throw e;}finally{await b.close();}
