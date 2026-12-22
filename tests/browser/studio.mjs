// The Studio, by its buttons: the four views, the panels, a scene and its undo, play, and the draft kept over a reload.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}}), errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{
    await page.goto(studio());
    await page.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.row-track'),null,{timeout:60000});
  };
  const press=title=>page.locator('button[title^="'+title+'"]').first().click();
  await open();
  const tracks=await page.evaluate(()=>S88.song.tracks.length);
  for (let i=0;i<tracks;i++) assert.equal(await page.locator('.row-track[data-track="'+i+'"]').count(),1);

  // the four views of every track
  for (const [name,tab] of [['Ops / Transforms','ops'],['Automation Lanes','lanes'],['Sound & Mix','sound'],['Arrange','arrange']]) {
    await press('All tracks: '+name);
    await page.waitForFunction(tab=>S88.song.tracks.every((t,i)=>(S88SplHome.ui.row_views[i]||'arrange')===tab),tab);
  }
  // the panels, each closed by Escape
  for (const [title,panel] of [['Full score','.raw-drawer'],['Songs, sounds, rooms','.sys-drawer-bar'],['Processor load','.cpu-modal'],['Key, scale','.raw-deep-menu']]) {
    await press(title);
    await page.locator(panel).first().waitFor();
    await page.keyboard.press('Escape');
    await page.locator(panel).first().waitFor({state:'detached'});
  }

  // SYS fills the window to the bottom in every tab
  await press('Songs, sounds, rooms');
  for (const [tab,part] of [['MODULES','.sys-mod-pane'],['RACK','#sys-eurorack-stage'],['SYSTEM','.wb-st-browser'],['COMPONENTS','#sys-components-frame']]) {
    await page.locator('.sys-drawer-bar button',{hasText:tab}).click();
    await page.locator(part).first().waitFor();
    const gap=await page.locator(part).first().evaluate(el=>innerHeight-el.getBoundingClientRect().bottom);
    assert(gap<=12,tab+' stops '+gap+' px short of the bottom');
  }
  await page.keyboard.press('Escape');

  // a scene more, then undone
  const scenes=await page.evaluate(()=>S88.song.sections.length);
  await press('Add section');
  await page.waitForFunction(n=>S88.song.sections.length===n+1,scenes);
  await press('Undo (');
  await page.waitForFunction(n=>S88.song.sections.length===n,scenes);

  // play and stop
  await press('Play or stop');
  await page.waitForFunction(()=>S88.transport?.playing&&S88.transport.posSteps>1,null,{timeout:30000});
  await press('Play or stop');
  await page.waitForFunction(()=>!S88.transport.playing);

  // mute, saved with the draft
  await page.locator('.row-track[data-track="0"] button[title="Mute"]').first().click();
  await page.waitForFunction(()=>S88.song.tracks[0].mute);
  await page.waitForTimeout(1500); // (the draft is written a moment after an edit)
  await open();
  assert(await page.evaluate(()=>S88.song.tracks[0].mute),'the draft kept the mute');
  assert.deepEqual(errors,[]);
  console.log('studio: ok');
} finally { await browser.close(); }
