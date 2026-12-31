// node tools/video_thumbs.mjs [--missing]
// Use the same isolated 224 x 126 player as the unbuilt stage and preset grids.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {chromium,home} from '../tests/browser/site.mjs';

const root=new URL('../ui/kit/',import.meta.url);
const dir=new URL('video-thumbs/',root);
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({
  args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]
});
try{
  const page=await browser.newPage();
  await page.goto(home());
  await page.waitForFunction('window.S88Surface?.whole && !!window.S88Web');
  await page.evaluate('S88Surface.page.g.X.videoReady()');
  const ids=await page.evaluate(`(async()=>{
    if(!S88PictureGPU.compile().length) throw Error('WebGL 2 unavailable');
    window.sample=await S88PictureView.sampleSong();
    return [...Object.keys(S88VideoLab.kinds),
      ...S88VideoLab.presets.map((_,i)=>'preset-'+i)];
  })()`);
  if(!Array.isArray(ids)||!ids.length) throw Error('Missing video catalog');
  for(const id of ids){
    if(typeof id!=='string'||!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid thumbnail name');
    const file=new URL(id+'.webp',dir);
    if(existsSync(file)&&process.argv.includes('--missing')) continue;
    const url=await page.evaluate(
      `S88PictureView.portrait(sample,${JSON.stringify(id)}).toDataURL('image/webp',.84)`);
    if(typeof url!=='string'||!url.startsWith('data:image/webp;base64,')) throw Error(id);
    const bytes=Buffer.from(url.slice(url.indexOf(',')+1),'base64');
    writeFileSync(file,bytes);
    console.log(id,bytes.length);
  }
  writeFileSync(new URL('video-thumbs.json',root),JSON.stringify(ids)+'\n');
}finally{
  await browser.close();
}
