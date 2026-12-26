// Save writes the song in its own entry under Songs, Yours; only Save as makes another. Each song knows its own entry.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), errors = [];
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', e => errors.push(e.stack));
  const ready = () => p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.goto(home('#song'));
  await ready();
  const kept = () => p.evaluate(async () => {
    const all = await window.S88L.api('listSongs');
    const tempo = async name => (await window.S88App.keptSong(name)).bpm;
    return (await Promise.all(all.map(async ({ name }) => [name, await tempo(name)]))).sort();
  });
  // (what is said when it is done is what is waited for)
  const save = async (keys = 'ControlOrMeta+s', more) => {
    await p.evaluate(() => { const { saveSong } = window.S88L; window.saved = 0; window.S88L.saveSong = async o => { window.S88L.saveSong = saveSong; try { return await saveSong(o); } finally { window.saved = 1; } }; });
    await p.locator('body').press(keys);
    await more?.();
    await p.waitForFunction(() => window.saved);
  };
  const bpm = n => p.evaluate(n => window.S88App.editBy([window.S88Ops.set(['bpm'], n)], 'TEMPO'), n);
  const steps = () => p.evaluate(() => window.S88Doc.history.length);

  const name = await p.evaluate(() => window.S88.song.name);
  await bpm(91);
  const before = await steps();
  await save();
  assert.equal(await steps(), before, 'saving is no step');
  assert.deepEqual(await kept(), [[name, 91]]);
  await bpm(92);
  await save();
  await save();
  assert.deepEqual(await kept(), [[name, 92]], 'the same entry');
  await p.reload();
  await ready();
  await bpm(93);
  await save();
  assert.deepEqual(await kept(), [[name, 93]], 'and after a reload');

  // Save as: a new entry, which is the song's from then on
  const as = value => save('ControlOrMeta+Shift+s', async () => {
    const field = p.getByRole('textbox', { name: 'Song name' });
    await field.fill(value);
    await field.press('Enter');
  });
  await as('TAKE TWO');
  await bpm(94);
  await save();
  assert.deepEqual(await kept(), [[name, 93], ['TAKE TWO', 94]].sort());

  // opened from Yours, a song is saved where it came from; undone, the one before it still is
  await p.evaluate(n => window.S88Surface.page.g.browse.use(window.S88Surface.page.g.browse.get('mine:songs/' + n)), name);
  await p.waitForFunction(() => window.S88.song.bpm === 93);
  await bpm(95);
  await save();
  assert.deepEqual(await kept(), [[name, 95], ['TAKE TWO', 94]].sort());
  await p.evaluate(() => { window.S88Doc.undo(); window.S88Doc.undo(); });
  assert.equal(await p.evaluate(() => window.S88.song.name), 'TAKE TWO');
  await bpm(96);
  await save();
  assert.deepEqual(await kept(), [[name, 95], ['TAKE TWO', 96]].sort());

  // renamed, it takes its entry along; a new song of the same name is another song
  await p.evaluate(() => window.S88App.editBy([window.S88Ops.set(['name'], 'TAKE THREE')], 'RENAME SONG'));
  await save();
  assert.deepEqual(await kept(), [[name, 95], ['TAKE THREE', 96]].sort());
  await p.evaluate(() => { const { g } = window.S88Surface.page; g.openSong(g.blankSong(), 'TAKE THREE'); });
  await bpm(97);
  await save();
  assert.deepEqual(await kept(), [[name, 95], ['TAKE THREE', 96], ['TAKE THREE 2', 97]].sort());
  assert.deepEqual(errors, []);
  console.log('save: ok');
} finally { await b.close(); }
