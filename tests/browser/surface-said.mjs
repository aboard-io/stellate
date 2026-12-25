// What a screen reader is given of the song's page: the order, the headings, and in words what the picture shows. MIT
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';

const b = await chromium.launch();
try {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const p = await b.newPage({ viewport: { width, height } });
    await p.goto(home());
    await whole(p);
    const run = (id, args = {}) => p.evaluate(([i, a]) => window.S88C.exec(i, a), [id, args]);
    await run('go.song');
    if (width <= 820) await run('go.zoom', { by: 2.5 }); // (from afar a phone draws the rows and no buttons)
    await p.waitForFunction(() => document.querySelectorAll('.erow').length > 3);

    // One heading for the page, then the bar, then the song, then its editor.
    const order = await p.evaluate(() => {
      const list = [...document.querySelectorAll('h1, #daw > .bar, main, .dock')];
      return list.map(e => e.tagName.toLowerCase() + (e.classList[0] ? '.' + e.classList[0] : ''));
    });
    assert.deepEqual(order, ['h1.where', 'header.bar', 'main', 'div.dock']);
    assert.match(await p.locator('h1').textContent(), /River/);

    // A track says where it plays, also on a phone, where only its icon is drawn.
    const said = await p.locator('.erow').evaluateAll(l => l.map(e => e.getAttribute('aria-label')));
    const plays = await p.evaluate(() => window.S88.song.tracks.length);
    assert.equal(said.length, plays);
    for (const text of said) assert.match(text, /, track \d+\. Plays /);
    assert.match(said.join(), /Singer, track \d+\. Plays in .*Verse/);

    // A track of recordings plays too; choosing a thing is told, and leaves the page's heading as it was.
    assert.doesNotMatch(said.at(-1), /nothing/);
    assert.equal(await p.locator('[aria-label=null]').count(), 0);
    const title = await p.locator('h1').textContent();
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.querySelector('[aria-live].where').textContent.length > 3);
    assert.equal(await p.locator('h1').textContent(), title);
    await run('go.song');
    await p.waitForFunction(() => document.querySelectorAll('.erow, .ehead .name').length > 3);

    // A part and a chord say their bar.
    if (width > 820) {
      const part = await p.locator('.rsec').nth(2).getAttribute('aria-label');
      assert.match(part, /^Verse, part 3, bar \d+, \d+ bars$/);
      assert.match(await p.locator('.rch').nth(3).getAttribute('aria-label'), /, bar \d+$/);
    }

    // Everything one can press has a name with a letter or a number in it.
    for (const go of ['go.song', 'go.notes', 'go.sound', 'go.chords', 'go.mix', 'go.vid', 'go.mod']) {
      await run(go);
      await p.waitForTimeout(500);
      const bad = await p.evaluate(() => [...document.querySelectorAll('button, input, select, textarea, [tabindex="0"], [role=slider]')]
        .filter(e => e.getClientRects().length && !e.closest('[aria-hidden=true], [inert]'))
        .filter(e => !/[\p{L}\p{N}]/u.test(e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent || e.title || e.placeholder))
        .map(e => e.outerHTML.slice(0, 120)));
      assert.deepEqual(bad, [], go);
    }

    // The song behind a room is not read.
    await run('room.open', { name: 'dj-decks' });
    await p.waitForFunction(() => document.body.classList.contains('roomed'));
    await p.waitForFunction(() => document.querySelector('main').inert);
    await run('go.arrange');
    await p.waitForFunction(() => !document.body.classList.contains('roomed') && !document.querySelector('main').inert);
    await p.close();
  }
  console.log('surface-said: ok');
} finally {
  await b.close();
}
process.exit(0);
