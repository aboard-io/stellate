// A modelled instrument on its own face (ui/room-face.js): drawn from above and from its side, its microphones and its bow
// dragged and moved by keys, one step of undo for each. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const browser = await chromium.launch();
try {
  const errors = [], p = await room(browser, 'room:face', {errors, viewport: {width: 1600, height: 1000}}); p.setDefaultTimeout(20000); // (beside the sidebar: less wide than this, a piano is drawn standing)
  const snap = n => (process.env.PICTURES ? p.screenshot({path: join(process.env.PICTURES, n + '.png')}) : null), patch = t => p.evaluate(t => S88.song.tracks[t].patch, t);
  await p.evaluate(async () => { const r = await fetch('presets/patches.json').then(r => r.json()), l = r.patches || r, s = JSON.parse(JSON.stringify(S88.song));
    s.tracks = ['Cello, model', 'Grand piano, model', 'Electric guitar', 'Trumpet, model'].map(n => { const v = l.find(x => x.name === n) || l.find(x => x.name.startsWith(n)) || l.find(x => (x.patch || x).ops[0].type === 'GUITAR' && (x.patch || x).ops[0].wave === 2), t = S88.newTrack(0, {name: n, mode: 0, level: 80}); t.patch = JSON.parse(JSON.stringify(v.patch || v)); return t; }); S88Doc.load(s); });
  const near = t => `.r-face svg[data-mp="${t}"]:not([data-mp-side])`, far = '.r-face svg[data-mp-side]', grip = (svg, id) => `${svg} [data-g="${id}"]`;
  const face = async t => {
    await p.evaluate(t => { const g = S88Surface.page.g; g.U.t = t; g.paint(); }, t);
    await p.waitForFunction(q => document.querySelector(q), near(t) + ' .mp-body'); await p.waitForTimeout(200); await snap('face-' + t);
  };
  const ids = async svg => p.locator(svg + ' .mp-grab').evaluateAll(l => l.map(g => g.dataset.g).filter(id => !/^[LR]y$/.test(id)));
  const says = async svg => p.locator(svg + ' .mp-say').first().textContent();
  const spot = async q => { const b = await p.locator(q + ' .mp-ring').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const undo = async () => { await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(150); };
  const drag = async (q, dx, dy, mid = null) => {
    const [x, y] = await spot(q); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, {steps: 6});
    if (mid) { await p.waitForTimeout(150); await mid(); }
    await p.mouse.up(); await p.waitForTimeout(150); return [x, y];
  };

  // what moves has a grip, and nothing else has: no microphones until they are put up
  for (const [t, own] of [[0, ['touch']], [1, ['touch', 'lid']], [2, ['touch', 'neck', 'pickup']], [3, []]]) { await face(t); assert.deepEqual(await ids(near(t)), own); }
  for (const t of [3, 2, 1, 0]) { await face(t); await p.locator('.r-face [data-k=mics]').click(); await p.waitForSelector(grip(far, 'far')); await p.waitForTimeout(150); }
  assert.deepEqual(await ids(near(0)), ['touch', 'L', 'R']);

  // the wood was pressed: it stays, nothing changes, and the parts that move are named
  const all = await patch(0), box = await p.locator(near(0)).boundingBox();
  await p.mouse.click(box.x + 12, box.y + 12); assert.match(await says(near(0)), /stays.*blue/); assert.deepEqual(await patch(0), all);
  await p.waitForTimeout(2700); assert.match(await says(near(0)), /^Bowed/);

  // a microphone goes where it is put; it says where it is while it is held; one undo puts it back
  const L = grip(near(0), 'L'), was = await patch(0), n = await p.evaluate(() => S88Doc.history.length);
  const a = await drag(L, 60, -40, async () => assert.match(await says(near(0)), /across.*down/)), b = await spot(L), put = await patch(0);
  assert(put.micLX > was.micLX && put.micLY < was.micLY); assert(Math.abs(b[0] - a[0] - 60) < 4 && Math.abs(b[1] - a[1] + 40) < 4, 'under the hand');
  assert.equal(await p.evaluate(() => S88Doc.history.length), n + 1); await undo(); assert.deepEqual(await patch(0), was);
  // two quick taps put it back where it starts
  await drag(L, 60, -40); await p.locator(L).dblclick(); await p.waitForTimeout(150); assert.deepEqual([(await patch(0)).micLX, (await patch(0)).micLY], [was.micLX, was.micLY]);

  // a tap and then a drag is a drag; and a drag and a run of arrow keys are two steps back
  await p.locator(L).click(); await drag(L, 30, 0); let q0 = await patch(0); assert(q0.micLX > was.micLX, 'it stayed where it was put');
  await p.locator(grip(near(0), 'R')).focus(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
  await undo(); assert.deepEqual([(await patch(0)).micLX, (await patch(0)).micRX], [q0.micLX, q0.micRX]); await undo(); assert.equal((await patch(0)).micLX, was.micLX);
  // a microphone's other way has a slider of its own, for a screen reader
  await p.locator(grip(near(0), 'Ly')).focus(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150);
  q0 = await patch(0); assert.equal(q0.micLX, was.micLX); assert.notEqual(q0.micLY, was.micLY); await undo();
  // the bow itself is taken too
  const bow = await p.locator(near(0) + ' .mp-tool[data-of="touch"]').boundingBox(), p0 = (await patch(0)).ops[0].posY;
  const own = await p.evaluate(b => { for (let y = 2; y < b.height; y += 3) for (let x = 2; x < b.width; x += 3) { const e = document.elementFromPoint(b.x + x, b.y + y); if (e && e.closest('.mp-tool[data-of]') && !e.closest('.mp-grab')) return [b.x + x, b.y + y]; } return null; }, bow);
  assert(own, 'the bow can be touched'); await p.mouse.move(...own); await p.mouse.down(); await p.mouse.move(own[0] - 20, own[1], {steps: 5}); await p.mouse.up(); await p.waitForTimeout(150);
  assert((await patch(0)).ops[0].posY > p0, 'by the bow'); await undo();

  // the bow, by its capsule
  const y0 = (await patch(0)).ops[0].posY; await drag(grip(near(0), 'touch'), -20, 0); assert((await patch(0)).ops[0].posY > y0, 'away from the bridge');

  // the piano lies on its side: right is toward the tail, and the keys agree. Its lid
  await face(1); await p.locator(grip(near(1), 'R')).focus(); let g = await patch(1); const r = [g.micRX, g.micRY];
  const key = async (k, x, y) => { await p.keyboard.press(k); await p.waitForTimeout(150); g = await patch(1); assert.deepEqual([g.micRX, g.micRY], [r[0] + x, r[1] + y], k); };
  await key('ArrowRight', 0, -5); await key('ArrowDown', 5, -5); await key('ArrowLeft', 5, 0);
  await drag(grip(near(1), 'lid'), 0, 60, async () => assert.match(await says(near(1)), /^Lid/)); assert((await patch(1)).ops[0].sub > 10, 'the lid came down');
  await p.locator(grip(near(1), 'lid')).focus(); await p.keyboard.press('Backspace'); await p.waitForTimeout(150); assert.equal((await patch(1)).ops[0].sub, 0, 'a new piano has its lid up');
  // the guitar's pickup
  await face(2); const s0 = (await patch(2)).ops[0].snap; await drag(grip(near(2), 'pickup'), -30, 0); assert((await patch(2)).ops[0].snap > s0, 'toward the neck');

  // from the side: how far off they stand, by hand, and what they pick up
  await face(3); const h0 = (await patch(3)).micHeight ?? 32; await drag(grip(far, 'far'), 40, 0); assert((await patch(3)).micHeight > h0, 'further off');
  const eight = {name: 'Figure 8'}, room3 = p.locator('.r-face'); await room3.getByRole('radio', eight).or(room3.getByRole('button', eight)).first().click(); assert.equal((await patch(3)).micPattern, 2);

  // on a phone the page scrolls under all of it: a grip has the finger once it rests or goes across (ui/kit/hold.js; classic.mjs does it)
  await p.setViewportSize({width: 390, height: 844}); await face(0);
  const touch = q => p.locator(q).first().evaluate(e => getComputedStyle(e).touchAction);
  assert.equal(await touch(near(0)), 'auto'); assert.equal(await touch(L), 'pan-x pan-y');
  const ring = await p.locator(L + ' .mp-ring').boundingBox(); assert(ring.width >= 44 && ring.height >= 44, 'large enough for a finger');
  assert.deepEqual(errors, []); console.log('modelled instruments and their microphones: OK');
} finally { await browser.close(); }
