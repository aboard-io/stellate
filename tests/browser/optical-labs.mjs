import assert from 'node:assert/strict';
import {chromium,studio} from './site.mjs';
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:930}}),errors=[];
p.setDefaultTimeout(15000);
p.on('pageerror',e=>errors.push(e.message));
try {
  await p.goto(studio('#/open/lab/film'));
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
  await p.evaluate(()=>location.hash='#/open/lab/glitch');
  await p.getByText('Set incoming wipe').click();
  assert.equal(await p.evaluate(()=>window.S88Video.project().scenes[1].trans.mode),'ROW TEAR');
  const edges=await p.evaluate(()=>{
    const V=window.S88VideoEngine,make=color=>{const c=document.createElement('canvas');c.width=384;c.height=216;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,384,216);return c;};
    const a=make('red'),b=make('blue'),out=make('white');
    return V.faults.every(mode=>[0,.5,1].every(t=>{V.change(out,a,b,{mode},t);const f=out.toDataURL();return t===0?f===a.toDataURL():t===1?f===b.toDataURL():f!==b.toDataURL()&&f!==a.toDataURL();}));
  });
  const styles=await p.evaluate(()=>{
    const V=window.S88VideoEngine,c=document.createElement('canvas');
    c.width=384;c.height=216;
    return ['HIDDEN','CHROME','POSTER'].map(style=>{
      if(!V.still(c,V.makeScene(0,{objects:[V.makeObject('TORUS3D',0,{style})]}),.3,1)) throw Error(style);
      return c.toDataURL();
    });
  });
  assert.equal(new Set(styles).size,3);
  assert.ok(edges);assert.deepEqual(errors,[]);console.log('Film print, emulsion, glitch seam and wipe endpoints OK');
} catch(e){console.log(errors,await p.evaluate(()=>document.body.innerText.slice(-360)));throw e;}finally{await b.close();}
