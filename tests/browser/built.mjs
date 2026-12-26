// The built page looks like the page: what the build joins and shortens must change no picture. Each address is opened in
// ui/ and in a fresh dist/web, and the two pictures are compared square by square.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, root, serve } from './site.mjs';

const PLACES = ['song', 'map', 't0.sound', 't0.effects', 't1.sound', 't1.notes', 't8.sound', 'mix', 'master',
  'folder:library/sounds', 'folder:library/effects', 'rack:orrery/in'];
const SIZES = { desk: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const SQUARE = 24, FAR = 26;   // (a square counts as another when its mean colour is this far off, of 255)

execFileSync('node', ['tools/build.mjs', 'web'], { cwd: root, stdio: 'pipe' });
const sites = [await serve(join(root, 'ui')), await serve(join(root, 'dist/web'))];
const only = process.env.PLACES?.split(',') || PLACES, shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const b = await chromium.launch(), blank = await b.newPage(), faults = [];

/** how many squares of two pictures differ, and where the first are @param {string[]} two */
const compare = two => blank.evaluate(async ({ two, SQUARE, FAR }) => {
  const [p, q] = await Promise.all(two.map(async d => {
    const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob());
    const c = new OffscreenCanvas(Math.ceil(i.width / SQUARE), Math.ceil(i.height / SQUARE)), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(i, 0, 0, c.width, c.height);
    return { w: c.width, d: g.getImageData(0, 0, c.width, c.height).data };
  }));
  const off = [];
  for (let k = 0; k < p.d.length; k += 4) {
    const far = Math.max(...[0, 1, 2].map(j => Math.abs(p.d[k + j] - q.d[k + j])));
    if (far > FAR) off.push([(k / 4 % p.w) * SQUARE, Math.floor(k / 4 / p.w) * SQUARE]);
  }
  return off;
}, { two, SQUARE, FAR });

try {
  for (const [size, viewport] of Object.entries(SIZES)) {
    const pages = await Promise.all(sites.map(async at => {
      const p = await b.newPage({ viewport, reducedMotion: 'reduce' });
      await p.goto(at + '?demo=river#song');
      await p.waitForFunction(() => /** @type {any} */ (window).S88Surface?.whole);
      return p;
    }));
    for (const place of only) {
      const two = [];
      for (const p of pages) {
        await p.evaluate(h => { location.hash = h; }, place);
        await p.waitForTimeout(2500);
        two.push(await p.screenshot({ ...(shots && { path: join(shots, `${size}-${place.replace(/\W/g, '_')}-${two.length}.png`) }) }));
      }
      const off = await compare(two.map(x => x.toString('base64')));
      console.log(size, place, off.length ? off.length + ' squares differ, the first at ' + off[0] : 'the same');
      if (off.length > 2) faults.push(`${size} ${place}: ${off.length} squares, ${JSON.stringify(off.slice(0, 5))}`);
    }
    for (const p of pages) await p.close();
  }
  assert.deepEqual(faults, []);
  console.log('built: the built page looks like the page');
} finally { await b.close(); }
