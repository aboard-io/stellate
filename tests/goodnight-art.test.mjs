import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../ui/goodnight-ink.js');
await import('../ui/goodnight-poses.js');
await import('../ui/goodnight-figures.js');
await import('../ui/goodnight-place.js');
await import('../ui/goodnight-art.js');

const { trick } = S88GoodnightPoses;
test('the release, the rub and the catch fall on the sound', () => {
  const wind = part => trick('nell', 'WINDING', part * 16, 16).p;
  assert.ok(wind(0.25) < wind(0.65) && wind(0.65) < wind(0.85));
  assert.equal(wind(0.85), 1);
  assert.ok(wind(0.9) < 0.1);
  const rub = part => trick('bert', 'POLISH', part * 14, 14);
  assert.equal(rub(0.4).lift, 0);
  assert.equal(rub(0.65).lift, 1);
  assert.notEqual(rub(0.6).hly, rub(0.65).hly);
  const catchAt = part => trick('nell', 'MOTH', part * 18, 18).p;
  assert.equal(catchAt(0.449), 0);
  assert.equal(catchAt(0.45), 1);
  assert.equal(catchAt(0.9), 0);
});

// Let the real drawing code lay out the room without a browser.
const noop = () => {};
const context = new Proxy({}, { get: (target, key) => target[key] ?? noop });
const canvas = () => ({ style: {}, getContext: () => context });
globalThis.document = { createElement: canvas };
const picture = () => {
  const art = S88GoodnightArt.make(canvas());
  art.size(378, 458);
  const points = Array.from({ length: 256 }, (_, i) => ({ x: 128 - Math.abs(128 - i) }));
  const pegs = ['RECORD', 'PLAY', 'PLAY', 'LOSS'].map((kind, i) =>
    ({ kind, on: true, cm: [40, 120, 200, 60][i] }));
  const scene = {
    night: { stay: true, nell: {}, bert: { in: true }, heard: 0, sent: 0.8 },
    now: 100, tape: { length: 640, points, at: 0.3 }, pegs,
    nell: { x: -155, y: 0 }, bert: { x: 155, y: 0 },
    pram: { x: -125, y: 40, turn: 0 }, stick: { x: 125, y: 40 },
  };
  return { art, scene };
};

test('phone targets take a finger and the tape lifts at the grip', () => {
  const { art, scene } = picture();
  assert.ok(art.draw(scene, 1).gone);
  for (const id of ['nell', 'bert', 'pram', 'bell', 'stick', 'tape', 'knocker',
    'peg0', 'peg1', 'peg2', 'peg3']) {
    const { x, y, r } = art.where(id);
    assert.ok(r >= 22);
    assert.equal(art.at(x, y), id, id + ' under its centre');
  }
  const grip = art.where('tape');
  art.draw({ ...scene, tape: { ...scene.tape, pull: 30, grip } }, 2);
  assert.ok(art.where('tape').y < grip.y);
});

test('one lap across the washing line and manual acting under Stay', () => {
  const { art, scene } = picture();
  const xs = [0.49, 0.5, 0.51, 0.99, 0].map((at, i) => {
    scene.pegs[2].cm = at * scene.tape.length;
    art.draw(scene, i + 1);
    return art.where('peg2').x;
  });
  assert.ok(xs[4] < xs[0] && xs[0] < xs[1] && xs[1] < xs[2] && xs[2] < xs[3]);
  scene.night.bert = { do: 'POLISH', since: 91, for: 14 };
  const who = art.draw(scene, 6);
  assert.equal(who.bert.p.lift, 1);
  assert.equal(who.pegOf.bert.kind, 'PLAY');
  assert.equal(who.stage, 'job');
  scene.night.bert = { do: 'AFTERYOU', since: 93, for: 24 };
  const before = art.draw(scene, 7);
  const x = art.where('peg2').x;
  scene.pegs[2].cm += 640 / 64;
  art.draw(scene, 8);
  assert.equal(before.pegOf.bert.cm < before.pegOf.nell.cm, true);
  assert.ok(Math.abs(art.where('peg2').x - x - art.pegSpan / 64) < 0.01);
});
