// S88_ENGINE_DIR=build/mine SHOTS=build/mine node tests/browser/run.mjs robot.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/mine'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function check(width, height, preset) {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
  await page.goto(site + '#room/in@' + preset);
  await page.waitForFunction(() => window.S88Surface?.whole, null, { polling: 250, timeout: 180000 });
  const p = held(page, 'room');
  page.setDefaultTimeout(90000);
  await p.ready();
  const run = (id, args = {}) => p.evaluate(async ([id, args]) => {
    if (await S88C.exec(id, args) === false) throw new Error(id + ' ' + S88C.whyNot(id, args));
  }, [id, args]);
  const shot = async name => {
    await p.waitForFunction(() => !S88Table.page.room.state.goal);
    await p.waitForTimeout(400);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(shots, `robot-browser-${name}-${width}.png`) });
  };
  await p.waitForFunction(() => S88Table.page.stand.grips(0).filter(g => g.remove != null).length === 10, null, { polling: 250, timeout: 120000 });
  assert.equal(await p.evaluate(() => S88App.tabletop().things[1].kind),'piano');
  if (preset === 'two-hands') {
    await p.evaluate(() => S88Table.page.stand.goNear(0,true));
    await shot('hands');
    const cdp = phone && await page.context().newCDPSession(page);
    const drag = async (what,release) => {
      const [x,y,dx,dy] = await p.place(what => {
        const g=S88Table.page.stand.grips(0).find(g=>g.dial===what || g.remove===what);
        const r=document.querySelector('.tb canvas').getBoundingClientRect();
        return [r.left+g.xy[0], r.top+g.xy[1], g.to ? g.to[0]-g.xy[0] : 0, g.to ? g.to[1]-g.xy[1] : -70];
      },what);
      const pointer=async (type,u)=>{
        const d=Math.hypot(dx,dy), point={x:x+dx*u/d,y:y+dy*u/d};
        if(phone) return cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{...point,id:1}]});
        if(type==='touchEnd') return page.mouse.up();
        await page.mouse.move(point.x,point.y);
        if(type==='touchStart') await page.mouse.down();
      };
      await pointer('touchStart',0);
      await p.waitForTimeout(1200); // allow crowded grips to separate under the finger
      for(let d=5;d<=55;d+=5) await pointer('touchMove',d);
      if(release) await release();
      await pointer('touchEnd',55);
    };
    const right=()=>p.evaluate(()=>S88Tabletop.value(S88App.tabletop().things[0],'RIGHT'));
    await drag('RIGHT',async()=>assert(await right()>50));
    assert.equal(await right(),50);
    await p.evaluate(()=>S88Table.page.stand.goNear(0,true));
    await p.waitForFunction(()=>!S88Table.page.room.state.goal);
    await drag(1);
    await p.waitForFunction(()=>S88App.tabletop().things[0].worn?.some(([what,j])=>what==='finger'&&j===1));
    await run('room.mend',{slot:0});
    await run('transport.play');
    await p.waitForFunction(()=>S88Tabletop.more(S88.status.tabletop,1)?.slice(0,88).some(v=>v&64));
  } else if (preset === 'castors') {
    await run('transport.play');
    await p.waitForFunction(()=>S88.status?.tabletop?.things[1]?.[13]>12);
    await shot('reaching');
  } else if (preset === 'four-hands') {
    await run('transport.play');
    await p.waitForFunction(()=>S88.status?.tabletop?.things[2]?.[0]>0 && S88Tabletop.more(S88.status.tabletop,0)?.[32]>0);
    await shot('duet');
  } else {
    await run('transport.play');
    await p.waitForFunction(()=>S88Tabletop.more(S88.status.tabletop,0)?.[33]&1);
    await run('room.throw',{slot:0,what:'brick',one:1});
    await p.waitForFunction(()=>S88.status?.tabletop?.things[0]?.[9]>0);
    await shot('broken');
    await run('room.mend',{slot:0});
    await p.waitForFunction(()=>S88.status.tabletop.things[0][9]===0);
  }
  await run('transport.stop');
  await page.close();
}
try {
  for(const [w,h] of [[1280,900],[390,844]]) for(const preset of ['two-hands','four-hands','duck','castors']) await check(w,h,preset);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
