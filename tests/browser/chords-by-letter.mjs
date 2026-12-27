// The scores' chords are written by letter (A, C, G), and typed ones by degree. The chord editor shows both whole: no word of the page
// may read "undefined", in the row above the song, in the editor or in what a screen reader hears.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch(), failed = [];
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => failed.push(e.message));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  for (const name of ['greensleeves', 'gibbons-silver-swan']) {
    await p.evaluate(async n => {
      const src = await fetch('spl/scores/' + n + '.spl').then(r => r.text());
      await window.S88C.exec('song.init', {}, { confirmed: true });
      window.S88Doc.begin();
      try { const r = await window.S88Spl.run(src, window.S88App.splHost); if (!r.ok) throw Error(r.error); } finally { window.S88Doc.end(); }
      location.hash = '#song';
    }, name);
    await p.waitForTimeout(400);
    await p.evaluate(() => { location.hash = '#chords'; });
    await p.waitForTimeout(1500);
    const said = await p.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title]')].map(e => e.getAttribute('aria-label') + ' ' + (e.getAttribute('title') || ''))]
      .join('\n').split('\n').filter(x => /undefined|\bNaN\b|\[object/.test(x)));
    assert.deepEqual(said, [], `${name} at ${w}`);
  }
  await p.close();
}
await b.close();
assert.deepEqual(failed, []);
console.log('chords by letter: whole');
process.exit(0);
