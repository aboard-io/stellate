// The steps of Arrange's zoom (ui/surface-bars.js): they glide, end where they should, and give way to a hand and to another song.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../ui/surface-bars.js', import.meta.url), 'utf8');
const LANE = 1000;

/** the bars of a song of so many, in a window with a clock of its own */
function stage({bars = 64, calm = false} = {}) {
  /** @type {Array<(now: number) => void>} */
  let frames = [];
  /** @type {Array<(why: string, ops?: {path: string[]}[]) => void>} */
  const listeners = [];
  let now = 0;
  const U = {zoom: 1, from: 0}, song = {bars}, box = {clientWidth: LANE, isConnected: true, addEventListener() {}, removeEventListener() {}};
  const barWide = () => LANE / 64 * U.zoom;
  const g = {
    U, bars: () => song.bars, laneRoom: () => LANE, barWide, headWide: () => 0,
    zoomFor: (/** @type {object} */ _, /** @type {number} */ long) => 64 / long,
    keep: (/** @type {() => void} */ draw) => draw(),
  };
  const window = {
    S88Doc: {listeners}, matchMedia: () => ({matches: calm}),
    S88Pinch: {on: () => () => {}, keys: () => () => {}},
  };
  vm.runInNewContext(source, {
    window, performance: {now: () => now}, cancelAnimationFrame: () => { frames = []; },
    requestAnimationFrame: (/** @type {(now: number) => void} */ f) => frames.push(f),
  });
  const made = Reflect.get(window, 'S88SurfaceBars').make(g);
  const view = {box, draw() {}, view: () => box};
  const away = made.show(view);
  const run = (ms = 400) => {
    for (const end = now + ms; now < end;) {
      now += 16;
      const due = frames;
      frames = [];
      for (const f of due) f(now);
    }
  };
  return {U, song, box, view, made, run, away, load: (why = 'load', /** @type {string[]} */ path = []) => { for (const f of listeners) f(why, [{path}]); }};
}
const near = (/** @type {number} */ a, /** @type {number} */ b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a step glides to its zoom about the middle, and a second goes on from there', () => {
  const s = stage();
  s.made.zoom(1.6);
  s.run(60);
  assert.ok(s.U.zoom > 1 && s.U.zoom < 1.6);
  s.made.zoom(1.6);
  s.run();
  near(s.U.zoom, 2.56);
  near(s.U.from + 32 / 2.56, 32);
});
for (const calm of [false, true]) test('the whole song is from its first bar' + (calm ? ', with no motion' : ''), () => {
  const s = stage({calm});
  Object.assign(s.U, {zoom: 4, from: 20});
  s.made.zoom(0);
  s.run();
  assert.deepEqual({...s.U}, {zoom: 1, from: 0});
});
test('a hand that scrolls ends the glide', () => {
  const s = stage();
  s.made.zoom(4);
  s.run(60);
  const {zoom} = s.U;
  s.made.moved(s.view, 7);
  s.run();
  assert.deepEqual({...s.U}, {zoom, from: 7});
});
test('out of sight the step is taken, and the next scroll and step are right', () => {
  const s = stage();
  s.made.zoom(2);
  s.run(60);
  s.box.clientWidth = 0;
  s.run();
  near(s.U.zoom, 2);
  s.box.clientWidth = LANE;
  s.made.moved(s.view, 5);
  near(s.U.from, 5);
  s.made.zoom(1.5);
  s.run();
  near(s.U.zoom, 3);
});
test('another song is not moved by the glide of the last', () => {
  const s = stage({bars: 200});
  s.made.zoom(3);
  s.run(60);
  s.song.bars = 16;
  s.load();
  Object.assign(s.U, {zoom: 1, from: 0});
  s.run();
  assert.deepEqual({...s.U}, {zoom: 1, from: 0});
});
test('a song opened with an undo step ends the glide, and an edit in the song does not', () => {
  const s = stage();
  s.made.zoom(4);
  s.run(60);
  s.load('user', ['bpm']);
  s.run(16);
  assert.ok(s.U.zoom < 4);
  s.load('user');
  const {zoom} = s.U;
  s.run();
  assert.equal(s.U.zoom, zoom);
});
