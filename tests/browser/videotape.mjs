import assert from 'node:assert/strict';
import {chromium,studio} from './site.mjs';
const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--use-angle=metal','--enable-gpu']});
const p = await b.newPage({viewport:{width:1280,height:900}}), errors = [];
p.on('pageerror',e=>errors.push(e.message));
try {
  await p.goto(studio('#/open/lab/videotape'));
  await p.locator('[data-k="use.PENDULUM"]').click({timeout:30000});
  await p.evaluate(() => window.S88TapeTable.page().w.S88C.exec('tapeTable.bars',{value:1}));
  await p.locator('[data-k=chord]').click();
  const save = p.getByRole('button',{name:'Keep clip'});
  await p.waitForFunction(()=>document.querySelector('.vt-patch button')?.disabled === false,null,{timeout:30000});
  const image = () => p.evaluate(()=>[...document.querySelectorAll('.vt-crt canvas')].map(c=>c.toDataURL()));
  const a = await image();
  assert.equal(a.length,3);
  assert.notEqual(a[0],a[1]);
  await p.waitForTimeout(350);
  assert.notEqual((await image())[0],a[0]);
  await save.click();
  await p.waitForFunction(()=>document.querySelector('.vt-patch output')?.textContent.includes('Kept'));
  await p.evaluate(()=>location.hash='#/');
  await p.waitForFunction(()=>window.S88.song.tapeTable?.tape?.media > 0);
  const result = await p.evaluate(async()=>{
    const json = JSON.stringify(window.S88.song);
    window.S88Doc.load(JSON.parse(json));
    const clip = window.S88Video.project().scenes[0].objects.find(o=>o.tapePrint);
    const img = new Image(); img.src = clip.tapePrint; await img.decode();
    return [img.width,img.height,window.S88Doc.errors];
  });
  assert.deepEqual(result,[1536,864,[]]);
  assert.deepEqual(errors,[]);
  console.log('Two live tape heads, mix, print and recall OK');
} catch(e) {
  console.log(errors,await p.evaluate(()=>[location.hash,document.body.innerText.slice(-450),window.S88Doc?.errors]));
  throw e;
} finally {await b.close();}
