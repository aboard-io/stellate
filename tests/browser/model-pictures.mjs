// A modelled instrument on its own face (ui/room-face.js): drawn from above and from its side, its microphones and its bow
// dragged and moved by keys, one step of undo for each. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const browser = await chromium.launch();
try {
  const errors = [], p = await room(browser, 'room:face', {errors, viewport: {width: 1440, height: 1000}}); p.setDefaultTimeout(20000);
  const snap = n => (process.env.PICTURES ? p.screenshot({path: join(process.env.PICTURES, n + '.png')}) : null), patch = t => p.evaluate(t => S88.song.tracks[t].patch, t);
  await p.evaluate(async () => { const r = await fetch('presets/patches.json').then(r => r.json()), l = r.patches || r, s = JSON.parse(JSON.stringify(S88.song));
    s.tracks = ['Cello, model', 'Grand piano, model', 'Electric guitar', 'Trumpet, model'].map(n => { const v = l.find(x => x.name === n) || l.find(x => x.name.startsWith(n)) || l.find(x => (x.patch || x).ops[0].type === 'GUITAR' && (x.patch || x).ops[0].wave === 2), t = S88.newTrack(0, {name: n, mode: 0, level: 80}); t.patch = JSON.parse(JSON.stringify(v.patch || v)); return t; }); S88Doc.load(s); });
  const face = async t => { await p.evaluate(t => { const g = S88Surface.page.g; g.U.t = t; g.paint(); }, t); await p.waitForFunction(t => document.querySelectorAll('.r-face svg[data-mp="' + t + '"]:not([data-mp-side]) [data-g="R"]').length && document.querySelector('.r-face svg[data-mp-side] [data-g="far"]'), t); await p.waitForTimeout(200); await snap('face-' + t); };
  for (const t of [1, 2, 3, 0]) await face(t);
  const spot = async q => { const b = await p.locator(q + ' .mp-ring').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const drag = async (q, dx, dy) => { const [x, y] = await spot(q); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, {steps: 6}); await p.mouse.up(); await p.waitForTimeout(150); return [x, y]; };
  // a microphone: it goes where it is put, turns the pair on, and one undo puts it back
  const was = await patch(0), sit = await spot('.r-face svg[data-mp="0"]:not([data-mp-side]) [data-g="L"]'), n = await p.evaluate(() => S88Doc.history.length), a = await drag('.r-face svg[data-mp="0"]:not([data-mp-side]) [data-g="L"]', 60, -40), b = await spot('.r-face svg[data-mp="0"]:not([data-mp-side]) [data-g="L"]'), now = await patch(0);
  assert(!was.micPair && now.micPair === 1 && now.micLY < 50); assert(Math.abs(b[0] - a[0] - 60) < 4 && Math.abs(b[1] - a[1] + 40) < 4, 'under the hand'); assert.equal(await p.evaluate(() => S88Doc.history.length), n + 1);
  await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(150); assert.deepEqual([(await patch(0)).micPair || 0, (await patch(0)).micLX ?? 27], [0, 27]); const back = await spot('.r-face svg[data-mp="0"]:not([data-mp-side]) [data-g="L"]'); assert(Math.hypot(back[0] - sit[0], back[1] - sit[1]) < 2);
  // the bow
  const y0 = (await patch(0)).ops[0].posY; await drag('.r-face svg[data-mp="0"]:not([data-mp-side]) [data-g="touch"]', -20, 0); assert((await patch(0)).ops[0].posY > y0, 'away from the bridge');
  // the piano lies on its side: right is toward the tail, and the keys agree
  await face(1); await p.locator('.r-face svg[data-mp="1"]:not([data-mp-side]) [data-g="R"]').focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); let g = await patch(1); const r = [g.micRX, g.micRY]; await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150); g = await patch(1); assert.deepEqual([g.micRX, g.micRY], [r[0] + 5, r[1]]); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); g = await patch(1); assert.deepEqual([g.micRX, g.micRY], [r[0] + 5, r[1] + 5]);
  // from the side: how far off they stand, by hand, and what they pick up
  await face(3); const h0 = (await patch(3)).micHeight ?? 32; await drag('.r-face svg[data-mp-side] [data-g="far"]', 40, 0); assert((await patch(3)).micHeight > h0, 'further off'); await p.locator('.r-face').getByRole('radio', {name: 'Figure 8'}).or(p.locator('.r-face').getByRole('button', {name: 'Figure 8'})).first().click(); assert.equal((await patch(3)).micPattern, 2);
  assert.deepEqual(errors, []); console.log('modelled instruments and their microphones: OK');
} finally { await browser.close(); }
