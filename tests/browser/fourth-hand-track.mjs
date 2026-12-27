// THE FOURTH HAND as a track's instrument (ui/track-studio.js): its rod is a tab beside the LFOs, and goes on a control as they do; a
// part is given a new instrument, whose sound is then chosen in the library. At both sizes, side by side.
//   SHOTS=folder node tests/browser/run.mjs fourth-hand-track
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [], DIR = process.env.SHOTS;

/** the button of the room */
async function used([width, height]) {
  const phone = width === 390, p = await room(browser, 'lab:fourth-hand', { errors, viewport: { width, height }, hasTouch: phone, deviceScaleFactor: 1 }), page = p.page, rest = (ms = 400) => page.waitForTimeout(ms);
  // ---- the room's own button: the machine that is open goes on the track in hand, as it is, with its tune, and it is not Edited
  await p.evaluate(() => { S88C.exec('fourth.use', { value: 'beat' }); S88C.exec('fourth.set', { control: 'board', value: 17 }); }); await rest();
  const v = await page.evaluate(() => { const t = S88.song.tracks.length; S88C.exec('track.add', { mode: 0 }); S88App.U.track = t; S88Surface.page.g.U.t = t; S88Surface.page.g.paint(); return t; }); await rest(600);
  await page.getByRole('button', { name: /^Use on/ }).first().click(); await page.waitForFunction(t => S88.song.tracks[t].host, v, { timeout: 15000 }); await rest(900);
  assert.deepEqual(await page.evaluate(t => { const s = S88LabStore.state('fourth', t), F = S88Fourth, b = F.boxOf(s), o = F.boxOf(F.start('beat')); return [s.board, s.parts.map(q => q.kind).join(), b.notes.length, F.changed(b), S88.song.tracks[t].patterns[0].notes.length] .concat([F.start('beat').parts.map(q => q.kind).join(), o.notes.length]); }, v).then(([board, kinds, n, edited, written, want, m]) => [board, kinds === want, n === m, edited, written === m]), [17, true, true, false, true]);
  await page.close();
}
async function at([width, height]) {
  const phone = width === 390, p = await room(browser, 'lab:fourth-hand', { errors, viewport: { width, height }, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 }), page = p.page, rest = (ms = 400) => page.waitForTimeout(ms);
  const shot = name => DIR && page.screenshot({ path: join(DIR, `fourth-track-${name}-${width}.png`) });
  await p.evaluate(() => S88C.exec('fourth.use', { value: 'breath' })); await rest(); await p.evaluate(() => S88C.exec('fourth.keep')); await p.out();
  const t = await page.evaluate(() => { const t = S88.song.tracks.length - 1; S88App.U.track = t; S88Surface.page.g.U.t = t; return t; });
  /** its page, with the first part of a kind in hand */
  const face = async kind => {
    await page.evaluate(() => S88Surface.visit('room:face/in')); const f = await (await page.waitForSelector('.fc-studio')).contentFrame(); await f.waitForSelector('.fh-stage canvas'); await rest(700);
    const n = await f.evaluate(kind => { document.querySelector('.fh-stage canvas').focus(); return S88FourthHand.page.look().state.parts.findIndex(q => q.kind === kind); }, kind); for (let i = 0; i <= n; ++i) await page.keyboard.press(']'); await rest(); return f;
  };
  let f = await face('rod'); await shot('rod'); await f.click('[data-k=rod-to]'); await page.waitForFunction(() => [...document.querySelectorAll('[data-k="mover.30"]')].some(e => e.getClientRects().length), null, { timeout: 15000 }); await rest(700); await shot('chip');
  const chip = page.locator('[data-k="mover.30"]:visible').first(), a = await chip.boundingBox(), routes = () => page.evaluate(t => (S88.song.tracks[t].patch.mod || []).filter(r => r.src === 30 || r.via === 30).length, t); assert.equal(await routes(), 0);
  // (held in the hand, then over the first control that is lit for it)
  const { mouse } = page; await mouse.move(a.x + a.width / 2, a.y + a.height / 2); await mouse.down(); await mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 40, { steps: 5 }); await rest();
  const to = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-mv=yes]')].find(e => /^Sweep/.test(e.getAttribute('aria-label') || '') && e.getClientRects().length), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await mouse.move(...to, { steps: 8 }); await rest(200); await shot('carried'); await mouse.up(); await rest(); if (!await routes()) { const one = page.locator('.pl-pop button').first(); if (await one.count()) await one.click(); await rest(); } assert.equal(await routes(), 1, 'the rod moves it'); await page.keyboard.press('Escape');

  // (and on the bar of a track with no machine of its own, whose sound it moves too)
  const rodThere = () => page.evaluate(() => [...document.querySelectorAll('.mvbar [data-k="mover.30"]')].some(e => e.style.display !== 'none')); // (a phone has the whole bar folded there)
  await page.evaluate(() => { S88App.U.track = 0; S88Surface.page.g.U.t = 0; S88Surface.page.g.paint(); }); await rest(700); assert(await page.evaluate(() => !S88.song.tracks[0].host), 'a track beside it'); assert(await rodThere(), 'the rod is there for it');
  await page.evaluate(t => { S88App.U.track = t; S88Surface.page.g.U.t = t; S88Surface.page.g.paint(); }, t); await rest();

  f = await face('bellows'); await f.click('[data-k=plays]'); await rest(200); await f.locator('.pl-pop button').nth(1).click(); await page.waitForFunction(t => S88.song.tracks.length === t + 2, t, { timeout: 15000 });
  await page.waitForFunction(() => { const e = document.querySelector('.finder input, .finder [role=searchbox], input[placeholder^=Replace]'); if (!e || !e.getClientRects().length) return false; const r = e.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return on && (on === e || on.contains(e) || e.contains(on)); }, null, { timeout: 15000 }); await rest(600); await shot('library');
  assert.equal(await page.evaluate(t => S88.song.tracks[t].host.state.parts.find(q => q.kind === 'bellows').voice, t), t + 1, 'the part plays the new track'); await page.close();
}
try {
  const done = await Promise.allSettled([[390, 844], [1440, 900]].filter(q => !process.env.ONLY || q[0] === +process.env.ONLY).flatMap(q => [at(q), used(q)])); for (const q of done) if (q.status === 'rejected') console.error(q.reason);
  assert.deepEqual(errors, []); assert(done.every(q => q.status === 'fulfilled')); console.log('fourth hand on a track ok');
} finally { await browser.close(); }
