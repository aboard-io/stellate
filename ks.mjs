// A short song made with the keyboard alone, from the page a new person sees: a track is added, given a sound, notes and an effect,
// played, and what was done is undone. Nothing here presses with the mouse, or puts the keyboard anywhere by script. MIT
import assert from 'node:assert/strict';
import { chromium, site } from '/home/user/stellate/tests/browser/site.mjs';
import { whole } from '/home/user/stellate/tests/browser/room.mjs';

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(site);
  await whole(p);

  /** what the keyboard is on: its key and what it is called */
  const on = () => p.evaluate(() => {
    const e = document.activeElement;
    return (e.dataset.k || '') + '|' + (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 60);
  });
  const until = (f, arg) => p.waitForFunction(f, arg);
  const arrives = async what => {
    for (let n = 0; n < 50; ++n) { if (what.test(await on())) return; await p.waitForTimeout(100); }
    assert.fail('the keyboard is on ' + await on() + ', and not on ' + what);
  };
  /** KEY is pressed until the keyboard is on WHAT, which must not be further than MOST presses away */
  const go = async (what, key = 'Tab', most = 70) => {
    const been = [];
    for (let n = 0; n < most; ++n) {
      await p.keyboard.press(key);
      been.push(await on());
      if (what.test(been.at(-1))) return n + 1;
    }
    assert.fail(what + ' is not within ' + most + ' of ' + key + ': ' + been.join(', '));
  };
  const press = async (...keys) => { for (const k of keys) await p.keyboard.press(k); };
  const said = words => until(w => document.querySelector('#s88-live').textContent.includes(w), words);
  const track = () => p.evaluate(() => { const t = window.S88.song.tracks.at(-1); return { count: window.S88.song.tracks.length, name: t.name, notes: t.patterns.flatMap(q => q.notes).length }; });

  // The editor, and a track from the menu of kinds. The library waits for the name of its sound.
  await go(/\|Open editor/);
  await press('Enter');
  await until(() => document.activeElement.matches('.za-in'));
  const before = await track();
  await go(/^add\|/);
  await press('Enter');
  await arrives(/\|Drums/);
  await go(/\|Keys/, 'ArrowDown', 6);
  await press('Enter');
  await said('Added');
  assert.equal((await track()).count, before.count + 1);

  // A sound is found by its name, and heard in the list with the arrows. Enter puts it on the track.
  await arrives(/\|Find$/);
  await p.keyboard.type('felt piano');
  await until(() => [...document.querySelectorAll('.finder .row')].some(e => /^Felt piano, sampled/.test(e.getAttribute('aria-label') || e.textContent)));
  await go(/\|Felt piano, sampled/, 'ArrowDown', 6);
  await press('Enter');
  await said('Felt piano');
  assert.match((await track()).name, /felt piano/i);

  // F6 goes round the parts of the page. In the song, the track's clip is chosen and opened, and the keyboard is in its notes.
  const last = before.count;
  await go(/^grid:snap\|/, 'F6', 6);
  await go(new RegExp('^c0\\.' + last + '\\|'));
  await press('Enter', 'Enter');
  await arrives(/^roll\|/);
  assert.equal((await track()).notes, 0);
  await press('Enter');
  await said('Written');
  await press('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'Enter');
  await until(() => window.S88.song.tracks.at(-1).patterns.flatMap(q => q.notes).length === 2);

  // Devices, an effect from its menu, and one of its settings.
  await go(/^dock\.\w+\|/, 'F6', 6);
  await go(/^dock\.devices\|/, 'ArrowRight', 4);
  await press('Enter');
  await until(() => document.activeElement.matches('.za-in'));
  await go(/^addfx\|/);
  await press('Enter');
  await arrives(/\|Hall/);
  await go(/\|Plate/, 'ArrowDown', 30);
  await press('Enter');
  const inserts = () => p.evaluate(() => JSON.stringify(window.S88.song.tracks.at(-1).inserts));
  await until(() => /plate/i.test(JSON.stringify(window.S88.song.tracks.at(-1).inserts)));
  await arrives(/^addfx\|/);
for(const w of [50,1200]){await p.waitForTimeout(w);console.log(await on(),await p.evaluate(()=>[...document.querySelectorAll('.pane *, .dock *, [data-k]')].filter(e=>e.closest('.za-f')?.dataset.place?.startsWith('t4')&&e.dataset.k).map(e=>e.dataset.k+(e.getClientRects().length?'':'(hid)')+(e.closest('[inert]')?'(inert)':'')).join(' ')))}await p.screenshot({path:'/tmp/claude-0/s/643214741298/scratchpad/shots/ks2.png'});for(const k of ['Shift+Tab','Shift+Tab','Tab','Tab','Tab','Tab']){await p.keyboard.press(k);console.log(k,await on())}process.exit();
  await go(/^tracks\.\d+\.inserts\./, 'Shift+Tab', 12);
  const was = await inserts(), heard = await p.evaluate(() => document.activeElement.getAttribute('aria-valuetext'));
  await press('ArrowRight', 'ArrowRight', 'ArrowRight');
  assert.notEqual(await inserts(), was);
  assert.notEqual(await p.evaluate(() => document.activeElement.getAttribute('aria-valuetext')), heard);

  // It is played and stopped from there, and the last thing done is undone, with the keyboard where it was.
  const held = await on();
  await press('Space');
  await until(() => window.S88Surface.page.g.playing());
  await press('Space');
  await until(() => !window.S88Surface.page.g.playing());
  await press('ControlOrMeta+z');
  await until(q => JSON.stringify(window.S88.song.tracks.at(-1).inserts) === q, was);
  await said('Undone');
  assert.equal((await on()).split('|')[0], held.split('|')[0]);
  assert.equal((await track()).notes, 2);
  assert.deepEqual(errors, []);
  console.log('keyboard-song: ok');
} finally {
  await b.close();
}
