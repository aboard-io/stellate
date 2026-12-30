// Round trips in drawing units, before page zoom.
import assert from 'node:assert/strict';
import '../ui/hw-controls.js';

const { axis, contourAxes, normFor, valueAt } = globalThis.S88HwControls;
const near = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
const values = [0, .01, .2, .567, .99, 1];
function roundTrip(line) {
  for (const v of values) near(line.take(line.at(v)), v);
  near(line.take(line.at(-1)), 0);
  near(line.take(line.at(2)), 1);
}

for (const a of values) {
  const { rise, peak, fall, hold, level } = contourAxes(210, 30, 202, 29, a);
  near(rise.take(peak), a);
  assert(peak < fall.at(0) && fall.at(1) < hold);
  assert(level.at(1) < level.at(0));
  for (const line of [rise, fall, level]) roundTrip(line);
}
const cut = axis(20, 180);
for (const hz of [27.5, 110, 2000, 28160]) {
  const x = cut.at(normFor(hz, 27.5, 28160, 'log'));
  near(valueAt(cut.take(x), 27.5, 28160, 'log'), hz);
}

// The same axes serve the big LFO, the deck windows, the table index,
// the three time/level pairs and each of the partials.
for (const [from, to] of [[12, 88], [50, 10], [0, 360], [334, 186], [211, 157], [402, 190]]) {
  roundTrip(axis(from, to));
}
for (const rate of [-48, 0, 20, 127]) {
  const x = axis(12, 88).at(normFor(rate, -48, 127, 'lin'));
  near(valueAt(axis(12, 88).take(x), -48, 127, 'lin'), rate);
}

// Drive the plug-in bindings with their own canvas dimensions. Take a
// grip from where one setting placed it to where another placed it.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const source = readFileSync('plugins/ui/effect.js', 'utf8');
for (const [id, name] of [['bucket', 'Time'], ['worn-tape', 'Wow']]) {
  const hands = [], gestures = [], face = {};
  const context = new Proxy({}, { get: () => () => {} });
  const pic = { clientWidth: 840, clientHeight: 300, append: e => hands.push(e),
    getBoundingClientRect: () => ({ width: 630 }) };
  const canvas = { style: {}, parentElement: pic, getContext: () => context };
  const h = tag => tag === 'canvas' ? canvas : {
    style: {}, classList: { add() {}, remove() {} }, focus() {}, setPointerCapture() {},
    setAttribute() {}, addEventListener(type, fn) { this[type] = fn; },
  };
  const page = {
    about: { id, params: [{ name }] }, p: [0], z: .75,
    control() {}, choice() {}, real: () => 0, text: (_, v) => String(v),
    ask: (...args) => gestures.push(args), move: (_, v) => { page.p[0] = v; },
  };
  const window = {
    document: { hidden: true, addEventListener() {} }, addEventListener() {},
    S88L10n: { t: k => k }, S88Plain: { h }, S88Page: page, S88Face: face,
  };
  runInNewContext(source, { window, clearTimeout() {}, setTimeout() {} });
  face.mount({ append() {} });
  assert.equal(hands.length, id === 'bucket' ? 1 : 2);
  for (const e of hands) {
    const at = v => {
      page.p[0] = v;
      e.place();
      const [, x, y] = /translate\(([-.\d]+)px, ([-.\d]+)px/.exec(e.style.transform);
      return { clientX: x * .75, clientY: y * .75, pointerId: 2, preventDefault() {} };
    };
    for (const v of values) {
      const to = at(v), from = at(.4);
      e.pointerdown(from);
      e.pointermove(to);
      e.pointerup(to);
      assert(Math.abs(page.p[0] - v) < .0011, name + ' ' + v);
      assert.deepEqual(gestures.splice(0), [['grip', 0, true], ['grip', 0, false]]);
    }
  }
}
// Auto-repeat on a grip is a single gesture, ending at keyup or lost focus.
{
  const events = {}, history = [];
  let v = 0;
  const node = () => ({
    append() {}, setAttribute() {}, insertBefore() {}, querySelector() {}, querySelectorAll: () => [],
    getScreenCTM: () => null, classList: { add() {} },
    addEventListener(type, fn) { events[type] = fn; },
  });
  const window = { S88L10n: { t: k => k } };
  runInNewContext(readFileSync('ui/hw-controls.js', 'utf8'), {
    window, document: { createElementNS: node }, ResizeObserver: class { observe() {} }, clearTimeout() {}, setTimeout() {},
  });
  window.S88HwControls.setUndo({
    mark: () => history.length, gather: (/** @type {number} */ mark) => history.splice(mark, history.length - mark, v),
  });
  window.S88HwControls.plotGrip(node(), {
    id: 'lfo1', name: 'Rate', point: () => [axis(0, 1), 0], read: () => [v],
    write: x => { v = x; history.push(x); }, text: () => String(v),
  });
  const key = 'ArrowRight';
  for (const end of ['keyup', 'blur']) {
    for (const repeat of [false, true, true]) events.keydown({ key, repeat, preventDefault() {}, stopPropagation() {} });
    events[end]({ key });
  }
  assert.equal(history.length, 2);
  near(history[0], .03);
  near(history[1], .06);
}
console.log('Plot scales, contours, clock and reels passed');
