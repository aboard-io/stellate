// Nothing is listened to twice. A page of cards laid out again has one listener for its scrolling (ui/daw-grid.js), and a rack or
// a drum machine that is closed leaves none on the document (ui/kit/zoom.js, ui/rack-studio.js, ui/kit/classic-drums.js). And a
// button that has come to its limit keeps the keyboard where it is.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const DRUMS = 'kits:boom-machine-kit';
const browser = await chromium.launch(), errors = [];
const open = async hash => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.addInitScript(() => {
    // what is listened to now, by the thing that is told
    const all = new Map(), add = EventTarget.prototype.addEventListener, off = EventTarget.prototype.removeEventListener;
    const key = (type, o) => type + (o === true || o?.capture ? ' first' : '');
    const of = t => all.get(t) || (all.set(t, []), all.get(t));
    EventTarget.prototype.addEventListener = function (type, f, o) {
      const l = of(this || window), k = key(type, o);
      if (f && !l.some(x => x.k === k && x.f === f) && !o?.signal?.aborted && !o?.once) {
        const x = { k, f };
        l.push(x);
        if (o?.signal) add.call(o.signal, 'abort', () => { const i = l.indexOf(x); if (i >= 0) l.splice(i, 1); });
      }
      return add.call(this || window, type, f, o);
    };
    EventTarget.prototype.removeEventListener = function (type, f, o) {
      const l = of(this || window), i = l.findIndex(x => x.k === key(type, o) && x.f === f);
      if (i >= 0) l.splice(i, 1);
      return off.call(this || window, type, f, o);
    };
    window.heard = t => of(t).map(x => x.k).sort();
  });
  await p.goto(home(hash));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  return p;
};
try {
  // the recording room: its cards, laid out again and again
  const p = await open('#room:recording/in');
  const scrolls = () => p.evaluate(() => window.heard(document.querySelector('.r-recording .grid-lay')).filter(k => k === 'scroll').length);
  assert.equal(await scrolls(), 1);
  for (const width of [1100, 1000, 1200, 1280]) { await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(250); }
  assert.equal(await scrolls(), 1, 'laid out again, and one listener still');
  const more = await p.evaluate(() => {
    const e = document.querySelector('.r-recording .grid-lay');
    return [e.classList.contains('beyond'), e.scrollLeft + e.clientWidth < e.scrollWidth - 4];
  });
  assert.equal(more[0], more[1], 'which says whether there is more at its side now');
  await p.close();

  // a rack and a drum machine, one after the other
  const q = await open('#t2.sound');
  const put = (t, id) => q.evaluate(async ([t, id]) => {
    const g = window.S88Surface.page.g;
    Object.assign(g.U, { t, tab: 'sound' });
    await g.browse.ready();
    await g.browse.use(g.browse.get(id), t);
    g.paint();
  }, [t, id]);
  const see = (t, what) => q.evaluate(t => { Object.assign(window.S88Surface.page.g.U, { t }); window.S88Surface.page.g.paint(); }, t)
    .then(() => q.waitForSelector('.r-face ' + what, { timeout: 30000 })).then(() => q.waitForTimeout(500));
  const document_ = () => q.evaluate(() => window.heard(document));
  await put(2, 'rack:cabinet-15');
  await put(0, DRUMS);
  await q.evaluate(() => window.S88Surface.page.g.enter('room:face'));
  await see(2, '.rk-mod');
  await see(0, '.is-classic');
  const drums = await document_();
  assert.ok(drums.includes('keydown'), 'the panel has its keys');
  for (let i = 0; i < 3; ++i) {
    await see(2, '.rk-mod');
    if (i === 2) break;
    // (closed while a hand drags its ground)
    const b = await q.locator('.r-face .rk-view').boundingBox();
    await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await q.mouse.down({ button: 'middle' });
    await see(0, '.is-classic');
    assert.deepEqual(await document_(), drums, 'the drum machine again: nothing more is listened to');
    await q.mouse.up({ button: 'middle' });
  }
  await q.close();
  // + pressed until there is no more: the keyboard is still on it, and - takes it back
  for (const [hash, plus, minus] of [['#song', 'wide', 'narrow'], ['#room:score/in', 'larger', 'smaller']]) {
    const w = await open(hash);
    const at = k => w.locator(`[data-k=${k}]`);
    await at(plus).focus();
    for (let i = 0; i < 14; ++i) { await w.keyboard.press('Enter'); await w.waitForTimeout(60); }
    const now = await w.evaluate(() => { const e = document.activeElement; return [e.dataset.k, e.getAttribute('aria-disabled')]; });
    assert.deepEqual(now, [plus, 'true'], 'at its limit, and still where the keyboard is');
    await at(minus).focus();
    await w.keyboard.press('Enter');
    await w.waitForTimeout(100);
    assert.equal(await at(plus).getAttribute('aria-disabled'), 'false');
    await w.close();
  }
  assert.deepEqual(errors, []);
  console.log('listeners: ok');
} finally { await browser.close(); }
