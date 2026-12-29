import assert from 'node:assert/strict';
import test from 'node:test';
import { worklet } from './worklet-scope.mjs';

test('MIDI packets are exact snapshots, even when the heap moves', async () => {
  let count = 0, block = 0;
  const engine = {
    _s88_init() {}, _s88_process() { ++block; },
    _s88_out_left: () => 0, _s88_out_right: () => 512,
    _s88_midi_out: () => count, _s88_midi_out_data: () => 4,
  };
  const w = await worklet({ engine });
  const sent = w.p.port.postMessage;
  let packet;
  w.p.port.postMessage = m => {
    if (m.type === 'midiout') {
      packet ??= m;
      assert.equal(m, packet);
    }
    sent(m);
  };
  for (count of [1, 3, 4, 1024, 1, 0]) {
    engine.HEAP32 = new Int32Array(3073).fill(block + 1);
    engine.HEAPF32 = new Float32Array(256).fill(block + 1);
    engine.HEAP32.slice = engine.HEAPF32.subarray = () => assert.fail('allocated a view or copy');
    w.turn(1);
    assert.equal(w.out[0][1][127], block);
  }
  const packets = w.said.filter(m => m.type === 'midiout');
  assert.deepEqual(packets.map(m => m.ev.length), [3, 9, 12, 3072, 3]);
  packets.forEach(({ frame, ev }, i) => {
    assert.equal(frame, 128 * i);
    assert(ev instanceof Int32Array && ev.every(word => word === i + 1));
  });
});

test('clock order across messages, exact block boundary, and deferred status without shared memory', async () => {
  let statuses = 0;
  const engine = {
    _s88_init() {}, _s88_process() {}, _s88_host_clock() {},
    _s88_out_left: () => 0, _s88_out_right: () => 512,
    HEAPF32: new Float32Array(256), HEAPU8: new Uint8Array([123, 125, 0]),
    _s88_status() { ++statuses; return 0; },
  };
  const w = await worklet({ engine });
  const ticks = [], clock = w.p.clock;
  w.tell({ type: 'clock', on: true, msgs: [[248, 0, 0, 128], [250, 0, 0, 7]] });
  clock.message = st => ticks.push(st);
  w.tell({ type: 'clock', msgs: [[251, 0, 0, 7], [252, 0, 0, 1]] });
  w.p.clockQ.sort = w.p.clockQ.shift = () => assert.fail('queue work in process');
  w.turn(1);
  assert.deepEqual(ticks, [252, 250, 251]);
  w.turn(1);
  assert.deepEqual(ticks, [252, 250, 251, 248]);
  for (let i = 0; i < 60; ++i) w.p.process([], w.out);
  assert.equal(statuses, 0);
  assert.equal(w.said.filter(m => m.type === 'turn').length, 1);
  w.tell({ type: 'turn' });
  assert.equal(statuses, 1);
  assert.equal(w.said.find(m => m.type === 'status').json, '{}');
});
