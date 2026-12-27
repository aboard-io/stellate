// A KIT, OPENED (ui/daw-tracks.js, ui/daw-mixer.js): a row and a strip for each drum, a line on one drum that is played and put
// back, every line hidden and shown at once, and the signs of the drums on the pads. At a desk and on a phone.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  for (const small of [false, true]) {
    const p = await b.newPage({ viewport: small ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: small, isMobile: small });
    p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
    const k = s => p.locator(`[data-k="${s}"]`).first(), ev = (f, a) => p.evaluate(f, a), settle = () => p.waitForTimeout(200);
    const item = name => p.locator('.pl-pop [role^=menuitem]').filter({ hasText: new RegExp('^' + name) }).first();
    const drum = pad => ev(pad => window.S88.song.tracks[0].kit[pad], pad), lines = () => ev(() => (window.S88.song.automation || []).filter(l => l.target.pad >= 0).length);
    await p.goto(home('#song'));
    await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    await settle();

    // the kit is one row until it is opened, and then there is one for each drum that plays
    assert.equal(await p.locator('.drumhead').count(), 0);
    await k('tr0.kit').click();
    await settle();
    const rows = await p.locator('.drumhead').count();
    assert.equal(rows, await ev(() => window.S88Daw && new Set(window.S88.song.tracks[0].patterns.flatMap(q => q.notes.map(n => n.n))).size));
    assert.equal(await k('tr0.kit').getAttribute('aria-expanded'), 'true');
    assert.ok(await p.locator('.drumhead .sign svg').count() === rows, 'each with its own sign');

    // one drum, muted: the kit goes on
    await k('tr0.1.mute').click();
    await settle();
    assert.equal(await ev(() => window.S88.song.tracks[0].padMute), 2);
    assert.ok(!await ev(() => window.S88.song.tracks[0].mute));
    await k('tr0.1.mute').click();
    await settle();

    // one drum alone is alone in the song, not only in its kit. The kit's own S lets the rest in again
    const alone = () => ev(() => [window.S88.song.tracks[0].padSolo || 0, window.S88.song.tracks[0].solo || 0]), solo = pad => ev(pad => window.S88C.exec('pad.solo', { t: 0, pad }), pad);
    if (small) await solo(1); else await k('tr0.1.solo').click();
    assert.deepEqual(await alone(), [2, 1]);
    await solo(0);
    await solo(1);
    assert.deepEqual(await alone(), [1, 1], 'another drum is still alone');
    await k('tr0.solo').click();
    assert.deepEqual(await alone(), [1, 0], 'the drum with everything else');
    await solo(0);
    assert.deepEqual(await alone(), [0, 0]);
    await settle();

    // a line for the snare. On a phone its name has the menu
    if (small) { await k('tr0.1.hear').click(); await item('Automation of').click(); } else await k('tr0.1.lanes').click();
    await item('Level').click();
    await settle();
    assert.equal(await lines(), 1);
    const target = await ev(() => window.S88.song.automation.at(-1).target);
    assert.deepEqual([target.track, target.pad, target.param], [0, 1, 'level']);
    // (a second line on the same setting is not offered, and one on another drum's is)
    await k('tr0.1.addlane').click();
    assert.equal(await item('Level').count(), 0);
    assert.equal(await item('Pan').count(), 1);
    await p.keyboard.press('Escape');
    // drawn down, played, and put back when it stops, with no step of undo
    await ev(() => { const l = window.S88.song.automation.at(-1); window.S88C.exec('auto.point', { id: l.id, index: 0, bar: 0, val: 0.2 }); });
    const whole = JSON.stringify(await drum(1)), steps = await ev(() => window.S88Doc.history.length);
    await k('play').click();
    await p.waitForFunction(() => (() => { const M = window.S88, k = (M.lanesPlayed || []).findIndex(l => l.at === 'tracks.0.kit.1.strip.level'), v = M.status?.transport?.autos?.[k]; return v != null && v < 60; })(), null, { timeout: 20000 });
    assert.equal(JSON.stringify(await drum(1)), whole, 'the engine moves it, and the song stays as it is');
    await k('play').click();
    await p.waitForTimeout(500);
    assert.equal(JSON.stringify(await drum(1)), whole, 'as it was before it was played');
    assert.equal(await ev(() => window.S88Doc.history.length), steps);

    // what a hand sets on that drum while its line plays stays, and only the line's own setting goes back
    await k('play').click();
    await p.waitForFunction(() => (() => { const M = window.S88, k = (M.lanesPlayed || []).findIndex(l => l.at === 'tracks.0.kit.1.strip.level'), v = M.status?.transport?.autos?.[k]; return v != null && v < 60; })(), null, { timeout: 20000 });
    await ev(() => window.S88C.exec('pad.pan', { t: 0, pad: 1, value: -40 }));
    assert.deepEqual(await ev(() => { const q = window.S88.song.tracks[0].kit[1].strip; return [q.level, q.pan]; }), [100, -40], 'in the song that is kept');
    await k('play').click();
    await p.waitForTimeout(500);
    assert.deepEqual(await ev(() => { const q = window.S88.song.tracks[0].kit[1].strip; return [q.level, q.pan]; }), [100, -40], 'the pan is kept');
    // (undone and done again after it stopped, neither has the line's own value in it)
    await ev(() => window.S88Doc.undo());
    assert.equal(JSON.stringify(await drum(1)), whole);
    await ev(() => window.S88Doc.redo());
    assert.deepEqual(await ev(() => { const q = window.S88.song.tracks[0].kit[1].strip; return [q.level, q.pan]; }), [100, -40]);
    await ev(() => window.S88Doc.undo());

    // what a hand sets on the line's own control is what it goes back to; and a line turned off in mid-song lets go at once
    await k('play').click();
    const line = await ev(() => window.S88.song.automation.at(-1).id), level = () => ev(() => window.S88.song.tracks[0].kit[1].strip?.level);
    await p.waitForFunction(() => (() => { const M = window.S88, k = (M.lanesPlayed || []).findIndex(l => l.at === 'tracks.0.kit.1.strip.level'), v = M.status?.transport?.autos?.[k]; return v != null && v < 60; })(), null, { timeout: 20000 });
    // (its fader is where the line is, as soon as it is drawn)
    if (!small) await p.waitForFunction(() => Math.abs(document.querySelector('[data-k="lv0.1"]').getAttribute('aria-valuenow') - window.S88DawTracks.toUp(20)) < 1.5, null, { timeout: 1000 });
    await ev(() => window.S88C.exec('pad.level', { t: 0, pad: 1, value: 70 }));
    await ev(id => window.S88C.exec('auto.toggle', { id }), line);
    await p.waitForFunction(() => !window.S88.lanesPlayed.length, null, { timeout: 5000 }); // (the engine has been told)
    assert.equal(await level(), 70);
    await ev(id => window.S88C.exec('auto.toggle', { id }), line);
    await p.waitForFunction(() => (() => { const M = window.S88, k = (M.lanesPlayed || []).findIndex(l => l.at === 'tracks.0.kit.1.strip.level'), v = M.status?.transport?.autos?.[k]; return v != null && v < 60; })(), null, { timeout: 5000 });
    await k('play').click();
    await p.waitForTimeout(500);
    assert.equal(await level(), 70);
    while (await ev(() => window.S88Doc.history.length) > steps) await ev(() => window.S88Doc.undo());
    assert.equal(JSON.stringify(await drum(1)), whole);

    // every line put away and shown again: its button on a desk, the Lanes menu on a phone
    const all = async () => { if (small) { await k('rows').click(); await item('All automation').click(); } else await k('autos').click(); await settle(); };
    assert.equal(await p.locator('.rh.deep').count(), 2);
    await all();
    assert.equal(await p.locator('.rh.deep').count(), 0);
    assert.equal(await lines(), 1, 'hidden, and still in the song');
    await all();
    assert.ok(await p.locator('.rh.deep').count() >= 2);
    await k('tr0.1.hide').click();
    await settle();
    assert.equal(await p.locator('.rh.deep').count(), 0);

    // the mixer: the kit's own strip, and after it one for each drum
    await ev(() => { const U = window.S88Daw.ui; U.t = 0; U.tab = 'mix'; U.shut = false; window.S88Daw.paint(); });
    await settle();
    assert.equal(await p.locator('.ofkit').count(), rows);
    await p.locator(small ? '.ofkit [role=slider]' : '.ofkit .mxf [role=slider]').first().focus();
    for (let i = 0; i < 5; ++i) await p.keyboard.press('ArrowDown');
    await settle();
    assert.ok((await drum(0)).strip.level < 100, 'the kick is turned down');
    assert.equal((await drum(1)).strip, undefined, 'and only the kick');
    await k('mxt0.kit').click();
    await settle();
    assert.equal(await p.locator('.ofkit').count(), 0, 'closed in the mixer');
    if (small) { await k('dock.tracks').click(); await settle(); }
    assert.equal(await p.locator('.drumhead').count(), 0, 'and over the song');

    // the pads
    await ev(() => { window.S88Daw.ui.tab = 'sound'; window.S88Daw.paint(); });
    await settle();
    assert.equal(await p.locator('.padb svg').count(), await p.locator('.padb').count());
    await p.close();
    console.log(small ? 'phone' : 'desk', 'ok');
  }
  assert.deepEqual(errors, []);
} finally { await b.close(); }
