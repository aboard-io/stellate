// What the scripts for the loop studios share: one opened as a room, at a phone's size or a desk's, with its errors gathered.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room, whole, held} from './room.mjs';

export const browser = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
export const errors = [];
/** a context keeps its drafts, so a second page in it is a second visit */
export const phone = (o={}) => browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,...o});
export const desk = (o={}) => browser.newContext({viewport:{width:1280,height:900},...o});
/** a control in one studio has opened another */
export const moved = async (page,id) => { await page.moved('studio:'+id); await opened(page,id); };
/** a page sent to a studio by one of the addresses it has: that studio's room, to hold it by */
export async function arrived(page,id) { await whole(page); const p=held(page,'studio:'+id); await p.moved('studio:'+id); await opened(p,id); return p; }
const opened = (page,id) => page.waitForFunction(id=>window.S88LoopStudio?.open===id && S88LoopStudio.at,id,{timeout:90000});
export async function open(context,id) {
  const page=await context.newPage();
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text())) errors.push(m.text());});
  const p=await room(context,'studio:'+id,{page,errors}); await opened(p,id); return p;
}
/** fn runs in the page with the kernel's song and where the hand is */
export const ask = (page,fn,arg) => page.evaluate(([src,arg])=>{
  const w=S88LoopStudio.kernel, at=S88LoopStudio.at, song=w.S88.song, E=w.S88Edits;
  const scene=at?.section!=null?E.sceneOf(song,at.section):null, pattern=scene?song.tracks[at.t].patterns[scene.pats[at.t]]:null;
  return (0,eval)('('+src+')')({w,at,song,E,A:w.S88App,M:w.S88,pattern},arg);
},[fn.toString(),arg]);
/** the page paints what changed on its next frame */
export const frame = page => page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(ok,20)))));
/** the loudest it gets while we wait: the samples come in after the page */
export async function sounds(page,ms=15000) {
  const until=Date.now()+ms; let top=0;
  while (Date.now()<until && top<.01) { top=Math.max(top,await ask(page,({M})=>Math.max(...M.masterLR))); await page.waitForTimeout(40); }
  return top;
}
/** every button, slider and list shown is big enough for a finger, and the page is no wider than the phone */
export async function fits(page) {
  const {small,wide}=await page.evaluate(()=>{
    const small=[];
    for (const el of document.querySelectorAll('.lp :is(button,select,summary,input,.lp-slider)')) {
      const r=el.getBoundingClientRect();
      if (!r.width || el.closest('.lab-piano') || getComputedStyle(el).visibility==='hidden') continue; // (black keys are narrow, as on a piano)
      if (r.height<43.5 || r.width<(el.matches('.lp-step')?41:43.5)) small.push((el.getAttribute('aria-label')||el.textContent)+' '+Math.round(r.width)+'x'+Math.round(r.height));
    }
    return {small,wide:document.documentElement.scrollWidth-innerWidth};
  });
  assert.deepEqual(small,[],'too small for a finger'); assert.ok(wide<=0,'wider than the phone by '+wide);
}
/** every control has a name a screen reader can say */
export async function named(page) {
  const bare=await page.evaluate(()=>[...document.querySelectorAll('.lp :is(button,select,input,[role=slider],[role=application])')]
    .filter(el=>el.offsetParent && !(el.getAttribute('aria-label')||el.textContent.trim()||el.closest('label')?.textContent.trim())).map(el=>el.outerHTML.slice(0,120)));
  assert.deepEqual(bare,[],'no name');
}
/** a drag from the middle of an element, by so many pixels */
export async function drag(page,target,dx,dy) {
  await target.scrollIntoViewIfNeeded(); const r=await target.boundingBox(), x=r.x+r.width/2, y=r.y+r.height/2;
  await page.mouse.move(x,y); await page.mouse.down(); await page.mouse.move(x+dx,y+dy,{steps:8}); await page.mouse.up();
}
export async function done(name) { assert.deepEqual(errors,[]); await browser.close(); console.log(name); process.exit(0); }
