// node tests/browser/effect-cards.mjs
// An effect's card on the FX page: a square picture, Remove in one press, a preset from the card, and one Undo for either.
import assert from 'node:assert/strict';
process.env.S88_ENGINE_DIR ||= 'ui';
const { chromium, home } = await import('./site.mjs');
const browser = await chromium.launch({ args: ['--disable-audio-output'] });
/** @type {string[]} */
const errors = [];
/** @param {number} width @param {number} height */
async function look(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500 });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home());
  await p.waitForFunction(() => Boolean(Reflect.get(window, 'S88Surface')?.whole && Reflect.get(window, 'S88Web')), null, { timeout: 45000 });
  const t = await p.evaluate(() => {
    const M = Reflect.get(window, 'S88'), C = Reflect.get(window, 'S88C'), g = Reflect.get(window, 'S88Surface').page.g;
    const t = M.song.tracks.findIndex((/** @type {{ mode: number }} */ x) => x.mode === 0);
    while (M.song.tracks[t].inserts?.length && C.exec('insert.remove', { t, slot: 0 }) !== false);
    for (const type of ['FUZZLAB', 'DELAYLAB', 'LOOPLAB']) C.exec('insert.add', { t, type });
    Object.assign(g.U, { t, tab: 'effects', shut: false });
    g.paint();
    return t;
  });
  const song = () => p.evaluate((/** @type {number} */ t) => JSON.stringify(Reflect.get(window, 'S88').song.tracks[t].inserts), t);
  const undo = () => p.evaluate(() => { Reflect.get(window, 'S88Doc').undo(); Reflect.get(window, 'S88Surface').page.g.paint(); });
  const cards = p.locator('.lg-board:visible .lg-cell.occupied');
  await cards.nth(2).waitFor();
  await p.waitForTimeout(300);

  const sizes = await cards.evaluateAll((/** @type {Element[]} */ list) => list.map(card => {
    const box = (/** @type {string} */ s) => card.querySelector(s)?.getBoundingClientRect() || new DOMRect();
    const art = box('.lg-open > .fs > .fs-art, .lg-open > div'), all = card.getBoundingClientRect();
    const keys = ['.lg-power', '.lg-bin', '.lg-sound'].map(box);
    return { art: [art.width, art.height], keys: keys.map(r => [r.width, r.height]),
      inside: keys.every(r => r.left >= all.left - 1 && r.right <= all.right + 1 && r.top >= all.top - 1 && r.bottom <= all.bottom + 1),
      apart: keys.every((a, i) => keys.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)) };
  }));
  for (const s of sizes) {
    // (the level before and after stands beside the picture, 58 wide, where there is room)
    const [w = 0, h = 0] = s.art;
    assert.ok(h >= 80 && Math.abs(w - (w >= 120 ? 58 : 0) - h) < 2, width + ' the picture is square ' + s.art);
    assert.ok(s.inside && s.apart, width + ' the buttons of a card are in it and apart ' + JSON.stringify(s));
    for (const [w = 0, h = 0] of s.keys) assert.ok(w >= (width < 500 ? 44 : 26) && h >= (width < 500 ? 44 : 26), width + ' a button is large enough ' + JSON.stringify(s));
  }
  const board = await p.locator('.lg-board:visible').evaluate((/** @type {Element} */ e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]);
  assert.ok(board.every((/** @type {number} */ n) => n <= 1), width + ' the board does not scroll by itself ' + board);

  // A preset, from the card. What is chosen is what the card says, and one Undo brings back what there was.
  for (const n of [1, 2]) {
    const before = await song(), key = cards.nth(n).locator('.lg-sound');
    const was = await key.innerText();
    await key.click();
    const rows = p.locator('.lg-sounds [role=menuitemradio]');
    assert.ok(await rows.count() > 4, 'the presets are listed');
    const other = rows.and(p.locator('[aria-checked=false]')).nth(2), name = (await other.innerText()).trim();
    await other.click();
    assert.equal(await p.locator('.lg-sounds').count(), 0);
    assert.equal((await key.innerText()).trim(), name, width + ' the card says the preset that was chosen');
    assert.notEqual(await song(), before);
    await undo();
    assert.equal(await song(), before, width + ' one Undo takes a preset back');
    assert.equal(await key.innerText(), was);
  }
  const before = await song();
  await cards.nth(1).locator('.lg-bin').click();
  assert.equal(await cards.count(), 2, width + ' one press removes an effect');
  await undo();
  assert.equal(await song(), before, width + ' one Undo brings it back');
  assert.equal(await cards.count(), 3);
  await p.close();
  console.log('ok  ', width, JSON.stringify(sizes.map((/** @type {{ art: number[] }} */ s) => s.art)));
}
try {
  await Promise.all([look(1440, 900), look(375, 812)]);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
