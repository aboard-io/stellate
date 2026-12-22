// The instrument window and the patch view: the window leaves the timeline in reach and gives the focus back; a patch is
// joined by hand, by keys and from the list, a signal only from an output to an input and a joint only between two ports.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b=await chromium.launch();
const set=()=>{ window.told=[]; const s=window.spec={name:'patch',parts:[
  {id:'a',name:'BOW',outs:[{id:'o',name:'Out'}],ports:[{id:'p',name:'Hair'}]},
  {id:'b',name:'STRING',ins:[{id:'i',name:'Pitch'}],outs:[{id:'o',name:'Out'}],ports:[{id:'p',name:'Side'}]},
  {id:'c',name:'BODY',life:'instrument',ins:[{id:'i',name:'Size'}],ports:[{id:'p',name:'Bridge'}]}],cables:[],joints:[]};
  s.on=c=>{ told.push(c); if (c.what==='cable') s.cables.push({id:'c'+told.length,from:c.from,to:c.to,amount:50}); if (c.what==='joint') s.joints.push({id:'j'+told.length,a:c.a,b:c.b,amount:50}); if (c.what==='remove') { s.cables=s.cables.filter(x=>x.id!==c.id); s.joints=s.joints.filter(x=>x.id!==c.id); } if (/cable|joint|remove/.test(c.what)) S88Kit.update(document.querySelector('.kw .kp'),{...s}); };
  S88Window.open({id:'x',title:'BOWED',track:1,mount:body=>{ const el=document.createElement('div'); body.append(el); S88Kit.mount(el,s); return {close(){ window.shut=true; }}; }}); };
try {
  const p=await b.newPage({viewport:{width:1280,height:800}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.goto(studio('index.html')+'#/'); await p.waitForFunction(()=>window.S88SplHome&&S88SplHome.ui.ready&&window.S88Patch,null,{timeout:60000}); await p.waitForSelector('.track-cell');
  const wait=async f=>{ await p.waitForFunction(f,null,{timeout:5000}); };
  await p.evaluate(()=>{ const x=document.querySelector('.app button'); x.id='opener'; x.focus(); }); await p.evaluate(set);
  // the window: under it the page is shorter, not hidden
  const box=()=>p.evaluate(()=>({app:document.querySelector('.app').getBoundingClientRect().bottom,win:document.querySelector('.kw').getBoundingClientRect().top,h:document.querySelector('.kw').offsetHeight}));
  let r=await box(); assert(Math.abs(r.app-r.win)<2,JSON.stringify(r));
  await p.locator('.kw-edge').focus(); await p.keyboard.press('ArrowUp'); assert.equal((await box()).h,r.h+24);
  await p.keyboard.press('F6'); assert(await p.evaluate(()=>!document.querySelector('.kw').contains(document.activeElement))); await p.keyboard.press('F6'); assert(await p.evaluate(()=>document.querySelector('.kw')===document.activeElement));
  // by keys: an output, then the input
  await p.locator('[data-k="outa.o"]').focus(); await p.keyboard.press('Enter');
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.kp-so.is-open')].map(x=>x.dataset.k)),['inb.i','inc.i']);
  await p.locator('[data-k="inb.i"]').focus(); await p.keyboard.press('Enter'); assert.deepEqual(await p.evaluate(()=>told[0]),{what:'cable',from:'a.o',to:'b.i'});
  // Escape lets a held one go, and the window stays
  await p.locator('[data-k="outa.o"]').focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.kp-so.is-held').count(),0); assert.equal(await p.locator('.kw').count(),1);
  // by hand: port to port is a joint, port to input is nothing
  const drag=async(a,z)=>{ const at=async k=>{ const x=await p.locator('[data-k="'+k+'"] i').boundingBox(); return [x.x+x.width/2,x.y+x.height/2]; }; const [x,y]=await at(a),[X,Y]=await at(z); await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+20,y+20); await p.mouse.move(X,Y,{steps:4}); await p.mouse.up(); };
  await drag('portb.p','portc.p'); assert.deepEqual(await p.evaluate(()=>told.at(-1)),{what:'joint',a:'b.p',b:'c.p'});
  const n=await p.evaluate(()=>told.length); await drag('porta.p','inc.i'); assert.equal(await p.evaluate(()=>told.length),n);
  assert.equal(await p.locator('.kp-join.is-cable').count(),1); assert.equal(await p.locator('.kp-join.is-joint').count(),1);
  // the list: an amount, a join and its end
  await p.locator('[data-k=vlist]').click(); const amt=p.locator('.kp-amt').first(); await amt.focus(); await p.keyboard.press('ArrowRight'); assert.equal(await p.evaluate(()=>told.at(-1).value),51);
  await p.locator('.kp-row .p-btn').last().click(); assert.equal(await p.evaluate(()=>told.at(-1).what),'remove');
  await p.locator('[data-k=from]').selectOption('port a.p'); await p.locator('[data-k=to]').selectOption('port b.p'); await p.locator('[data-k=add]').click(); await wait(()=>told.at(-1).what==='joint');
  // closed: the content is told, the page is whole, the focus is where it was
  await p.locator('.kw [data-k=close]').focus(); await p.keyboard.press('Escape'); assert.equal(await p.locator('.kw').count(),0); assert(await p.evaluate(()=>window.shut&&document.activeElement.id==='opener'&&document.querySelector('.app').offsetHeight===innerHeight));
  // on a phone: the whole page, and the list first
  await p.setViewportSize({width:390,height:844}); await p.evaluate(set); r=await p.evaluate(()=>{ const k=document.querySelector('.kw').getBoundingClientRect(); return [k.width,k.height,!!document.querySelector('.kp-list'),document.querySelector('.kw-pane').scrollWidth]; }); assert.deepEqual(r,[390,844,true,390]);
  // an instrument's own controls have a row; one that stands alone takes the others' place, and each is told it closed
  const win=await p.evaluate(()=>{ for (const w of S88Window.list()) S88Window.close(w.id); window.gone=[]; const one=(id,alone)=>S88Window.open({id,title:'W'+id,track:id,alone,bar:e=>{ e.innerHTML='<button class="p-btn">P'+id+'</button>'; },mount:()=>({close(){ gone.push(id); }})}); const bars=()=>[...document.querySelectorAll('.kw-bar')].filter(x=>!x.hidden).map(x=>x.textContent).join();
    one(1); one(2); const two=[S88Window.list().length,bars()]; one(3,true); const r=[two,S88Window.list().map(x=>x.id),bars(),gone.slice(),document.querySelectorAll('.kw').length]; one(4,true); r.push(gone.slice(),S88Window.current().id); S88Window.close('4'); r.push(document.querySelectorAll('.kw').length,gone.length); return r; });
  assert.deepEqual(win,[[2,'P2'],['3'],'P3',[1,2],1,[1,2,3],'4',0,4]);
  assert.deepEqual(errors,[]); console.log('ok   the instrument window and the patch view');
} finally { await b.close(); }
