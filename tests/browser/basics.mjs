// Phone taps, a stopped performance, and a real worker round trip.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch();
const p = await browser.newPage({ viewport:{ width:390,height:844 }, hasTouch:true });
const errors = [];
p.on('pageerror', e => errors.push(e.message));
try {
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole,null,{ timeout:60000 });
  await p.evaluate(() => {
    const g = S88Surface.page.g, s = g.blankSong();
    s.sections[0].bars = 1;
    g.openSong(s);
    g.U.t = 2;
    g.paint();
  });
  assert.equal(await p.locator('.bar [data-k=capture]').count(),0,'nothing was played, so there is nothing to keep');
  const button = k => p.locator('.bar [data-k="' + k + '"]');
  const tap = button('tap-tempo');
  const box = await tap.boundingBox();
  assert.ok(box.height >= 44 && box.width >= 44 && box.x + box.width <= 390);
  await tap.tap();
  await p.waitForTimeout(500);
  await tap.tap();
  assert.equal(await p.locator('.pl-pop').count(),0);
  await button('tempo-menu').tap();
  await p.getByRole('menuitem',{ name:'Type a tempo' }).tap();
  const field = p.locator('.pl-pop input');
  await field.fill('116');
  await field.press('Enter');
  assert.equal(await p.evaluate(() => S88.song.bpm),116);
  await p.evaluate(() => {
    S88.liveNoteOn(2,60,87);
    S88.liveNoteOff(2,60);
  });
  const whole = async () => p.evaluate(() => {
    const boxes = [...document.querySelectorAll('.bar button')].map(e => [e.textContent, e.getBoundingClientRect()]).filter(q => q[1].width);
    return boxes.flatMap(([a, r], i) => boxes.slice(i + 1).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(q => a + ' over ' + q[0]));
  });
  await button('capture').waitFor();
  for (const width of [320,390]) {
    await p.setViewportSize({ width,height:844 });
    await p.waitForTimeout(300);
    assert.deepEqual(await whole(),[],'the bar at ' + width);
  }
  await button('capture').tap();
  await p.getByRole('menuitem',{ name:/Keep the song tempo/ }).tap();
  assert.equal(await p.evaluate(() => S88.song.tracks[2].patterns.at(-1).notes[0].v),87);
  await p.setViewportSize({ width:1440,height:900 });
  const menu = async name => {
    await p.locator('.edge-rows .erow, .edge-rows .ehead .name').nth(2).click({ button:'right' });
    await p.getByRole('menuitem',{ name }).click();
  };
  await menu(/^Freeze track/);
  await p.waitForFunction(() => S88.song.tracks[2].freeze?.media > 0);
  assert.equal(await p.evaluate(() => JSON.parse(S88.songForEngine()).tracks[2].mode),4);
  await p.keyboard.press('F8');
  await p.waitForTimeout(380);
  await p.keyboard.press('F8');
  await p.waitForFunction(() => S88.song.tracks[2].freeze.stale);
  await menu(/^Unfreeze track/);
  await menu(/^Bounce this part/);
  await p.waitForFunction(() => S88.song.tracks[2].mute && S88.song.tracks[3].mode === 4);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
