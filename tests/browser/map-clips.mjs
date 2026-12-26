// Every clip of a song is seen on the map, at whatever zoom, up to the end of the last: node tests/browser/map-clips.mjs
// It looks at the picture itself, not at what was asked to be drawn, and does so for both ways of drawing (WebGL, a plain canvas).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, home } from './site.mjs';

const song = readFileSync(new URL('../../ui/songs/band-river-road.json', import.meta.url), 'utf8');
for (const [way, args] of [['canvas', []], ['webgl', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']]]) {
  const browser = await chromium.launch({ args });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
    p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
    await p.goto(home('#map'));
    await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    await p.evaluate(j => {
      window.S88Doc.load(window.S88Schema.migrate(JSON.parse(j)));
      window.map = () => [...window.S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map;
    }, song);
    await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => !!document.querySelector('.za-map canvas').getContext('2d')), way === 'canvas', way);
    let steps = 0;
    for (const notches of [0, 3, 2, 3]) {
      steps += notches;
      await p.mouse.move(820, 330);
      for (let i = 0; i < notches; ++i) { await p.mouse.wheel(0, -120); await p.waitForTimeout(40); }
      await p.waitForTimeout(1200);
      // (at rest: a machine that draws without a graphics card takes its time)
      for (let was = '', same = 0; same < 4;) {
        const now = await p.evaluate(() => JSON.stringify(window.map().view));
        same = now === was ? same + 1 : 0;
        was = now;
        await p.waitForTimeout(150);
      }
      // (a point near the left foot and one near the right foot of each clip that is in the window)
      const all = await p.evaluate(() => {
        const { g } = window.S88Surface.page, s = window.S88.song, at = document.querySelector('.za-map').getBoundingClientRect(), out = [];
        const held = Math.max(0, ...window.map().scene.bars.filter(q => /^t\d+$/.test(q.id)).map(q => q.w));
        s.tracks.forEach((tr, t) => {
          const q = window.map().scene.shown.find(q => q.id === `t${t}.notes`);
          if (!q || tr.mode === 4) return;
          s.sections.forEach((sec, k) => {
            const pattern = tr.patterns[g.patAt(k, t)];
            if (!pattern?.notes.length) return;
            const x = q.x + g.secStart(k) / g.bars() * q.w, w = g.secBars(sec) / g.bars() * q.w;
            for (const px of [x + Math.min(3, w * .3), x + w - 2 - Math.min(3, w * .3)]) {
              const y = q.y + q.h - Math.max(2, Math.min(4, q.h * .1));
              if (px > held + 2 && px < at.width - 2 && y > 24 && y < at.height - 2) out.push({ clip: `t${t} ${g.secName(k)} ${k}`, x: px + at.left, y: y + at.top });
            }
          });
        });
        return out;
      });
      const shot = (await p.screenshot()).toString('base64');
      const bare = await p.evaluate(async ([src, l]) => {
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
      }, [shot, all]);
      assert(all.length > 6, `${way}, ${steps} notches: ${all.length} feet of clips are in sight`);
      assert.deepEqual(bare, [], `${way}, ${steps} notches nearer: clips that are not drawn to their end`);
      console.log(`${way}, ${steps} notches nearer: ${all.length} feet of clips, all drawn`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
console.log('Every clip of the song is on the map');
