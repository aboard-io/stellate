import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
import {held,whole} from './room.mjs';

const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try {
  for (const width of [1440,390]) {
    const phone=width===390;
    const page=await browser.newPage({viewport:{width,height:phone?844:900},hasTouch:phone,isMobile:phone});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(site+'#lab:table/in@drum-petals');
    await whole(page);
    const p=held(page,'lab:table');
    await p.ready();
    await p.waitForFunction(()=>S88App.tabletop()?.things.some(t=>t.kind==='videosynth'));
    await p.waitForFunction(()=>S88Table.page.room.state.guests.optics?.some(o=>
      o.kind==='monitor' && o.keep?.light?.some(v=>v>.01)));
    await p.evaluate(()=>{
      window.firstContext=S88SynthGPU.context;
      S88Table.page.choose('g2');
    });
    const click=async selector=>phone?p.tap(selector):p.click(selector);
    await click('[data-k="video-panel"]');
    const dialog=p.locator('.vs-desk');
    await dialog.waitFor();
    assert.equal(await dialog.locator('canvas').count(),8);
    await p.waitForFunction(()=>document.querySelector('.vs-desk header canvas')?.width!==300);
    const size=phone?384:512;
    assert.equal(await dialog.locator('header canvas').evaluate(c=>c.width),size,
      await p.evaluate(()=>String(S88SynthGPU.error||'WebGL2 required for this comparison')));
    const geometry=await dialog.evaluate(box=>{
      const flow=box.querySelector('.vs-flow'), area=box.querySelector('.vs-area');
      const names=[...flow.querySelectorAll('h3')];
      return {names:names.map(e=>e.textContent),columns:new Set(names.map(e=>e.offsetLeft)).size,
        overflow:area.scrollWidth-area.clientWidth, preview:box.querySelector('header canvas').clientWidth};
    });
    assert.deepEqual(geometry.names,['In','Shape','Mix','Colour','Feedback','Scan','Out']);
    assert.ok(phone?geometry.columns===1:geometry.columns>1 && geometry.columns<7);
    assert.ok(geometry.overflow<=1 && (phone||geometry.preview>=450),JSON.stringify(geometry));
    // Average absolute difference in 8-bit RGB codes. Differing trig rounding
    // at one palette boundary may change an individual pixel by a whole band.
    if(!phone) {
      const results=await p.evaluate(()=>{
        const card=S88SynthGPU.shared(),gl=S88SynthGPU.context;
        const pictures=['Petal wheel','Iris','Knotted silk','Violet ghosts'];
        const rows=pictures.map((name,i)=>{
          const set=S88VideoScore.pictures.find(q=>q[1]===name)[2];
          const n=4+7*i, frames=Array.from({length:n+1},()=>({set}));
          const read=f=>frames[f];
          const js=S88Signal.draw(64,36,n,read).Out;
          card.draw(64,36,n-1,read);
          const gpu=card.draw(64,36,n,read).Out;
          card.clear();
          const seek=card.draw(64,36,n,read).Out;
          const mae=gpu.reduce((sum,v,k)=>sum+Math.abs(v-js[k]),0)/gpu.length;
          return {name,mae,exact:gpu.every((v,k)=>v===seek[k]),error:gl.getError()};
        });
        S88VideoPlay.invalidate();
        return rows;
      });
      for(const row of results) assert.ok(row.error===0 && row.exact && row.mae<=3,JSON.stringify(row));
      console.log('64 x 36, mean absolute byte difference',results);
    }
    await p.waitForFunction(()=>{
      const c=document.querySelector('.vs-desk header canvas');
      return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4!==3&&v>80);
    });
    const bad=await dialog.evaluate(box=>[...box.querySelectorAll('button,input,select,.rg')].filter(e=>{
      const r=e.getBoundingClientRect();
      return e.getClientRects().length && (r.width<44 || r.height<44 ||
        (e.tagName!=='SELECT' && e.scrollWidth>e.clientWidth+1));
    }).map(e=>e.textContent));
    assert.deepEqual(bad,[]);
    const dial=dialog.locator('[data-k="RATE"]');
    const rate=()=>p.evaluate(()=>S88Tabletop.value(S88Tabletop.at(S88App.tabletop(),2),'RATE'));
    const before=await rate();
    await dial.press('ArrowRight');
    assert.ok(await rate()>before);
    await dial.press('Control+z');
    assert.equal(await rate(),before);
    assert.ok(!await dialog.locator('[data-k="KEY"]').isVisible());
    await click('[data-move="RATE"]');
    await dialog.locator('.vs-route select').selectOption({label:'Slow 1'});
    await p.waitForFunction(()=>document.querySelector('[data-move="RATE"] .lfo-n'));
    await click('.vs-desk [aria-label="Undo"]');
    await p.waitForFunction(()=>document.querySelector('.vs-route select')?.selectedIndex===0);
    await click('[aria-label="Close movement"]');
    await click('[data-to="Shape"]');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.socket),'Shape');
    await click('[data-send="In"]');
    await click('[data-socket="Scan"]');
    assert.equal(await p.evaluate(()=>S88VideoPatch.find(S88.song,2).video.wire.Scan),'In');
    assert.ok(await dialog.locator('header canvas').evaluate(e=>{
      const r=e.getBoundingClientRect();
      return r.x>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
    }));
    await click('.vs-desk [aria-label="Fill window"]');
    assert.ok(await dialog.locator('header canvas').evaluate(c=>c.clientWidth>=innerWidth*.95 || c.clientHeight>=innerHeight*.95));
    await page.keyboard.press('Escape');
    await p.waitForFunction(()=>document.querySelector('.vs-desk[open]:not(.vs-full)'));
    const snap=()=>p.evaluate(()=>JSON.stringify(S88VideoPatch.find(S88.song,2)));
    const original=await snap();
    await dialog.getByText('Another',{exact:true}).click();
    assert.notEqual(await snap(),original);
    await click('.vs-desk [aria-label="Undo"]');
    assert.equal(await snap(),original);
    await dialog.getByText('Pictures',{exact:true}).click();
    assert.equal(await dialog.locator('.vs-grid button span').count(),40);
    await dialog.getByText('Iris',{exact:true}).click();
    await dialog.locator('select[aria-label="Across"]').selectOption('PHASE');
    await dialog.locator('select[aria-label="Up"]').selectOption('HUE');
    const beforeDrag=await snap();
    const drag=async()=>{
      const rect=await dialog.locator('header canvas').boundingBox();
      await page.mouse.move(rect.x+rect.width*.55,rect.y+rect.height*.6);
      await page.mouse.down();
      await page.mouse.move(rect.x+rect.width*.78,rect.y+rect.height*.35,{steps:3});
      await page.mouse.up();
    };
    await drag();
    const played=await p.evaluate(()=>S88VideoPatch.patch(S88VideoPatch.find(S88.song,2)).set);
    assert.ok(Math.abs(played.PHASE-78)<2 && Math.abs(played.HUE-65)<2);
    await click('.vs-desk [aria-label="Undo"]');
    assert.equal(await snap(),beforeDrag);
    await dialog.getByText('Put in film',{exact:true}).click();
    assert.ok(await p.evaluate(()=>S88VideoEngine.filmProject(S88.song).scenes[0].objects.some(o=>o.clip==='synth:2')));
    if(!phone) {
      await p.evaluate(()=>{S88App.auto.state.rec=true;});
      await dialog.getByText('Play',{exact:true}).click();
      await p.waitForFunction(()=>S88App.playing());
      await drag();
      await dialog.getByText('Stop',{exact:true}).click();
      assert.equal(await p.evaluate(()=>{
        S88App.auto.state.rec=false;
        return S88.song.automation.filter(l=>/^vid\.synth\.2\.(phase|hue)$/.test(l.target.param) && l.points.length).length;
      }),2);
      await p.evaluate(()=>{
        const gl=S88SynthGPU.context;
        if(!gl) throw Error('missing context');
        const ext=gl.getExtension('WEBGL_lose_context');
        gl.canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),150),{once:true});
        window.beforeLoss=S88VideoPlay.revision;
        ext.loseContext();
      });
      await p.waitForFunction(()=>S88VideoPlay.revision>=window.beforeLoss+2 &&
        S88SynthGPU.shared() && document.querySelector('.vs-desk header canvas').width===512);
    }
    await dialog.getByText('Close',{exact:true}).click();
    await p.evaluate(()=>S88Table.page.choose('g3'));
    await click('[data-k="video-panel"]');
    await dialog.locator('[data-k="HOLD"]').press('End');
    assert.ok(await p.evaluate(()=>window.firstContext===S88SynthGPU.context));
    assert.equal(await p.evaluate(()=>S88VideoPatch.find(S88.song,3).set.HOLD),100);
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
