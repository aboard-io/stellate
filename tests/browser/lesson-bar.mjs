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

    await p.goto(site + '#learn:first/in');
    await p.locator('[data-k="genre-house"]').click();
    const was = await song();
    if (!small) assert.match(await tempo(), /124 BPM 4\/4/);
    assert.equal(await key('record').isDisabled(), true, 'nothing is recorded into a lesson');

    // Play in the bar plays the lesson, and the lesson's own button says so
    await key('play').click();
    await until(async () => await pressed() === 'true', 'the bar says that it plays');
    assert.equal(await going(), false, 'the song behind is still');
    await until(async () => !(await bar.locator('.pos').innerText()).startsWith('1.1.1'), 'the place moves');
    if (shots) await p.screenshot({ path: `${shots}/lesson-bar-${size}.png` });
    await key('play').click();
    await until(async () => await pressed() === 'false', 'and stops it');

    // Undo takes back what was written in the lesson
    const full = () => p.locator('.hs-cell[aria-pressed=true]').count();
    await p.locator('[data-k="kick-0"]').click();
    assert.equal(await full(), 1);
    if (small) await p.keyboard.press('ControlOrMeta+z');
    else await key('undo').click();
    await until(async () => await full() === 0, 'Undo takes the hit back');
    assert.equal(await song(), was, 'the song is as it was');
    if (await pressed() === 'true') await key('play').click();

    // another style has its own tempo and metre
    await p.locator('[data-k="styles"]').click();
    await p.locator('[data-k="genre-minuet"]').click();
    if (!small) await until(async () => /90 BPM 3\/4/.test(await tempo()), 'the minuet is at 90, in three');

    // closed, the bar is the song's again
    await p.getByRole('button', { name: /^(Close|Back to everything)/ }).filter({ visible: true }).first().click();
    if (!small) await until(async () => /110 BPM/.test(await tempo()), 'the tempo is the song’s again');
    assert.equal(await key('record').isDisabled(), false);
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log('lesson-bar: one Play and one tempo');
} finally { await b.close(); }
