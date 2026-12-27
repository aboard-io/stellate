// A page at rest, woken (docs/REST.md): with nothing sounding the engine sleeps, and a key pressed then sounds as soon as one pressed while it
// is awake, with no block missed on the way. And a song that is opened keeps its values, whenever a status comes. In the worklet (RING=0) and with the sound made ahead.
import assert from 'node:assert/strict';
import { opened, rested } from './budget.mjs';

await Promise.all([true, false].map(async ring => {
  const { browser, p, errors } = await opened({ ring, sab: process.env.SAB !== "0" });
  try {
    await p.evaluate(() => {
      const ac = S88Web.context(), node = window.ENGINES.findLast(n => n.context === ac), was = AudioNode.prototype.connect, a = window.EAR = ac.createAnalyser(); a.fftSize = 256;
      was.call(node, a);
      const none = ac.createGain(); none.gain.value = 0; was.call(a, none); was.call(none, ac.destination); // (so that it is always read)
      const b = new Float32Array(256), loud = () => { a.getFloatTimeDomainData(b); return b.some(x => Math.abs(x) > 1e-3); };
      window.press = async () => {
        if (loud()) return -2; // (there is something to hear before the key)
        const at = performance.now(); S88.noteOn(0, 60, 112);
        while (!loud()) { if (performance.now() - at > 3000) return -1; await new Promise(f => setTimeout(f, 1)); }
        const ms = performance.now() - at; S88.noteOff(0, 60); return ms;
      };
    });
    const awake = []; for (let i = 0; i < 5; ++i) { awake.push(await p.evaluate(() => press())); await p.evaluate(() => S88.call('allOff')); await p.waitForTimeout(2500); }
    await rested(p);
    const asleep = await p.evaluate(() => press());
    console.log((ring ? 'ahead   ' : 'worklet ') + 'awake ' + awake.map(x => x.toFixed(0)).join(' ') + ' ms, from rest ' + asleep.toFixed(0) + ' ms');
    assert.ok(asleep > 0 && asleep < Math.max(...awake) + 25, 'heard as soon from rest');
    // a song opened is never written over by what the engine said of the one before it, also on a page whose frames come late
    const wrong = await p.evaluate(async () => {
      const g = S88Surface.page.g, bad = [], raf = window.requestAnimationFrame; let slow = 0;
      window.requestAnimationFrame = f => raf(t => { if (slow) setTimeout(() => f(performance.now()), slow); else f(t); });
      for (let i = 0; i < 36; ++i) {
        slow = i % 3 * 90;
        const s = g.blankSong(); s.master = 40 + i; s.tracks[1].patch.cut = 30 + i; g.openSong(s); S88.flush();
        await new Promise(f => setTimeout(f, 90 + i % 24 * 7 + slow));
        const is = [S88.song.master, S88.song.tracks[1].patch.cut]; if (is[0] !== 40 + i || is[1] !== 30 + i) bad.push([i, ...is]);
      }
      window.requestAnimationFrame = raf; return bad;
    });
    assert.deepEqual(wrong, [], 'songs that a late status wrote in');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}));
