// Verify the freehand handoff and real preview transport with a silent fixture.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
try {
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2]||'http://localhost:8088/');
  await page.locator('.energy-open').click();
  const d=page.locator('.energy-editor');
  await d.locator('[aria-label="Composer genre"]').selectOption('HOUSE');
  const before=await page.evaluate(()=>{
    S88.band.build=(_,options)=>{
      window.previewOptions=options;
      const silent=structuredClone(S88.song);
      for(const t of silent.tracks)for(const p of t.patterns)p.notes=[];
      return silent;
    };
    return JSON.stringify(S88.song);
  });
  const r=await d.locator('canvas').boundingBox();
  await page.mouse.move(r.x+6,r.y+30);
  await page.mouse.down();
  await page.mouse.move(r.x+r.width-8,r.y+r.height-32,{steps:18});
  await page.mouse.up();
  const play=d.getByRole('button',{name:'Play',exact:true});
  await play.click();
  await page.waitForFunction(()=>parseFloat(document.querySelector('.energy-graph span').style.left)>0);
  const {genre,curve}=await page.evaluate(()=>window.previewOptions);
  assert.equal(genre,'HOUSE');
  assert.equal(curve.length,513);
  assert.ok(curve[100]>curve[400]);
  await d.getByRole('button',{name:'Stop'}).click();
  await d.getByText('Ready',{exact:true}).waitFor();
  await play.click();
  await d.getByRole('button',{name:'Close'}).click();
  await d.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>JSON.stringify(S88.song)),before);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
