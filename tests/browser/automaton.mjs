// S88_ENGINE_DIR=build/mine SHOTS=build/mine node tests/browser/run.mjs automaton.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/mine'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function check(width, height, preset) {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
  await page.goto(site + '#room/in@' + preset);
  await whole(page);
  const p = held(page, 'room');
  await p.ready();
  const run = (id, args = {}) => p.evaluate(async ([id, args]) => {
    if (await S88C.exec(id, args) === false) throw new Error(id + ' ' + S88C.whyNot(id, args));
  }, [id, args]);
  const shot = async name => {
    await p.waitForFunction(() => !S88Table.page.room.state.goal);
    await p.waitForTimeout(400);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(shots, `automaton-browser-${name}-${width}.png`) });
  };
  await p.waitForFunction(() => S88Table.page.stand.grips(0).length === 12);
  const count = preset === 'round-of-three' ? 3 : 1;
  assert.equal(await p.evaluate(() => S88App.tabletop().things.filter(t => t.kind === 'automaton').length), count);
  assert(await p.locator('.tb-keys').isVisible());
  if (count === 1) await p.waitForSelector('.tb-title');
  if (preset === 'recital') {
    await shot('lamp');
    const set = (key,value) => run('room.set',{slot:0,key,value});
    const face = () => p.evaluate(() => {
      const g = S88Table.page.stand.grips(0);
      const r = document.querySelector('.tb canvas').getBoundingClientRect();
      return Object.fromEntries(g.map(({dial,xy:[x,y],to,tap}) =>
        [dial,{x,y,drag:!!to && !tap,inside:x>8 && y>8 && x<r.width-8 && y<r.height-8}]));
    });
    const open = await face();
    for(const k of ['SIZE','BACK','JAW','NOSE','TIP','LIPS','VOWEL','HEARS']) {
      assert(open[k].inside && open[k].drag, k+' is reachable');
    }
    assert(open.LIPS.x-open.HEARS.x > (phone ? 195 : 285), 'the head fills the near view');
    for(const [i,name] of ['eh','ee','oh','oo'].entries()) {
      await set('VOWEL',25*(i+1));
      await shot(name);
      if(name==='ee') assert((await face()).JAW.y < open.JAW.y-12,'Ee lifts the jaw');
    }
    await set('SIZE',100);
    await set('LIPS',100);
    await set('TIP',100);
    await set('NOSE',100);
    await shot('closed');
    const shut = await face();
    assert(shut.SIZE.x < open.SIZE.x && shut.NOSE.y < open.NOSE.y);
    assert(shut.LIPS.y > open.LIPS.y && shut.TIP.y < open.TIP.y);
    for(const key of ['LIPS','TIP','NOSE','VOWEL']) await set(key,0);
    await set('SIZE',70);
    await p.waitForTimeout(450);
    const [x, y, dx, dy] = await p.place(() => {
      const g = S88Table.page.stand.grips(0).find(g => g.dial === 'JAW');
      const r = document.querySelector('.tb canvas').getBoundingClientRect();
      return [r.left + g.xy[0], r.top + g.xy[1], g.to[0] - g.xy[0], g.to[1] - g.xy[1]];
    });
    const jaw = () => p.evaluate(() => S88Tabletop.value(S88App.tabletop().things[0], 'JAW'));
    const before = await jaw(), cdp = phone && await page.context().newCDPSession(page);
    const touch = (type, i) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: i == null ? [] : [{ x: x + dx*i/20, y: y + dy*i/20, id: 1 }] });
    if (phone) await touch('touchStart', 0);
    else { await page.mouse.move(x, y); await page.mouse.down(); }
    await p.waitForTimeout(900);
    for (let i = 1; i <= 6; i++) {
      if (phone) await touch('touchMove', i);
      else await page.mouse.move(x + dx*i/20, y + dy*i/20);
    }
    if (phone) await touch('touchEnd'); else await page.mouse.up();
    assert(await jaw() > before + 5);
    await run('transport.play');
    await p.waitForFunction(() => {
      const q = S88Tabletop.more(S88.status?.tabletop,0);
      return q?.[44]>30 && q[0]>0 && q[34]>0 && q.length>=51;
    });
    await run('room.unpin', { slot: 0, step: 0 });
    assert.equal(await p.evaluate(() => S88App.tabletop().things[0].pins.length), 31);
    await run('room.set', { slot: 0, key: 'CRANK', value: 84 });
    await shot('hurried');
    await p.locator('.tb-title').click();
    await shot('standing');
  } else if (count === 3) {
    await run('transport.play');
    await p.waitForFunction(() => S88.status?.tabletop?.things?.filter(t => t?.[0] > 0).length === 3);
    await shot('trio');
  } else {
    assert.equal(await p.evaluate(() => S88App.tabletop().thrown.length), 6);
    await run('transport.play');
    await run('room.throw', { slot: 0, what: 'brick', one: 0 });
    await p.waitForFunction(() => !S88Table.page.stand.grips(0).some(g => g.dial === 'JAW') && S88.status?.tabletop?.things[0]?.[9] & 1);
    await shot('broken');
    await run('room.mend', { slot: 0 });
    await p.waitForFunction(() => S88Table.page.stand.grips(0).some(g => g.dial === 'JAW'));
    await shot('mended');
  }
  await run('transport.stop');
  await page.close();
}
try {
  for (const [w,h] of [[1280,900],[390,844]]) for (const preset of ['recital','round-of-three','encore']) await check(w,h,preset);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
