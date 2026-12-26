// What is typed on a track's fader, by hand. How words are read is tests/typed.test.mjs.
//   node tests/browser/run.mjs typed
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
try {
  await p.goto(home('#song')); await p.waitForFunction(() => window.S88Surface?.whole && window.S88Daw?.ui);
  // the first track's volume in the Mixer
  await p.evaluate(() => { location.hash = '#mix'; });
  const fader = p.locator('[role=slider][data-song="tracks.0.level"]').first(); await fader.waitFor();
  await fader.focus(); await p.keyboard.press('Enter'); await p.keyboard.type('-12 dB'); await p.keyboard.press('Enter');
  await p.waitForTimeout(200);
  const now = await p.evaluate(() => [document.querySelector('[role=slider][data-song="tracks.0.level"]').getAttribute('aria-valuetext'), window.S88.song.tracks[0].level]);
  assert.equal(now[0].replace('\u2212', '-'), '-12.0 dB'); assert.ok(Math.abs(now[1] - 25.1) < 0.2, 'the song has it: ' + now[1]);
  console.log('ok   what is typed is read as it is shown');
} finally { await b.close(); }
