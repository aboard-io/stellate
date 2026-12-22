// The Library's list (ui/kit/shelf.js) and the source browser, as a person works them: what is on the page, the
// keyboard, a phone, and a picture of each kind really drawn.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch(), errors = [];
const open = async (opts, hash) => { const p = await b.newPage(opts); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400))); await p.goto(studio('index.html') + hash); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.sys-mod-row,.wb-st-browser'), null, { timeout: 60000 }); return p; };
const go = (p, hash) => p.evaluate(h => { location.hash = h; }, hash);
const drawn = (p, kind) => p.waitForFunction(k => { const e = document.querySelector('.shelf-pic'); return e && e.dataset.shelfPreview === k && e.dataset.drawn; }, kind, { timeout: 40000 }).then(() => p.evaluate(() => { const e = document.querySelector('.shelf-pic'); return e.dataset.drawn === '1' && !e.querySelector('.shelf-say') && !!e.querySelector('svg,canvas,img,pre'); }));
/** controls too small, words cut off or off the page, in the part of the page this script is about */
const faults = (p, sel, min) => p.evaluate(([sel, min]) => { const out = [], W = innerWidth, box = document.querySelector(sel);
  for (const e of box.querySelectorAll('button,input:not([type=hidden]),select,[role=option],textarea')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
    if (r.height < min - 0.5 || r.width < 23.5) out.push('small ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (e.id || e.textContent.trim().slice(0, 24))); if (r.right > W + 1 || r.left < -1) out.push('off ' + e.textContent.trim().slice(0, 24));
    if (!(e.getAttribute('aria-label') || e.textContent.trim() || e.title || e.placeholder)) out.push('unnamed ' + e.outerHTML.slice(0, 80)); }
  for (const e of box.querySelectorAll('.wb-row-lbl,.shelf-note,.sys-insp-title')) if (e.offsetParent && e.scrollWidth > e.clientWidth + 1) out.push('cut ' + e.textContent.slice(0, 30)); return out; }, [sel, min]);
try {
  const p = await open({ viewport: { width: 1280, height: 900 } }, '#/modules/songs/song:river');
  await p.evaluate(() => window.S88Shelf.ready);
  // every kind of picture, drawn from the thing
  for (const [hash, kind] of [['songs/song:river', 'song'], ['songs/rep:josquin-el-grillo', 'song'], ['genres/genre:house', 'genre'], ['effects/micro:fuzz-2x', 'effect'], ['samples/aging:tape', 'chain'], ['racks/rack:west-208', 'patch'], ['pictures/pic:80-city', 'scene'],
    ['docs/doc:first-song', 'doc'], ['manual/manual:icons', 'icons'], ['studios/studio:cubes', 'room'], ['learn/tut:acid', 'made']]) { await go(p, '#/modules/' + hash); await p.waitForFunction(u => document.querySelector('.sys-mod-row.active')?.dataset.sysUid === u, hash.split('/')[1]); assert(await drawn(p, kind), kind + ' is not drawn'); }
  for (const kind of ['all', 'songs', 'genres', 'effects', 'docs']) { await go(p, '#/modules/' + kind); await p.waitForTimeout(250); assert.deepEqual(await faults(p, '.shelf', 24), [], kind); }
  // the keyboard: arrows choose, letters search, Enter opens; the list is not made again
  await go(p, '#/modules/racks/sys:eurorack'); await p.waitForTimeout(400); await p.locator('.shelf-list').focus(); await p.evaluate(() => { document.querySelector('.shelf-list').firstChild.mine = 1; });
  await p.keyboard.press('ArrowDown'); assert.equal(await p.locator('.sys-mod-row.active').getAttribute('data-sys-uid'), 'rack:acid-box'); assert(await p.evaluate(() => document.querySelector('.shelf-list').firstChild.mine === 1 && location.hash.endsWith('rack:acid-box')));
  await p.keyboard.type('tape loop'); await p.waitForTimeout(200); assert.equal(await p.locator('.shelf-search').inputValue(), 'tape loop'); assert.equal(await p.locator('.sys-mod-row.active').getAttribute('data-sys-uid'), 'studio:tool-tape-loop');
  await p.keyboard.press('Escape'); assert.equal(await p.locator('.shelf-search').inputValue(), '');
  await p.keyboard.type('counterpoint workb'); await p.keyboard.press('Enter'); await p.locator('[data-sys-ws="back"]').waitFor(); assert(/open\/fux/.test(p.url()), p.url()); await p.locator('[data-sys-ws="back"]').click(); await p.locator('.sys-mod-row').first().waitFor();
  await p.close();
  // a phone: kinds, list, item, one at a time, and back
  const m = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, '#/modules/songs'), shown = () => m.evaluate(() => ['.shelf-rail', '.shelf-mid', '.shelf-hand'].filter(s => document.querySelector(s).offsetParent).join());
  assert.equal(await shown(), '.shelf-mid'); assert.deepEqual(await faults(m, '.shelf', 44), []); await m.locator('.sys-mod-row').nth(1).tap(); assert.equal(await shown(), '.shelf-hand'); await drawn(m, 'song'); assert.deepEqual(await faults(m, '.shelf', 44), []);
  await m.locator('[data-shelf-back="list"]').tap(); assert.equal(await shown(), '.shelf-mid'); await m.locator('[data-shelf-back="kinds"]').tap(); assert.equal(await shown(), '.shelf-rail'); await m.locator('[data-sys-cat="pictures"]').tap(); assert.equal(await shown(), '.shelf-mid');
  assert(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await m.close();
  assert.deepEqual(errors, []); console.log('shelf: ok');
} finally { await b.close(); }
