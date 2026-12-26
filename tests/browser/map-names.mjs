// node tests/browser/map-names.mjs
// On the map of the song and the library's map there is no colored block without a name, however near or far, and what is in a
// frame leaves its line to be seen.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [], bad = [];
let blocks = 0;
for (const [width, height] of [[1280, 800], [390, 844], [756, 402]]) for (const which of ['song', 'library']) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(home(which === 'song' ? '#song' : '#map/at/lib'));
  await page.waitForFunction(() => window.S88Surface?.whole);
  if (which === 'song') await page.evaluate(() => S88App.nav.shell('map'));
  else await page.waitForFunction(() => S88Surface.atlas?.ready);
  await page.waitForTimeout(700);
  await page.evaluate(w => { window.theMap = w === 'song' ? [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map : S88Surface.atlas.map || S88Surface.atlas; }, which);
  for (const at of which === 'song' ? ['', 't3', 'rooms'] : ['', 'lib/studios', 'lib/songs']) for (const factor of [.6, 1, 1.5, 2.4, 4]) {
    await page.evaluate(([at, factor]) => { theMap.run('eye.home'); if (at) theMap.go(at, { ms: 0 }); theMap.run('eye.zoom', { factor, x: innerWidth / 2, y: innerHeight / 2 }); }, [at, factor]);
    await page.waitForTimeout(350);
    const l = await page.evaluate(w1 => {
      const { width, height } = theMap.size.w ? { width: theMap.size.w, height: theMap.size.h } : { width: innerWidth, height: innerHeight };
      const marks = theMap.drawn, said = new Set(marks.filter(o => o.op === 'text' && o.a > .1).map(o => o.id)), out = [], rect = id => marks.find(o => o.op === 'rect' && o.id === id);
      let n = 0;
      for (const s of theMap.scene.shown) {
        if (!s.depth) continue;
        const w = Math.min(width, s.x + s.w) - Math.max(0, s.x), h = Math.min(height, s.y + s.h) - Math.max(0, s.y);
        if (w < 24 || h < 16) continue;
        ++n;
        // (what is partly out at the top or the left has its name out there too, until there is room for it here)
        const whole = s.x >= 0 && s.y >= 0;
        // (what the plan puts in a row and a column is named by those, which are held at the edges)
        if (/^(whole|song|chords|moves|video|mix|master|(t|bus|group|first)\d+(\.\w+)?)$/.test(s.id)) continue;
        // (farther off than all of it, a band has the name for what is in it)
        if (w1 && /^(manual:|rooms\.|world\.)/.test(s.id)) continue;
        if (!said.has(s.id) && !said.has(s.id + ' head') && whole && !(s.near && s.parts)) out.push(`no name: ${s.id} ${Math.round(s.w)} by ${Math.round(s.h)}`);
        const line = rect(s.id + ' edge'), kids = s.near ? theMap.scene.shown.filter(k => k.up === s.id).map(k => rect(k.id)).filter(Boolean) : [];
        if (line && kids.length && whole && s.x + s.w <= width && s.y + s.h <= height) {
          const sides = [Math.min(...kids.map(k => k.x)) - line.x, line.x + line.w - Math.max(...kids.map(k => k.x + k.w)), line.y + line.h - Math.max(...kids.map(k => k.y + k.h))];
          if (Math.min(...sides) < 2.5) out.push(`its line is covered: ${s.id} ${sides.map(q => q.toFixed(1))}`);
        }
      }
      return { n, out };
    }, factor < 1 && which === 'song');
    blocks += l.n;
    bad.push(...l.out.map(q => `${width}, ${which} ${at} ${factor}: ${q}`));
  }
  await page.close();
}
assert.deepEqual(errors, []);
assert(blocks > 300, 'only ' + blocks);
assert.equal(bad.length, 0, `${bad.length} of ${blocks}\n` + bad.slice(0, 30).join('\n'));
console.log(`ok   map-names (${blocks} blocks)`);
await browser.close();
process.exit();
