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
    await p.waitForFunction(() => document.querySelectorAll('.surface .head').length > 3);

    // One heading for the page, then the bar, then the song, then its editor.
    if (width > 820) await run('go.sound');
    const order = await p.evaluate(() => [...document.querySelectorAll('h1, main, .bar, .surface, .draw')].map(e => e.classList[0] || e.tagName));
    assert.deepEqual(order, ['where', 'za', 'bar', 'surface', ...width > 820 ? ['pane'] : []]);
    assert.match(await p.locator('h1').textContent(), /River/);

    // A track says where it plays, also on a phone.
    const said = await p.locator('.surface .head[data-t] .name').evaluateAll(l => l.map(e => e.getAttribute('aria-label')));
    const plays = await p.evaluate(() => window.S88.song.tracks.length);
    assert.equal(said.length, plays);
    for (const text of said) assert.match(text, /, track \d+\. Plays /);
    assert.match(said.join(), /Singer, track \d+\. Plays in .*Verse/);

    // A track of recordings plays too.
    assert.doesNotMatch(said.at(-1), /nothing/);
    assert.equal(await p.locator('[aria-label=null]').count(), 0);

    // A part says its bar, and so does a recording.
    if (width > 820) {
      const part = await p.locator('.ruler .sec').nth(2).getAttribute('aria-label');
      assert.match(part, /^Verse, part 3, bar \d+, \d+ bars$/);
      assert.match(await p.locator('.clip4').first().getAttribute('aria-label'), /a recording on Voice, bar \d+$/);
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

    // What the program says is on the display in the bar, over none of what one works with, and a press puts it away.
    for (const words of ['Play the song first', 'Nothing was played before this. Play some notes, and then keep them in the song']) {
      await p.evaluate(t => window.S88Surface.page.g.say(t), words);
      const q = await p.locator('.say').evaluate(e => {
        const r = e.getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect();
        return { over: r.bottom - bar.bottom, out: e.scrollHeight - e.clientHeight, left: r.left, right: innerWidth - r.right };
      });
      // (read aloud from the one element that is always there, and not twice)
      await p.waitForFunction(t => document.querySelector('#s88-live[role=status]').textContent.endsWith(t), words);
      assert.equal(await p.locator('.say[role=status]').count(), 0);
      assert.ok(q.over <= 0 && q.out <= 1 && q.left >= 0 && q.right >= 0, words + ': ' + JSON.stringify(q));
    }
    await p.locator('.say').click();
    assert.equal(await p.locator('.say').count(), 0);
    await p.keyboard.press('Escape');

    // It lies over the button that it is about, for a while. That button does what it did before all the same.
    const key = p.locator('.lcd [data-k=key-menu]');
    if (await key.count()) {
      const r = await key.boundingBox(), press = () => p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
      await press();
      await p.locator('.pl-pop .pl-b[aria-pressed=false]').first().click();
      await p.locator('.say').waitFor();
      await press();
      await p.locator('.pl-pop').waitFor();
      await p.keyboard.press('Escape');
      await p.evaluate(() => window.S88C.exec('edit.undo'));
    }

    // The song behind a room is not read.
    await run('studio.open', { name: 'dj-decks' });
    await p.waitForFunction(() => document.body.classList.contains('roomed'));
    await p.waitForFunction(() => document.querySelector('.surface').closest('[inert], .rest'));
    // The room has the keyboard, and Tab goes to the first thing in it, not to the top of the page.
    if (width > 820) {
      await p.waitForFunction(() => document.activeElement.matches('.nroom') && document.activeElement.querySelector('button'));
      await p.keyboard.press('Tab');
      assert.ok(await p.evaluate(() => document.activeElement.matches('.room .nroom *')));
    }
    await run('go.arrange');
    await p.waitForFunction(() => !document.body.classList.contains('roomed') && document.querySelector('.surface, .draw').checkVisibility());
    await p.close();
  }
  console.log('surface-said: ok');
} finally {
  await b.close();
}
process.exit(0);
