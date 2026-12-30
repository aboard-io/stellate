import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
const browser=await chromium.launch();
try {
  const p=await browser.newPage();
  /** @type {string[]} */
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(30000);
  for(const [route,count] of [['hanon',60],['notebook',49]]){
    await p.goto(site+'#learn:'+route+'/in');
    const field=k=>p.locator('.sight [data-k='+k+']');
    await p.waitForFunction(n=>document.querySelectorAll('.sight [data-k=piece] option').length===n,count);
    await field('hands').selectOption('2');
    await p.locator('.sr-bar svg').first().waitFor();
    if(route==='hanon'){
      await field('piece').selectOption('20');
      await p.waitForFunction(()=>!document.querySelector('.sight .soft').textContent.includes('Opening'));
      const offsets=await p.evaluate(()=>{
        const gate=document.querySelector('.sr-gate').getBoundingClientRect().left;
        return [...document.querySelectorAll('.sr-row:first-child .sr-bar')].map(bar=>{
          const r=bar.querySelector('.score-note text').getBoundingClientRect();
          return r.x+r.width/2-gate;
        });
      });
      // Exercise 21: four quarter notes per bar, four sixteenths per beat, 20px at 1.65x.
      assert.equal(offsets.length,4);
      offsets.forEach((x,i)=>assert.ok(Math.abs(x-i*528)<2,'Hanon downbeat '+i+' at '+x));
    }
    for(let i=0;i<count;i++){
      await field('piece').selectOption(String(i));
      await p.waitForFunction(()=>!document.querySelector('.sight .soft').textContent.includes('Opening'));
      assert.ok(await field('play').isEnabled(),route+' '+i+' '+await p.locator('.sight .soft').first().textContent());
      const pieces=await field('passage').locator('option').count();
      if(route==='hanon'&&i===38)assert.equal(pieces,12);
      if(route==='hanon'&&i===50)assert.equal(pieces,2);
      for(let j=0;j<pieces;j++){
        if(j)await field('passage').selectOption(String(j));
        await field('all').click();
        const context=route+' '+(i+1)+' passage '+(j+1);
        assert.equal(await p.locator('.sr-bar svg').count(),2*Number(await field('to').inputValue()),context);
        assert.equal(await p.locator('.sr-bar .score-note[data-keys=""]').count(),0,context);
        if(route==='hanon'&&i===43){
          assert.equal(await p.locator('.score-note').count(),890);
          await field('from').fill('3');
          await field('from').blur();
          assert.equal(await p.locator('.score-note[data-keys=""]').count(),0,'triplets after a bar offset');
        }
      }
      assert.match(await p.locator('.sight a[download]').getAttribute('href'),/\.mid$/);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('All piano books render in both hands');
} finally {await browser.close();}
