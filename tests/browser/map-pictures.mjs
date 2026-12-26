// node tests/browser/map-pictures.mjs
// The pictures on the map are given back. A sound and an effect that a hand goes on turning are drawn anew each time, and the
// browser does not hold all of those for as long as the page is open. What is still shown is there.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const TURNS = 700, MOST = 400, browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.addInitScript(() => {
    const make = URL.createObjectURL, give = URL.revokeObjectURL, held = window.held = new Set();
    window.made = 0;
    URL.createObjectURL = b => {
      const url = make.call(URL, b);
      if (b.type === 'image/svg+xml') { held.add(url); ++window.made; }
      return url;
    };
    URL.revokeObjectURL = url => { held.delete(url); give.call(URL, url); };
  });
  await p.goto(home('#map'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.waitForTimeout(3000);
  const now = await p.evaluate(async turns => {
    const { drawn } = S88Surface.page, song = S88.song, t = song.tracks.findIndex(q => q.mode !== 3 && q.mode !== 4 && q.patch);
    const pen = { w: 300, h: 160, rect() {}, wrap: () => 0, text() {}, measure: () => 10, image: src => { pen.src = src; } };
    // (a modelled instrument, which has a drawing of its own for each way that it is set)
    S88App.U.track = t;
    S88C.exec('op.kind', { k: 0, type: 'PIANO' });
    for (let i = 0; i < turns; ++i) {
      S88C.exec('song.edit', { ops: [S88Ops.set(['tracks', t, 'patch', 'ops', 0, 'level'], 20 + i % 70)], label: 'TURN' });
      drawn.pictures.sound(pen, { id: `t${t}.sound` });
      if (i % 20 === 0) await new Promise(r => setTimeout(r, 20));
      while (!pen.src) { await new Promise(r => setTimeout(r, 4)); drawn.pictures.sound(pen, { id: `t${t}.sound` }); }
      pen.src = '';
    }
    await new Promise(r => setTimeout(r, 1500));
    const map = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map;
    const shown = [...new Set(map.drawn.flatMap(o => [o, ...o.marks || []]).filter(q => q.op === 'image' && q.src?.startsWith('blob:')).map(q => q.src))];
    const gone = [];
    for (const src of shown) await fetch(src).catch(() => gone.push(src));
    return { made: window.made, held: window.held.size, shown: shown.length, gone: gone.length };
  }, TURNS);
  assert(now.made > MOST + 100, `enough of them were drawn to tell: ${now.made}`);
  assert(now.held <= MOST, `${now.held} of ${now.made} pictures are still held`);
  assert(now.shown > 8 && now.gone === 0, 'and those that are shown are there: ' + JSON.stringify(now));
  // ---- near by they are made as large as they are shown
  const coarse = await p.evaluate(async () => {
    const map = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map, out = [];
    let some = 0;
    for (const [id, share] of [['t0.effects', .8], ['bus0', .8], ['bus0', .3]]) {
      await map.go(id, { share });
      await new Promise(r => setTimeout(r, 1200));
      for (const o of map.drawn) for (const q of o.op === 'drawing' ? o.marks : []) {
        if (q.op !== 'image' || !q.src?.startsWith('blob:') || q.w < 60) continue;
        const img = new Image(), k = o.unit || 1;
        img.src = q.src;
        await img.decode();
        ++some;
        if (Math.max(img.naturalWidth, 0) < Math.min(600, q.w * k) * .85) out.push(`${id} ${q.say}: ${img.naturalWidth} for ${Math.round(q.w * k)}`);
      }
    }
    return { some, out };
  });
  assert(coarse.some > 3, 'pictures near by: ' + coarse.some);
  assert.deepEqual(coarse.out, [], 'they are sharp');
  assert.deepEqual(errors, []);
  console.log('Pictures of the map are given back: ' + JSON.stringify(now));
} finally { await browser.close(); }
