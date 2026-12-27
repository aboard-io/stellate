// Five returns to the same song on a phone. Count across frames without
// keeping any of the objects (or their windows) alive in the test.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce'
});
const errors = [], chapters = [];
page.on('pageerror', e => errors.push(e.message));
page.on('request', r => { if (/\/docs\/.*\.md$/.test(new URL(r.url()).pathname)) chapters.push(r.url()); });

await page.addInitScript(() => {
  const totals = top.live ??= { contexts: 0, workers: 0 };
  for (const [name, key, end] of [
    ['AudioContext', 'contexts', 'close'], ['Worker', 'workers', 'terminate']
  ]) {
    window[name] = new Proxy(window[name], {
      construct(Type, args) {
        const item = new Type(...args), finish = item[end].bind(item);
        ++totals[key];
        let done = false;
        item[end] = (...a) => {
          const result = finish(...a);
          if (!done) { done = true; --totals[key]; }
          return result;
        };
        return item;
      }
    });
  }
  window.count = () => ({
    ...totals, guests: S88Web.guestCount, frames: window.length, listeners: S88Doc.listeners.length
  });
});

const count = () => page.evaluate(() => window.count());
const song = () => page.evaluate(() => JSON.stringify([S88.song, S88Doc.history.length]));
const leave = async () => {
  await page.evaluate(() => S88Surface.page.leave());
  await page.locator('.room').waitFor({ state: 'detached' });
};
async function check(id, before) {
  await page.waitForFunction(was => JSON.stringify(count()) === JSON.stringify(was),
    before, { timeout: 12000 }).catch(() => {});
  assert.deepEqual(await count(), before, id + ' after Back');
}
async function use(id, visit, before) {
  await page.evaluate(id => S88Surface.page.enter(id), id);
  if (/^(lab|studio):/.test(id)) {
    const box = await page.waitForSelector('.room iframe');
    const f = await box.contentFrame();
    await f.waitForFunction(() => document.querySelectorAll('#room *').length > 5);
    if (id === 'studio:sound-partials') {
      await f.waitForSelector('.lr-dots button');
      assert.equal(page.frames().length, 2);
      assert.equal((await count()).contexts, before.contexts);
      assert.equal((await count()).guests, before.guests + 1);
      await f.evaluate(() => {
        const w = S88LessonRoom.kernel;
        if (!w.S88App.playing()) return w.S88C.exec('room.play');
      });
      await f.waitForFunction(() => S88LessonRoom.kernel.S88.status?.transport.playing);
    }
    if (id === 'lab:stellate-85') {
      await f.click('.s5 [data-k=play]');
      await f.waitForFunction(() => S88Stellate85.runtime.run?.playing);
    }
    if (id === 'lab:fourth-hand') {
      await f.click('.fh [data-k=play]');
      await f.waitForFunction(() => !!S88FourthPlayer.run);
    }
    if (id === 'lab:fork') await f.click('.fk-stage');
    if (id === 'lab:stoats') await f.waitForFunction(() => S88Stoats.page?.stage?.place());
    if (id === 'lab:table') await f.waitForSelector('.tb canvas');
    if (id === 'lab:handwriting') await f.click('.hs-sheet');
    if (id === 'lab:third-copy') {
      await f.waitForFunction(() => !!S88App.copier.desk.on && !S88App.copier.desk.busy);
      await f.click('.tc [data-k=play]');
    }
    if (id === 'lab:advance-notice') {
      await f.waitForFunction(() => !!S88App.notice.wall.wet && !S88App.notice.wall.busy);
      await f.click('.an [data-k=play]');
    }
  } else {
    await page.waitForFunction(id => S88Surface.room?.id === id && S88Surface.room.on, id);
    if (id === 'learn:first') {
      const style = page.locator('.room [data-k=genre-minuet]');
      if (await style.count()) await style.click();
      await page.click('.room [data-k=note-0]');
    }
    if (id === 'room:reference') {
      if (!visit) {
        const b = Buffer.alloc(44 + 16000);
        b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8);
        b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
        b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28);
        b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
        b.write('data', 36); b.writeUInt32LE(16000, 40);
        for (let i = 0; i < 8000; i++) b.writeInt16LE(Math.round(9000 * Math.sin(i)), 44 + i * 2);
        await page.locator('.r-reference input[type=file]').setInputFiles({
          name: 'one.wav', mimeType: 'audio/wav', buffer: b
        });
      }
      await page.waitForFunction(() => S88App.reference.monitor.record?.name === 'one.wav');
    }
    if (id === 'room:decks') {
      if (!visit) await page.evaluate(() => S88C.exec('dj.load', { deck: 1, genre: 'HOUSE' }));
      if (visit === 4) await page.waitForFunction(() => S88App.dj.ready(), null, { timeout: 60000 });
    }
    if (id === 'spl:effects/echo') {
      await page.click('[data-k=script-hear]');
      await page.waitForFunction(() => S88Web.guestCount > 0);
    }
    if (id.startsWith('manual.')) {
      const cell = page.locator('.room [data-cell]').first();
      await cell.waitFor();
      await cell.locator('.pcrow button').first().click();
      await page.waitForFunction(() => !document.querySelector('.pcell .pcrow button')?.disabled);
    }
  }
}

try {
  await page.goto(home('#song'));
  await whole(page);
  await page.evaluate(() => S88Web.banks());
  assert.deepEqual(chapters, [], 'no chapters at startup');
  await page.waitForFunction(() => !S88Web.guestCount && !live.workers);
  let before = await count();
  // Hold the guest until its room disappears, then let startup finish.
  await page.evaluate(() => {
    const engine = S88Web.engine;
    S88Web.engine = async options => {
      S88Web.engine = engine;
      await new Promise(ok => { window.continueOpening = ok; });
      try { return await engine(options); }
      finally { window.finishedOpening = true; }
    };
    S88Surface.page.enter('studio:sound-partials');
  });
  await page.waitForFunction(() => !!window.continueOpening);
  await leave();
  await page.evaluate(() => { continueOpening(); delete window.continueOpening; });
  await page.waitForFunction(() => window.finishedOpening);
  // (the first room brings in what loads once, such as the video kit, which listens from then on)
  await page.waitForTimeout(3000);
  before = { ...before, listeners: (await count()).listeners };
  await check('Back while opening', before);
  const rooms = await page.evaluate(() => Object.keys(S88Rooms.LIST)
    .filter(k => k !== 'learn').map(k => 'room:' + k));
  const labs = await page.evaluate(() => S88Surface.page.g.browse.shelves
    .flatMap(s => s.families.flatMap(f => f.items.map(e => e.id))).filter(id => id.startsWith('lab:')));
  const ids = new Set(['studio:sound-partials', 'lab:stellate-85', 'lab:fourth-hand',
    'lab:fork', 'lab:table', 'lab:handwriting', 'lab:stoats', 'lab:third-copy', 'lab:advance-notice',
    'learn:ear', 'learn:first', 'manual.documents', 'manual.spl-tests', 'spl:effects/echo', ...rooms, ...labs]);
  for (const id of ids) {
    for (let i = 0; i < 5; ++i) {
      const was = id.startsWith('studio:') && await song();
      await use(id, i, before);
      await leave();
      // (what waits until something in it is used listens from its first use on, once: the four returns after it add nothing)
      if (!i) before = { ...before, listeners: (await count()).listeners };
      await check(id, before);
      if (was) assert.equal(await song(), was, 'lesson changed the song or undo');
      if (id === 'room:decks') assert(await page.evaluate(() => [0, 1].every(k => {
        const d = S88App.dj.deck(k);
        return d.state === 'EMPTY' && !d.progress && !d.peaks.length && !d.fine.length;
      })));
    }
    console.log(id, await count());
  }
  for (let i = 0; i < 5; ++i) {
    await page.evaluate(async () => {
      const { finder, page: { g } } = S88Surface;
      finder.appear();
      await g.browse.audition(g.browse.get('patches:poly-synth'));
      if (!S88Web.guestCount) throw Error('no preview');
      finder.close();
    });
    await check('library', before);
    assert(await page.evaluate(() => S88Surface.finder.like({ t: 1 })));
    await page.evaluate(() => S88Surface.finder.close());
    await check('Alike', before);
    // Return a guest after its owner has already gone.
    await page.evaluate(async () => {
      const p = S88Audition.player(), playing = p.play('late', S88.song);
      p.end();
      await playing;
    });
    await check('late audition', before);
  }
  // Force the usual automatic recovery to fail once, then use the button.
  const was = await song();
  await page.evaluate(() => {
    const fill = S88SoundCarry.fill;
    S88SoundCarry.fill = async () => {
      S88SoundCarry.fill = fill;
      throw Error('interrupted');
    };
    S88Web.output().onprocessorerror(new Event('processorerror')); // (not every browser gives a made event to it)
  });
  const retry = page.locator('#sound-failure button');
  await retry.waitFor();
  assert.equal(await retry.count(), 1);
  assert.equal(await retry.textContent(), 'Start the sound again');
  // (the new engine is empty: its blank song must not take the place of the page's)
  await page.waitForTimeout(2000);
  assert.equal(await song(), was, 'the song is kept while the sound is gone');
  const prior = await page.evaluate(() => S88.revived || 0);
  await retry.click();
  await page.waitForFunction(n => S88.revived > n, prior);
  assert.equal(await song(), was);
  await check('sound restarted', before);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
