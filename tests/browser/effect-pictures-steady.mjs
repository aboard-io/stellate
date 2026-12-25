// A picture of an effect never goes blank while its settings are turned: every built-in effect on a track, every frame.
//   node tests/browser/run.mjs effect-pictures-steady
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
p.on('pageerror', e => errors.push(e.message));
await p.goto(home(''));
await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });

const only = process.env.ONLY;
const names = await p.evaluate(() => window.S88.INSERT_TYPES.map(t => t.name).filter(n => !/^(OFF|USER|EXT HW)$/.test(n)));
if (only) names.splice(0, names.length, ...only.split(','));
const blank = [], unseen = [];
for (const name of names) {
  const got = await p.evaluate(async type => {
    const C = window.S88C, song = () => window.S88.song;
    const t = song().tracks.findIndex(x => x.mode === 0);
    const wait = ms => new Promise(ok => setTimeout(ok, ms));
    while ((song().tracks[t].inserts || []).length && C.exec('insert.remove', { t, slot: 0 }) !== false);
    C.exec('insert.add', { t, type });
    const g = window.S88Surface.page.g;
    Object.assign(g.U, { t, tab: 'effects', shut: false });
    g.paint();
    const art = () => document.querySelector(`[data-k="pic.tracks.${t}.inserts.0"]`)?.closest('.fxp')?.querySelector('.fxp-art');
    await wait(200); // (the card of the effect before it is gone)
    for (let i = 0; i < 60 && !art()?.firstChild; ++i) await wait(50);
    if (!art()?.firstChild) return null; // (one with a face of its own, or with nothing to draw)
    const params = window.S88.INSERT_TYPES.find(q => q.name === type).params;
    let frames = 0, empty = 0, on = true;
    // (looked at just after each paint: what is there before it, no one sees)
    const seen = new MessageChannel(), look = () => seen.port2.postMessage(0);
    seen.port1.onmessage = () => {
      ++frames;
      if (!art()?.firstChild) ++empty;
      if (on) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    for (let i = 1; i <= 8; ++i) {
      for (let k = 0; k < Math.min(2, params.length); ++k) {
        const q = params[k], min = q.min ?? 0, max = q.max ?? 100;
        C.exec('insert.param', { t, slot: 0, k, value: Math.round(min + (max - min) * (0.3 + i * 0.05)) });
      }
      g.paint();
      await wait(40);
    }
    await wait(300);
    on = false;
    return { frames, empty };
  }, name);
  if (!got) unseen.push(name);
  else if (got.empty) blank.push(`${name} ${got.empty} of ${got.frames}`);
}
console.log(`     ${names.length - unseen.length} pictures watched; without one: ${unseen.join(', ') || 'none'}`);
assert.ok(only || names.length - unseen.length > 20, 'the pictures are there to be watched');
assert.deepEqual(blank, [], 'a picture went blank while it was turned');
assert.deepEqual(errors, []);
console.log('ok   no effect\'s picture goes blank while its settings are turned');
await b.close();
