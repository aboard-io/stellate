// The lines of an editor and of its shapes say what they are, and each does what the others do: an effect made in a studio has
// its settings by their names.
import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({viewport:{width:1440,height:900}}), errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(home());
  await p.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:90000});
  const go = async place => {
    assert.ok(await p.evaluate(at=>S88Surface.visit(at,0),place),'nothing is called '+place);
    await p.waitForTimeout(700);
  };
  const line = name => p.locator('.pane.draw').getByRole('slider',{name,exact:true});

  // ---- a studio's effect
  await p.evaluate(()=>S88C.exec('studio.put',{name:'GENERATION LOSS',t:0}));
  await go('t0.effects');
  for (const name of ['Wow','Hiss','Top']) await line(name).waitFor();
  assert.equal(await line('P1').count(),0);
  await line('Wow').press('ArrowUp');
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks[0].inserts[2].p),[45,26,30,55]);

  assert.deepEqual(errors,[]);
  console.log('setting lines OK');
} finally { await browser.close(); }
