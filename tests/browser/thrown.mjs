// S88_ENGINE_DIR=build/mine SHOTS=build/mine node tests/browser/thrown.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, site } from './site.mjs';
import { readFileSync } from 'node:fs';
import { T, start } from '../table/harness.mjs';

const pile = JSON.parse(readFileSync(new URL('../../ui/table/bands/pile.json', import.meta.url)));
const state = T.state(pile);
const view = [-10, 105, -12, 525, 690, -.5, .83];

const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(site + 'table/stand.js');
  await page.setContent('<style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>');
  for (const file of ['os/core/tape-path', 'os/core/tape-heads', 'tape-studio', 'tape-stuffs', 'tape-materials', 'tape-batch', 'tape-room',
    'table/things', 'table/solid', 'table/throw', 'os/core/tabletop', 'table/stand', 'table/throw-hand', 'table/piano-life',
    ...[...new Set(pile.things.map(t => t.kind))].map(k => 'table/things/' + k + '/look')]) await page.addScriptTag({ url: site + file + '.js' });
  await page.evaluate(async url => {
    S88TableStand.LOOKS.piano.take(await (await fetch(url)).arrayBuffer());
    const room = S88TapeRoom.make(document.querySelector('canvas')), stand = S88TableStand.make(room, S88Tabletop);
    room.table({ things: [], heads: [], way: [], light: 85 });
    window.frame = ({ now, state, view }) => {
      const [x,h,y,d,small,a,b] = view, phone = innerWidth === 390;
      window.S88 = { status: { tabletop: now } };
      stand.table(state); stand.now(now, 0, 1 / 60, true);
      Object.assign(room.state, { follow: false, goal: null, view: { x, y, h: h - 5, d: phone ? small : d,
        yaw: phone ? a - Math.PI / 2 : a, pitch: phone ? b - 0.1 : b } });
      room.draw(0);
      const list = room.state.guests.solids(0, 0, () => false);
      return [room.gl.getError(), list.length, list.every(([m,M]) => m.i.length && M.every(Number.isFinite))];
    };
  }, site + 'table/things/piano/case.bin');
  const counts = [];
  for (const time of [3, 4.15, 8, 49, 59.9]) {
    const from = Math.floor(time / 4);
    const e = await start(state, { from, bpm: 60, bars: 16 });
    e.render(time - 4 * from);
    const now = e.status().tabletop;
    const whole = now.bodies.filter(b => b[2] === -2);
    assert.equal(whole.length, time < 4 ? 0 : time < 17 ? 1 : 6);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
      const [error, count, good] = await page.evaluate(s => window.frame(s), { state, now, view });
      assert.equal(error, 0);
      assert(good && count > 40);
      if (width === 1280) counts.push(count);
      if (shots) await page.screenshot({ path: join(shots, `pile-${time}-${width}.png`) });
    }
  }
  assert(counts[0] < counts[1] && counts[1] < counts[3]);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
