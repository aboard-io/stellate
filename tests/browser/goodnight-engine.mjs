// Browser checks for A very long goodnight (docs/GOODNIGHT.md; ui/os/app/goodnight.js, src/stellate88/TapeNight.h).
// Run after rebuilding WASM (sh wasm/build.sh) and wiring ui/goodnight.js + ui/goodnight-art.js:
//   node tests/browser/run.mjs goodnight
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--enable-gpu'] });
const errors = [];
const open = async o => room(b, 'lab:tape-mountain', { errors, viewport: { width: 1440, height: 900 }, ...o });
const runIn = (p, fn, arg) => p.evaluate(([f, a]) => new Function('w', 'a', 'return (' + f + ')(w, a)')(window, a), [String(fn), arg]);

try {
  // 1. Desktop: start Goodnight, verify live engine status, knocker echoes without song edits, Stay & tricks work
  let p = await open();
  await runIn(p, w => w.S88C.exec('night.use', {}));
  await p.waitForFunction(() => !!window.S88App?.tapeNow()?.night?.on, null, { timeout: 30000 });

  const n0 = await runIn(p, w => w.S88App.tapeNow().night);
  assert.equal(n0.on, true);
  assert.equal(n0.stay, false);
  assert.equal(n0.clock, 0);
  assert.equal(n0.dress, 0);
  assert.equal(n0.asleep, false);
  assert.equal(n0.stone, null);

  // Tap the knocker: produces sound on the tape and in the air, never edits song, never adds undo
  const before = await runIn(p, w => ({ song: JSON.stringify(w.S88.song), undo: w.S88Doc.history.length }));
  await runIn(p, w => w.S88C.exec('night.knock', {}));
  await p.waitForTimeout(900);
  const after = await runIn(p, w => ({
    song: JSON.stringify(w.S88.song),
    undo: w.S88Doc.history.length,
    now: w.S88App.tapeNow(),
  }));
  assert.equal(after.song, before.song, 'knocker never edits song');
  assert.equal(after.undo, before.undo, 'knocker never adds undo');
  assert(after.now.night.laps > n0.laps, 'tape is turning');
  assert(after.now.night.sent > 0.01 || after.now.speakers[0] > 0.01, 'knocker echoes through air');

  // Perform a trick by hand and confirm live status reports it with zero song mutation
  await runIn(p, w => w.S88C.exec('night.do', { id: 'AWAY' }));
  await p.waitForFunction(() => window.S88App.tapeNow()?.night?.nell?.do === 'AWAY', null, { timeout: 5000 });
  assert.equal(await runIn(p, w => JSON.stringify(w.S88.song)), before.song, 'night.do never edits song');

  // Stay plants both rabbits
  await runIn(p, w => w.S88C.exec('night.stay', { on: true }));
  await p.waitForFunction(() => window.S88App.tapeNow()?.night?.stay === true, null, { timeout: 5000 });

  // Reset via night.use clears laps & state
  await runIn(p, w => w.S88C.exec('night.use', {}));
  await p.waitForFunction(() => { const n = window.S88App.tapeNow()?.night; return n && n.stay === false && n.clock === 0 && n.dress === 0; }, null, { timeout: 5000 });
  await p.close();

  // 2. Phone viewport (390x844, reduced motion): no horizontal overflow, no runtime errors
  p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await runIn(p, w => w.S88C.exec('night.use', {}));
  await p.waitForTimeout(300);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'fits phone width');
  await p.close();

  assert.deepEqual(errors, [], 'no console or page errors');
  console.log('goodnight browser checks: all passed');
} finally {
  await b.close();
}
