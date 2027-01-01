// Every clip of a song is seen on the map, at whatever zoom, up to the end of the last: node tests/browser/map-clips.mjs
// It looks at the picture itself, not at what was asked to be drawn, and does so for both ways of drawing (WebGL, a plain canvas).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, home } from './site.mjs';

const song = readFileSync(new URL('../../ui/songs/band-river-road.json', import.meta.url), 'utf8');
for (const [way, args] of [['canvas', []], ['webgl', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']]]) {
  const browser = await chromium.launch({ args });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    /** @type {string[]} */ const errors = [];
    // (a browser that has no WebGL to give, whatever this machine has)
    if (way === 'canvas') await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: /** @this {HTMLCanvasElement} @param {string} kind @param {...unknown} rest */ function (kind, ...rest) { return /^webgl/.test(kind) ? null : Reflect.apply(get, this, [kind, ...rest]); } });
    });
    p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
    await p.goto(home('#map'));
    await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    await p.evaluate(j => {
      window.S88Doc.load(window.S88Schema.readSong(JSON.parse(j)));
      window.map = () => [...window.S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map;
    }, song);
    // (the map has arrived when the address says where it is, and each track of the song that was loaded is on it)
    await p.waitForFunction(() => location.hash.startsWith('#map') && window.map().scene.shown.length
      && window.S88.song.tracks.every((_, t) => window.map().scene.shown.some(q => q.id === `t${t}.notes`)), null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => !!document.querySelector('.za-map canvas').getContext('2d')), way === 'canvas', way);
    let steps = 0;
    for (const notches of [0, 3, 2, 2, 'cut']) {
      // (at the last distance one is cut short, one is cut in two with a hole, and one is moved inside its part)
      const holes = notches !== 'cut' ? [] : await p.evaluate(() => {
        const { hand } = window.S88Surface.page.g.TR, out = [], C = window.S88C;
        const seen = t => { const q = window.map().scene.shown.find(q => q.id === `t${t}.notes`), of = window.S88Surface.page.g.bars();
          return q && hand.clips(t).filter(c => c.i == null && c.to - c.from >= 4 && q.x + c.from / of * q.w > 160 && q.x + c.to / of * q.w < 1400); };
        const all = window.S88.song.tracks.map((_, t) => [t, seen(t)]).filter(([, l]) => l?.length);
        const [t, l] = all[0], c = l[0];
        C.exec('cell.trim', { t, at: c.from, to: c.from + 2 });
        out.push({ t, from: c.from + 2.2, to: c.to });
        const [u, m] = all[1] || all[0], d = m.at(-1);
        C.exec('cell.trim', { t: u, at: d.from, from: d.to - 1 });
        out.push({ t: u, from: d.from, to: d.to - 1.2 });
        return out;
      });
      if (notches !== 'cut') steps += notches;
      await p.mouse.move(820, 330);
      if (notches !== 'cut') for (let i = 0; i < notches; ++i) { await p.mouse.wheel(0, -120); await p.waitForTimeout(40); }
      await p.waitForTimeout(1200);
      // (at rest: the eye stands still, each lane in sight has its picture, and two pictures of the window one after another are
      // the same. A machine that draws without a graphics card takes its time)
      let shot = '';
      for (let was = '', same = 0; same < 3;) {
        const at = await p.evaluate(() => {
          const { drawn, view, scene } = window.map();
          const there = scene.shown.filter(q => /^t\d+\.notes$/.test(q.id)).every(q => drawn.some(o => o.id === q.id + ' drawing'));
          return there ? JSON.stringify(view) : '';
        });
        shot = (await p.screenshot()).toString('base64');
        same = at && at + shot === was ? same + 1 : 0;
        was = at + shot;
        await p.waitForTimeout(150);
      }
      // (a point near the left foot and one near the right foot of each clip that is in the window)
      const [all, hole] = await p.evaluate(holes => {
        const { g } = window.S88Surface.page, s = window.S88.song, at = document.querySelector('.za-map').getBoundingClientRect(), out = [], hole = [];
        const held = Math.max(0, ...window.map().scene.bars.filter(q => /^t\d+$/.test(q.id)).map(q => q.w));
        s.tracks.forEach((tr, t) => {
          const q = window.map().scene.shown.find(q => q.id === `t${t}.notes`);
          if (!q || tr.mode === 4) return;
          g.TR.hand.clips(t).forEach(({ from, to, name, k }) => {
            if (!tr.patterns[g.patAt(k, t)]?.notes.length) return;
            const x = q.x + from / g.bars() * q.w, w = (to - from) / g.bars() * q.w;
            for (const px of [x + Math.min(3, w * .3), x + w - 2 - Math.min(3, w * .3)]) {
              const y = q.y + q.h - Math.max(2, Math.min(4, q.h * .1));
              if (px > held + 2 && px < at.width - 2 && y > 24 && y < at.height - 2) out.push({ clip: `t${t} ${name} at ${from}`, x: px + at.left, y: y + at.top });
            }
          });
        });
        for (const { t, from, to } of holes) {
          const q = window.map().scene.shown.find(q => q.id === `t${t}.notes`);
          for (const share of [.2, .5, .8]) hole.push({ clip: `t${t} at ${from}`, x: q.x + (from + (to - from) * share) / g.bars() * q.w + at.left, y: q.y + q.h / 2 + at.top });
        }
        return [out, hole];
      }, holes);
      const pale = l => p.evaluate(async ([src, l]) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + src;
        await img.decode();
        const c = document.createElement('canvas'), cx = c.getContext('2d', { willReadFrequently: true });
        c.width = img.width;
        c.height = img.height;
        cx.drawImage(img, 0, 0);
        // (the ground and the lanes are pale and grey; a clip has its colour, or the white of a note)
        return l.filter(({ x, y }) => {
          const d = cx.getImageData(Math.round(x) - 1, Math.round(y) - 1, 3, 3).data;
          let most = 0;
          for (let i = 0; i < d.length; i += 4) most = Math.max(most, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]));
          return most < 40;
        }).map(q => q.clip);
      }, [shot, l]), bare = await pale(all);
      assert.equal((await pale(hole)).length, hole.length, `${way}: what was cut from a clip is not drawn`);
      assert.equal(hole.length, notches === 'cut' ? 6 : 0);
      assert(all.length > 6, `${way}, ${steps} notches: ${all.length} feet of clips are in sight`);
      assert.deepEqual(bare, [], `${way}, ${steps} notches nearer: clips that are not drawn to their end`);
      console.log(`${way}, ${steps} notches nearer: ${all.length} feet of clips, all drawn`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
console.log('Every clip of the song is on the map');
