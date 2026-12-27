// THE FOURTH HAND, what a reader of it found (docs/FOURTH-HAND-2.md): a gear on another's arbor is taken off again; a wind that is
// called off leaves the clock as it went; a new instrument for a part is one Undo; the card folds, and the weight is in a phone's first
// view; what will miss is worked out beside the sound and not in it; the lab is heard with an instrument made of samples.
//   node tests/browser/run.mjs fourth-hand-holds      ONLY=390 for one size
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const errors = [], browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function at([width, height]) {
  const phone = width === 390;
  const p = await room(browser, 'lab:fourth-hand', { errors, viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone });
  const mouse = p.page.mouse, rest = (ms = 350) => p.page.waitForTimeout(ms), part = k => p.locator(`.fh [data-k="${k}"]`).first();
  const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88LabStore.state('fourth'))));
  const run = (id, a) => p.evaluate(([id, a]) => S88C.exec('fourth.' + id, a), [id, a]);
  const shut = async () => { await p.evaluate(() => document.querySelector('.fh [data-k=shut]')?.click()); await rest(150); };
  const whole = async () => { await shut(); await p.evaluate(() => S88FourthHand.page.see('whole')); await rest(150); };
  const chosen = () => p.evaluate(() => S88FourthHand.page.look().chosen), runs = () => p.evaluate(() => !!S88FourthPlayer.run);
  const on = (x, y) => p.place(([x, y]) => {
    const r = document.querySelector('.fh-stage canvas').getBoundingClientRect(), { cam } = S88FourthHand.page.look();
    return [r.left + (x - cam.x) * cam.k, r.top + (y - cam.y) * cam.k];
  }, [x, y]);
  const cap = id => p.evaluate(id => { const v = S88FourthHand.page.look().plate.parts.get(id); return [v.x, v.y]; }, id);
  const weight = w => p.evaluate(w => { const q = S88FourthArt.weightAt(S88LabStore.state('fourth'), w); return [q.x, q.y]; }, w);
  await rest(600);

  // ---- the first view has the weight, all of its blue centre and a finger's width about it
  const w0 = await on(...await weight(0)), stage = await p.locator('.fh-stage').boundingBox();
  assert(w0[1] + 23 < stage.y + stage.height, `the weight is ${stage.y + stage.height - w0[1]} px over the edge`);

  // ---- two on one arbor: a tap has the upper, another the lower; drawn away, the upper comes and the lower stays
  await run('use', { value: 'empty' }); await run('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }); await run('add', { kind: 'gear', teeth: 16, on: 2 }); await rest(); await whole();
  const c = await cap(3); assert.deepEqual(c, await cap(2), 'they have one middle');
  await mouse.click(...await on(...c)); await rest(); assert.equal(await chosen(), 3, 'a tap has the upper');
  await mouse.click(...await on(...await cap(3))); await rest(); assert.equal(await chosen(), 2, 'another has the one under it');
  await whole(); await p.evaluate(() => S88FourthHand.page.look()); const from = await on(...c), to = await on(120, 90);
  await mouse.move(...from); await mouse.down(); await mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 5 }); await mouse.move(...to, { steps: 6 }); await rest(80); await mouse.up(); await rest();
  const s = await state(); assert.equal(s.parts.find(q => q.id === 3).on, undefined, 'the upper is off the arbor'); assert.equal(s.parts.find(q => q.id === 2).by, 1, 'the lower is where it was');

  // ---- a wind called off: it goes on as it went
  await run('use', { value: 'lullaby' }); await whole(); await part('play').click(); await p.waitForFunction(() => S88FourthPlayer.run && S88FourthHand.page.look().at > 4, null, { timeout: 40000 }); await rest(800);
  const up = await on(...await weight(await p.evaluate(() => S88FourthHand.page.look().now.wound))), low = await on(...await weight(0));
  await mouse.move(...up); await mouse.down(); await mouse.move(up[0], low[1] + 4, { steps: 6 }); await rest(60);
  assert(await p.evaluate(() => S88FourthHand.page.look().now.wound) < 0.1, 'let down by the hand');
  await p.evaluate(() => S88Hold.cancel()); await rest(900); assert(await runs(), 'and it still goes'); await mouse.up(); await rest(300); assert(await runs());
  await part('play').click(); await rest();

  // ---- what will miss is asked of the page's worker; the engine that sounds is not asked
  await p.evaluate(() => { window.asked = []; for (const w of [window, parent]) for (const k of ['MessagePort', 'Worker']) { const f = w[k].prototype, was = f.postMessage; f.postMessage = function (m, ...a) { if (m && m.cmd === 'fourthHits') window.asked.push(k); return was.call(this, m, ...a); }; } });
  await run('use', { value: 'tune' }); await p.waitForFunction(() => window.asked.length, null, { timeout: 20000 }); await rest(500);
  const asked = await p.evaluate(() => window.asked); assert(asked.length && asked.every(k => k === 'Worker'), asked.join());

  // ---- a new instrument for a part is one thing for a hand; on a phone the card folds, and the foot stays
  const hammer = (await state()).parts.find(q => q.kind === 'hammer').id, tracks = () => p.evaluate(() => S88.song.tracks.length), had = await tracks();
  await whole(); await mouse.click(...await on(...await cap(hammer))); await rest(); assert.equal(await chosen(), hammer);
  assert(await part('zoom').isVisible(), 'the foot is not covered');
  if (phone) {
    const tall = async () => (await p.locator('.fh-card').boundingBox()).height, t0 = await tall();
    // (a finger that scrolls over the steps changes none of them, from each of them, up or down; held on a hit it sets how hard; along the row it paints)
    const cdp = await p.page.context().newCDPSession(p.page), steps = async () => JSON.stringify((await state()).parts.find(q => q.id === hammer).notes), cell = i => p.place(i => { const r = document.querySelectorAll('.fh .lp-step')[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i);
    const finger = async (from, by, wait = 0) => { const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await send('touchStart', ...from); await rest(wait); for (let k = 1; k <= 10; ++k) { await send('touchMove', from[0] + by[0] * k / 10, from[1] + by[1] * k / 10); await rest(16); } await send('touchEnd'); await rest(200); };
    const before = await steps(), top = () => p.evaluate(() => document.querySelector('.fh-card').scrollTop); let most = 0;
    for (let i = 0; i < 16; ++i) { await finger(await cell(i), [i % 3 - 1, i % 2 ? 60 : -60]); most = Math.max(most, await top()); assert.equal(await steps(), before, 'a scroll from step ' + (i + 1) + ' wrote something'); await p.evaluate(() => { document.querySelector('.fh-card').scrollTop = 0; }); await rest(60); }
    assert(most > 20, 'and it scrolls: ' + most);
    const hit = (await state()).parts.find(q => q.id === hammer).notes[0]; await finger(await cell(hit.s), [0, 40], 420); const soft = (await state()).parts.find(q => q.id === hammer).notes.find(n => n.s === hit.s); assert(soft && soft.v < hit.v, 'held and drawn down it is softer'); assert.equal(await top(), 0, 'and the card stood still');
    const free = [1, 2, 3].filter(i => !JSON.parse(before).some(n => n.s === i))[0], painted = JSON.parse(await steps()).length; const c1 = await cell(free), c2 = await cell(free + 1); await finger(c1, [c2[0] - c1[0], 0]); assert(JSON.parse(await steps()).length > painted, 'along the row it paints');
    await part('fold').click(); await rest(); assert(await tall() < 90, 'folded'); await part('fold').click(); await rest(); assert(Math.abs(await tall() - t0) < 2, 'and open');
  }
  // ---- given an instrument made of samples, the lab by itself is heard with it
  await p.evaluate(() => S88C.exec('track.add', { mode: 0 })); await rest();
  await p.evaluate(t => {
    const op = S88.op({ type: 'SAMPLE', sample: 'KICK', level: 90 });
    S88C.exec('patch.set', { fields: [[['ops', 0], op]] }, { at: { track: t } });
  }, had); await rest();
  const sample = await p.evaluate(t => JSON.stringify(S88.song.tracks[t].patch.ops[0]).slice(0, 200), had);
  for (const q of (await state()).parts.filter(q => q.kind === 'hammer')) await run('take', { part: q.id });
  const box = (await state()).parts.find(q => q.kind === 'box').id; await run('set', { control: 'level', value: 0 }); await run('plays', { part: box, track: had });
  await part('play').click(); await p.waitForFunction(() => S88FourthPlayer.run && S88FourthHand.page.look().at > 6, null, { timeout: 60000 });
  const loud = await p.evaluate(async () => {
    const r = S88FourthPlayer.run, a = r.ac.createAnalyser(), d = new Float32Array(a.fftSize = 2048); r.gain.connect(a); let top = 0;
    for (let i = 0; i < 60; ++i) { await new Promise(f => setTimeout(f, 40)); a.getFloatTimeDomainData(d); top = Math.max(top, Math.hypot(...d) / Math.sqrt(d.length)); }
    return [top, [...r.sent]];
  });
  console.log(width, 'of samples', JSON.stringify(loud), sample); assert(loud[1].includes('samples') && loud[0] > 0.002, 'the sampled instrument sounds');
  await part('play').click(); await rest();

  // ---- a plate has one box: a second is not carried, and it is said why
  await run('use', { value: 'tune' }); await whole(); const were = (await state()).parts.length, boxes = await part('tray-box').boundingBox();
  const mid = await p.locator('.fh-stage').boundingBox(); await mouse.move(boxes.x + boxes.width / 2, boxes.y + boxes.height / 2); await mouse.down();
  await mouse.move(mid.x + mid.width / 2, mid.y + mid.height * 0.7, { steps: 8 }); await rest(80); await mouse.up(); await rest(); assert.equal((await state()).parts.length, were, 'no second box');
  // ---- the lines between the steps are seen
  const h3 = (await state()).parts.find(q => q.kind === 'hammer').id; await whole(); await mouse.click(...await on(...await cap(h3))); await rest();
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.fh .lp-step')).borderRightWidth), '1px', 'the steps have lines');
  await shut();

  // (last: it goes to the library)
  await run('use', { value: 'tune' }); await whole(); const h2 = (await state()).parts.find(q => q.kind === 'hammer').id, n = await tracks();
  await mouse.click(...await on(...await cap(h2))); await rest(); await part('plays').scrollIntoViewIfNeeded(); await part('plays').click(); await rest(200);
  await p.locator('.pl-pop button').nth(1).click(); await p.page.waitForFunction(n => S88.song.tracks.length === n + 1, n, { timeout: 10000 }); await rest(700);
  const after = await p.page.evaluate(id => { const voice = () => S88LabStore.state('fourth').parts.find(q => q.id === id).voice, a = voice(); S88Doc.undo(); return [a, S88.song.tracks.length, voice() ?? null]; }, h2);
  assert.deepEqual(after, [n, n, null], 'one Undo');
  await p.page.close();
}
try {
  const done = await Promise.allSettled([[390, 844], [1440, 900]].filter(q => !process.env.ONLY || q[0] === +process.env.ONLY).map(at));
  for (const q of done) if (q.status === 'rejected') console.error(q.reason);
  assert.deepEqual(errors, []); assert(done.every(q => q.status === 'fulfilled'));
} finally { await browser.close(); }
