// The six curves over the song (energy, complexity and the rest): APPLY changes it, one undo puts it back.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}}), errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(studio());
  await page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000});
  const velocities=()=>page.evaluate(()=>JSON.stringify(S88.song.tracks.map(t=>t.patterns.map(p=>p.notes.map(n=>n.v)))));
  const before=await velocities();
  await page.locator('button[title^="The curves\' shape"]').click();
  await page.getByText('Another shape',{exact:true}).click();
  await page.locator('button[title^="Apply: change the song to follow the curves"]').click();
  for (let i=0;i<40&&await velocities()===before;i++) await page.waitForTimeout(100);
  assert.notEqual(await velocities(),before,'the curves changed how hard the notes are played');
  await page.locator('button[title^="Undo ("]').first().click();
  for (let i=0;i<40&&await velocities()!==before;i++) await page.waitForTimeout(100);
  assert.equal(await velocities(),before,'one undo puts the song back');
  assert.deepEqual(errors,[]);
  console.log('studio-energy: ok');
} finally { await browser.close(); }
