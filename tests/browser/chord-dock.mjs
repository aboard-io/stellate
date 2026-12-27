// The chord editor stands in the dock whole: node tests/browser/chord-dock.mjs. BROWSER=webkit takes Safari's engine, SHOTS=dir keeps
// pictures. On a desk, a small one, a tablet's width and a phone nothing in it is scrolled down to, every module is a press away,
// every control in it can be brought into view and pressed, and a chord is added, turned, made longer, taken out and typed.
import assert from 'node:assert/strict';
import { chromium, webkit, home } from './site.mjs';
const kind = process.env.BROWSER === 'webkit' ? webkit : chromium, dir = process.env.SHOTS, browser = await kind.launch(kind === chromium ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {}), errors = [];
const MODULES = ['chord', 'kind', 'bass', 'next', 'key', 'notes'];
for (const [w, h, touch] of [[1440, 900], [1280, 720], [1024, 768], [390, 844, true]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), page = await context.newPage(), ed = page.locator('.r-harmony'), at = `${w}x${h}: `;
  page.on('pageerror', e => errors.push(at + e));
  await page.goto(home()); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  await page.evaluate(() => window.S88App.nav.open('chords')); await ed.locator('.h-ch').first().waitFor(); await page.waitForTimeout(400);
  const key = k => ed.locator(`[data-k="${k}"]`).first(), press = async e => { await (touch ? e.tap() : e.click()); await page.waitForTimeout(150); }, chords = () => page.evaluate(() => window.S88.song.progs[0].chords), undo = () => page.evaluate(() => window.S88C.exec('edit.undo')), first = JSON.stringify(await chords());
  /** the editor and what holds it go no further down than they are high, and nothing in a module is cut at its foot */
  const whole = async what => {
    const bad = await page.evaluate(() => { const out = []; for (const e of [document.querySelector('.r-harmony'), ...document.querySelectorAll('.r-harmony :is(.h-mods, .h-mod, .h-in, .h-line, .h-cards, .h-kinds, .h-list)')]) if (e.clientHeight && e.scrollHeight > e.clientHeight + 1) out.push([e.className, e.clientHeight, e.scrollHeight]); const r = document.querySelector('.r-harmony').getBoundingClientRect(); if (r.bottom > innerHeight + 3) out.push(['below the window', r.bottom]); if (document.querySelector('.r-harmony').scrollWidth > r.width + 1) out.push(['wider than its place']); return out; });
    assert.deepEqual(bad, [], at + what);
  };
  /** every control that is there: in the window, or brought there sideways, and then nothing lies over it */
  const reach = async what => {
    const bad = await page.evaluate(() => { const out = [], box = document.querySelector('.r-harmony').getBoundingClientRect();
      for (const e of document.querySelectorAll('.r-harmony :is(button, select, input, [role=slider], [role=button])')) {
        if (!e.getClientRects().length) continue;
        const side = e.closest('.h-side, .h-line'); if (side) { const a = e.getBoundingClientRect(), b = side.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) side.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2; }
        const r = e.getBoundingClientRect(), x = Math.min(r.right - 2, Math.max(r.left + 2, r.left + r.width / 2)), y = r.top + r.height / 2, on = document.elementsFromPoint(x, y);
        const hit = on.slice(0, 3).some(q => e.contains(q) || q.closest('label')?.contains(e)) || (e.closest('.h-mark') && on.some(q => e.contains(q))) || e.matches('.h-note') && on.includes(e);
        if (r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1 && !e.matches('.h-ch, .h-note') || !hit) out.push([e.dataset.k || e.getAttribute('aria-label') || e.className, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), String(on[0]?.className?.baseVal ?? on[0]?.className)]);
      }
      return out; });
    assert.deepEqual(bad, [], at + what);
    if (touch) assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.r-harmony :is(button, select, input)')].map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 44 || r.height < 44)).map(([k, r]) => [k, r.width, r.height])), [], at + what + ': a finger can press each');
  };
  await whole('as it opens'); await reach('as it opens');
  if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}.png` });

  // every module is a press away, in sight by its name before that, and whole when it is open
  for (const m of MODULES.filter(m => !touch || m !== 'bass')) {
    const open = key('open-' + m);
    if (await open.count()) { const r = await open.boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= w && r.y + r.height <= h, at + m + ' has its name in sight'); await press(open); }
    await ed.locator(`[data-mod=${m}]`).waitFor(); await whole(m); await reach(m);
    if (m === 'key') for (const v of ['circle', 'lattice', 'fits']) { await press(key('view-' + v)); await whole(v); await reach(v); assert.ok(await ed.locator('[data-mod=key] :is(.h-mark, .h-fit).on').count() > 0, at + v + ' lights the chord'); if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}-${v}.png` }); }
    if (touch && m === 'kind') for (const f of await ed.locator('.h-families .pl-b').all()) { await press(f); await whole('a family of kinds'); await reach('a family of kinds'); }
    if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}-${m}.png` });
  }
  // a wheel over any of it moves nothing out of sight
  if (!touch) { for (const s of ['.h-bar', '.h-line', '.h-mods']) { const r = await ed.locator(s).boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.wheel(0, 600); await page.waitForTimeout(80); } assert.equal(await ed.evaluate(e => e.scrollTop), 0); }

  // added, from the ones that are offered; and one Undo takes it out
  await press(key('ch0')); if (await key('open-next').count()) await press(key('open-next'));
  await press(key('n0')); assert.equal((await chords()).length, 5, at + 'added'); await whole('five chords'); await undo(); await page.waitForTimeout(150); assert.equal(JSON.stringify(await chords()), first);
  // all of the reason, where a finger rests or the right button is pressed, with what can be done with it
  await key('n1').evaluate(e => e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))); await page.locator('.pl-pop .h-why p').nth(1).waitFor(); if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}-why.png` });
  await press(page.locator('.pl-pop button', { hasText: 'Replace' })); assert.equal((await chords()).length, 4, at + 'put in its place'); assert.notEqual(JSON.stringify(await chords()), first); await undo(); await page.waitForTimeout(150);
  // turned, by the sign on it and by its lowest note, and that is said on the chord
  await press(key('ch1')); await press(ed.locator('.h-turns button:not(:disabled)').first()); assert.ok((await chords())[1].inv > 0, at + 'turned'); assert.match(await ed.locator('.h-slot.on small').innerText(), /inversion/); await whole('a turned chord'); await undo(); await page.waitForTimeout(150);
  if (await key('open-chord').count()) await press(key('open-chord'));
  await press(ed.locator('.h-lows button[aria-pressed=false]').first()); assert.notEqual((await chords())[1].inv || 0, JSON.parse(first)[1].inv || 0, at + 'its lowest note'); await undo(); await page.waitForTimeout(150);
  // longer, by its line and by its edge
  await key('long').focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); assert.equal((await chords())[1].beats, 5, at + 'longer');
  assert.ok(await ed.locator('.h-late').isVisible(), at + 'what runs past the end is said'); await whole('past the end'); await undo(); await page.waitForTimeout(150);
  await key('edge1').focus(); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150); assert.equal((await chords())[1].beats, 3, at + 'shorter'); await undo(); await page.waitForTimeout(150);
  // how the sounds follow is the first thing in the first module, with nothing to open
  if (await key('open-chord').count()) await press(key('open-chord'));
  assert.ok(await ed.locator('[data-mod=chord] .h-pile > :first-child').evaluate(e => e.matches('[data-k=fo-rest]') || !!e.querySelector('[data-k^=fo]')), at + 'Follow is first'); if (await key('fo-rest').count()) { await press(key('fo-rest')); assert.ok(await page.locator('.pl-pop [data-k^=fo]').count() > 0, at + 'and the rest of the sounds are a press away'); if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}-rest.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(150); } assert.equal(await ed.locator('.h-mod, .h-spine').first().evaluate(e => e.dataset.mod), 'chord');
  // taken out, by the sign on the chord itself, and the rest stay on their bars
  await press(key('gone1')); assert.deepEqual((await chords()).map(c => c.beats), [8, 4, 4], at + 'taken out where it stands'); await undo(); await page.waitForTimeout(150); assert.equal(JSON.stringify(await chords()), first); await press(key('ch1'));
  // taken out
  await press(key('chord.remove')); assert.equal((await chords()).length, 3, at + 'taken out'); await undo(); await page.waitForTimeout(150);
  // typed: in the bar, or on a phone from the three dots. What cannot be read is said, and nothing is written
  if (touch) { await press(key('h-more')); await press(page.locator('.pl-pop button', { hasText: 'Type chords' })); }
  const line = page.locator(touch ? '.pl-pop .ch-type' : '.r-harmony .ch-type'); await line.fill('Am what'); await line.press('Enter'); await page.locator('.ch-says.bad').waitFor(); assert.equal(JSON.stringify(await chords()), first);
  await line.fill('Am F C G Em'); await press(page.locator(touch ? '.pl-pop [data-k="chords:write"]' : '.r-harmony [data-k="chords:write"]')); assert.equal((await chords()).length, 5, at + 'typed'); await undo(); await page.waitForTimeout(150); assert.equal(JSON.stringify(await chords()), first);
  // a part that shares its chords says so by its name, and gets its own there
  const n = await page.evaluate(() => window.S88.song.progs.length); await press(key('h-shared')); await press(page.locator('.pl-pop button', { hasText: 'Make unique' })); assert.equal(await page.evaluate(() => window.S88.song.progs.length), n + 1); await undo(); await page.waitForTimeout(150);
  // twelve bars of blues, and a dock that is lower and higher than usual
  await page.evaluate(() => window.S88C.exec('prog.write', { p: 0, text: 'C7 F7 C7 C7 F7 F#dim7 C7/G A7 Dm7 G7 C7 G7' })); await page.waitForTimeout(250); await whole('twelve chords'); await reach('twelve chords'); if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}-twelve.png` });
  if (!touch) for (const tall of [210, 420, 600]) { await ed.evaluate((e, t) => { e.style.bottom = 'auto'; e.style.height = t + 'px'; }, tall); /* (it is drawn again a frame after it is another height, and a busy machine is long about it) */ await page.waitForFunction(() => { const e = document.querySelector('.r-harmony'); return e.scrollHeight <= e.clientHeight + 1; }, null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(250); const bad = await ed.evaluate(e => e.scrollHeight > e.clientHeight + 1); assert.ok(!bad, at + 'a dock of ' + tall); if (dir) await page.screenshot({ path: `${dir}/chord-dock-${w}-h${tall}.png` }); }
  await context.close();
}
assert.deepEqual(errors, []);
await browser.close();
console.log('the chord editor stands in the dock whole, on a desk and a phone');
