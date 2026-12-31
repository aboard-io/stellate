// Motion scripts draw a moving frame in the gallery.
//   node tests/browser/pictures.mjs [name ...]      SHOTS=folder keeps a picture of each
import { readdirSync, writeFileSync } from 'node:fs';
import { chromium, home, root } from './site.mjs';
import { whole } from './room.mjs';
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(root + 'ui/spl/pictures').filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 860 } }); let bad = 0;
await page.goto(home()); await whole(page); await page.evaluate(async () => { await window.S88Rooms.need('kernel.js', 'song-runner.js'); await window.S88Rooms.need('picture-page.js'); });
for (const name of names) try {
  const seen = await page.evaluate(async name => {
    const {cell,picture}=window.S88Songs;
    const r=await cell(await (await fetch('spl/pictures/'+name+'.spl')).text());
    if(!r.ok) throw Error('line '+r.line+': '+r.error);
    const frames=new Set();
    for(let step=1;step<16;step+=3) {
      const f=await picture(r.song,step);
      let hash=0;
      for(const x of f.px) hash=(hash*31+x)|0;
      frames.add(hash);
    }
    const f=await picture(r.song,6), c=document.createElement('canvas');
    c.width=f.w;c.height=f.h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.px),f.w,f.h),0,0);
    return {shot:c.toDataURL(),moves:frames.size>1};
  }, name);
  if (process.env.SHOTS) writeFileSync(process.env.SHOTS + '/' + name + '.png', Buffer.from(seen.shot.split(',')[1], 'base64'));
  if (!seen.moves) throw new Error('it does not move');
  console.log('ok   ' + name);
} catch (e) { bad++; console.log('FAIL ' + name + ': ' + String(e.message || e).split('\n')[0]); }
await browser.close(); process.exit(bad ? 1 : 0);
