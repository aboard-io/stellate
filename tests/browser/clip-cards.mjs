// A row of recordings on the page: its sound is drawn in the song and in the drawer, and the cards' controls are commands that undo.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
try {
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await p.waitForFunction(() => S88DawClips.picture.ready(S88.song.tracks[8].clips[1]), null, { timeout: 30000 }); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => S88Surface.page.g.U.t), 8, 'River opens on its voice'); const inked = () => p.evaluate(() => { const c = document.querySelector('[data-card="clip8.1"] .clipwave'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; });
  const was = await inked(); assert.ok(was > 2000, 'its sound is drawn'); const clip = () => p.evaluate(() => S88.song.tracks[8].clips[1]);
  await p.locator('[data-card="clip8.1"]').getByRole('button', { name: 'Backwards' }).click(); assert.ok((await clip()).rev); await p.evaluate(() => S88C.exec('edit.undo')); assert.ok(!(await clip()).rev, 'undone');
  await p.locator('[data-card="clip8.1"] [role=slider][aria-label^="Level"]').focus(); for (let i = 0; i < 6; ++i) await p.keyboard.press('ArrowDown'); await p.waitForTimeout(500); assert.ok((await clip()).gain < 0, 'quieter'); assert.ok(await inked() < was, 'and drawn smaller');
  assert.equal(await p.evaluate(() => { const r = document.querySelector('.dock .dtop').getBoundingClientRect(), v = S88Surface.view, q = S88Surface.map; return (q.rowY[8] + q.CH - v.y) * v.z <= r.top; }), true, 'the row is in sight above the drawer'); await p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' });
  assert.deepEqual(errors, []); console.log('ok');
} finally { await b.close(); }
