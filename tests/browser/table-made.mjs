// A PART OF ANOTHER MATERIAL, chosen at the part (the second button of a mouse) and in the panel (a finger): a glass bar, a wooden bell. At both sizes.
//   SHOTS=folder node tests/browser/run.mjs table-made
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], ID = 'lab:table'; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const one = async (preset, kind, width, height) => {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(kind + ' ' + String(e)));
  await page.goto(site + '#' + ID + '/in@' + preset); await whole(page); const p = held(page, ID); await p.ready();
  await p.waitForFunction(() => window.S88Table?.page?.stand && !S88Table.page.room.state.goal); await p.waitForTimeout(400);
  const made = () => p.evaluate(k => S88App.tabletop().things.find(t => t.kind === k).made || {}, kind), undo = () => p.evaluate(() => S88C.exec('edit.undo'));
  const pick = async name => { const item = p.locator('[role^="menuitem"]', { hasText: name }).first(); await item.waitFor({ timeout: 6000 }); await item.click(); };
  if (!phone) { // ---- at the part
    const xy = await p.place(k => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, s = S88App.tabletop().things.find(t => t.kind === k).slot, g = k === 'marimba' ? P.stand.gripAt(s, P.stand.look(k).spot('key', 74)) : P.stand.remade(s)[0].xy; return [r.left + g[0], r.top + g[1]]; }, kind);
    await page.mouse.click(...xy, { button: 'right' }); await p.waitForTimeout(100); await page.screenshot({ path: join(shots, `made-${kind}-menu.png`) });
    await pick(kind === 'marimba' ? 'Glass' : 'Maple'); assert.deepEqual(await made(), kind === 'marimba' ? { 'BAR.26': 'glass' } : { BELL: 'maple' });
    await p.waitForTimeout(300); await page.screenshot({ path: join(shots, `made-${kind}.png`) }); await undo(); assert.deepEqual(await made(), {}, 'one step to undo');
  }
  // ---- and in the panel
  await p.evaluate(k => S88Table.page.choose('g' + S88App.tabletop().things.find(t => t.kind === k).slot), kind); await p.waitForTimeout(100);
  const b = p.locator('[data-k^="made"]').first(); await b.scrollIntoViewIfNeeded(); const box = await b.boundingBox(); if (phone) assert(box.height >= 44, 'a finger finds it: ' + box.height);
  await b.click(); await page.screenshot({ path: join(shots, `made-${kind}-${width}.png`) }); await pick(kind === 'marimba' ? 'Maple' : 'Copper'); assert.equal(Object.values(await made())[0], kind === 'marimba' ? 'maple' : 'copper'); await undo(); assert.deepEqual(await made(), {});
  await page.close();
};
try { for (const [w, h] of [[1440, 900], [390, 844]]) await Promise.all([one('marimba-clay', 'marimba', w, h), one('trombone-water', 'trombone', w, h)]); assert.deepEqual(errors, []); console.log('ok   a part of another material, at both sizes'); } finally { await browser.close(); }
