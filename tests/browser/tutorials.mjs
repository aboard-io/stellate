// The guided tutorials (ui/tutorial.js, ui/tutorials/*.spl), each done from its first step to its last in the Studio, by
// its own controls, with the pointer and the keys. The card has to count every step, never cover what it points at, and
// take a step back when it is undone.   node tests/browser/tutorials.mjs [address] [name ...]
// (a name of a tutorial, `card` or `phone`; ID=mirror one tutorial on the phone). PICTURES=folder keeps a picture of every step.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const only=process.argv.slice(2).filter(a=>!/^https?:/.test(a)), pics=process.env.PICTURES||'';
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}), errors=[];
const shot=async (p,n)=>{ if(pics) await p.screenshot({path:pics+'/'+n+'.png'}); };
const page=async(o={})=>{ const c=await b.newContext({viewport:{width:1280,height:860},...o}), p=await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror',e=>errors.push(e.message)); return p; };
const now=p=>p.evaluate(()=>window.S88Tutorial.now);
const start=async(p,id)=>{ await p.goto('about:blank'); await p.goto(studio('index.html')+'#/open/tutorial/'+id); await p.waitForFunction(()=>window.S88Tutorial?.now&&/ask|step|bad/.test(window.S88Tutorial.now.phase),null,{timeout:60000}); await p.waitForTimeout(500);
  if((await now(p)).phase==='ask') await p.locator('.tut-foot button',{hasText:'Start in a new song'}).click();
  await p.waitForFunction(()=>window.S88Tutorial.now.phase==='step',null,{timeout:60000}); await p.waitForTimeout(700); };

// ---- what a person does, by hand
const hands=p=>{
  const step=(...names)=>p.locator(names.join(',')).first(), wait=ms=>p.waitForTimeout(ms);
  const show=async()=>{ const w=p.locator('.tut-foot button',{hasText:'Show me where'}); if(await w.getAttribute('aria-pressed')!=='true') await w.click(); await p.waitForFunction(()=>!document.querySelector('.tut-ring').hidden,null,{timeout:5000}).catch(async()=>{ throw new Error('nothing is marked at '+await p.evaluate(()=>location.hash+' step '+(S88Tutorial.now.at+1))); }); await wait(250);
    const o=await p.evaluate(()=>{ const a=document.querySelector('.tut-ring').getBoundingClientRect(), c=document.querySelector('.tut').getBoundingClientRect(); return {bottom:a.bottom,top:a.top,left:a.left,right:a.right,card:c.top,w:innerWidth}; });
    assert(o.bottom<=o.card+1&&o.top>=0&&o.left>=0&&o.right<=o.w,'the card covers what it marks: '+JSON.stringify(o)); };
  const slide=async(sel,to)=>{ const s=p.locator(sel).first(); await s.focus(); for(let i=0;i<200;i++){ const v=Math.round(parseFloat(await s.getAttribute('aria-valuenow'))); if(v===to) return; await p.keyboard.press(v<to?'ArrowRight':'ArrowLeft'); } throw new Error(sel+' did not reach '+to); };
  const pick=async(sel,...names)=>{ await p.locator(sel).filter({visible:true}).last().click(); for(const n of names){ const at=p.locator('.raw-menu-col').last().getByText(n,{exact:n.length<4||/^[A-Z]+$/.test(n)}).first(); await at.waitFor(); await wait(120); await at.click(); await wait(200); } if(await p.locator('.raw-deep-menu').count()) await p.keyboard.press('Escape'); await wait(300); };
  const sound=async(kind,...names)=>{ await show(); await wait(500); const k=p.locator(`[data-sound-kind=${kind}]`).filter({visible:true}).first(); if(await k.getAttribute('aria-pressed')!=='true'){ await k.click(); await p.waitForFunction(k=>[...document.querySelectorAll(`[data-sound-kind=${k}]`)].some(b=>b.getAttribute('aria-pressed')==='true'),kind); await wait(300); } await pick('[data-raw-menu=track_inst]',...names); };
  const shut=async()=>{ if(await p.locator('.ne-modal').count()){ await p.locator('.ne-modal [aria-label^="Close editor"]').click(); await wait(300); } };
  const clip=async(sec,t)=>{ await shut(); const c=p.locator(`.track-cell[data-sec="${sec-1}"][data-track="${t-1}"]`); if(!await c.count()) await p.locator('.m-trlvl-'+(t-1)+'.raw-head-vol').locator('xpath=ancestor::*[.//*[@aria-label="Switch track to Arrange"]][1]').locator('[aria-label="Switch track to Arrange"]').click(); await wait(300);
    await c.scrollIntoViewIfNeeded(); await c.click({position:{x:60,y:40}}); await p.locator('#ne-grid').waitFor(); await wait(400); };
  /** a click in the grid: a row (a pitch, or a drum from 0) and a step from 1 */
  const note=async(row,st,to)=>{ const r=p.locator(`.ne-row[data-pitch="${row}"]`).first(); await r.scrollIntoViewIfNeeded(); await wait(60);
    const q=await p.evaluate(row=>{ const e=document.querySelector(`.ne-row[data-pitch="${row}"]`), g=e.querySelector('.ne-cells').getBoundingClientRect(), r=e.getBoundingClientRect(), n=Number(document.querySelector('.ne-len-inp').value); return {x:g.left,w:g.width/n,y:r.top+r.height/2}; },row);
    await p.mouse.move(q.x+q.w*(st-0.7),q.y); await p.mouse.down(); await p.mouse.up(); await wait(160);
    if(to){ const e=p.locator('.ne-note').last(), k=await e.boundingBox(); await p.mouse.move(k.x+k.width-2,k.y+k.height/2); await p.mouse.down(); await p.mouse.move(q.x+q.w*(to-0.3),k.y+k.height/2,{steps:6}); await p.mouse.up(); await wait(200); } };
  const steps=async n=>{ const i=p.locator('.ne-len-inp'); await i.fill(String(n)); await i.press('Enter'); await wait(300); };
  const play=async()=>{ await shut(); if(await p.evaluate(()=>!!S88.status.transport.playing)) await p.locator('[aria-label^="Play or stop"]').click(); await p.locator('[aria-label="Return to start"]').click(); await wait(200); await p.locator('[aria-label^="Play or stop"]').click(); };
  const stop=async()=>{ if(await p.evaluate(()=>!!S88.status.transport.playing)) await p.locator('[aria-label^="Play or stop"]').first().click(); };
  const repl=async t=>{ await shut(); const i=p.locator('#wb-repl-inp'); await i.fill(t); await p.locator('[aria-label^="Run command"]').first().click(); await wait(300); };
  const dup=async k=>{ await shut(); await p.locator(`.scene-block[data-sec="${k-1}"] [aria-label="Duplicate section"]`).click(); await wait(400); };
  const less=async(k,n)=>{ await shut(); for(let i=0;i<n;i++){ await p.locator(`.scene-block[data-sec="${k-1}"] [aria-label^="Decrease section"]`).click(); await wait(250); } };
  const own=()=>pick('[data-raw-menu=ne_pat]','Duplicate the pattern'), clear=()=>pick('[data-raw-menu=ne_pat]','Clear the pattern');
  const across=async n=>{ await slide('.vd [data-key=slACROSS] [role=slider], .vd [data-key=slACROSS][role=slider]',n); };
  const group=async n=>{ const s=p.locator('.vid-dialog select'); if(await s.isVisible()) await s.selectOption(await s.locator('option',{hasText:n}).first().getAttribute('value')); else await p.locator('.vid-dialog button',{hasText:n}).first().click(); }; // (a phone has them in a menu)
  const key=k=>p.locator('.vd [data-key="'+k+'"]').first();
  return {p,step,wait,show,slide,pick,sound,shut,clip,note,steps,play,stop,repl,dup,less,own,clear,across,key,group};
};
const beat=async(h,row,at)=>{ for(const s of at) await h.note(row,s); };
const mix=async h=>{ await h.show(); await h.pick('[data-raw-menu=master_menu]','Balance the mix'); };
const WALK={
  return:[
    async h=>{ await h.clip(1,3); await h.note(60,1); }, async h=>{ await h.clip(1,4); await h.note(55,9); }, h=>h.less(1,2),
    async h=>{ await h.dup(1); await h.dup(1); }, async h=>{ await h.clip(2,3); await h.own(); await h.clear(); }, h=>h.play(),
    async h=>{ await h.stop(); await h.clip(3,3); await h.own(); await h.note(63,14); }, h=>h.play()],
  acid:[
    h=>h.slide('.raw-bpm-isl',124), h=>h.sound('NEURON','Electronic kit','Club kit'), async h=>{ await h.clip(1,1); await beat(h,0,[1,5,9,13]); }, h=>beat(h,2,[5,13]), h=>beat(h,3,[3,7,11,15]), h=>h.play(),
    async h=>{ await h.stop(); await h.sound('CUBE','Bass','Acid bass','Acid bass'); }, async h=>{ await h.clip(1,2); for(const [n,s] of [[60,1],[60,3],[63,4],[60,7],[60,9],[63,12]]) await h.note(n,s); },
    h=>h.repl('slide 3'), h=>h.repl('accent 0'), async h=>{ await h.show(); await h.slide('[aria-label=CUTOFF]',30); await h.slide('[aria-label=CUTOFF]',90); },
    h=>h.dup(1), async h=>{ await h.clip(2,2); await h.own(); await h.note(67,15); }, mix, h=>h.play()],
  rock:[
    h=>h.slide('.raw-bpm-isl',132), h=>h.sound('SAMPLE','Acoustic kit','Power kit, sampled'), async h=>{ await h.clip(1,1); await beat(h,0,[1,9,11]); }, h=>beat(h,1,[5,13]), h=>beat(h,3,[1,3,5,7,9,11,13,15]), h=>h.play(),
    async h=>{ await h.stop(); await h.sound('SAMPLE','Guitar','Electric guitar','Driven guitar, sampled'); }, async h=>{ await h.clip(1,3); await h.note(48,1); await h.note(55,1); },
    h=>h.sound('CUBE','Bass','Synth bass','Fat saw bass'), async h=>{ await h.clip(1,2); await beat(h,48,[1,3,5,7,9,11,13,15]); }, h=>h.dup(1), async h=>{ await h.clip(1,3); await h.own(); await h.clear(); }, mix,
    h=>h.play()],
  minuet:[
    h=>h.slide('.raw-bpm-isl',96), async h=>{ await h.pick('[data-raw-menu=key_scale]','Key (','G'); await h.pick('[data-raw-menu=key_scale]','Scale (','MAJOR'); }, h=>h.sound('SAMPLE','Keys','Harpsichord and clav','Harpsichord, sampled'),
    async h=>{ await h.clip(1,3); await h.steps(12); }, async h=>{ for(const [n,s] of [[62,1],[67,5],[71,9]]) await h.note(n,s); }, h=>h.sound('SAMPLE','Strings','Section','String section, sampled'),
    async h=>{ await h.clip(1,4); await h.steps(12); await h.note(59,1,12); }, h=>h.sound('SAMPLE','Strings','Cello','Cello, sampled'), async h=>{ await h.clip(1,2); await h.steps(12); await beat(h,55,[1,5,9]); }, h=>h.less(1,1), h=>h.dup(1), h=>h.play()],
  mirror:[
    async h=>{ await h.show(); await h.key('new').click(); }, async h=>{ await h.key('add').click(); await h.group('Shapes'); await h.wait(300); await h.p.locator('.vid-dialog [role=option]',{hasText:'Circle'}).first().click(); await h.wait(500); },
    h=>h.across(25), async h=>{ await h.p.locator('.vd-scene.active').click(); await h.key('Another like it').click(); }, async h=>{ await h.show(); await h.p.locator('.vd-open',{hasText:'Circle'}).first().click(); await h.wait(300); await h.across(75); },
    async h=>{ await h.show(); await h.key('change:2').click(); await h.wait(300); if(!await h.p.locator('.vid-dialog').count()) await h.key('swap').click(); await h.wait(500); await h.p.locator('.vid-dialog [role=option]',{hasText:'Wipe left'}).first().click(); },
    async h=>{ await h.show(); await h.p.locator('.vd-scene').nth(1).click(); // (a new scene goes in after the one that was chosen)
      await h.wait(300); for(let i=0;i<3;i++) await h.key('less').click(); }],
};
try {
  for (const [id,walk] of Object.entries(WALK)) {
    if (only.length&&!only.includes(id)) continue;
    const p=await page(), h=hands(p); await start(p,id);
    const n=(await now(p)).steps.length; assert.equal(walk.length,n,id+' has '+n+' steps');
    for (let i=0;i<n;i++) {
      const was=await now(p); assert.equal(was.at,i,id+' is at step '+(i+1)); await shot(p,id+'-'+(i+1)+'a');
      await walk[i](h).catch(async e=>{ await shot(p,id+'-fail'); throw new Error(id+' step '+(i+1)+': '+e.message); }); 
      await p.waitForFunction(i=>{ const t=window.S88Tutorial.now; return t.done[i]&&(t.at===i+1||t.phase==='end'); },i,{timeout:30000}).catch(async()=>{ await shot(p,id+'-fail'); throw new Error(id+' step '+(i+1)+' was not counted: '+await p.locator('.tut').innerText()); });
      await p.waitForTimeout(250); await shot(p,id+'-'+(i+1)+'b');
    }
    assert.equal((await now(p)).phase,'end'); await h.stop(); console.log('ok   '+id+', '+n+' steps'); await p.close();
  }
  if (!only.length||only.includes('card')) {
    const p=await page(), h=hands(p); await start(p,'acid');
    await h.slide('.raw-bpm-isl',124); await p.waitForFunction(()=>S88Tutorial.now.at===1);
    await p.locator('[aria-label^="Undo (Cmd"]').click(); await p.waitForFunction(()=>S88Tutorial.now.at===0&&!S88Tutorial.now.done[0]); // (one press: the arrows on a slider are one step of Undo)
    await p.waitForTimeout(400);
    await h.slide('.raw-bpm-isl',124); await p.waitForFunction(()=>S88Tutorial.now.at===1);
    // it is there again after a reload, on the same song, and does not take the focus
    await p.waitForTimeout(1500); await p.reload(); await p.waitForFunction(()=>window.S88Tutorial?.now?.phase==='step'&&S88Tutorial.now.at===1,null,{timeout:60000}); assert.equal(await p.evaluate(()=>!!document.activeElement.closest('.tut')),false);
    // the keyboard: F8 goes to the card and back
    await p.locator('#wb-repl-inp').focus(); await p.keyboard.press('F8'); assert(await p.evaluate(()=>!!document.activeElement.closest('.tut'))); await p.keyboard.press('F8'); assert.equal(await p.evaluate(()=>document.activeElement.id),'wb-repl-inp');
    // closed and opened again it goes on; a song with notes is asked about
    await p.locator('.tut-x').click(); assert.equal(await p.locator('.tut').count(),0); await p.evaluate(()=>{location.hash='#/open/tutorial/acid';}); await p.waitForFunction(()=>S88Tutorial.now?.phase==='step'&&S88Tutorial.now.at===1);
    await h.clip(1,3); await h.note(60,1); await h.shut(); const song=await p.evaluate(()=>S88.song.id);
    await p.evaluate(()=>{location.hash='#/open/tutorial/rock';}); await p.waitForFunction(()=>S88Tutorial.now?.phase==='ask'); assert.equal(await p.evaluate(()=>S88.song.id),song); await shot(p,'card-ask');
    await p.locator('.tut-foot button',{hasText:'Start in a new song'}).click(); await p.waitForFunction(()=>S88Tutorial.now.phase==='step'); assert.notEqual(await p.evaluate(()=>S88.song.id),song);
    await p.locator('[aria-label^="Undo (Cmd"]').click(); await p.waitForFunction(()=>S88Tutorial.now.phase==='ask'); assert.equal(await p.evaluate(()=>S88.song.id),song,'Undo brings the song back');
    // its script, changed in the source editor and run
    await p.evaluate(()=>S88Tutorial.open({id:'return',source:'let tutorial = {title: "Mine", about: "a", finish: "b", steps: [{goal: "g", ask: "a", at: "#/", chek: 1}]}'})); await p.waitForFunction(()=>S88Tutorial.now.phase==='bad'); assert.match(await p.locator('.tut-ask').innerText(),/no field called chek/);
    console.log('ok   the card'); await p.close();
  }
  if (!only.length||only.includes('phone')) { // every step's place, on a phone: marked, and clear of the card
    for (const id of Object.keys(WALK).filter(k=>!process.env.ID||k===process.env.ID)) {
      const p=await page({viewport:{width:390,height:780},hasTouch:true,isMobile:true}), h=hands(p); await start(p,id); const n=(await now(p)).steps.length, missing=[];
      for (let i=0;i<n;i++) { await h.show().catch(e=>missing.push((i+1)+': '+e.message)); await shot(p,'phone-'+id+'-'+(i+1)); if(id==='mirror'){ await WALK[id][i](h).catch(async e=>{ await shot(p,'phone-fail'); throw new Error('mirror step '+(i+1)+' on a phone: '+e.message); }); await p.waitForFunction(i=>S88Tutorial.now.done[i]&&(S88Tutorial.now.at>i||S88Tutorial.now.phase==='end'),i); } // (each scene is made from the one before)
        else if(await p.evaluate(()=>S88Tutorial.now.phase)==='step') await p.locator('.tut-foot button',{hasText:/Skip|Next|Finish/}).click(); await p.waitForTimeout(150); }
      assert.deepEqual(missing,[],id+' on a phone'); await p.close();
    }
    console.log('ok   on a phone');
  }
  assert.deepEqual(errors,[]);
} finally { await b.close(); }
