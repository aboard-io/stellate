// Buses in the Mixer, and the click on a track's name: a bus added, given an effect, played into, sent to, moved and removed,
// each one step of undo; the song view with tracks only, a bus's automation there when it is asked for; the sound that a
// name brings up, for a track that plays another's as well. On a desk and on a phone.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
async function opened(width, height) {
  const phone = width < 700, c = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone }), p = await c.newPage();
  p.on('pageerror', e => errors.push(width + ': ' + e.message));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  await p.evaluate(() => window.S88Surface.visit('song', 0)); await p.waitForSelector('.head');
  const press = async l => { await (phone ? l.tap() : l.click()); await p.waitForTimeout(250); }; // (both bring it into view, and look for it again if the page is made again meanwhile)
  return { p, press, key: k => p.locator(`[data-k="${k}"]`).first(), item: name => p.locator('.pl-pop [role^=menuitem]', { hasText: name }).first(),
    song: f => p.evaluate(`(${f})(window.S88.song)`), ui: () => p.evaluate(() => { const U = window.S88Daw.ui; return { tab: U.tab, t: U.t, bus: U.bus, shut: !!U.shut }; }),
    tab: (tab, t) => p.evaluate(([tab, t]) => { const { ui: U, paint } = window.S88Daw; U.tab = tab; U.shut = false; U.bus = null; if (t != null) U.t = t; paint(); }, [tab, t]),
    undo: () => p.evaluate(() => window.S88C.exec('edit.undo')) };
}
try {
  { // ---- a desk
    const { p, press, key, item, song, ui, tab, undo } = await opened(1440, 900);
    // the song view has the tracks, and no row of a bus or the master
    const tracks = await song(s => s.tracks.length), had = await song(s => s.buses.length);
    assert.equal(await p.locator('.head').count(), tracks); assert(had > 0, 'the song has buses');

    // the strips: tracks, then buses, then the master
    await tab('mix', 0); await key('mx.addbus').waitFor();
    const left = async k => (await key(k).boundingBox()).x;
    assert(await left('stt0') < await left('stbus0') && await left('stbus0') < await left('stmaster'), 'tracks, buses, the master');

    // (the rows of sends, put away where the strips are short, by their button: it says how it is)
    assert.equal(await key('mx.snd').getAttribute('aria-pressed'), String(await key('mxt1.send').count() > 0));
    if (!await key('mxt1.send').count()) await press(key('mx.snd'));

    // + Bus
    await press(key('mx.addbus')); assert.equal(await song(s => s.buses.length), had + 1); await key('stbus' + had).waitFor();
    assert.equal(await song(s => s.buses.at(-1).inserts.length), 0);
    // its effect, from the same + and the same menu as a track's
    await press(key(`mxbus${had}.add`)); await p.locator('.fxm-r').first().waitFor(); await press(p.locator('.fxm-r[data-fx=PLATE] [role=menuitem]').first());
    assert.deepEqual(await song(s => s.buses.at(-1).inserts.map(x => x.type)), ['PLATE']);
    // a track plays into it, and another is sent to it
    await press(key('mxt2.out')); await press(item('Bus ' + (had + 1))); assert.equal(await song(s => s.tracks[2].out), had + 1);
    await press(key('mxt1.send')); await press(item('Bus ' + (had + 1))); assert(await song(s => s.tracks[1].sends[s.buses.length - 1]) > 0, 'a send opens where it can be heard');
    // a bus cannot be sent round to itself: the one it plays into has it not on its list
    await press(key(`mxbus${had}.out`)); await press(item('Hall').or(item('Reverb')).or(p.locator('.pl-pop [role^=menuitem]').nth(1)).first());
    const into = await song(s => s.buses.at(-1).out); assert(into > 0);
    await press(key(`mxbus${into - 1}.out`)); assert(!(await p.locator('.pl-pop [role^=menuitem]').allTextContents()).some(x => x.trim() === 'Bus ' + (had + 1)), 'no way round'); await p.keyboard.press('Escape');
    // moved one place to the left: what goes to it follows
    await key('stbus' + had).click({ button: 'right' }); await press(item('Move left')); assert.equal(await song(s => s.tracks[2].out), had); assert.deepEqual(await song(s => s.buses.at(-2).inserts.map(x => x.type)), ['PLATE']);
    await undo(); assert.equal(await song(s => s.tracks[2].out), had + 1);
    // its effects in Devices
    await key('stbus' + had).dblclick(); await p.waitForTimeout(400); const u = await ui(); assert.equal(u.bus, 'bus' + had); assert.notEqual(u.tab, 'mix');
    await key(`pic.buses.${had}.inserts.0`).waitFor();
    // away with it, and back with all that went to it
    await tab('mix'); await key('stbus' + had).click({ button: 'right' }); await press(item('Remove')); assert.deepEqual([await song(s => s.buses.length), await song(s => s.tracks[2].out | 0)], [had, 0]);
    await undo(); assert.deepEqual([await song(s => s.buses.length), await song(s => s.tracks[2].out)], [had + 1, had + 1]);

    // a name brings up the sound: a kit, an instrument, and for a track of notes alone that of the track it plays
    const [kit, inst, other] = await song(s => { const i = s.tracks.findIndex(t => t.mode === 3), l = s.tracks.map((t, k) => k).filter(k => s.tracks[k].mode === 0); return [i, l[0], l[1]]; });
    const head = async t => { await p.evaluate(() => { const { ui: U, paint } = window.S88Daw; U.shut = true; paint(); }); await p.locator('.head').nth(t).click({ position: { x: 70, y: 12 } }); await p.waitForTimeout(500); return ui(); };
    for (const t of [kit, inst]) { const now = await head(t); assert.deepEqual([now.t, now.shut, now.tab], [t, false, 'sound'], 'the sound of ' + t); }
    await p.evaluate(([t, to]) => window.S88C.exec('track.playsInto', { t, value: to + 1 }), [other, inst]);
    assert.deepEqual([(await head(other)).t, (await ui()).tab], [other, 'sound']);
    const name = await song(`s => s.tracks[${inst}].name`), shown = await p.locator('.dock, .draw').first().innerText();
    assert(shown.toLowerCase().includes(name.toLowerCase()), 'the instrument that it plays is shown: ' + name);
    await undo();

    // a bus's automation, asked for: the lane is drawn, the rows are still the tracks
    await p.locator('button', { hasText: 'Lanes' }).first().click(); await press(item('Master')); assert(await p.locator('.pl-pop [role^=menuitem]').count() > 0, 'the master\'s settings');
    await p.keyboard.press('Escape'); assert.equal(await p.locator('.head').count(), tracks);
    await p.context().close();
  }
  { // ---- a phone
    const { p, press, key, song, ui, tab } = await opened(390, 844), had = await song(s => s.buses.length);
    await p.locator('.head').nth(1).tap({ position: { x: 60, y: 14 } }); await p.waitForTimeout(500); assert.deepEqual([(await ui()).t, (await ui()).tab], [1, 'sound']);
    await tab('mix', 0); await key('mx.addbus').waitFor(); await press(key('mx.addbus')); assert.equal(await song(s => s.buses.length), had + 1);
    await key('stbus' + had).waitFor(); const seen = () => p.waitForFunction(k => { const b = document.querySelector(`[data-k="${k}"]`)?.getBoundingClientRect(); return b && b.top >= 0 && b.bottom <= 844; }, 'stbus' + had, { timeout: 3000 }).then(() => true, () => false);
    assert(await seen(), 'the new bus is in view');
    await p.waitForTimeout(700); assert(await seen(), 'and it stays there when the page draws itself again');
    const wrong = await p.evaluate(() => [...document.querySelectorAll('.mxwrap button, .mxwrap .rg')].flatMap(e => { const r = e.getBoundingClientRect(), n = e.dataset.k || e.className; return !r.width ? [] : [...r.height < 43.5 || r.width < 43.5 ? [`${n} is ${Math.round(r.width)} x ${Math.round(r.height)}`] : [], ...r.right > 390.5 ? [n + ' leaves the window'] : []]; }));
    assert.deepEqual(wrong, []); assert(await p.evaluate(() => document.documentElement.scrollWidth) <= 390);
  }
  assert.deepEqual(errors, []); console.log('buses: ok');
} catch (e) { console.log(errors.join('\n')); throw e; } finally { await browser.close(); }
