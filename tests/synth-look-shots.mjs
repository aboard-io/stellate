// node tests/synth-look.test.mjs --pictures && node tests/synth-look-shots.mjs
import {launch} from '../plugins/browser.mjs';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
/** @typedef {{new(size:{width:number,height:number}):Picture,sync:{read(data:Buffer):Picture,write(image:Picture):Buffer}}} PngCodec */
/** @param {unknown} bundle @returns {bundle is {PNG:PngCodec}} */
function hasPng(bundle) {
  return !!bundle && typeof bundle==='object' && 'PNG' in bundle && typeof bundle.PNG==='function' && 'sync' in bundle.PNG;
}
const utils=createRequire(import.meta.url)('playwright-core/lib/utilsBundle');
if (!hasPng(utils)) throw Error('Missing PNG codec');
const {PNG}=utils;
const browser=await launch();
const go = (/** @type {PlugBrowserPage} */ page, /** @type {string} */ query) => page.goto(new URL('./synth-look.html?'+query,import.meta.url).href);
const out='build/shots/';
try {
  const page = await browser.newPage();
  page.on('pageerror',e=>console.error(e.stack));
  page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
  for(const [width,height] of /** @type {const} */ ([[1440,900],[390,844]])) {
    await page.setViewportSize({width,height});
    for(const [query,name] of /** @type {const} */ ([['n=1','one'],['id=quintet&close','close'],['id=cabinet-15','patch'],['id=silverfish','steps'],['n=6','six'],['n=20','twenty']])){
      await go(page,query);
      await page.evaluate(()=>window.synthLookShot.draw());
      await page.screenshot({path:out+name+'-'+width+'.png'});
      console.log(name,width);
      if(width===390 && query.startsWith('n=') && !process.argv.includes('--quick')) console.log(await page.evaluate(()=>window.synthLookShot.measure()));
    }
  }
  if (!process.argv.includes('--quick')) {
    const width=240,height=160,cols=21;
    await page.setViewportSize({width,height});
    await go(page,'empty');
    const ids=await page.evaluate(()=>Object.keys(window.synthLookShot.panels)), all=new PNG({width:width*cols,height:height*Math.ceil(ids.length/cols)});
    for(const [i,id] of ids.entries()) {
      if(i && i%cols===0) await go(page,'empty');
      const data=await page.evaluate(id=>{const {show,draw,canvas}=window.synthLookShot;show([id],false,true);draw();return canvas.toDataURL().split(',')[1];},id);
      if (!data) throw Error('No image for '+id);
      const tile=PNG.sync.read(Buffer.from(data,'base64'));
      // The room may reduce its supersampling on a slow device.
      const scale=tile.width/width;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let c=0;c<4;c++){
        const sample=(/** @type {number} */ u, /** @type {number} */ v)=>{
          const value=tile.data[4*(Math.floor((y+v)*scale)*tile.width+Math.floor((x+u)*scale))+c];
          if (value===undefined) throw Error('Outside tile '+id);
          return value;
        };
        const dest=4*((Math.floor(i/cols)*height+y)*all.width+(i%cols)*width+x)+c;
        all.data[dest]=(sample(.25,.25)+sample(.75,.25)+sample(.25,.75)+sample(.75,.75))/4;
      }
    }
    writeFileSync(out+'all.png',PNG.sync.write(all));
    console.log(ids.length,'pictures');
  }
} finally {await browser.close();}
