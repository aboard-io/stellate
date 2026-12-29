// Exercise the Arrange dock with the same card factory used in the other views.
import test from 'node:test';
import assert from 'node:assert/strict';
import { glass } from './gestures/glass.mjs';

for (const innerWidth of [390, 1360]) test('Arrange sound editor at ' + innerWidth + ' offers the four loops', () => {
  const calls = [], loops = Array.from({ length: 4 }, () => ({ state: 'EMPTY' }));
  const tracks = [{ mode: 3, name: 'Drums' }, { mode: 0, name: 'Keys', patch: { instrument: { id: 'piano', controls: {} } } }];
  const { win, root } = glass(['ui/kit/plain.js', 'ui/daw-loops.js', 'ui/daw-devices.js'], {
    innerWidth, S88: { song: { tracks }, looper: { loops }, whos: () => tracks.map((_, id) => ({ id })) },
    S88App: { loopOf: k => loops[k] }, S88C: { exec: (id, args) => calls.push([id, args]) },
    S88L10n: { t: id => id, number: String, table: f => f() }, S88Frames: { on() {} },
    S88DawTracks: {}, S88DawMixing: () => ({}), S88DawVoice: { singing: () => false },
    S88DawRacks: () => ({ card: () => null }), S88SynthIcons: { of: () => ({}) },
    S88Doc: {}, S88Controls: {}, S88InstrumentSpecs: { piano: {} },
  });
  const { h } = win.S88Plain;
  win.S88ModelLab = { face: () => Object.assign(h('article'), { sync() {} }) };
  const U = { t: 0 };
  const dock = win.S88DawDevices({
    U, TR: { midiInto: () => -1 }, Z: {}, nice: String, tint() {}, color: () => 'red',
    paint() {}, playing: () => true, soundCards: () => [{ id: 'pads' }, { id: 'pad0' }],
    D: { lay(body, list) {
      for (const q of list) body.append(h('div', { 'data-card': q.id }, q.sections?.[0].body()));
    } },
  });
  dock.draw(root);
  assert.equal(root.querySelectorAll('[data-card=loops] .py-ring').length, 4);
  assert.equal(root.querySelector('[data-card=keys]'), null);
  root.querySelector('[data-k=loop0]').click();
  assert.ok(calls.some(([cmd, a]) => cmd === 'loss.send' && a.t === 0 && a.value === 100));
  assert.equal(calls.at(-1)[0], 'loop.rec');
  U.t = 1;
  dock.draw(root);
  const panel = root.querySelector('article');
  assert.ok(panel);
  dock.draw(root);
  assert.equal(root.querySelector('article'), panel);
  assert.equal(root.querySelectorAll('[data-card=loops] .py-ring').length, 4);
});
