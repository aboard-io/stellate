// The video: a scene's picture is drawn and drawn again when the scene changes, a change between scenes and a thing are
// chosen by picture, each edit is one step of undo, and all of it fits a phone.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch(), errors = [];
const open = async (w, hash, touch) => {
  const p = await b.newPage({ viewport: { width: w, height: 860 }, hasTouch: !!touch, isMobile: !!touch }); p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(studio(hash)); await p.waitForFunction(() => window.S88SplHome?.ui.ready, null, { timeout: 60000 }); return p;
};
/** the picture in an <img>: its address, and how many different colours are in it */
const look = (p, sel) => p.evaluate(async s => {
  const e = document.querySelector(s); if (!e || !e.src) return { src: '', colours: 0 };
  await e.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const g = c.getContext('2d'); g.drawImage(e, 0, 0);
  const d = g.getImageData(0, 0, 160, 90).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return { src: e.src, colours: seen.size };
}, sel);
const video = p => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('s88.home.video.v1')); return JSON.parse(JSON.stringify(s.scenes)); });
const drawn = (p, sel) => p.waitForFunction(s => { const e = document.querySelector(s); return e && e.src && e.complete; }, sel, { timeout: 30000 });
const undo = p => p.locator('button[title^="Undo" i]').first().click();
try {
  // the row on the timeline
  let p = await open(1280, '#/');
  const first = '.row-video .vr-scene[data-scene="0"] .vr-open img';
  await drawn(p, first); const was = await look(p, first); assert(was.colours > 12, 'a scene is a picture, not a blank: ' + was.colours + ' colours');
  assert.equal(await p.locator('.vr-scene[data-scene="0"] .vr-change').count(), 0, 'nothing comes before the first scene');
  await p.locator('.row-video [data-scene="0"] .vr-open').focus(); await p.keyboard.press('+');
  await p.waitForFunction(() => document.querySelector('.vr-scene small').textContent === '5 bars');
  await undo(p); await p.waitForFunction(() => document.querySelector('.vr-scene small').textContent === '4 bars');
  await p.locator('.row-video [data-scene="0"] .vr-open').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.vd-canvas');
  await p.waitForFunction(() => location.hash === '#/video/1');

  // a scene that changes has another picture
  const strip = '.vd-scene[data-scene="0"] img'; await drawn(p, strip); const before = (await look(p, strip)).src;
  await p.locator('.vd-eye[aria-label="Show THE TURTLE"]').click();
  await p.waitForFunction(([s, src]) => document.querySelector(s).src !== src, [strip, before]);
  await undo(p); await p.waitForFunction(([s, src]) => document.querySelector(s).src === src, [strip, before]);

  // how scene 2 comes in, by its picture, and one undo
  const mode = async () => (await video(p))[1].trans.mode, from = await mode();
  await p.locator('.vd-change').first().click(); await p.waitForSelector('.vid-dialog'); await p.waitForFunction(() => location.hash.includes('over=scene-change'));
  await drawn(p, '.vid-dialog .k-pick-opt img');
  const iris = p.locator('.vid-dialog .k-pick-opt', { hasText: 'Iris opens' }); await iris.scrollIntoViewIfNeeded(); await iris.dblclick();
  await p.waitForSelector('.vid-dialog', { state: 'detached' }); assert.equal(await mode(), 'IRIS IN');
  await p.waitForFunction(() => document.activeElement.dataset.key === 'change:1'); // (back where it was opened from)
  await undo(p); await p.waitForTimeout(200); assert.equal(await mode(), from, 'one undo');

  // a thing added without the mouse
  const n = (await video(p))[1].objects.length;
  await p.locator('.vd-list [data-key=add]').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.vid-dialog input');
  await p.locator('.vid-dialog input').first().focus(); await p.keyboard.type('sphere'); await p.waitForTimeout(300); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
  await p.waitForSelector('.vid-dialog', { state: 'detached' }); const now = (await video(p))[1].objects;
  assert.equal(now.length, n + 1, 'one more thing'); const id = now[n].id;
  await p.waitForFunction(i => document.activeElement.dataset.id === i, id); // (and it is in hand)
  await p.keyboard.press('Alt+ArrowUp'); await p.waitForTimeout(200); assert((await video(p))[1].objects.find(o => o.id === id).layer < now[n].layer, 'forward, into the layer in front');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.id), id, 'still in hand');
  await p.keyboard.press('Delete'); await p.waitForTimeout(200); assert.equal((await video(p))[1].objects.length, n);

  // moved by hand in the picture: one step
  await p.goto(studio('#/video/1/thing/3')); await p.waitForTimeout(500);
  const duck = async () => (await video(p))[0].objects.find(o => o.kind === 'SOLID3D').start.x, x = await duck(), r = await p.locator('.vd-canvas').boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height * .46); await p.mouse.down(); await p.mouse.move(r.x + r.width * .7, r.y + r.height * .46, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
  assert(await duck() > x + 10, 'it goes with the hand'); await undo(p); await p.waitForTimeout(200); assert.equal(await duck(), x, 'and back in one');

  // while a song plays the frames come first: nothing is drawn unless it must be, and then one at a time
  const cost = await p.evaluate(() => window.S88VideoPictures.stats); console.log('  small pictures: ' + cost.drawn + ' drawn, ' + (cost.ms / cost.drawn).toFixed(1) + ' ms each, the slowest ' + cost.worst.toFixed(1));
  await p.waitForTimeout(600); const still = await p.evaluate(() => window.S88VideoPictures.stats.drawn); await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => window.S88VideoPictures.stats.drawn), still, 'nothing is drawn twice'); await p.close();

  // a phone
  for (const hash of ['#/video/1/thing/3', '#/video/2/change', '#/video/1?over=add-to-scene', '#/video/2?over=scene-change']) {
    p = await open(390, hash, true); await p.waitForSelector(hash.includes('over') ? '.vid-dialog .k-pick-opt' : '.vd-canvas'); await p.waitForTimeout(400);
    const bad = await p.evaluate(dialog => { const box = document.querySelector(dialog ? '.vid-dialog' : '.vd'), out = [];
      for (const e of box.querySelectorAll('button,input,select,canvas,summary,[role=slider]')) { const q = e.getBoundingClientRect(); if (!q.width || e.closest('.vd-strip')) continue; if (q.left < -1 || q.right > 391) out.push(e.outerHTML.slice(0, 90)); if (e.matches('button') && q.height < 43.5) out.push('small ' + Math.round(q.height) + ' ' + e.outerHTML.slice(0, 80)); }
      if (document.documentElement.scrollWidth > 391) out.push('the page is ' + document.documentElement.scrollWidth); return out; }, hash.includes('over'));
    assert.deepEqual(bad, [], hash); await p.close();
  }
  assert.deepEqual(errors, []); console.log('the video: ok');
} finally { await b.close(); }
