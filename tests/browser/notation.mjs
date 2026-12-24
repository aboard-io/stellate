import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
const b=await chromium.launch();
try {
 const p=await b.newPage({viewport:{width:390,height:844}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(8000);
 await p.goto(site);
 await p.getByText('Read music',{exact:true}).click();
 const tap=k=>p.locator('.r-learn [data-k='+k+']').click();
 await tap('start');
 const answer=async wrong=>{
   const pos=await p.locator('.nt-paper').getAttribute('aria-label');
   const name=pos.includes('space')?'F':pos.includes('line 1')?'E':'G';
   await p.getByRole('button',{name:wrong?(name==='E'?'F':'E'):name,exact:true}).click();
   assert.equal(await p.locator('.nt-right').innerText(),name);
   await tap('continue');
 };
 await answer(true);
 await p.reload();await p.locator('.nt-paper').waitFor();
 await answer(false);await answer(false);
 assert.match(await p.locator('.nt-guide').innerText(),/Review/);
 await answer(false);
 assert.match(await p.locator('.nt-work').innerText(),/2 of 3/);
 await tap('next');
 for(let i=1;i<9;i++){
   await tap('ls'+i);
   assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.nt-picks button')].every((_,j)=>{
     document.querySelector('[data-k=example'+j+']').click();
     return document.querySelector('.nt-paper svg')?.getBoundingClientRect().width>100;
   })));
 }
 await tap('ls9'); await tap('start');
 assert.match(await p.locator('.nt-guide').innerText(),/1 of 9/);
 assert.deepEqual(errors,[]);
 console.log('Notation symbols, wrong answer, resume, review and mixed quiz OK');
}finally{await b.close()}
