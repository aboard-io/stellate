// What is typed on a control is read as the control shows it: decibels, hertz, names, in a page of their own and on a track's fader.
//   node tests/browser/run.mjs typed
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
try {
  await p.goto(home('#song')); await p.waitForFunction(() => window.S88Surface?.whole && window.S88Daw?.ui);
  // the reader by itself: what the control would show for what it gives back
  const said = await p.evaluate(() => {
    const db = v => v > 0 ? (40 * Math.log10(v / 80)).toFixed(1).replace('-', '\u2212') + ' dB' : 'Silent';
    const hz = v => { const f = 20 * 1000 ** (v / 100); return f >= 1000 ? (f / 1000).toFixed(1) + ' kHz' : Math.round(f) + ' Hz'; };
    const s = v => v < 50 ? Math.round(10 * 100 ** (v / 50)) + ' ms' : (v / 50).toFixed(2) + ' s';
    const note = v => ['C', 'D', 'E'][v % 3] + Math.floor(v / 3);
    const ask = (o, text, shown = '') => o.format(window.S88Plain.read(o, text, shown));
    const loud = { step: 0.1, format: db }, tone = { step: 0.1, format: hz }, time = { step: 0.1, format: s }, key = { max: 30, format: note }, plain = { min: -12, max: 12, step: 0.01, format: v => v.toFixed(2) + ' st' };
    return [ask(loud, '-12 dB'), ask(loud, '\u22126'), ask(loud, 'silent'), ask(loud, '-300'), ask(tone, '6k'), ask(tone, '440'), ask(tone, '3', '8.0 kHz'), ask(tone, '250', '8.0 kHz'), ask(time, '100 ms'), ask(time, '1.5 s'), ask(key, 'd4'), ask(key, '7'), ask(plain, '3.25'),
      String(window.S88Plain.read(loud, 'purple', ''))];
  });
  // (the nearest that a step of it shows: 440 is between two)
  assert.deepEqual(said.map(x => x.replace('\u2212', '-')), ['-12.0 dB', '-6.0 dB', 'Silent', '-116.1 dB', '6.0 kHz', '439 Hz', '3.0 kHz', '251 Hz', '100 ms', '1.50 s', 'D4', 'D2', '3.25 st', 'NaN']);
  // and by hand, on the first track's volume in the Mixer
  await p.evaluate(() => { location.hash = '#mix'; });
  const fader = p.locator('[role=slider][data-song="tracks.0.level"]').first(); await fader.waitFor();
  await fader.focus(); await p.keyboard.press('Enter'); await p.keyboard.type('-12 dB'); await p.keyboard.press('Enter');
  await p.waitForTimeout(200);
  const now = await p.evaluate(() => [document.querySelector('[role=slider][data-song="tracks.0.level"]').getAttribute('aria-valuetext'), window.S88.song.tracks[0].level]);
  assert.equal(now[0].replace('\u2212', '-'), '-12.0 dB'); assert.ok(Math.abs(now[1] - 25.1) < 0.2, 'the song has it: ' + now[1]);
  console.log('ok   what is typed is read as it is shown');
} finally { await b.close(); }
