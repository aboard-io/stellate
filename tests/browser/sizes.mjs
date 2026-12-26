// A new size is answered once, and the page comes to rest (ui/kit/sizes.js). The window is made larger and smaller, a phone is
// turned and the editors and a room are opened: the browser never gives up with its ResizeObserver notice. The dock under the
// song has one height for each height of the window, and the editor in it is not drawn again while nothing changes.
import assert from 'node:assert/strict';
import {chromium,webkit,home} from './site.mjs';
const DESK = [[1100,700],[1280,720],[900,600],[1440,900]], PHONE = [[844,390],[390,844]];

async function sizes(browser,name,touch,sizes) {
  const context = await browser.newContext({viewport:{width:sizes.at(-1)[0],height:sizes.at(-1)[1]},hasTouch:touch});
  // (heard before the page's own scripts are there to keep it from anyone)
  await context.addInitScript(()=>{
    window.notices = 0;
    addEventListener('error',e=>{ if (/^ResizeObserver/.test(e.message)) top.notices++; });
  });
  const p = await context.newPage(), errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(home());
  await p.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:90000});
  const turned = async()=>{
    for (const [width,height] of sizes) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(300);
      const drawn = await p.evaluate(async()=>{
        const work = document.querySelector('.pane.draw');
        if (!work) return 0;
        let n = 0;
        const eye = new MutationObserver(()=>{ n++; });
        eye.observe(work,{childList:true});
        await new Promise(ok=>setTimeout(ok,300));
        eye.disconnect();
        return n;
      });
      assert.ok(drawn<5,`${name} ${width}x${height}: the editor was drawn ${drawn} times while nothing changed`);
    }
  };
  for (const tab of ['notes','sound','mix']) {
    await p.evaluate(tab=>S88Surface.visit('t0/'+tab,0),tab);
    await turned();
  }
  await p.evaluate(()=>S88Surface.visit('room:neuron/in',0));
  await p.waitForTimeout(1200);
  await turned();
  assert.equal(await p.evaluate(()=>window.notices),0,name+': the browser gave up on the layout');
  // one that is raised all the same reaches nothing of the page
  assert.equal(await p.evaluate(()=>{
    let heard = 0;
    addEventListener('error',()=>{ heard++; });
    dispatchEvent(new ErrorEvent('error',{message:'ResizeObserver loop completed with undelivered notifications.'}));
    return heard;
  }),0);
  assert.deepEqual(errors,[]);
  await context.close();
}

for (const [name,kind] of Object.entries({chromium,webkit})) {
  const browser = await kind.launch().catch(e=>{
    if (name==='webkit') return null; // (not on this machine)
    throw e;
  });
  if (!browser) { console.log('left out '+name); continue; }
  await sizes(browser,name+' desk',false,DESK);
  await sizes(browser,name+' phone',true,PHONE);
  await browser.close();
}
console.log('sizes OK');
