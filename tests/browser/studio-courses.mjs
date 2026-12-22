// The courses by keyboard and by hand: every lesson's own answer passes on the board, one main action at a time, the steps
// and the notes named, what was written kept, and nothing off a phone's screen.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const p=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(15000);
  const open=async id=>{ await p.goto('about:blank'); await p.goto(studio('index.html')+'#/open/'+id); await p.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.crs-work')); };
  const main=()=>p.evaluate(()=>[...document.querySelectorAll('.crs .lab-main')].filter(e=>e.offsetParent).map(e=>e.textContent)), name=()=>p.evaluate(()=>document.activeElement.getAttribute('aria-label'));

  // ---- drums: written by keyboard
  await open('course/drums'); assert.deepEqual(await main(),['HEAR EXAMPLE'],'nothing written: hear the example');
  assert.equal(await p.locator('.crs-step[tabindex="0"]').count(),1,'one Tab stop for the grid');
  await p.locator('.crs-step[tabindex="0"]').focus(); await p.keyboard.press('ArrowDown'); for (let i=0;i<4;++i) await p.keyboard.press('ArrowRight');
  assert.equal(await name(),'Snare, step 5, off'); await p.keyboard.press('Enter'); assert.equal(await name(),'Snare, step 5, on','written, and the keyboard is still on it'); assert.deepEqual(await main(),['HEAR MINE']);
  for (let i=0;i<12;++i) await p.keyboard.press('ArrowRight'); assert.match(await name(),/^Snare, step 1, /); assert.equal(await p.locator('.crs [aria-label="Bar"] .active').getAttribute('data-v'),'1','on into the next bar');
  await p.keyboard.press('Space'); assert.match(await name(),/step 1, on/,'Space writes too');
  await p.reload(); await p.waitForSelector('.crs-step.is-on'); // (kept)
  await p.click('.crs button:has-text("HEAR MINE")'); assert.deepEqual(await main(),['STOP']); await p.waitForSelector('.crs-step.is-now'); await p.click('.crs button:has-text("STOP")'); assert.equal(await p.locator('.crs-step.is-now').count(),0);

  // ---- every lesson of every course: its answer passes, and leads to the next one
  for (const id of ['course/drums','course/bass','course/harmony','course/counterpoint']) {
    await open(id); const n=await p.locator('.crs-steps li').count(); assert.equal(n,9);
    for (let i=0;i<n;++i) {
      if (!await p.locator('.crs .k-more').first().evaluate(e=>e.open)) await p.locator('.crs .k-more-sum').first().click();
      await p.click('.crs button:has-text("SHOW ANSWER")'); assert(await p.locator('.crs-say.is-ok').count(),id+' '+(i+1)+': '+await p.locator('.crs-say').textContent());
      if (i<n-1) { assert.deepEqual(await main(),['NEXT LESSON']); await p.click('.crs button:has-text("NEXT LESSON")'); assert.equal(await p.evaluate(()=>document.activeElement.className),'crs-title','the next lesson, from its title'); }
    }
    assert.equal(await p.locator('.crs-steps li.done').count(),n); await p.reload(); await p.waitForSelector('.crs-steps li:nth-child(9).active');
  }

  // ---- the bass board: the last two lessons go by sixteenths, and can be written by hand
  await open('course/bass'); await p.click('.crs-steps li:nth-child(8) button'); await p.click('.crs .k-more-sum'); await p.click('.crs button:has-text("CLEAR")');
  const box=p.locator('.crs-grid'); assert.match(await box.getAttribute('aria-label'),/64 places/); await box.focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>S88Learn.state.progress.drafts['bass:7'][0].s),3,'a note on the fourth sixteenth'); await p.click('.crs button:has-text("UNDO")'); assert.equal(await p.evaluate(()=>S88Learn.state.progress.drafts['bass:7'].length),0);
  const b=await box.boundingBox(); await p.mouse.click(b.x+b.width*0.01,b.y+60); assert.equal(await p.locator('.crs-note.is-mine,.crs-note.is-bad').count(),1,'and by a tap');

  // ---- chords and form; a lesson's address
  await open('learn_studio/chords/2'); assert.equal(await p.locator('.crs-title').textContent(),'Away and home','the address opens the lesson');
  for (const x of ['Add I,','Add IV,','Add V,','Add I,']) await p.click(`.crs [aria-label^="${x}"]`); assert.deepEqual(await main(),['NEXT LESSON']); await p.click('.crs button:has-text("NEXT LESSON")'); await p.waitForFunction(()=>location.hash==='#/open/learn_studio/chords/3');
  await open('learn_studio/form/5'); assert.equal(await p.locator('.crs-part').count(),7); await p.click('.crs button:has-text("+ OUTRO")'); assert(await p.locator('.crs-say.is-ok').count());

  // ---- a document: a cell's views are one Tab stop, and so is a grid of steps
  await p.goto('about:blank'); await p.goto(studio('index.html')+'#/docs/first-song'); const tab=p.locator('.doc-tabs').first(); await p.locator('.doc-cell').first().getByRole('button',{name:'RUN'}).click(); await tab.waitFor(); assert.equal(await tab.locator('[tabindex="0"]').count(),1);
  const views=await tab.locator('button').allTextContents(), next=views[(views.indexOf(await tab.locator('[aria-selected="true"]').textContent())+1)%views.length]; await tab.locator('[tabindex="0"]').focus(); await p.keyboard.press('ArrowRight'); assert.equal(await p.evaluate(()=>document.activeElement.textContent),next,'the arrow goes to the next view'); assert.equal(await tab.locator('[aria-selected="true"]').textContent(),next);
  assert.deepEqual(await p.evaluate(()=>{ let got=null; const g=S88DocViews.control({kind:'grid',label:'Beat',key:'b',rows:['Kick','Snare'],value:['x...','..x.']},{},v=>{ got=v; }); g.id='try'; document.body.append(g); const at=()=>document.activeElement.getAttribute('aria-label'), key=k=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}));
    const n=g.querySelectorAll('[tabindex="0"]').length; g.querySelector('[tabindex="0"]').focus(); key('ArrowDown'); key('ArrowRight'); const name=at(); document.activeElement.click(); g.remove(); return [n,name,got]; }),[1,'Snare, step 2',['x...','.xx.']]);

  // ---- a phone, and a narrow box on a wide page
  await p.setViewportSize({width:390,height:844});
  for (const id of ['course/drums','course/bass/8','course/harmony','course/counterpoint','learn_studio/chords']) { await open(id); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.crs').scrollWidth<=document.querySelector('.crs').clientWidth+1),id+' fits a phone'); }
  await p.setViewportSize({width:1280,height:900}); await open('course/harmony'); await p.evaluate(()=>{ document.querySelector('.crs').parentElement.style.width='420px'; }); await p.waitForTimeout(300);
  assert(await p.evaluate(()=>document.querySelector('.crs-work').getBoundingClientRect().top>document.querySelector('.crs-ask').getBoundingClientRect().bottom),'one column in a narrow window');
  assert.deepEqual(errors,[]); console.log('the courses: OK');
} finally { await browser.close(); }
