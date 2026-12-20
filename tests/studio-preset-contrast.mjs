// Exercise the drum track's Load preset picker and the native sound menu.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(process.argv[2]||'http://localhost:8088/');
  const check=async selector=>{
    const labels=page.locator(selector);
    await labels.first().waitFor({state:'attached'});
    const failures=await labels.evaluateAll(elements=>{
      const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((y,n,i)=>{
        const v=n/255;
        return y+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      },0);
      return elements.filter(el=>{
        let bg=el;
        while(bg.parentElement&&getComputedStyle(bg).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(bg).backgroundImage==='none')bg=bg.parentElement;
        const style=getComputedStyle(bg);
        const colors=style.backgroundImage.match(/rgb\([^)]+\)/g)||[style.backgroundColor];
        const ink=luminance(getComputedStyle(el).webkitTextFillColor);
        return colors.some(color=>{
          const paper=luminance(color);
          return (Math.max(ink,paper)+.05)/(Math.min(ink,paper)+.05)<4.5;
        });
      }).map(el=>el.textContent.slice(0,40));
    });
    assert.deepEqual(failures,[],selector);
  };
  await page.getByText('SND',{exact:true}).first().click();
  await check('.n9-toolbar select,.n9-toolbar option');
  await page.getByText('Track rows',{exact:true}).click();
  const preset=page.locator('[title="Browse Presets"]').first();
  await preset.hover();
  await check('.pick-btn-lbl');
  await preset.click();
  await page.locator('.pk-card').first().hover();
  await check('.pk-card-nm,.pk-card-sub,.pk-tab,.pk-search,.pk-title');
}finally{await browser.close();}
