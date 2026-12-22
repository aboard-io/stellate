// The page's buttons and SYS's lists are readable (4.5 to 1) in each of the four themes.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(studio());
  await page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000});
  const check=async(selector,theme)=>{
    const labels=page.locator(selector);
    await labels.first().waitFor({state:'attached'});
    const failures=await labels.evaluateAll(elements=>{
      const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((y,n,i)=>{
        const v=n/255;
        return y+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      },0);
      return elements.filter(el=>el.offsetWidth&&!el.disabled&&el.textContent.trim()).filter(el=>{
        let bg=el;
        while(bg.parentElement&&getComputedStyle(bg).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(bg).backgroundImage==='none')bg=bg.parentElement;
        const style=getComputedStyle(bg);
        const colors=style.backgroundImage.match(/rgb\([^)]+\)/g)||[style.backgroundColor];
        const ink=luminance(getComputedStyle(el).webkitTextFillColor);
        return colors.some(color=>{
          const paper=luminance(color);
          return (Math.max(ink,paper)+.05)/(Math.min(ink,paper)+.05)<4.5;
        });
      }).map(el=>el.className+': '+el.textContent.trim().slice(0,30)).filter((x,i,a)=>a.indexOf(x)===i).slice(0,12);
    });
    assert.deepEqual(failures,[],theme);
  };
  await page.locator('button[title^="Songs, sounds, rooms"]').click();
  await page.locator('.sys-mod-row').first().waitFor();
  for(const theme of ['paper','chalk','slate','obsidian']){
    await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);
    await check('.p-btn:not(.t-green),.wb-row-lbl,.wb-row-cnt,.shelf-note,.sys-insp-title,.sys-insp-about',theme);
  }
}finally{await browser.close();}
