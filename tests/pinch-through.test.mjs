// A pinch inside a framed studio belongs to its editor until it gives the rest to the surrounding map.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../ui/kit/pinch.js', import.meta.url), 'utf8');
class Wheel extends Event {
  /** @param {string} type @param {WheelEventInit} options */
  constructor(type, options) {
    super(type, options);
    this.deltaY = options.deltaY;
    this.ctrlKey = options.ctrlKey;
    this.clientX = options.clientX;
    this.clientY = options.clientY;
  }
}

function studio() {
  const page = Object.assign(new EventTarget(), {S88Pinch: {over: false}});
  const frame = Object.assign(new EventTarget(), {contentWindow: page, clientWidth: 200,
    getBoundingClientRect: () => ({left: 15, top: 20, width: 400})});
  /** @type {Wheel[]} */ const turns = [];
  frame.addEventListener('wheel', e => { if (e instanceof Wheel) turns.push(e); });
  vm.runInNewContext(source + '\nwindow.S88Pinch.through(frame);', {window: {}, WheelEvent: Wheel, frame});
  frame.dispatchEvent(new Event('load'));
  /** @param {string} type @param {object} data @param {boolean} [consumed] */
  function send(type, data, consumed) {
    const e = Object.assign(new Event(type, {cancelable: true}), data);
    if (consumed) e.preventDefault();
    page.dispatchEvent(e);
    return e;
  }
  return {turns, inner: page.S88Pinch, send};
}

test('consumed touches update the baseline without zooming the outer map', () => {
  const {turns, inner, send} = studio();
  const gap = (/** @type {number} */ width) => ({touches: [{clientX: 12, clientY: 18}, {clientX: 12 + width, clientY: 18}]});
  send('touchstart', gap(300));
  send('touchmove', gap(150), true);
  assert.equal(turns.length, 0);
  inner.over = true;
  send('touchmove', gap(120), true);
  assert.equal(turns.length, 1);
  assert.equal(turns[0]?.deltaY, -Math.log(120 / 150) * 100);
  assert.deepEqual([turns[0]?.clientX, turns[0]?.clientY], [39, 56]);
  inner.over = false;
  assert(send('touchmove', gap(96)).defaultPrevented);
  assert.equal(turns.length, 2);
  assert.equal(turns[1]?.deltaY, -Math.log(96 / 120) * 100);
});

test('the same handoff applies to modified wheel events and leaves ordinary scroll alone', () => {
  const {turns, inner, send} = studio();
  const wheel = {deltaY: 9, clientX: 0, clientY: 0};
  send('wheel', wheel);
  send('wheel', {...wheel, ctrlKey: true}, true);
  assert.equal(turns.length, 0);
  inner.over = true;
  send('wheel', {...wheel, metaKey: true}, true);
  assert.equal(turns.length, 1);
  assert.equal(turns[0]?.deltaY, 9);
  assert.equal(turns[0]?.ctrlKey, true);
});
