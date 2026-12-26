// node tests/browser/map-play.mjs
// The song plays on the map: the line of time goes over the rows, the clip that sounds is lit, and the levels move, from far off
// and near by. To the Song view and back, the song goes on, and what was chosen is chosen.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home('#map'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.evaluate(() => { window.map = () => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  await p.waitForTimeout(2000);
  /** what is drawn over the map in this frame: [the frames of white, the red line of time, the levels] */
  const over = () => p.evaluate(() => {
    const paint = name => S88Surface.page.drawn.colors()[name].value, l = [];
    for (const o of map().drawn) if (/ (live|ruler)$/.test(o.id || '')) for (const q of o.marks) l.push({ ...q, how: o.id.split(' ').at(-1) });
    const is = (q, name) => q.op === 'rect' && [q.fill, q.color, q.edge].some(c => c && (c === paint(name) || String(c).endsWith(name)));
    return { lit: l.filter(q => q.how === 'live' && is(q, 'note')).map(q => [q.x, q.w]),
      line: l.filter(q => q.how === 'ruler' && is(q, 'now') && q.h > 100).map(q => q.x), levels: l.filter(q => q.how === 'live' && is(q, 'lit')).length };
  });
  const still = await over();
  assert.deepEqual([still.lit.length, still.levels], [0, 0], 'nothing sounds yet: ' + JSON.stringify(still));
  await p.evaluate(() => { S88Surface.page.g.goBar(36); S88Surface.page.g.play(); });
  await p.waitForFunction(() => S88.masterMeter > .05, null, { timeout: 20000 });
  await p.waitForTimeout(500);
  const a = await over();
  await p.waitForTimeout(1500);
  const b = await over(), should = await p.evaluate(() => {
    const { g } = S88Surface.page, now = g.where();
    return S88.song.tracks.filter((tr, t) => tr.mode !== 4 && g.TR.hand.clips(t).some(c => now >= c.from && now < c.to)).length;
  });
  assert(should > 2 && Math.abs(b.lit.length - should) <= 1, `${b.lit.length} clips are lit of ${should} that sound`);
  assert(a.line.length === 1 && b.line[0] > a.line[0], 'the line of time moves: ' + a.line + ' to ' + b.line);
  assert(b.lit.every(([x, w]) => b.line[0] >= x - 3 && b.line[0] <= x + w + 3), 'and goes through what is lit');
  assert(b.levels > 2, 'the levels move');

  // ---- near by, a channel's own meter
  await p.evaluate(async () => { await map().go('t0.strip', { share: .5 }); });
  await p.waitForFunction(() => [...document.querySelectorAll('.atlas-uses .near-card.strip .lvl')].some(e => +e.style.getPropertyValue('--m') > .1), null, { timeout: 5000 });

  // ---- to the Song view and back
  await p.evaluate(() => { const { g } = S88Surface.page, c = g.TR.hand.clips(2)[1]; g.TR.hand.choose(c); });
  const at = () => p.evaluate(() => { const { g } = S88Surface.page, c = g.TR.hand.chosen(); return { t: g.U.t, clip: c && [c.t, c.from], on: g.playing(), where: g.where() }; });
  const first = await at();
  for (const name of ['classic', 'map']) {
    await p.evaluate(n => S88C.exec('go.shell', { name: n }), name);
    await p.waitForTimeout(700);
    const now = await at();
    assert.deepEqual([now.t, now.clip, now.on], [first.t, first.clip, true], name + ': ' + JSON.stringify([first, now]));
    assert(now.where > first.where && now.where < first.where + 6, 'the song went on');
  }
  assert.deepEqual(errors, []);
  console.log(`The song plays on the map: ${b.lit.length} clips lit, ${b.levels} levels`);
} finally { await browser.close(); }
