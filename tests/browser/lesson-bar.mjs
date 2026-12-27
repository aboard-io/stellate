// While a lesson with music of its own is open, the bar over everything is that music's: one Play, one tempo, one Undo; and the
// song behind it is not touched.
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [], shots = process.env.SHOTS;
try {
  for (const [size, viewport] of Object.entries({ desk: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } })) {
    const p = await b.newPage({ viewport }), small = size === 'phone';
    p.on('pageerror', e => errors.push(e.message));
    const bar = p.locator('.bar'), key = k => bar.locator(`[data-k="${k}"]`);
    const song = () => p.evaluate(() => JSON.stringify(window.S88.song)), going = () => p.evaluate(() => !!window.S88App.playing());
    const tempo = () => bar.locator('.lcd').innerText().then(t => t.replace(/\s+/g, ' '));
    const pressed = () => key('play').getAttribute('aria-pressed');
    const until = async (f, why) => { for (let i = 0; i < 60; ++i) { if (await f()) return; await p.waitForTimeout(100); } assert.fail(size + ': ' + why); };

    const exec = (id, args = {}) => p.evaluate(([i, a]) => window.S88C.exec(i, a), [id, args]);
    const enter = id => p.evaluate(i => window.S88Surface.page.g.enter(i), id);

    // a song that plays, with an edit of its own, stops when a lesson opens
    await p.goto(site + '#song');
    await p.waitForFunction(() => window.S88Surface?.whole);
    await exec('song.bpm', { value: 111 });
    await key('play').click();
    await until(going, 'the song plays');
    await enter('learn:first');
    await p.locator('[data-k="genre-house"]').waitFor();
    await p.locator('[data-k="genre-house"]').click();
    await until(async () => !await going(), 'the song stops for the lesson');
    const was = await song();
    if (!small) assert.match(await tempo(), /124 BPM 4\/4/);
    assert.equal(await key('record').isDisabled(), true, 'nothing is recorded into a lesson');
    // (nor is the volume of the song behind it moved from here)
    if (small) assert.equal(await key('master').isDisabled(), true, 'the master is not to be opened');
    else {
      assert.equal(await key('bar-master').getAttribute('aria-disabled'), 'true', 'the master is off');
      await key('bar-master').click({ force: true, position: { x: 9, y: 9 } });
      assert.equal(await song(), was, 'and a press does not move it');
    }

    // Play in the bar plays the lesson, and the lesson's own button says so
    await key('play').click();
    await until(async () => await pressed() === 'true', 'the bar says that it plays');
    assert.equal(await going(), false, 'the song behind is still');
    await until(async () => !(await bar.locator('.pos').innerText()).startsWith('1.1.1'), 'the place moves');
    if (shots) await p.screenshot({ path: `${shots}/lesson-bar-${size}.png` });
    await key('play').click();
    await until(async () => await pressed() === 'false', 'and stops it');

    // the command, which a pad or a script gives, is the lesson's too
    await exec('transport.toggle');
    await until(async () => await pressed() === 'true', 'the command plays the lesson');
    assert.equal(await going(), false);
    await exec('transport.stop');
    await until(async () => await pressed() === 'false', 'and stops it');

    // Undo takes back what was written in the lesson
    const full = () => p.locator('.hs-cell[aria-pressed=true]').count();
    await p.locator('[data-k="kick-0"]').click();
    assert.equal(await full(), 1);
    if (small) {
      await bar.locator('.song').click();
      const menu = p.locator('.pl-pop').filter({ visible: true });
      assert.equal(await menu.getByText(/^Tempo/).count(), 0, 'the song’s tempo is not in a lesson’s menu');
      await menu.getByText('Undo', { exact: true }).click();
    }
    else await key('undo').click();
    await until(async () => await full() === 0, 'Undo takes the hit back');
    assert.equal(await song(), was, 'the song is as it was');
    if (await pressed() === 'true') await key('play').click();

    // another style has its own tempo and metre
    await p.locator('[data-k="styles"]').click();
    await p.locator('[data-k="genre-minuet"]').click();
    if (!small) await until(async () => /90 BPM 3\/4/.test(await tempo()), 'the minuet is at 90, in three');

    // closed, the bar is the song's again
    await p.getByRole('button', { name: /^(Close|Back to the song)/ }).filter({ visible: true }).first().click();
    if (!small) await until(async () => /111 BPM/.test(await tempo()), 'the tempo is the song’s again');
    assert.equal(await key('record').isDisabled(), false);

    // what a practice lesson put into the song is the newest thing, so Undo takes that out, and the lesson's note stays
    await enter('course:bass');
    await p.locator('.r-learn .gpad svg').first().waitFor();
    await p.focus('.r-learn .gpad');
    await p.keyboard.press('Enter');
    const notes = () => p.locator('.r-learn .n').count();
    assert.equal(await notes(), 1);
    await p.locator('.r-learn [data-k="lmore"]').click();
    await p.locator('.pl-pop').getByText(/song/i).first().click();
    await until(async () => await song() !== was, 'it is in the song');
    await p.keyboard.press('ControlOrMeta+z');
    await until(async () => await song() === was, 'Undo takes it out of the song');
    assert.equal(await notes(), 1, 'the note in the lesson stays');
    await p.keyboard.press('ControlOrMeta+z');
    await until(async () => await notes() === 0, 'and the next Undo takes the note');

    // a lesson with nothing to hear leaves the bar to the song
    await enter('course:form');
    await p.locator('.r-learn .ask').waitFor();
    await until(async () => !await key('record').isDisabled(), 'song form has no music of its own');
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log('lesson-bar: one Play and one tempo');
} finally { await b.close(); }
