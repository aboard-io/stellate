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

// Drive the shared plot grips at plug-in zoom through the shell's native bridge.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
for (const [name, directions] of Object.entries({ Time: ['right'], Wow: ['up', 'down'] })) {
  /** @type {unknown[][]} */
  const gestures = [];
  class Target {
    /** @type {Map<string, (event: object) => void>} */
    events = new Map();
    addEventListener(/** @type {string} */ key, /** @type {(event: object) => void} */ handler) {
      this.events.set(key, handler);
    }
    fire(/** @type {string} */ key, /** @type {object} */ event) {
      const handler = this.events.get(key);
      assert(handler, key);
      handler(event);
    }
  }
  class Grip extends Target {
    transform = '';
    classList = { add() {}, remove() {} };
    append() {}
    focus() {}
    setPointerCapture() {}
    setAttribute(/** @type {string} */ k, /** @type {string} */ v) {
      if (k === 'transform') this.transform = v;
    }
  }
  const listeners = new Target();
  const document = {
    body: { style: {} }, documentElement: { style: { setProperty() {} } }, addEventListener() {},
    createElementNS: () => new Grip(),
  };
  const window = {
    document, requestAnimationFrame() {}, matchMedia: () => ({ addEventListener() {} }),
    addEventListener: listeners.addEventListener.bind(listeners),
    S88L10n: { t: (/** @type {string} */ k) => k }, S88Plain: { ICONS: {}, h: () => ({}) },
    S88Plugin: { params: [{ name }], size: [840, 300] },
    webkit: { messageHandlers: { s88: { postMessage(/** @type {unknown[]} */ message) { gestures.push([...message]); } } } },
  };
  const context = { window, document, performance, innerWidth: 630, innerHeight: 225,
    ResizeObserver: class { observe() {} }, clearTimeout() {}, setTimeout(/** @type {() => void} */ f, /** @type {number} */ ms) { if (!ms) f(); } };
  for (const file of ['plugins/ui/shell.js', 'ui/hw-controls.js']) runInNewContext(readFileSync(file, 'utf8'), context);
  const page = window.S88Page;
  assert.equal(page.z, .75);
  for (const direction of directions) {
    /** @type {Grip[]} */
    const grips = [];
    const svg = {
      append() {}, insertBefore(/** @type {Grip} */ g) { grips.push(g); }, querySelector() {}, querySelectorAll: () => [],
      viewBox: { baseVal: { x: 0, width: 840 } }, getScreenCTM: () => ({ a: page.z, d: page.z }),
    };
    const point = direction === 'right' ? [axis(12, 828), 150]
      : [420, direction === 'up' ? axis(288, 12) : axis(12, 288)];
    const place = window.S88HwControls.plotGrip(svg, {
      id: direction, name, point: () => point, read: () => page.p,
      write: (/** @type {number} */ v) => page.move(0, v), text: () => String(page.p[0]),
    });
    assert.equal(grips.length, 1);
    const [grip] = grips;
    assert(grip);
    const at = (/** @type {number} */ v) => {
      page.p[0] = v;
      place();
      const match = /translate\(([-.\d]+) ([-.\d]+)/.exec(grip.transform);
      assert(match);
      return { clientX: Number(match[1]) * page.z, clientY: Number(match[2]) * page.z, pointerId: 2, preventDefault() {}, stopPropagation() {} };
    };
    for (const v of values) {
      const to = at(v), from = at(.4);
      listeners.fire('pointerdown', from);
      grip.fire('pointerdown', from);
      listeners.fire('pointermove', to);
      grip.fire('pointermove', to);
      grip.fire('pointerup', to);
      listeners.fire('pointerup', to);
      assert(Math.abs(page.p[0] - v) < .0011, name + ' ' + v);
      assert.deepEqual(gestures.splice(0), [['grip', 0, 1], ['turn', 0, page.p[0], page.changes], ['grip', 0, 0]]);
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
  const window = { S88L10n: { t: (/** @type {string} */ k) => k } };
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
