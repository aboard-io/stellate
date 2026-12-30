// A rack as the instrument of a track, as a plug-in is one: put on from the shelf with a click, its own panel live in Devices, a control
// of it turned, kept under a name, moved by an LFO, large and back, its case opened, and each of them one undo. Desk and phone.
//   node tests/browser/run.mjs rack-device
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const phone of [false, true]) {
    const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
    await p.goto(home('#song')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    const now = () => p.evaluate(() => { const s = window.S88.song, t = window.S88Surface.page.g.U.t, q = window.S88RackPresets.of(s, t); return { n: s.tracks.length, t, of: q?.of, name: q?.name, changed: q?.changed, mod: (s.tracks[t].patch.mod || []).filter(m => m && m.amt).length, cased: s.micro.some(m => m?.graph?.case) }; });
    const until = f => p.waitForFunction(f, null, { timeout: 20000 }), pick = re => p.evaluate(re => [...document.querySelectorAll('.pl-pop [role^=menuitem]')].find(e => new RegExp(re).test(e.innerText.replace(/\n/g, ' '))).click(), re);
    const n = (await p.evaluate(() => window.S88.song.tracks.length));
    // a click on the shelf: the chosen track plays recordings, so it comes on one of its own
    await p.evaluate(() => { window.S88Surface.page.g.U.t = 8; window.S88Surface.finder.open('racks'); });
    await p.locator('.finder .row:visible', { hasText: /^6 Voice \+ Chorus$/ }).first().click(); await until(() => window.S88RackPresets?.of(window.S88.song, window.S88Surface.page.g.U.t)?.of === 'sb-chorus6'); assert.equal((await now()).n, n + 1);
    if (phone) { await p.evaluate(() => { window.S88Surface.finder.close(); const g = window.S88Surface.page.g; g.U.tab = 'sound'; g.U.shut = false; g.paint(); }); }
    await p.locator('.rp-face [data-sb-slider=cutoff]').waitFor(); assert.equal(await p.locator('.rp-card .rg').count(), 8);
    assert.ok(await p.evaluate(() => { const f = document.querySelector('.rp-panel').getBoundingClientRect(), c = document.querySelector('.rp-panel .rk-case').getBoundingClientRect(); return c.width <= f.width + 2 && c.height <= f.height + 2 && c.width > 200; }), 'the panel is whole');
    if (phone) {
      await p.locator('[data-k="preset.near"]').click(); await p.locator('.r-face [data-sb-slider=cutoff]').waitFor(); assert.ok(await p.evaluate(() => document.querySelector('.r-face .rk-case').getBoundingClientRect().width > innerWidth * 1.5), 'large, and a finger goes along it');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    } else {
      const box = await p.locator('.rp-face [data-sb-slider=cutoff]').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 14, { steps: 5 }); await p.mouse.up();
      await until(() => window.S88RackPresets.of(window.S88.song, window.S88Surface.page.g.U.t).changed); await p.locator('.rp-dot').waitFor();
      await p.locator('[data-k="preset.save"]').click(); await p.keyboard.type('Test dusk'); await p.keyboard.press('Enter'); await until(() => window.S88RackPresets.of(window.S88.song, window.S88Surface.page.g.U.t).name === 'Test dusk');
      await p.locator('.finder .row.under', { hasText: 'Test dusk' }).waitFor();
      await p.locator('.rp-face [data-sb-slider=res]').click({ button: 'right' }); await pick('LFO *1'); await until(() => window.S88.song.tracks[window.S88Surface.page.g.U.t].patch.mod.some(m => m && m.amt)); await p.evaluate(() => window.S88Doc.undo()); assert.equal((await now()).mod, 0);
      await p.locator('[data-k="preset"]').click(); await pick('^Factory'); await until(() => window.S88RackPresets.of(window.S88.song, window.S88Surface.page.g.U.t).name === '6 Voice + Chorus');
      await p.locator('[data-k="preset.big"]').click(); await p.locator('[data-k=opencase]').click(); await p.locator('.r-face .has-case').waitFor(); assert.ok((await now()).cased);
      // a module beside it, from the drawer
      const nodes = () => p.evaluate(() => window.S88.song.micro.reduce((a, m) => a + (m?.graph?.nodes.length || 0), 0)), had = await nodes(); await p.locator('.r-face').getByRole('button', { name: 'Modules', exact: true }).click(); await p.locator('.r-face .rc-list button').first().waitFor(); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/modules.png' }); await p.locator('.r-face .rc-list button').nth(1).click(); await p.waitForFunction(n => window.S88.song.micro.reduce((a, m) => a + (m?.graph?.nodes.length || 0), 0) > n, had); if (process.env.SHOTS) { await p.waitForTimeout(800); await p.screenshot({ path: process.env.SHOTS + '/added.png' }); } await p.evaluate(() => window.S88Doc.undo()); assert.equal(await nodes(), had); await p.evaluate(() => window.S88Doc.undo()); await until(() => !window.S88.song.micro.some(m => m?.graph?.case));
      await p.locator('.r-face [data-k="back"]').click(); await p.locator('.rp-face [data-sb-slider=cutoff]').waitFor();
      await p.evaluate(() => window.S88Hosts.forget('Test dusk'));
    }
    assert.deepEqual(errors, []); await p.close();
  }
  console.log('rack-device: ok');
} finally { await b.close(); }
