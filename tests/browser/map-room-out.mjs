// The full-screen Room can be opened over a zoomed editor on the Map.
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
import { whole } from './room.mjs';

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(site + '#map');
  await whole(p);
  await p.waitForFunction(() => location.hash === '#map' && S88Surface.page.g.browse.get('room') && document.querySelector('.atlas-cv')?.clientWidth);
  await p.evaluate(() => S88Surface.app.run('place.open', { id: 't0.sound' }).ok);
  await p.waitForFunction(() => location.hash.startsWith('#t0.sound') && S88Surface.app.state.front === 't0.sound' && document.querySelector('[data-in=panel]') && ![...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map.moving);
  await p.evaluate(() => S88Surface.page.enter({ ...S88Surface.page.g.browse.get('room'), view: 'sticks-snare' }));
  await p.frameLocator('.room iframe').locator('[data-hud=menu]').waitFor({timeout:60000});
  await p.waitForFunction(() => location.hash.startsWith('#room/sticks-snare'));
  // (the three views at the top are the way out of a Room that fills the screen)
  await p.getByRole('button', { name: 'Map', exact: true }).or(p.getByRole('radio', { name: 'Map', exact: true })).or(p.getByRole('tab', { name: 'Map', exact: true })).first().click();
  await p.waitForFunction(() => {
    const here = S88App.nav.where();
    return here.view === 'map' && !here.open && here.zoom < 2 && !document.querySelector('.room');
  });
  for (let pass = 0; pass < 2; pass++) {
    if (pass) {
      await p.evaluate(() => S88App.nav.view(false));
      await p.waitForFunction(() => S88App.nav.where().view !== 'map');
      await p.evaluate(() => S88App.nav.view(true));
    }
    await p.waitForFunction(() => {
      const map = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map')?.body?.map;
      return map?.ready && !map.moving && map.el.clientWidth && !S88Surface.app.state.front;
    });
    // Check the composited result. A playhead and labels can still draw over black.
    const shot = await p.locator('.atlas-cv:visible').screenshot();
    const light = await p.evaluate(async src => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + src;
      await img.decode();
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(img, 0, 0, 80, 60);
      return ctx.getImageData(0, 0, 80, 60).data.filter((v,i) => i%4 === 1 && v > 140).length / 4800;
    }, shot.toString('base64'));
    assert(light > .7, 'Map background visible on return ' + pass + ': ' + light);
  }
  assert.deepEqual(errors, []);
  console.log('Room Out returns to the visible Map');
} finally { await browser.close(); }
