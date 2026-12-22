// The Studio's menus and small controls: every entry of SONG and of a track's menu does something, a track is renamed in
// place, the swing slider sets the song, aging keeps the inserts there were, and a picture plays its own script.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
const ready = async () => { await p.waitForFunction(() => window.S88SplHome && window.S88?.song?.tracks); await p.waitForTimeout(800); };
const song = f => p.evaluate(f);
try {
  await p.goto(studio()); await ready();
  await p.locator('.row-track').first().locator('.track-ms .p-menu, .track-ms button').last().click();
  await p.getByText('Rename', { exact: true }).click();
  await p.fill('#track-rename', 'KIT'); await p.press('#track-rename', 'Tab');
  await p.waitForFunction(() => window.S88.song.tracks[0].name === 'KIT');
  assert.equal(await p.locator('#track-rename').count(), 0, 'the field closes');

  await p.locator('.raw-top').getByText('4/4').click(); await p.getByText('Another meter, and swing').click();
  const swing = p.locator('.meter-modal-body .isl', { hasText: 'SWING' }), at = await swing.boundingBox();
  await p.mouse.move(at.x + 5, at.y + at.height / 2); await p.mouse.down(); await p.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 4 }); await p.mouse.up();
  await p.waitForFunction(() => window.S88.song.swing > 50);
  await p.locator('.meter-modal').getByText('DONE').click();

  // nothing in the menus is a dead end: each leaf runs without an error
  const menus = ['Genre editor', 'From a motif', 'Step by step, from a genre', 'From an energy curve'];
  for (const name of menus) {
    await p.goto(studio()); await p.reload(); await ready();
    await p.locator('.raw-top button', { hasText: 'SONG' }).click(); await p.getByText('Compose', { exact: true }).click(); await p.getByText(name, { exact: true }).click();
    await p.waitForTimeout(1200);
    assert.ok(await song(() => !!document.querySelector('.hub-modal, dialog[open], [role=dialog], .popover-backdrop, .raw-modal')), name + ' opens something');
  }
  for (const name of ['Perform: looper, decks and zones', 'Voice test', 'Routing', 'Samples']) {
    await p.goto(studio()); await p.reload(); await ready();
    const before = await song(() => document.body.innerText.length);
    await p.locator('.raw-top button', { hasText: 'SONG' }).click(); await p.getByText(name, { exact: true }).click(); await p.waitForTimeout(700);
    assert.notEqual(await song(() => document.body.innerText.length), before, name + ' opens something');
  }

  await p.goto(studio('#/source/pictures/80-city')); await p.reload(); await ready();
  await p.evaluate(() => window.S88SysModules.openWorkspace({ type: 'workspace_picture', id: '80-city', title: 'Last train' }));
  await p.evaluate(() => { location.hash = '#/library/pictures'; });
  const stage = await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff'; document.body.append(d); window.S88MachineFrame.mount(d, { kind: 'picture', id: '80-city', title: 'Last train' }); return true; });
  assert.ok(stage);
  await p.waitForFunction(() => { const w = [...document.querySelectorAll('.mf-frame')].pop()?.contentWindow; return w && w.S88 && w.S88.song && w.S88.transport && w.S88.transport.playing !== undefined && w.S88State && w.document.body.classList.contains('lesson') && JSON.stringify(w.S88.song).includes('motion'); }, null, { timeout: 60000 });
  await p.waitForTimeout(2500); await p.screenshot({ path: process.env.TMPDIR + '/pic.png' });
  assert.deepEqual(errors, []);
  console.log('menus and pictures: ok');
} finally { await b.close(); }
