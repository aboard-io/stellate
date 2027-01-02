// FEVER's panel (ui/kit/classics/fever.js) in the page: its filters, its temperature and a step of its arpeggio taken hold of by hand and by key; a route of the
// crossbar made, changed and taken out; one step of undo each time; its light still in silence and drawn while it sounds; every program a patch; and the
// same crossbar pulled on a phone. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const pics=process.env.PICTURES, browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--mute-audio']});
/** @type {string[]} */ const errors=[];
// (what is asked of the page is said in words, since its own names are the page's)
const ROUTES=`(()=>{ const by=new Map(S88Hosts.params(S88.song,S88RackStudio.state.track).map(q=>[(/\\.i_(\\w+)\\./.exec(q.key)||[])[1],q.value/(q.scale||1)])); return Array.from({length:16},(_,i)=>['from','to','by'].map(n=>Math.round(100*by.get(n+(i+1)))/100)).filter(r=>r[0]&&r[1]&&r[2]); })()`;
const MISSING=`(()=>{ const box=document.querySelector('.cl-face'); return S88RackStudio.state.classic.spec.controls.filter(c=>!box.querySelector('[data-rk-node$=".i_'+c.k+'"], [data-cl-pick*=".i_'+c.k+'."]')).map(c=>c.k); })()`;
const FRAMES=`[...document.querySelectorAll('[data-dp-frames]')].map(e=>e.dataset.dpFrames).join()`, OVER='S88RackStudio.state.classic.spec.lay?.over||[]', SOUNDS='S88True.sounds(S88RackStudio.state.track)';

/** a page with the instrument in it, and hands on it @param {{ viewport: { width: number, height: number }, isMobile?: boolean, hasTouch?: boolean, deviceScaleFactor?: number }} size @param {boolean} phone */
async function open(size, phone) {
  const c=await browser.newContext({serviceWorkers:'block',...size}), p=await room(c,'rack:fever',{errors});
  await p.waitForSelector('.sc-scene'); await p.waitForFunction('!S88RackStudio.state.busy'); await p.waitForTimeout(400);
  /** what one of its values is @param {string} k @returns {Promise<number>} */ const val=k=>p.evaluate(`(()=>{ const q=S88Hosts.params(S88.song,S88RackStudio.state.track).find(x=>x.key.includes('.i_${k}.')); return q.value/(q.scale||1); })()`);
  /** its routes: mover, what is moved, how far @returns {Promise<number[][]>} */ const routes=()=>p.evaluate(ROUTES);
  /** the route from F to T @param {number} f @param {number} t */ const route=async (f,t)=>(await routes()).find(r=>r[0]===f&&r[1]===t)?.[2]??0;
  /** where mover F (1 to 12) meets what is moved T (1 to 16), in the window @param {number} f @param {number} t @returns {Promise<[number, number]>} */
  const at=async (f,t)=>{ const hole=p.locator('[data-fv="bar"] svg > g:first-child circle').nth(phone?(f-1)*16+t-1:(t-1)*12+f-1); await hole.evaluate((/** @type {Element} */ e)=>e.scrollIntoView({block:'center'})); await p.waitForTimeout(80); const r=await hole.boundingBox(); return [r.x+r.width/2,r.y+r.height/2]; };
  /** @param {number} x @param {number} y @param {number} dx @param {number} dy */
  const pull=async (x,y,dx,dy)=>{ await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+dx,y+dy,{steps:6}); await p.mouse.up(); await p.waitForTimeout(80); };
  /** @returns {Promise<number>} */ const depth=()=>p.evaluate('S88Doc.history.length');
  const undo=async ()=>{ await p.evaluate('S88Doc.undo()'); await p.waitForTimeout(150); };
  return {c,p,val,routes,route,at,pull,depth,undo};
}
try {
  const {c,p,val,routes,route,at,pull,depth,undo}=await open({viewport:{width:1440,height:1180}},false);
  assert.deepEqual(await p.evaluate(OVER),[],'everything has its room');
  /** @type {Array<[string, number, number, string]>} */ const PULLS=[['cut1',-90,0,'cutoff1'],['cut2',-80,0,'cutoff2'],['heat',0,-50,'heat'],['step1',0,-15,'force2']];
  for (const [g,dx,dy,k] of PULLS) {
    const grip=p.locator(`[data-sc="${g}"]`), was=await val(k), n=await depth(), b=await grip.locator('.sc-hit').boundingBox(), from=await grip.getAttribute('transform');
    await pull(b.x+b.width/2,b.y+b.height/2,dx,dy); assert.notEqual(await val(k),was,`${g} moves ${k}`); assert.equal(await depth(),n+1,`${g} is one step of undo`); assert.notEqual(await grip.getAttribute('transform'),from,`${g} goes with the hand`);
    await undo(); assert.equal(await val(k),was,`${g} undone`);
    await grip.focus(); await p.keyboard.press(dx?'ArrowLeft':'ArrowUp'); await p.waitForTimeout(60); assert.notEqual(await val(k),was,`${g} by key`); await undo(); assert.equal(await val(k),was);
  }
  { const was=await val('long3'); await p.locator('[data-sc="step2"]').click(); await p.waitForTimeout(80); assert.notEqual(await val('long3'),was,'a press changes how long a step is'); await undo(); assert.equal(await val('long3'),was); }
  // a route that was not there: LFO 1 to the first filter's cutoff; then the other way; then none
  { const was=await routes(), n=await depth(), [x,y]=await at(4,10); assert.equal(await route(4,10),0); await pull(x,y,0,-40);
    assert(await route(4,10)>0.2,'an empty crossing takes a route'); assert.equal(await depth(),n+1,'a route is one step of undo'); assert.equal((await routes()).length,was.length+1);
    await pull(x,y,0,80); assert(await route(4,10)<-0.2,'and the other way'); await undo(); await undo(); assert.deepEqual(await routes(),was,'and undone');
    await p.mouse.click(x,y); assert.deepEqual(await routes(),was,'a press alone changes nothing'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('PageUp'); await p.waitForTimeout(60); assert.equal(await route(5,10),0.25,'by key'); assert.match(await p.locator('[data-fv="bar"]').getAttribute('aria-valuetext'),/LFO 2 to CUT 1, 25/);
    await p.keyboard.press('Delete'); await p.waitForTimeout(60); assert.deepEqual(await routes(),was,'and taken out'); }
  assert.deepEqual(await p.evaluate(MISSING),[],'every control of its panel is there');
  // its light (a pull plays a note to hear it by; then a wire takes a moment to go cold)
  await p.waitForFunction('!'+SOUNDS,null,{timeout:20000}); await p.waitForTimeout(1500); const s0=await p.evaluate(FRAMES); await p.waitForTimeout(250); assert.equal(await p.evaluate(FRAMES),s0,'still in silence');
  await p.evaluate("S88SplHome.act({do:'toggle_play'})"); { const t0=Date.now(); while (await p.evaluate(FRAMES)===s0) { assert(Date.now()-t0<10000,'its light moves while it sounds'); await p.waitForTimeout(80); } } if (pics) await p.page.screenshot({path:join(pics,'fever.png')}); await p.evaluate('S88.stop()');
  /** @type {string[]} */ const names=await p.evaluate('S88RackStudio.state.classic.spec.programs.list'), /** @type {string[]} */ there=await p.evaluate('S88RackStudio.state.data.racks.map(r=>r.id)');
  assert.equal(new Set(names).size,16); assert.deepEqual(names.filter(x=>!there.includes(x)),[],'every program is a patch');
  console.log('ok desk'); await c.close();
  // a phone: one finger on the same crossbar, which is turned on its side
  const f=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true},true), wide=Number(await f.p.evaluate('document.documentElement.scrollWidth-innerWidth')); assert(wide<=0,'the page does not go sideways: '+wide);
  assert.deepEqual(await f.p.evaluate(OVER),[]); const [x,y]=await f.at(4,13); await f.pull(x,y,0,-40); assert(await f.route(4,13)>0.2,'LFO 1 to DRIVE, on a phone');
  if (pics) await f.p.page.screenshot({path:join(pics,'fever-phone.png')}); assert.deepEqual(errors,[]); console.log('ok phone'); await f.c.close();
} finally { await browser.close(); }
