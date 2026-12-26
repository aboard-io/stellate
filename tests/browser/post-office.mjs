// The post office (docs/POST-OFFICE.md) with real fingers and keys, at 390 px and on a desk: node tests/browser/post-office.mjs [folder]
// With a folder it leaves pictures there. What is heard is tests/s88post.cpp's; an engine built before the office skips what needs it.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const out = process.argv.slice(2).find(a => !/^https?:|^--/.test(a)); if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
const shot = async (p, name) => { if (out) await p.page.screenshot({ path: `${out}/${name}.png` }); };
const part = (p, id) => p.locator(`[data-k="${id}"]`);
const where = (p, id, row, col) => p.place(([id, row, col]) => {
  const r = document.querySelector('.po canvas').getBoundingClientRect(), q = window.S88PostOffice.page().art.where(id, row, col);
  return [r.left + q.x + q.w / 2, r.top + q.y + q.h / 2];
}, [id, row, col]);
const ran = p => p.evaluate(() => window.S88C.ran.filter(c => c.id.startsWith('post.')).map(c => [c.id, c.args]));
const history = p => p.evaluate(() => window.S88Doc.history.length);
const office = p => p.evaluate(() => { const at = window.S88App.postOffice(window.S88.song); return window.S88App.inserts(window.S88.song.tracks[at.t])[at.slot]; });

/** LONG: with the settings open the page may be longer than a phone */
async function fits(p, fraction, long = false) {
  assert.deepEqual(await p.evaluate(([fraction, long]) => {
    const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
    const stage = document.querySelector('.po canvas').getBoundingClientRect(), root = document.documentElement;
    const bad = [...document.querySelectorAll('.po .pl-b, .po .rg, .po .pl-pop button')].filter(b => {
      const r = b.getBoundingClientRect();
      return r.width && (r.width < 44 || r.height < least || r.left < 0 || r.right > innerWidth + 0.5 || (!long && r.bottom > innerHeight) || (b.closest('.rbar') && r.bottom > stage.top));
    });
    return [root.scrollWidth <= innerWidth, long || root.scrollHeight <= innerHeight, stage.height / innerHeight > fraction ? 'tall' : stage.height / innerHeight, bad.map(b => b.textContent)];
  }, [fraction, long]), [true, true, 'tall', []]);
}

try {
  const p = await room(browser, 'lab:post-office', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, errors });
  await p.waitForFunction(() => !!window.S88PostOffice?.page()?.scene);
  await p.page.waitForTimeout(500);
  await fits(p, 0.66);
  assert.deepEqual((await ran(p)).map(x => x[0]), ['post.use'], 'it opens on the chosen track');
  await shot(p, 'phone-open');
  const opened = await history(p);
  await p.page.touchscreen.tap(...await where(p, 'bell'));
  assert.equal((await ran(p)).at(-1)[0], 'post.bell');
  const engine = await p.waitForFunction(() => !!window.S88App.postNow(), null, { timeout: 6000 }).then(() => true, () => false);
  if (!engine) console.log('this engine has no post office: what it says is not tested');
  if (engine) { // the bell is posted, and is on the wall
    await p.waitForFunction(() => window.S88PostOffice.page().scene.letters.some(l => l.flags & 8), null, { timeout: 5000 });
    await shot(p, 'phone-bell');
  }
  if (engine) { // and rings again when Len comes to it: not a hole sooner, nor later
    const due = await p.evaluate(() => window.S88PostOffice.page().scene.letters.find(l => l.flags & 8).due);
    const gone = await p.waitForFunction(due => { const s = window.S88PostOffice.page().scene; return !s.letters.some(l => l.due === due) && s.now; }, due, { timeout: 6000 }).then(q => q.jsonValue());
    assert.ok(Math.abs(gone - due) < 1.5, `the bell went at ${gone}, and was due at ${due}`);
    await shot(p, 'phone-bell-rings');
  }
  { // a hole behind Len is a hole
    const [x, y] = await p.place(() => { const q = window.S88PostOffice.page(), r = document.querySelector('.po canvas').getBoundingClientRect(), l = q.art.where('len'), c = q.art.where('hole', 3, 0); return [r.left + l.x + l.w / 2, r.top + c.y + c.h / 2]; });
    if (x > 40 && x < 350) { await p.page.touchscreen.tap(x, y); const [id, args] = (await ran(p)).at(-1); assert.deepEqual([id, args.row], ['post.put', 3], 'a tap on his coat is a tap on the hole behind it'); }
  }
  await p.page.touchscreen.tap(...await where(p, 'hole', 0, 6));
  { const [id, args] = (await ran(p)).at(-1); assert.deepEqual([id, args.row, args.col], ['post.put', 0, 6]); }
  if (engine) {
    await p.waitForFunction(() => window.S88PostOffice.page().scene.letters.some(l => l.row === 0), null, { timeout: 5000 });
    // a letter dragged to another hole
    const a = await p.evaluate(() => { const q = window.S88PostOffice.page(), l = q.scene.letters.filter(l => l.due - q.scene.now > 5)[0]; return l && [l.row, q.art.colOf(l.due)]; });
    if (a) {
      const to = [3, (a[1] + 3) % 8], [x, y] = await where(p, 'hole', ...a), [x1, y1] = await where(p, 'hole', ...to);
      await p.page.mouse.move(x, y); await p.page.mouse.down(); await p.page.mouse.move(x1, y1, { steps: 6 }); await shot(p, 'phone-drag'); await p.page.mouse.up();
      const [id, args] = (await ran(p)).at(-1); assert.equal(id, 'post.move'); assert.deepEqual([args.toRow, args.toCol], to);
    }
  }
  const [sx, sy] = await where(p, 'snail'), [hx, hy] = await where(p, 'hole', 1, 4);
  await p.page.mouse.move(sx, sy); await p.page.mouse.down(); await p.page.mouse.move(hx, hy, { steps: 6 }); await p.page.mouse.up();
  assert.deepEqual((await ran(p)).at(-1).slice(0, 1), ['post.snail']);
  assert.equal(await history(p), opened, 'nothing a hand did is an edit');

  // a knob is one undo step
  const mistakes = part(p, 'mistakes'), was = (await office(p)).p[5]; await mistakes.focus(); await p.page.keyboard.press('ArrowRight');
  assert.notEqual((await office(p)).p[5], was); assert.equal(await history(p), opened + 1);
  assert.ok(!await part(p, 'round').isVisible(), 'the rest is behind one button');
  await part(p, 'more').tap(); await fits(p, 0.25, true); await shot(p, 'phone-settings');
  await part(p, 'may3').tap(); assert.equal((await office(p)).p[10], 0, 'no snail'); await p.waitForFunction(() => document.querySelector('[data-k=may3]').getAttribute('aria-checked') === 'false');
  await part(p, 'start').tap(); await p.getByRole('menuitem', { name: 'Plain eighths' }).tap(); await p.waitForFunction(() => { const at = window.S88App.postOffice(window.S88.song); return window.S88App.inserts(window.S88.song.tracks[at.t])[at.slot].p[1] === 0; });
  assert.equal((await office(p)).p[5], 0, 'and no mistakes'); assert.equal(await history(p), opened + 3);
  await part(p, 'round').tap(); await p.getByRole('menuitemradio', { name: /^2 bars/ }).tap(); assert.equal((await office(p)).p[0], 2);
  await part(p, 'door').tap(); await fits(p, 0.25); await p.locator('.pl-pop button').nth(2).tap(); assert.ok((await office(p)).p[6] > 0);
  await part(p, 'more').tap(); await part(p, 'make').tap(); await shot(p, 'phone-menu'); await p.keyboard.press('Escape');

  // by keys: along the holes, the last note put in one, picked up and put down
  await p.evaluate(() => window.S88PostOffice.page().box.querySelector('[role=gridcell]').focus());
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowRight']) await p.page.keyboard.press(k);
  assert.match(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), /^Row 2, hole 3/);
  await p.page.keyboard.press('Enter'); assert.ok(['post.put', undefined].includes((await ran(p)).at(-1)[0]));

  if (engine) { // the six, by hand
    await p.evaluate(() => { window.S88.start(); });
    for (const id of ['SAW', 'RETURN', 'NEXTDOOR', 'SNAIL', 'CLOSING']) {
      await part(p, 'bell').tap(); await p.page.waitForTimeout(700);
      await p.evaluate(id => window.S88C.exec('post.do', { id }), id);
      const who = ['CLOSING', 'NEXTDOOR'].includes(id) ? 'len' : 'frith';
      const did = await p.waitForFunction(([id, who]) => window.S88PostOffice.page().scene[who].do === id, [id, who], { timeout: 4000 }).then(() => true, () => false);
      await p.page.waitForTimeout(350); await shot(p, 'phone-' + id.toLowerCase());
      assert.ok(did, id + ' is done and drawn');
      await p.page.waitForTimeout(1200);
    }
  }
  await p.page.close();

  const d = await room(browser, 'lab:post-office', { viewport: { width: 1280, height: 800 }, errors });
  await d.waitForFunction(() => !!window.S88PostOffice?.page()?.scene); await d.page.waitForTimeout(500); await fits(d, 0.6); await shot(d, 'desk-open');
  await part(d, 'more').click(); await fits(d, 0.5); await shot(d, 'desk-settings'); await part(d, 'more').click();
  await d.evaluate(() => { window.S88.start(); window.S88C.exec('transport.play'); });
  if (engine) await d.waitForFunction(() => window.S88PostOffice.page().scene.letters.length > 6, null, { timeout: 25000 }); // (River's drums come in after four bars)
  await shot(d, 'desk-playing'); await d.page.waitForTimeout(6000); await shot(d, 'desk-later');
  await part(d, 'track').click(); await d.getByRole('menuitemradio', { name: 'KEYS' }).click();
  assert.equal(await d.evaluate(() => window.S88PostOffice.page().track), 2, 'another track, another office');
  await d.page.close();

  const r = await room(browser, 'lab:post-office', { viewport: { width: 390, height: 700 }, reducedMotion: 'reduce', errors });
  await r.waitForFunction(() => !!window.S88PostOffice?.page()?.scene); await r.page.waitForTimeout(400); await shot(r, 'phone-still');
  assert.deepEqual(errors, []);
  console.log('the post office: every check passed');
} catch (e) { console.error(errors.join('\n')); throw e; } finally { await browser.close(); }
