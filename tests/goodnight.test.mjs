import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../ui/os/core/tape-path.js');
await import('../ui/os/core/tape-ground.js');
await import('../ui/goodnight.js');
const { scene, pathReader, edit, colour, describe } = window.S88Goodnight;
const table = {
  cm: 640, speed: 76, bars: 4, night: { on: 1, stay: 0 },
  things: [-120, 120].map(x => ({ kind: 'POST', x, y: 10, r: 7 })),
  heads: ['PLAY', 'PLAY', 'OFF', 'OFF'].map((kind, i) => ({ at: i / 4, kind })),
  air: { speakers: [{ x: -80, y: 20, turn: 5 }], mics: [{ x: 80, y: 30 }] },
};
const night = { on: 1, clock: 1, dress: 0, heard: 0.3, sent: 0.4,
  laps: 1, nell: { do: '' }, bert: { do: 'NEARER', since: 12, for: 4, amount: 0.25 } };
const A = { tapeNow: () => ({ night, speed: 72, heads: [0.5, 1.2], speakers: [0.4],
  walk: [4, 73, 30, 60, 2, 6, -115, 10, 10, 1] }) };
const path = pathReader();
const picture = hand => scene(table, A.tapeNow(), 20, path(table), colour(''), hand, 'bell');

test('where the engine says they are, even in the middle of a step', () => {
  const s = picture();
  assert.equal(s.night, night);
  assert.equal(s.stick.x, 73);
  assert.equal(s.stick.moving, true);
  assert.equal(s.nell.x, -115);
  assert.equal(s.nell.moving, false);
  assert.equal(s.bert.x, 120);
  assert.equal(s.out, 0.4);
  assert.equal(s.bar, 1);
  assert.equal(s.beat, 1);
  assert.equal(s.pegs[1].cm, 160);
  assert.equal(s.pegs[1].level, 1);
  assert.equal(s.pegs[2].on, false);
  assert.equal(s.tape.speed, 72);
  assert.equal(s.tape.points.length, 256);
  assert.ok(s.tape.points.every(p => Number.isFinite(p.x + p.z)));
  assert.equal(picture().tape.points, s.tape.points);
  assert.equal(scene(table, {}, 0, [], {}, null, '').night.clock, 0);
});

test('the map gives two sides of oxide and one peak per place', () => {
  const bytes = String.fromCharCode(255, 255, 0, 0, 51, 255, 0, 0, 0, 255);
  assert.deepEqual(colour(bytes), { level: [0.2, 1], wear: [0, 0.5] });
  assert.equal(colour(bytes.repeat(150)).level.length, 256);
});

test('a drag previews one edit and leaves the song and meters alone', () => {
  const s = picture(), before = JSON.stringify([table, s]);
  for (const [id, cmd, k] of [['nell', 'tapeTable.move', 0], ['bert', 'tapeTable.move', 1],
    ['pram', 'tapeAir.speakerMove', 0], ['stick', 'tapeAir.micMove', 0]]) {
    const move = edit(id, s, table, 5);
    assert.deepEqual(move, { cmd, args: { k, x: s[id].x + 5, y: s[id].y } });
    const held = picture({ id, edit: move });
    assert.equal(held.held, id);
    assert.equal(held[id].x, s[id].x + 5);
  }
  assert.deepEqual(edit('bell', s, table, -10),
    { cmd: 'tapeAir.speakerTurn', args: { k: 0, value: 355 } });
  assert.deepEqual(edit('tape', s, table, -31),
    { cmd: 'tapeTable.pull', args: { cm: -31 } });
  const move = edit('peg1', s, table, -5.2);
  assert.deepEqual(move, { cmd: 'tapeTable.headAt', args: { k: 1, value: 15 / 16 } });
  assert.equal(picture({ id: 'peg1', edit: move }).pegs[1].cm, 600);
  assert.equal(JSON.stringify([table, s]), before);
});

test('one announcement per action, never a stream of meter readings', () => {
  assert.match(describe(night), /Bert brings/);
  assert.equal(describe({ ...night, heard: 0.7 }, night), '');
  const act = { do: 'AFTERYOU', since: 16 };
  assert.equal(describe({ ...night, bert: act, nell: act }, night), 'Bert moves his peg one sixteenth later.');
  assert.match(describe({ ...night, asleep: 1 }, night), /Nell sleeps/);
});

test('mount, tap, cancel and drag against the labelled picture', async () => {
  await import('../ui/kit/plain.js');
  await import('../ui/kit/sketch-paper.js');
  await import('../ui/goodnight-lines.js');
  await import('../tests/goodnight-standin.js');
  const nodes = {}, calls = [];
  let frame;
  const noop = () => {};
  // Just the DOM surface used by Plain.h and a frame. No audio or browser.
  function element(tag) {
    const children = [], attrs = {};
    return {
      children, isConnected: true, style: { setProperty: noop },
      clientWidth: 378, clientHeight: 520,
      get childElementCount() { return children.length; },
      append(...els) { children.push(...els); },
      replaceChildren(...els) { children.splice(0, children.length, ...els); },
      setAttribute(k, v) {
        if (k === 'data-k' || k === 'class') nodes[v] = this;
        attrs[k] = String(v);
      },
      getAttribute: k => attrs[k],
      addEventListener(k, fn) { this['on' + k] = fn; },
      focus() { this.onfocus?.(); },
      matches: () => false,
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      setPointerCapture: noop,
      getContext: () => ({
        setTransform: noop, clearRect: noop, beginPath: noop, arc: noop,
        stroke: noop, fill: noop, fillText: noop,
      }),
      tag,
    };
  }
  const song = {};
  Object.assign(window, {
    document: { createElement(tag) { return nodes[tag] = element(tag); } },
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame: noop, devicePixelRatio: 2,
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
    S88: { song, heardSteps: () => 0 },
    S88App: A,
    S88C: { get: () => true, exec(cmd, args) {
      calls.push({ cmd, args });
      if (cmd === 'night.use') song.tapeTable = table;
      return true;
    } },
  });
  const room = window.S88Goodnight;
  room.mount(element('main'));
  frame(0);
  assert.equal(calls[0].cmd, 'night.use');
  const { canvas } = nodes;
  const event = (id, dx = 0) => {
    const p = room.page().art.where(id);
    return { pointerId: 1, preventDefault: noop, clientX: p.x + dx, clientY: p.y };
  };
  const lift = () => canvas.onpointerup({ pointerId: 1, type: 'pointerup' });
  canvas.onpointerdown(event('knocker'));
  lift();
  assert.equal(calls[1].cmd, 'night.knock');
  frame(100);
  frame(1200);
  const sky = nodes['gn-sky'], first = sky.children[0];
  assert.equal(sky.childElementCount, 1);
  frame(5600);
  assert.equal(sky.childElementCount, 2);
  assert.equal(sky.children[0], first, 'Nell is only read once');
  canvas.onpointerdown(event('stick'));
  canvas.onpointermove(event('stick', 40));
  canvas.onpointercancel({ pointerId: 1, type: 'pointercancel' });
  assert.equal(calls.length, 2);
  canvas.onpointerdown(event('pram'));
  for (let dx = 1; dx <= 30; dx++) canvas.onpointermove(event('pram', dx));
  frame(6000);
  assert.equal(calls.length, 2);
  assert.equal(room.page().scene.held, 'pram');
  lift();
  assert.equal(calls.length, 3);
  assert.equal(calls[2].cmd, 'tapeAir.speakerMove');
  assert.equal(nodes.pram.getAttribute('role'), 'slider');
  nodes.bell.onkeydown({ key: 'ArrowRight', preventDefault: noop, stopPropagation: noop });
  assert.deepEqual(calls[3], { cmd: 'tapeAir.speakerTurn', args: { k: 0, value: 6 } });
  room.stop();
  assert.equal(room.page(), null);
});
