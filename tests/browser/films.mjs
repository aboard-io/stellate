// The songs that were made with their pictures (ui/spl/films): each opens from Songs in the library, in one step of undo, with its
// recordings and its film, and picture and sound go on together. SHOTS=folder keeps a picture of each part, SIZE=390 as a phone
// has it, ONLY=switchyard opens one.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const wide = +(process.env.SIZE || 1440), shots = process.env.SHOTS;
const SONGS = {
  switchyard: { bars: 20, secs: 40, clips: 15 },
  'lunar-relay': { bars: 20, secs: 50, clips: 15 },
  afterimage: { bars: 12, secs: 36, clips: 0 },
  'return-path': { bars: 10, secs: 20, clips: 0 },
};
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  await Promise.all(Object.entries(SONGS).filter(([id]) => !process.env.ONLY || process.env.ONLY === id).map(async ([id, want]) => {
    const context = await browser.newContext({ viewport: { width: wide, height: wide < 600 ? 844 : 900 }, hasTouch: wide < 600, isMobile: wide < 600, deviceScaleFactor: shots ? 2 : 1 });
    const p = await room(context, 'room:video', { errors });
    const got = await p.evaluate(async id => {
      const w = window, g = w.S88Surface.page.g, before = w.S88Doc.history.length;
      await g.browse.ready();
      const e = g.browse.get('film:' + id), shelf = g.browse.shelves.find(s => s.id === 'songs').families.find(f => f.name === 'Films');
      const t = performance.now();
      if (!e || !shelf || !(await g.browse.use(e, 0))) throw new Error('did not open: ' + id);
      const ms = Math.round(performance.now() - t), s = w.S88.song, clips = s.tracks.flatMap(q => q.clips || []), lost = () => clips.filter(c => !w.S88.takes.some(x => x.id === c.media)).length;
      for (let i = 0; i < 30 && lost(); i++) await new Promise(ok => setTimeout(ok, 100)); // (the page's list of its recordings can come a moment after the song)
      return { ms, steps: w.S88Doc.history.length - before, about: e.about, inFolder: shelf.items.includes(e), name: s.name, bars: w.S88Edits.songBars(s), secs: w.S88Edits.songBars(s) * 240 / s.bpm, clips: clips.length,
        lost: lost(), scenes: w.S88Video.project().scenes.length, sections: s.sections.length };
    }, id);
    console.log(id, JSON.stringify(got));
    assert.deepEqual([got.bars, got.secs, got.clips, got.lost, got.steps, got.inFolder], [want.bars, want.secs, want.clips, 0, 1, true], id);
    assert.ok(got.scenes >= got.sections && got.about, id + ' has a picture for each part, and a sentence');
    // the sound, and the line on the picture, go on together
    const heard = await p.evaluate(async () => {
      const w = window, M = w.S88; await w.S88C.exec('transport.from', { bar: 1 });
      let loud = 0, at = 0; for (let i = 0; i < 80 && (loud < .02 || at <= 16); i++) { await new Promise(ok => setTimeout(ok, 100)); loud = Math.max(loud, M.masterMeter || 0); at = M.status.transport.posSteps; }
      await w.S88C.exec('transport.stop', {}); return { loud, at };
    });
    assert.ok(heard.loud >= .02 && heard.at > 16, id + ' is heard: ' + JSON.stringify(heard));
    if (shots) for (let k = 0; k < got.sections; k++) {
      await p.evaluate(async k => { const s = window.S88.song; await window.S88C.exec('transport.from', { bar: window.S88Edits.sectionStart(s, k) + (s.sections[k].bars || 4) * .3 }); }, k);
      await p.page.waitForTimeout(700);
      await p.page.screenshot({ path: `${shots}/${id}-${k + 1}-${wide}.png` });
      await p.evaluate(() => window.S88C.exec('transport.stop', {}));
    }
    await context.close();
  }));
  assert.deepEqual(errors, []);
  console.log('PASS films');
} finally {
  await browser.close();
}
