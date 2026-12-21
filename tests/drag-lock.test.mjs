import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createDragLock, DRAG_LOCK_SELECTOR } = require('../ui/drag-lock.js');

function makeClassList() {
  const set = new Set();
  return {
    add: c => set.add(c),
    remove: c => set.delete(c),
    contains: c => set.has(c),
  };
}

function makeTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn, opts) {
      const capture = typeof opts === 'boolean' ? opts : !!(opts && opts.capture);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, capture, opts });
    },
    removeEventListener(type, fn, opts) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.findIndex(x => x.fn === fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    emit(type, ev) {
      const list = (listeners.get(type) || []).slice();
      for (const item of list) item.fn(ev);
    },
    count(type) {
      return (listeners.get(type) || []).length;
    },
  };
}

function makeEnv(scrollContainers = []) {
  const win = makeTarget();
  const doc = makeTarget();
  doc.documentElement = { classList: makeClassList() };
  doc.body = { classList: makeClassList() };
  doc.visibilityState = 'visible';
  doc.querySelectorAll = () => scrollContainers;
  return { win, doc };
}

test('acquire locks document/body, prevents touchmove, pins scroll, and releases cleanly', () => {
  const scroller = { scrollLeft: 60, scrollTop: 40, scrollWidth: 800, clientWidth: 390, scrollHeight: 800, clientHeight: 400 };
  const { win, doc } = makeEnv([scroller]);
  const lock = createDragLock(win, doc);

  const release1 = lock.acquire({ pointerType: 'touch' });
  assert.equal(lock.isLocked(), true);
  assert.equal(lock.count(), 1);
  assert.equal(doc.documentElement.classList.contains('s88-drag-lock'), true);
  assert.equal(doc.body.classList.contains('s88-touch-drag'), true);

  let prevented = false;
  win.emit('touchmove', { cancelable: true, preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true, 'touchmove must be prevented while locked');

  // Simulate scroll drift and verify pinning restores exact coordinates
  scroller.scrollLeft = 112;
  scroller.scrollTop = 95;
  win.emit('scroll', { target: scroller });
  assert.equal(scroller.scrollLeft, 60);
  assert.equal(scroller.scrollTop, 40);

  // Nested lock refcount + idempotent release
  const release2 = lock.acquire({ pointerType: 'mouse' });
  assert.equal(lock.count(), 2);
  release1();
  release1(); // idempotent
  assert.equal(lock.count(), 1);
  assert.equal(lock.isLocked(), true);
  assert.equal(doc.body.classList.contains('s88-touch-drag'), false);

  release2();
  assert.equal(lock.count(), 0);
  assert.equal(lock.isLocked(), false);
  assert.equal(doc.documentElement.classList.contains('s88-drag-lock'), false);
  assert.equal(win.count('touchmove'), 0);
  assert.equal(win.count('scroll'), 0);
});

test('blur safety releases stuck locks immediately', () => {
  const { win, doc } = makeEnv([]);
  const lock = createDragLock(win, doc);
  const rel = lock.acquire({ pointerType: 'touch' });
  assert.equal(lock.isLocked(), true);
  win.emit('blur', {});
  assert.equal(lock.isLocked(), false);
  assert.equal(doc.documentElement.classList.contains('s88-drag-lock'), false);
  rel(); // safe after releaseAll
  assert.equal(lock.count(), 0);
});

test('installAutoLock locks on draggable pointerdown without preventing default and unlocks on pointerup', () => {
  const { win, doc } = makeEnv([]);
  const lock = createDragLock(win, doc);
  lock.installAutoLock();

  const sliderEl = { parentElement: null };
  const evDown = {
    button: 0,
    pointerId: 7,
    pointerType: 'touch',
    preventDefaultCalled: false,
    preventDefault() { this.preventDefaultCalled = true; },
    target: {
      closest(sel) {
        if (sel === DRAG_LOCK_SELECTOR) return sliderEl;
        return null;
      },
    },
  };
  doc.emit('pointerdown', evDown);
  assert.equal(evDown.preventDefaultCalled, false, 'pointerdown must not preventDefault so taps work');
  assert.equal(lock.isLocked(), true);

  // Mismatched pointerId must not unlock
  win.emit('pointerup', { pointerId: 99 });
  assert.equal(lock.isLocked(), true);

  // Matching pointerId unlocks cleanly
  win.emit('pointerup', { pointerId: 7 });
  assert.equal(lock.isLocked(), false);

  // Text input must be ignored
  doc.emit('pointerdown', {
    button: 0,
    pointerId: 8,
    pointerType: 'touch',
    target: {
      closest(sel) {
        if (sel.includes('input')) return {};
        return sliderEl;
      },
    },
  });
  assert.equal(lock.isLocked(), false);
});
