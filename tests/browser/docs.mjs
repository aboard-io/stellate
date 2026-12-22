// The documents that run (ui/docs, ui/doc-page.js), in the Studio: every document opened by its address and every cell
// run with no mistake, sound out of the engine for each one with music in it, every link leading somewhere; then a cell
// edited, reloaded and reset, and a control moved while its song plays, which changes the song that is sounding.
//   NODE_PATH=../stellate/node_modules node tests/browser/docs.mjs [name ...]      (names: only those documents run; --hands: only the editing and the controls)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, studio, root } from './site.mjs';

const quick = process.argv.includes('--hands'), only = process.argv.slice(2).filter(x => x !== '--hands'), shelf = JSON.parse(readFileSync(root + '/ui/docs/index.json', 'utf8')), at = studio();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const thrown = []; page.on('pageerror', e => { if (e.stack && /doc-(page|cells|views|nav|search|help|run)|song-runner/.test(e.stack)) thrown.push(e.stack); });
const open = async (name, part = '') => { await page.evaluate(h => { location.hash = h; }, '#/docs/' + name + part); await page.waitForFunction(n => window.S88DocPage?.now?.name === n && document.querySelector('.doc-page h1'), name, { timeout: 60000 }); };
const wrong = []; // (every cell that fails, not the first)
const cell = i => page.locator('.doc-cell').nth(i - 1), said = i => cell(i).locator('.doc-say').innerText();
const done = i => page.waitForFunction(i => { const c = document.querySelectorAll('.doc-cell')[i - 1]; return c.dataset.done === 'ok' && !c.classList.contains('stale') && !c.classList.contains('busy'); }, i);
try {
  await page.goto(at + '#/docs/first-song'); await page.waitForFunction(() => window.S88DocPage?.now?.cells.length, null, { timeout: 60000 });
  const links = new Set();
  for (const d of shelf.filter(x => (!quick && !only.length && !x.path || only.includes(x.name)) && x.cells)) { // (the reference's examples, made from the code, run without a browser: tests/manual.test.mjs)
    await open(d.name); assert.equal(await page.locator('.doc-page h1').innerText(), d.title); assert.equal(await page.locator('.doc-cell').count(), d.cells);
    for (const h of await page.locator('.doc-page a[href^="#/"]:not(.doc-num):not(.doc-anchor)').evaluateAll(l => l.map(a => a.getAttribute('href')))) if (!h.startsWith('#/docs/')) links.add(h);
    const r = await page.evaluate(async () => { // (each cell by RUN's own way, and the loudest it gets in its first seconds)
      const now = window.S88DocPage.now, out = [];
      for (const c of now.cells) { const i = c.cell.i, r = await now.run(i); let peak = -1; if (now.player.on === i) for (let n = 0; n < 60 && peak < 0.02; ++n) { await new Promise(f => setTimeout(f, 100)); peak = Math.max(peak, now.player.peak()); }
        out.push({ n: i + 1, ok: r.ok, why: r.error || '', peak, music: r.ok && now.plan()[i].changes && window.S88DocViews.hasNotes(r.song), error: c.box.querySelector('.doc-error').hidden ? '' : c.box.querySelector('.doc-error').textContent }); }
      await now.player.stop(); return out; });
    for (const c of r) { if (!c.ok || c.error) wrong.push(d.name + ' cell ' + c.n + ': ' + (c.why || c.error)); else if (c.music && c.peak < 0.02) wrong.push(d.name + ' cell ' + c.n + ' is silent: ' + c.peak); }
    console.log('ok   ' + d.name + ': ' + r.length + ' cells, ' + r.filter(c => c.music).length + ' heard');
  }
  assert.deepEqual(wrong, []);
  if (!only.length) {
    for (const h of links) { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(700); const at = await page.evaluate(() => location.hash); if (!(at === h || at.startsWith(h + '/'))) wrong.push('a link that leads nowhere: ' + h + ' went to ' + at); /* (a list opens at its first item) */ }
    assert.deepEqual(wrong, []);
    console.log('ok   ' + links.size + ' links out of the documents');

    // the reader: the contents, the tree, a search by keyboard, its passages marked, the neighbours, help from a control, a phone's width
    const hash = () => page.evaluate(() => location.hash), field = page.locator('.doc-search-field');
    await page.evaluate(() => { location.hash = '#/docs'; }); await page.waitForSelector('.doc-contents'); assert.equal(await hash(), '#/docs'); assert.equal(await page.locator('.doc-contents > details').count(), 10); for (const [was, now] of [['guide', 'studio'], ['appendices', 'shared'], ['rack', 'rack']]) { await page.evaluate(p => { location.hash = '#/docs/contents/' + p; }, was); await page.waitForFunction(p => { const l = [...document.querySelectorAll('.doc-contents > details[open]')]; return l.length === 1 && l[0].id === 'doc-' + p; }, now); } await page.evaluate(() => { location.hash = '#/docs'; }); await page.waitForFunction(() => document.querySelectorAll('.doc-contents > details[open]').length > 1);
    await page.locator('.doc-page').focus(); await page.keyboard.press('/'); await page.keyboard.type('transpose notes'); await page.waitForSelector('.doc-search-drop [role=option]'); assert.ok(await page.locator('.doc-search-drop mark').count());
    await page.keyboard.press('ArrowDown'); const first = await page.locator('.doc-search-drop [aria-selected=true]').getAttribute('href'); await page.keyboard.press('Enter'); await page.waitForFunction(h => location.hash === h && window.S88DocPage.now?.name === h.split('/')[2] && document.querySelector('.doc-page h1') && document.querySelector('.doc-search-field').value === '', first);
    await field.fill('reverb'); await page.keyboard.press('Enter'); await page.waitForSelector('.doc-results > li'); assert.equal(await hash(), '#/docs/search/reverb'); assert.ok(await page.locator('.doc-results mark').count()); await page.locator('.doc-filter button').nth(1).click();
    await open('notes'); assert.equal(await page.locator('.doc-side a[aria-current=page]').innerText().then(t => /Notes/.test(t)), true); assert.ok(await page.locator('.doc-toc a').count() > 5); assert.ok(await page.locator('.doc-crumbs a').count() >= 3);
    const next = await page.locator('.doc-pager .next').getAttribute('href'); await page.locator('.doc-pager .next').click(); await page.waitForFunction(h => location.hash === h, next); await page.waitForFunction(() => document.activeElement?.classList.contains('doc-page')); await page.goBack(); await page.waitForFunction(() => window.S88DocPage.now?.name === 'notes' && document.querySelector('.doc-page h1'));
    await page.evaluate(() => { location.hash = '#/'; }); await page.waitForFunction(() => !window.S88DocPage.now); await page.getByTitle('Play or stop (Space)').first().hover(); await page.keyboard.press('F1'); await page.waitForSelector('.doc-help'); assert.match(await page.locator('.doc-help').innerText(), /play/i);
    const entry = await page.locator('.doc-help a').first().getAttribute('href'); assert.match(entry, /^#\/docs\//); await page.locator('.doc-help a').first().click(); await page.waitForFunction(h => location.hash === h, entry);
    await page.setViewportSize({ width: 390, height: 844 }); await open('notes'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.doc-page').getBoundingClientRect().right <= innerWidth), 'the page is as wide as the phone'); assert.equal(await page.locator('.doc-side').isVisible(), false); await page.locator('.doc-show').click(); assert.equal(await page.locator('.doc-side').isVisible(), true); await page.setViewportSize({ width: 1280, height: 900 });
    console.log('ok   the reader: contents, tree, search, neighbours, help from a control, a phone');

    // pictures are drawn
    await open('pictures'); await page.evaluate(() => window.S88DocPage.now.made(4)); await page.waitForFunction(() => { const c = document.querySelectorAll('.doc-cell')[4].querySelector('.doc-picture'); if (!c?.dataset.drawn) return false; const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return new Set(new Uint32Array(p.buffer)).size > 8; });
    console.log('ok   a pixel program is drawn');

    // a cell's own address, an edit kept over a reload, a mistake at its line, and RESET
    await open('documents', '/what-a-box-runs-after'); assert.equal(await page.evaluate(() => location.hash), '#/docs/documents/what-a-box-runs-after');
    await open('first-song', '/cell-5'); await page.waitForTimeout(300); assert.ok(await cell(5).evaluate(b => b.getBoundingClientRect().top < innerHeight && b.getBoundingClientRect().bottom > 0), 'the address of a cell brings it into view');
    const text = () => cell(1).locator('textarea').inputValue(), shipped = await text(), mine = shipped.replace('song.bpm value=118', 'song.bpm value=90\nsay "MINE"');
    await cell(1).locator('textarea').fill(mine); await cell(1).getByText('▶ RUN').click(); await done(1); assert.equal(await said(1), 'MINE'); await cell(1).getByText('■ STOP').click();
    await page.reload(); await page.waitForFunction(() => window.S88DocPage?.now?.cells.length, null, { timeout: 60000 }); assert.equal(await text(), mine, 'the edit is kept');
    await cell(1).locator('textarea').fill(mine + '\nsong.nonsense value=1'); await cell(1).getByText('▶ RUN').click(); await cell(1).locator('.doc-error').waitFor({ state: 'visible' });
    assert.match(await cell(1).locator('.doc-error').innerText(), new RegExp('^Line ' + (mine.split('\n').length + 1) + ': ')); assert.equal(await cell(1).locator('.wb-hl-line.is-err').count(), 1);
    await cell(1).getByText('RESET').click(); assert.equal(await text(), shipped); assert.equal(await page.evaluate(() => localStorage.getItem('stellate88.docs.first-song')), null); await done(1);
    console.log('ok   edited, reloaded, a mistake at its line, reset');

    // a control moved while the song plays: the same playing goes on, with the song changed
    await cell(5).getByText('▶ RUN').click(); await page.waitForFunction(() => window.S88DocPage.now.player.on === 4 && window.S88DocPage.now.player.peak() > 0.02, null, { timeout: 60000 });
    const bpm = () => page.evaluate(() => [window.S88DocPage.now.player.song.bpm, window.S88DocPage.now.player.status.transport.bpm]); assert.equal((await bpm())[0], 118);
    const s = cell(4).locator('.doc-fader'), box = await s.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + 10); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.9, box.y + 10, { steps: 6 }); await page.mouse.up();
    await page.waitForFunction(() => { const p = window.S88DocPage.now.player; return p.song.bpm > 145 && Math.abs(p.status.transport.bpm - p.song.bpm) < 3 && p.status.transport.playing && p.on === 4; }, null, { timeout: 15000 });
    await cell(4).locator('.doc-toggle').click(); await page.waitForFunction(() => window.S88DocPage.now.player.song.tracks[0].patterns[0].notes.filter(n => n.n === 3).length === 16);
    console.log('ok   a slider and a switch moved change what is sounding: ' + (await bpm()).join(', '));

    // the song taken away to the timeline, and the engine let go
    const player = await page.evaluateHandle(() => window.S88DocPage.now.player); await done(6).catch(() => page.evaluate(() => window.S88DocPage.now.made(5)));
    await cell(6).getByText('OPEN IN THE TIMELINE').click(); await page.waitForFunction(() => window.S88.song.name === 'FIRST SONG' && window.S88.song.sections.length === 5); assert.equal(await player.evaluate(p => p.engine), null);
    assert.equal(await page.evaluate(() => window.S88DocPage.now), null); console.log('ok   opened in the timeline, and the document fell silent');
  }
  assert.deepEqual(thrown, []);
} finally { await browser.close(); }
process.exit(0);
