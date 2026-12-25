import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../ui/os/core/tape-path.js');
await import('../ui/os/core/tape-ground.js');
await import('../ui/music-labels.js');
await import('../ui/goodnight.js');
const { scene, pathReader, edit, colour, describe, delay } = window.S88Goodnight;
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
  const nodes = {}, calls = [], merges = [];
  let frame;
  const noop = () => {};
  // Just the DOM surface used by Plain.h and a frame. No audio or browser.
  function element(tag) {
    const children = [], attrs = {};
    return {
      children, dataset: {}, offsetHeight: 32, isConnected: true, style: { setProperty: noop },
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
    S88C: { get: () => true, exec(cmd, args, options) {
      merges.push(options?.merge);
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
  const controls = nodes.rbar.children[1].children;
  const [echo, feedback] = controls;
  assert.equal(echo.getAttribute('aria-label'), 'Echo');
  assert.equal(feedback.getAttribute('aria-label'), 'Feedback');
  assert.equal(nodes.knock.getAttribute('aria-label'), 'Knock on Bert’s door');
  assert.match(nodes.peg1.getAttribute('aria-description'), /Shift/);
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
  assert.equal(calls.at(-1).cmd, 'tapeAir.micMove');
  canvas.onpointercancel({ pointerId: 1, type: 'pointercancel' });
  const before = calls.length;
  canvas.onpointerdown(event('pram'));
  for (let dx = 1; dx <= 30; dx++) canvas.onpointermove(event('pram', dx));
  frame(6000);
  const live = calls.length;
  assert.ok(live > before + 1);
  assert.ok(merges[before] && merges[before] !== merges[before - 1]);
  assert.equal(new Set(merges.slice(before)).size, 1);
  assert.equal(room.page().scene.held, 'pram');
  lift();
  assert.equal(calls.length, live);
  assert.equal(calls.at(-1).cmd, 'tapeAir.speakerMove');
  assert.equal(nodes.pram.getAttribute('role'), 'slider');
  nodes.bell.onkeydown({ key: 'ArrowRight', preventDefault: noop, stopPropagation: noop });
  assert.deepEqual(calls.at(-1), { cmd: 'tapeAir.speakerTurn', args: { k: 0, value: 6 } });

  for (const [id, cmd] of [['bell', 'tapeAir.speakerTurn'], ['peg1', 'tapeTable.headAt']]) {
    canvas.onpointerdown(event(id));
    canvas.onpointermove(event(id, 25));
    assert.equal(calls.at(-1).cmd, cmd);
    lift();
  }
  canvas.onpointerdown(event('tape'));
  canvas.onpointermove(event('tape', 30));
  canvas.onpointermove(event('tape', 20));
  frame(6100);
  const tape = room.page().scene.tape;
  const [one, two] = calls.slice(-2);
  assert.equal(one.cmd, 'tapeTable.pull');
  assert.ok(one.args.hold && two.args.hold && two.args.cm < 0);
  assert.ok(Math.abs(one.args.cm + two.args.cm - tape.pull) < 0.001);
  assert.ok(Math.abs(tape.at - tape.pull / table.cm) < 0.001);
  canvas.onpointercancel({ pointerId: 1, type: 'pointercancel' });
  assert.deepEqual(calls.at(-1), { cmd: 'tapeTable.pull', args: { cm: 0 } });
  nodes.knock.onclick();
  assert.equal(calls.at(-1).cmd, 'night.knock');
  nodes.dub.onclick();
  assert.equal(calls.at(-1).cmd, 'tapeTable.dub');
  for (const slider of [echo, feedback])
    slider.onkeydown({ key: 'ArrowRight', preventDefault: noop, stopPropagation: noop });
  assert.deepEqual(calls.slice(-2), [
    { cmd: 'tapeAir.echo', args: { value: 51 } },
    { cmd: 'tapeTable.feed', args: { value: 1 } },
  ]);
  room.stop();
  assert.equal(room.page(), null);
});

test('live head positions, a delay across the splice, and independent feet', () => {
  const t = { ...table, walk: { rabbits: [{ x: -175, y: 55 }, { x: 175, y: 55 }] },
    heads: ['RECORD', 'PLAY', 'PLAY', 'LOSS'].map((kind, i) =>
      ({ kind, at: [1, 3, 5, 1.5][i] / 16 })) };
  const now = { pos: 0.8, night: { ...night, now: 12.5 }, headAt: [15 / 16, 0, 5.25 / 16, 1.5 / 16],
    walk: [54, -187, 55, 0, 2, 55, 157, 55, 180, 1] };
  const s = scene(t, now, 0, [], {}, null, '');
  assert.equal(s.now, 12.5);
  assert.equal(s.tape.at, 0.8);
  assert.equal(s.nell.x, -120);
  assert.equal(s.nell.dx, -12);
  assert.equal(s.nell.moving, true);
  assert.equal(s.bert.dx, -18);
  assert.equal(s.pegs[2].cm, 210);
  assert.equal(delay(s, 1, 16, 8), '1 beat · 0.5 seconds after record');
  assert.equal(delay(s, 2, 16, 8), '6.25 beats · 3.125 seconds after record');
  assert.equal(delay(s, 2, 16, 8, true), '9.75 beats · 4.875 seconds after record');
  const at = (id, by, fine) => edit(id, s, t, by, fine).args.value * 16;
  assert.equal(at('peg3', 0), 1.5);
  assert.equal(at('peg3', 0.4), 2);
  assert.equal(at('peg3', 0.26, true), 1.75);
  assert.equal(at('peg2', 3.5), 8.5);
  assert.equal(at('peg2', 11.5), 0.5);
});
