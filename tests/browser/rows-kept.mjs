// The song's rows are kept from one edit to the next, and only those that an edit changed are made again (ui/daw-tracks.js). After
// each of many edits, by hand and by command, what is on the page is held against the same made from nothing: every word, every
// place and every picture.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { silent } from './silent.mjs';

const browser = await chromium.launch(), errors = [];
for (const [shape, viewport] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', e => errors.push(shape + ': ' + e.message));
  await silent(page);
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 25000 });
  await page.evaluate(() => {
    const two = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    /** all of the song's view that is seen, but for the meters, the play line and what is held by the keyboard */
    const look = () => {
      const arr = document.querySelector('.surface .arr'), copy = arr.cloneNode(true);
      for (const e of copy.querySelectorAll('.lvl')) e.replaceChildren();
      for (const e of copy.querySelectorAll('.lvl, .head2')) e.removeAttribute('style');
      return { words: copy.outerHTML.replace(/></g, '>\n<').split('\n'), pictures: [...arr.querySelectorAll('canvas')].map(c => c.width && c.height ? c.toDataURL() : 'none') };
    };
    window.kept = async act => {
      await act();
      await two(); await new Promise(done => setTimeout(done, 60)); await two();
      const was = look(), rows = [...document.querySelectorAll('.surface .track')], { g } = S88Surface.page;
      g.TR.afresh(); g.paint(); await two();
      const now = look(), i = was.words.findIndex((w, i) => w !== now.words[i]);
      if (i >= 0 || was.words.length !== now.words.length) return `was ${was.words[i]} and is ${now.words[i]}`;
      const k = was.pictures.findIndex((x, n) => x !== now.pictures[n]);
      return k >= 0 ? 'another picture: ' + k : rows.length ? '' : 'no rows';
    };
  });
  const cmd = (id, args) => [id, `S88C.exec(${JSON.stringify(id)}, ${JSON.stringify(args || {})})`];
  const EDITS = [
    ['open', ''], cmd('track.mute', { t: 1 }), cmd('track.solo', { t: 2 }), cmd('edit.undo'), cmd('edit.undo'), cmd('edit.redo'),
    ['choose a track', 'S88Surface.page.g.TR.choose(3)'], ['choose a clip', 'S88Surface.page.g.TR.chooseCell(1, 2)'], ['another clip', 'S88Surface.page.g.TR.chooseCell(2, 4)'],
    ['all clips', "document.querySelector('.surface [data-main]')?.focus(); S88Surface.page.g.TR.hand.all?.()"],
    ['a level', "S88Doc.dispatch([S88Ops.set(['tracks', 2, 'level'], 31)], { label: 'LEVEL' })"], ['a name', "S88Doc.dispatch([S88Ops.set(['tracks', 2, 'name'], 'SOMETHING ELSE')], { label: 'NAME' })"],
    ['a level written in place', 'S88.song.tracks[1].level = 12; S88Doc.sync()'], ['a note', "{ const tr = S88.song.tracks[1], p = tr.patterns.findIndex(p => p.notes.length); S88Doc.dispatch([S88Ops.remove(['tracks', 1, 'patterns', p, 'notes'], 0, 3)], { label: 'NOTES' }); }"],
    cmd('song.zoom', { by: 1.6 }), cmd('song.zoom', { by: 1.6 }), ['along', "document.querySelector('.surface').scrollLeft = 2400"], ['a mute there', "S88C.exec('track.mute', { t: 0 })"], cmd('song.zoom', { by: 0 }),
    cmd('auto.show'), cmd('auto.show'), cmd('track.drums', { t: 0 }), cmd('track.drums', { t: 0 }), ['a group chosen', "S88Surface.page.g.U.bus = 'master'; S88Surface.page.g.paint()"],
    ['the parts in another order', "S88Doc.dispatch([S88Ops.move(['sections'], 0, 1, 2)], { label: 'ORDER' })"], ['the tracks in another order', "S88Doc.dispatch([S88Ops.move(['tracks'], 0, 1, 2)], { label: 'ORDER' })"], cmd('edit.undo'), cmd('edit.undo'),
    ['a song with fewer tracks', "{ const s = structuredClone(S88.song); s.tracks.length = 4; s.scenes.forEach(q => { q.pats.length = 4; }); s.automation = []; s.routes = []; S88Surface.page.g.openSong(s, 'FEWER'); }"],
  ];
  for (const [what, act] of EDITS) {
    const wrong = await page.evaluate(`kept(async () => { ${act} })`);
    assert.equal(wrong, '', `${shape}, ${what}: ${wrong}`);
  }
  // (and they are kept: a Mute makes one head again, and no other track's row or picture)
  const made = await page.evaluate(async () => {
    const all = s => [...document.querySelectorAll('.surface ' + s)], was = [all('.head[data-t]'), all('.track'), all('canvas')];
    S88C.exec('track.mute', { t: 1 });
    await new Promise(done => setTimeout(done, 200));
    return [all('.head[data-t]'), all('.track'), all('canvas')].map((l, i) => l.filter(e => !was[i].includes(e)).length);
  });
  assert.deepEqual(made, [1, 0, 0], shape + ': made again by a Mute: ' + made);
  await page.context().close();
  console.log('ok   ' + shape);
}
assert.deepEqual(errors, []);
await browser.close();
