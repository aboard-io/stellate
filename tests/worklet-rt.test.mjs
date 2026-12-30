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

function silent() {
  return {
    _s88_init() {}, _s88_process() {}, _s88_resting: () => true,
    _s88_out_left: () => 0, _s88_out_right: () => 512,
    HEAPF32: new Float32Array(256), HEAPU8: new Uint8Array([123, 125, 0]),
    _s88_status: () => 0,
  };
}

test('offline rehearsal releases strikes and hears a transient without a page turn', async () => {
  const engine = silent(), calls = [];
  let block = 0;
  engine.UTF8ToString = () => JSON.stringify({ meters: [0, +(block === 13)] });
  const w = await worklet({ engine, options: { rehearsal: { strikes: [[1, 60]], ms: 5000 } } });
  w.p.tell = (...args) => calls.push([block, ...args]);
  for (block = 1; block <= 375; ++block) w.p.process([], w.out);
  assert.deepEqual(calls, [[94, 'noteOff', 1, 60], [94, 'play']]);
  assert.deepEqual(w.said.find(m => m.type === 'heard').tracks, [1]);
  assert(!w.said.some(m => m.type === 'turn'));
});

test('Safari farewell stays alive until the last sweep acknowledges it', async () => {
  const over = new Int32Array(new SharedArrayBuffer(8));
  const w = await worklet({ engine: silent(), options: { over: over.buffer } });
  Atomics.store(over, 0, 1);
  for (let step = 1; step <= 16; ++step) {
    assert.equal(w.p.process([], w.out), true);
    assert.equal(Atomics.load(over, 1), 0);
    assert.equal(w.p.part(), step < 16);
  }
  assert.equal(Atomics.load(over, 1), 1);
  assert.equal(w.p.process([], w.out), false);
});

test('without shared memory, sleep wins over a turn due on the same block', async () => {
  const w = await worklet({ engine: silent() });
  w.p.quiet = 3749;
  w.p.frames = 1600 - 128;
  w.p.process([], w.out);
  assert.deepEqual(w.said.map(m => m.type), ['ready', 'asleep']);
});

test('waking leaves an outstanding turn in flight until its reply', async () => {
  const w = await worklet({ engine: silent() });
  const blocks = () => { for (let i = 0; i < 13; ++i) w.p.process([], w.out); };
  blocks();
  w.p.quiet = 3749;
  w.p.process([], w.out);
  assert(w.p.asleep);
  w.p.rouse();
  blocks();
  const turns = () => w.said.filter(m => m.type === 'turn').length;
  assert.equal(turns(), 1);
  w.tell({ type: 'turn' });
  blocks();
  assert.equal(turns(), 2);
});

for (const numbers of [false, true]) test(`a late turn cannot send waking status after sleep (numbers=${numbers})`, async () => {
  const engine = { ...silent(), HEAP32: Int32Array.of(0, 2, 42), _s88_status_numbers: () => 4 };
  const w = await worklet({ engine, options: { numbers } });
  const blocks = () => { for (let i = 0; i < 13; ++i) w.p.process([], w.out); };
  blocks();
  w.p.quiet = 3749;
  w.p.process([], w.out);
  w.tell({ type: 'turn' });
  blocks();
  assert.deepEqual(w.said.map(m => m.type), ['ready', 'turn', 'asleep']);
  w.p.rouse();
  blocks();
  w.tell({ type: 'turn' });
  assert.deepEqual(w.said.slice(3).map(m => m.type), ['turn', 'status']);
});

test('a release cannot overtake a held MIDI attack while the last sample loads', async () => {
  /** @type {number[]} */
  const events = [];
  const engine = { ...silent(), _s88_midi: /** @param {number} _ @param {number} status */ (_, status) => events.push(status) };
  let wanted = [[1, 'cards/neural9-morph.bin', 0, 0], [2, 'samples', 0, 4]];
  const w = await worklet({ engine, pieces: () => ({
    need: () => wanted.splice(0), put: () => true, done: () => true,
  }) });
  w.p.want();
  w.tell({ type: 'midi', status: 144, d1: 60, d2: 100 });
  w.tell({ type: 'pieces', list: [[1, new ArrayBuffer(4)]] });
  w.tell({ type: 'midi', status: 128, d1: 60, d2: 0 });
  assert.deepEqual(events, []);
  w.tell({ type: 'pieces', list: [[2, new ArrayBuffer(4)]] });
  assert.deepEqual(events, [144]);
  w.turn(32);
  assert.deepEqual(events, [144, 128]);
  w.tell({ type: 'dispose' });
});

test('two fast taps each have a sounding interval after a delayed card', async () => {
  /** @type {[number, number, number][]} */
  const events = [];
  const engine = { ...silent(), _s88_midi: /** @param {number} _ @param {number} status @param {number} key @param {number} vel */ (_, status, key, vel) => events.push([status, key, vel]) };
  const wanted = [[1, 'cards/neural9-morph.bin', 0, 0]];
  const w = await worklet({ engine, pieces: () => ({
    need: () => wanted.splice(0), put: () => true, done: () => true
  }) });
  w.p.want();
  for (const key of [60, 64]) for (const vel of [90, 0])
    w.tell({ type: 'midi', status: 144, d1: key, d2: vel });
  w.tell({ type:'pieces', list:[[1, new ArrayBuffer(4)]] });
  assert.deepEqual(events, [[144,60,90]]);
  w.turn(32); // worklet chores run every 13 blocks at 48 kHz
  assert.deepEqual(events, [[144,60,90],[144,60,0],[144,64,90]]);
  w.turn(20);
  assert.deepEqual(events[3], [144,64,0]);
  w.tell({ type:'dispose' });
});

test('restore and GM changes reject the old performance even with the same pending ID', async () => {
  for (const cmd of ['restoreSong','gmProgram']) {
    const engine = {...silent(), _s88_call:()=>1, UTF8ToString:()=>'true', _free() {}};
    const card = [1,'cards/neural9-morph.bin',0,0];
    let first = true;
    const w = await worklet({engine, pieces: () => ({
      /** @param {boolean} [refresh] */
      need(refresh) {
        const list = first || refresh ? [card] : [];
        first = false;
        return list;
      },
      lacked: () => false,
    })});
    w.p.str = () => 0;
    w.p.want();
    const play = w.ask({type:'call',cmd:'play'});
    assert.equal(await w.ask({type:'call',cmd,args:[0,12]}),true);
    assert.equal(w.p.held.length,0);
    assert.equal(await play,false);
    assert.equal(w.p.cards.size,1);
    assert.equal(w.said.filter(m=>m.type==='need').length,1);
    w.tell({type:'dispose'});
  }
});
