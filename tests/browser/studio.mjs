// The Studio's page: every tab and panel opens and closes, an edit undoes, a mix move reaches the song, a song plays,
// and the draft comes back after a reload.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const page=await browser.newPage({viewport:{width:1500,height:1000}});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
  const open=async()=>{
    await page.goto(studio());
    await page.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.row-track'),null,{timeout:75000});
  };
  const song=fn=>page.evaluate(fn);
  const press=name=>page.getByRole('button',{name,exact:true}).first().click();
  await open();
  const tracks=await song(()=>S88.song.tracks.length);
  for (let i=0;i<tracks;i++) assert.equal(await page.locator('.row-track[data-track="'+i+'"]').count(),1);

  // the five views, by their buttons and by number
  for (const [name,tab] of [['LNE','lanes'],['OPS','ops'],['SND','sound'],['MIX','mix'],['ARR','arrange']]) {
    await press(name);
    await page.waitForFunction(tab=>S88SplHome.ui.tab===tab,tab);
  }
  // the panels
  for (const [name,flag] of [['Library','hub_open'],['Perform','perf_open'],['Workbench','wb_open'],['Step by Step','guide'],['Pro Composer','pro'],['Floppy','floppy_open']]) {
    await press(name);
    await page.waitForFunction(flag=>!!S88SplHome.ui[flag],flag);
    await page.waitForSelector('[role=dialog]');
    await page.keyboard.press('Escape');
    await page.waitForFunction(flag=>!S88SplHome.ui[flag],flag);
  }

  // a scene more, then undone
  const scenes=await song(()=>S88.song.sections.length);
  await press('Insert Scene');
  await page.waitForFunction(n=>S88.song.sections.length===n+1,scenes);
  await press('Undo');
  await page.waitForFunction(n=>S88.song.sections.length===n,scenes);

  // play and stop
  await page.locator('.topbar').getByRole('button',{name:/^play/i}).first().click();
  await page.waitForFunction(()=>S88.transport?.playing&&S88.transport.posSteps>1,null,{timeout:30000});
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>!S88.transport.playing);

  // mute, saved with the draft
  await page.getByRole('button',{name:/^mute /i}).first().click();
  await page.waitForFunction(()=>S88.song.tracks[0].mute);
  await page.waitForTimeout(1500);
  await open();
  assert(await song(()=>S88.song.tracks[0].mute),'the draft kept the mute');
  assert.deepEqual(errors,[]);
  console.log('studio: ok');
} finally { await browser.close(); }
