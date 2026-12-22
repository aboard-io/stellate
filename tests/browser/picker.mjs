// The picker (ui/kit/picker.js) where it chooses a genre, by the keyboard; and the two windows round it, COMPOSE and MOTIF.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({viewport: {width: 1280, height: 900}}), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const song = () => p.evaluate(() => JSON.stringify(S88.song));
  const hand = () => p.locator('.k-pick-title strong').textContent();
  const act = (doing, arg = {}) => p.evaluate(a => S88Kit.act(a), {do: doing, ...arg});
  await p.goto(studio());
  await p.waitForFunction(() => window.S88 && S88.song && window.S88SplHome?.ui.ready);
  const was = await song();
  await act('open_guide');
  if (!await p.locator('.cw-modal').count()) await p.evaluate(() => { location.hash = '#/?over=compose'; });
  await p.waitForSelector('.cw-cand');
  assert(await p.locator('.k-pick-opt').count() > 500, 'every genre is in the list');
  assert(await p.locator('.k-pick-pic svg').count() < 200, 'only the pictures seen are drawn');
  // looked at and closed: the song is as it was
  await p.locator('.cw-head button').click();
  await p.waitForSelector('.cw-modal', {state: 'detached'});
  assert.equal(await song(), was);
  // found by a loose spelling, chosen by the keyboard
  await p.evaluate(() => { location.hash = '#/?over=compose'; });
  await p.waitForSelector('.cw-cand');
  await p.locator('.k-pick-search').fill('hiphop');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight');
  const name = await hand();
  assert.match(name, /HIP-HOP/);
  assert.equal(await p.locator('.k-pick-chosen').count(), 0, 'in hand is not yet chosen');
  await p.keyboard.press('Enter');
  await p.waitForFunction(n => S88.song.band && S88.song.band.genre === n, name);
  assert.equal(await p.locator('.k-pick-chosen').count(), 1);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.cw-modal', {state: 'detached'});
  assert.equal(await song(), was, 'Escape puts the song back');
  // MOTIF: a key by the arrows, a note by the keyboard, and the keyboard stays where it was
  await p.evaluate(() => { location.hash = '#/?over=motif/HOUSE'; });
  await p.waitForSelector('.cw-prog');
  const from = await p.evaluate(() => S88.song.key);
  await p.locator('.cw-key.active').focus(); await p.keyboard.press('ArrowRight');
  await p.waitForFunction(k => S88.song.key === (k + 1) % 12, from);
  await act('pro_jump_step', {step: 1});
  await p.locator('.mb-svg').focus();
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
  await p.waitForSelector('.mb-note');
  assert(await p.evaluate(() => document.activeElement.matches('.mb-svg')));
  await act('pro_seed_genre', {role: 'bass'});
  await p.waitForFunction(() => document.querySelectorAll('.mb-note').length > 1); // (they lie under the grid's lowest row: a row is added)
  await act('pro_jump_step', {step: 5});
  await p.getByRole('button', {name: 'Finish, with this as your song'}).click();
  await p.waitForSelector('.cw-modal', {state: 'detached'});
  assert.notEqual(await song(), was, 'the song is kept');
  // a phone: nothing off the screen, and the genre folds once chosen
  await p.setViewportSize({width: 390, height: 844});
  await p.evaluate(() => { location.hash = '#/?over=compose/HOUSE'; });
  await p.waitForSelector('.cw-cand');
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('.cw-modal *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length), 0);
  await p.locator('.k-pick-opt').first().click();
  await p.getByRole('button', {name: 'Change genre'}).waitFor();
  assert.deepEqual(errors, []);
  console.log('Picker: search, keys, choosing, folding; Compose and Motif keep or give back the song');
} finally { await browser.close(); }
