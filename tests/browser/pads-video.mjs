// The drum pads' own controls reach the sound, and a video scene's objects can be made and changed.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300))); p.setDefaultTimeout(15000);
try {
  await p.goto(studio()); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.row-track'), null, { timeout: 60000 });
  const ti = await p.evaluate(() => window.S88.song.tracks.findIndex(t => t.mode === 3));
  await p.goto(studio('#/?rows=' + (ti + 1) + '.sound')); await p.reload(); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.raw-drum-pads'), null, { timeout: 60000 });
  const pad = () => p.evaluate(i => { const k = window.S88.song.tracks[i].kit[0]; return { d: k.ops.filter(o => o.type !== 'OFF').map(o => o.env.d), c: k.ops[0].coarse || 0, type: k.ops[0].type, extra: 'env' in k }; }, ti);
  const before = await pad(), bay = p.locator('.raw-drum-pads').locator('xpath=..');
  for (const [name, dx] of [['DECAY', 60], ['TUNE', 40]]) {
    const s = bay.locator('.p-slider', { hasText: name }).first(), r = await s.boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + dx, r.y + r.height / 2, { steps: 6 }); await p.mouse.up();
  }
  const after = await pad();
  assert.notDeepEqual(after.d, before.d, 'DECAY moves the operators\' decay'); assert.notEqual(after.c, before.c, 'TUNE moves the pitch'); assert(!after.extra, 'nothing kept that no engine reads');
  await p.getByText('MAKE IT WITH', { exact: true }).first().click(); await p.getByText('A Neural 9 model', { exact: true }).click();
  await p.waitForFunction(i => window.S88.song.tracks[i].kit[0].ops[0].type === 'BUILT', ti);
  // video
  await p.goto(studio('#/row/video')); await p.reload(); await p.waitForSelector('.raw-vid-tools', { timeout: 60000 });
  const chips = () => p.locator('.raw-vid-tools .raw-vid-obj-row').allInnerTexts();
  await p.locator('.raw-vid-tools').getByText('OBJECT', { exact: true }).click(); await p.getByText('Title Text', { exact: true }).click(); await p.waitForTimeout(400);
  assert((await chips()).join(' ').includes('SHOWN'), 'the new object is chosen: ' + (await chips()).join(' | '));
  await p.screenshot({ path: (process.env.TMPDIR || '/tmp') + '/video-object.png' });
  await p.locator('.raw-vid-tools').getByText('SHOWN', { exact: true }).click(); await p.locator('.raw-vid-tools').getByText('HIDDEN', { exact: true }).waitFor();
  const count = () => p.locator('.raw-vid-tools button[title="Select visual object"]').count(), n = await count();
  await p.locator('.raw-vid-tools').getByText('COPY', { exact: true }).click(); await p.waitForTimeout(300);
  assert.equal(await count(), n + 1, 'a copy');
  assert(await p.locator('.raw-vid-tools').evaluate(el => el.getBoundingClientRect().left > document.querySelector('#vid-stage-cvs').getBoundingClientRect().right), 'the tools stand beside the picture');
  assert.deepEqual(errors, []); console.log('pads and video objects: ok');
} finally { await b.close(); }
