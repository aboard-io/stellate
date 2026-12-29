import { chromium, home } from './site.mjs';
import assert from 'node:assert/strict';
/** @typedef {{
 *   S88Surface:{whole:unknown,visit(to:string,i:number):void,page:{g:{U:{writing?:object},paint():void}}},
 *   S88:{song:{tracks:{mode:number}[],sections:{scene:string}[],scenes:{id:string}[]},newPattern(name:string,len:number):object},
 *   S88App:{transforms:{current:object}}, S88Transforms:{preset(name:string):object},
 *   S88Doc:{dispatch(ops:unknown[]):boolean}, S88Ops:{set(path:(string|number)[],value:unknown):unknown}
 * }} Page */
const browser = await chromium.launch();
const failures = [];
try {
  for (const {width,height} of [{width:1366,height:800},{width:360,height:780}]) {
    const p = await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
    await p.goto(home());
    await p.waitForFunction(()=>{
      /** @param {unknown} w @returns {w is Page} */
      const ready=w=>typeof w==='object' && w!==null && 'S88Surface' in w;
      return ready(window) && !!window.S88Surface?.whole;
    },null,{timeout:60000});
    await p.evaluate(()=>{
      /** @param {unknown} w @returns {w is Page} */
      const ready=w=>typeof w==='object' && w!==null && 'S88Surface' in w;
      if(ready(window)) window.S88Surface.visit('song',0);
    });
    await p.waitForTimeout(600);
    await p.evaluate(()=>{
      /** @param {unknown} w @returns {w is Page} */
      const ready=w=>typeof w==='object' && w!==null && 'S88Surface' in w;
      if(!ready(window)) throw new Error('Arrange did not open');
      const {S88Surface:{page:{g}},S88:M,S88App:A,S88Transforms:T,S88Doc:Doc,S88Ops:O}=window;
      const t=M.song.tracks.findIndex(tr=>tr.mode===0);
      const scene=M.song.scenes.findIndex(sc=>sc.id===M.song.sections[0]?.scene);
      const notes=[60,64,67,65,62,64,62,60].map((n,i)=>({n,s:4*i,l:4,v:96}));
      if(!Doc.dispatch([O.set(['tracks',t,'patterns',0],{...M.newPattern('A',32),notes}),
        O.set(['tracks',t,'follow'],'OFF'),O.set(['sections',0,'bars'],2),
        O.set(['scenes',scene,'pats',t],0)])) throw new Error('Cannot set subject');
      A.transforms.current=T.preset('fugue-4');
      Object.assign(g.U,{t,k:0,tab:'notes',shut:false});
      Object.assign(g.U.writing ||= {},{on:true,tab:'transforms'});
      g.paint();
    });
    await p.waitForSelector('.nemore-tx .txg-board',{timeout:10000});
    for(const applied of [false,true]) {
      if(applied) await p.locator('.nemore-tx [data-k="tx-apply"]').click({timeout:5000});
      if(applied) await p.waitForSelector('.nemore-tx .txg-write',{timeout:5000});
      await p.waitForTimeout(500);
      const info=await p.evaluate(()=>{
        const box=(selector='')=>document.querySelector('.nemore-tx '+selector)?.getBoundingClientRect();
        const viewport=box('.wms'), board=box('.txg-board'), insp=box('.txg-insp');
        const labels=Array.from(document.querySelectorAll('.nemore-tx .txg-short'));
        return {top:board?.top,bottom:insp?.bottom,limit:Math.min(innerHeight,viewport?.bottom||0),
          rows:document.querySelector('.nemore-tx .txg-board')?.getAttribute('aria-rowcount'),
          min:Math.min(...labels.map(x=>parseFloat(getComputedStyle(x).fontSize)))};
      });
      console.log({width,applied,...info});
      if(info.rows!=='4'||info.min<12||!(info.top>=0 && info.bottom<=info.limit+1)) failures.push({width,applied});
    }
    await p.close();
  }
} finally { await browser.close(); }
assert.deepEqual(failures,[]);
