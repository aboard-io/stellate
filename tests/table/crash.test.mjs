import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { db, rms, start, table, SR, T } from './harness.mjs';

const room = { w: 900, d: 760, h: 380, walls: 'WOOD', mix: 35 };

// Both channels, including the key lifts and the room return. Recorded
// with the original engine before changing the contact model.
const hashes = {
  piano: '8108bff9bdd3e0140c292f9b2dabc1a5ecd4d06183de71c3512e5f06323b8d02',
  snare: 'ebfa2a0109dee88a956451db67440853db2853baddc310f563b4a52ee62a927a',
  saxophone: '13d8b518fe5dc8075fb347982c0f09f3752db42346076ea4fa355ae9850a4bcd',
  trombone: '6382d99a988b034f8404fd107b55752d50e647850a764d1b78fe966c0d23e3ce',
  guitar: '6963ca5bb6959d33d34df7962bd557152e5fda4cdf98eccbea8f315ad779a70a',
  cello: 'e5362e0b43d07da2cdfbff87fc1cbbb730ff5684581443719cd4466d2ac4c29e',
  kick: '1bafc13d0649c9629fbc4b1ebbac47acec644c31915b2d340e1ad72cab71084a',
  marimba: '184ba4e59f924a71c11eb9d4725501117ef6380dfb047cd75804a48ce64ce72e',
  harp: '5c1495c549706cb309c155ee8fc286380b8dd3e195fe2682b6c32ce741128779',
  vibraphone: '455cf7e220979c5897fd75c2cd1c7022a93644f710b31777274fdebca08e1eb5',
  clarinet: '9b07e1c338e961692705782308538f6b0aa1ecc0da7d8fcd1bf86b9e705795d4',
  clavinet: '36859cca5dbe67e9944daba9511979cdc61a51bce1a98966032158a7eaf5aeb4',
};

test('twelve rooms without throws are sample-identical', async () => {
  for (const [kind, hash] of Object.entries(hashes)) {
    const e = await start(table([[kind], ['out', 180]], [[0, 0, 1, 0]], { chosen: 0, room }),
      { notes: [[0, 48, 1, 80], [4, 60, 2, 120]] });
    const { L, R } = e.render(1.5);
    assert.equal(createHash('sha256').update(L).update(R).digest('hex'), hash, kind);
  }
});

test('more energy in the same soundboard makes a louder landing', async () => {
  let last = -Infinity;
  for (const speed of [100, 240, 500, 900]) {
    const e = await start(table([['guitar', 240, 0]], [], { room, flings: [[1, 100, 0, 0, 10, 0, 0, -speed]] }));
    const impact = .125 + (Math.sqrt(speed * speed + 19620) - speed) / 981;
    const at = Math.floor(impact * SR);
    const level = db(rms(e.render(.6), at, at + .3 * SR));
    assert(level > last + 1, speed + ' cm/s gave ' + level + ' dB after ' + last);
    last = level;
  }
});

test('loose resonators roll audibly and go silent when they stop', async () => {
  const s = table([['cello'], ['marimba', 330, 0, { CORDS: 100 }]], [],
    { bars: 16, chosen: 1, flings: [[1, 101, 0, 158, 56, 0, -900, 80]] });
  const e = await start(s, { bars: 16 });
  const pipes = () => e.status().tabletop.bodies.filter(b => b[1] === 1 && (b[2] === 2 || b[2] === 3));
  e.render(3);
  const before = pipes();
  assert.equal(before.length, 37);
  const roll = e.render(2);
  assert(db(rms(roll, SR)) > -50);
  // Turning and translating at the same time, after the first bounces.
  assert(pipes().some(b => {
    const a = before.find(q => q[0] === b[0]);
    return a && Math.hypot(...b.slice(10, 12)) > 10 && Math.abs(b[9] - a[9]) > .05;
  }));
  e.render(17);
  const still = pipes();
  assert(still.length > 30);
  assert.equal(rms(e.render(1)), 0);
  assert.deepEqual(pipes(), still);
});

// Optional integration check on the local 48 kHz float render. Use
// S88_CRASH_WAV=build/out/loud.wav after rendering cello-everything.
if (process.env.S88_CRASH_WAV) test('the eight landings grow in order over the playing', () => {
  const wav = readFileSync(process.env.S88_CRASH_WAV);
  assert.equal(wav.readUInt32LE(24), SR);
  assert.equal(wav.readUInt16LE(20), 3);
  assert.equal(wav.readUInt16LE(22), 2);
  const opening = wav.subarray(44, 44 + 121 * SR * 8);
  assert.equal(createHash('sha256').update(opening).digest('hex'),
    '44ce80bc46ed15abd5ebc8260a4d70079bd85254a1182e7581f72668bae5dc07');
  const targets = [-21.47, -17.78, -17.23, -16.46, -15.18, -13.68, -13, -11.53];
  let last = 0;
  // First solved contact above 0.1 J, including the glance before
  // the main hit in the case of the marimba.
  for (const t of [121.99515, 125.70389, 129.44802, 133.08903, 136.22066, 139.34252, 142.93363, 150.27964]) {
    const start = 44 + Math.round(t * SR) * 8;
    let sum = 0;
    for (let byte = start; byte < start + .3 * SR * 8; byte += 4) {
      const value = wav.readFloatLE(byte);
      assert(Math.abs(value) < 1);
      sum += value * value;
    }
    const delta = db(Math.sqrt(sum / (.6 * SR))) - targets.shift();
    assert(Math.abs(delta) <= 2, 'landing at ' + t + ' s changed by ' + delta + ' dB');
    assert(sum > last, 'landing at ' + t + ' s');
    last = sum;
  }
});

// Repeated sharp edges over the local bed after the bodies have
// settled. First differences suppress the residual slow string motion.
if (process.env.S88_CRASH_WAV) test('a shower of small hits survives ten seconds past the grand', () => {
  const wav = readFileSync(process.env.S88_CRASH_WAV);
  const power = [];
  for (let i = 160 * SR; i < 163 * SR; i += SR / 200) {
    let energy = 0;
    for (let j = i; j < i + SR / 200; ++j)
      for (let at = 44 + 8 * j; at < 52 + 8 * j; at += 4)
        energy += (wav.readFloatLE(at) - wav.readFloatLE(at - 8)) ** 2;
    power.push(energy / (SR / 100));
  }
  let hits = 0;
  for (let i = 60; i < power.length; ++i) {
    const bed = power.slice(i - 6, i - 1).reduce((a, b) => a + b) / 5;
    if (power[i] > 8 * bed && power[i] > 1e-6) { ++hits; i += 5; }
  }
  assert(hits > 8, hits + ' distinct attacks');
});

test('opening a room with bricks already at rest preserves the mechanical pickup', async () => {
  const robot = JSON.parse(readFileSync(new URL('../../ui/table/things/robot/start-bricks.json', import.meta.url), 'utf8'));
  const e = await start(T.state(robot), { bpm: 108, bars: 10, notes: [[0, 48, 1, 80], [4, 60, 2, 120]] });
  const { L, R } = e.render(4);
  assert.equal(createHash('sha256').update(L).update(R).digest('hex'),
    '2864b969dfa4a112de21483feab5b29f9161fd63989a259645e8de44a5259510');
});
