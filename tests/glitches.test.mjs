import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { Readable } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { keeper, open } from '../tools/audio-log/store.mjs';
import { worklet } from './worklet-scope.mjs';

const read = file => fs.readFileSync(new URL('../ui/' + file, import.meta.url), 'utf8');
// Run in this realm for timing. A vm context proxies Math on every sample.
const source = read('worklet.js');
const load = code => Function(code.slice(code.indexOf('class StepMeter'),
  code.indexOf('class S88Processor')) + 'return GlitchMeter')();
const Meter = load(source), rate = 48000, block = 128000 / rate;
function clocks(delay) {
  const m = new Meter(rate);
  for (let i = 0; i < 3750; i++) {
    const ms = i * block;
    m.clock(Math.floor(ms * 1.0001 + delay(ms, m)), ms);
  }
  return m.gap;
}
test('clock grain, drift, a burst, a temporary slip and start are harmless', () => {
  assert.equal(clocks(t => (t > 500 ? 15 : 0) + (t > 4000 && t < 4310 ? 9 : 0)).count, 0);
  assert.equal(clocks(t => Math.floor(t / 20) * 20 - t).count, 0);
  assert.equal(clocks(t => t > 3500 ? 2 : 0).count, 0);
});
test('a lasting slip counts once, with its size and time', () => {
  const g = clocks(t => t >= 3120 ? 8 : 0);
  assert.equal(g.count, 1);
  assert.ok(Math.abs(g.amount - 8) < 1);
  assert.ok(Math.abs(g.wall - 3120) < 10);
});
test('suspension, sleep and a fresh start', () => {
  assert.equal(clocks(t => t > 3500 ? 5000 : 0).count, 0);
  assert.equal(clocks((t, m) => {
    if (t === 3200) m.reset();
    return t >= 3200 ? 45 : 0;
  }).count, 0);
  assert.equal(clocks((t, m) => {
    m.hidden = t >= 3200 && t < 5000;
    if (t === 5000) m.reset();
    return t >= 3300 ? 55 : 0;
  }).count, 0);
});
test('late runs, last call, peak and counts travel once a second', () => {
  const m = new Meter(rate);
  m.time(0, 3);
  m.call = 'setSong'; m.callMs = 13;
  m.time(3, 7); m.time(10, 1);
  const b = m.report(12);
  assert.equal(b.peak, 7);
  assert.equal(b.avg, 11 / 3);
  assert.deepEqual(b.items[0], { kind: 'slow', wall: 3, count: 2, blocks: 2,
    amount: 7, call: 'setSong', callMs: 13 });
  m.time(500, 4); m.time(504, 3);
  assert.equal(m.report(900), undefined);
  assert.equal(m.report(1012).items[0].blocks, 2);
  assert.equal(m.report(2012), undefined);
});
const zero = new Float32Array(128), loud = zero.map(() => .1);
test('only silence or bad samples bracketed by sound during play', () => {
  const m = new Meter(rate);
  const play = x => m.mix(0, loud, x, true);
  const off = () => m.mix(0, zero, zero, false);
  play(loud); off(); play(loud);
  m.playing = true;
  off(); play(loud);
  assert.equal(m.silence.count, 0);
  off(); off(); play(loud);
  assert.equal(m.silence.blocks, 2);
  assert.equal(m.silence.amount, 2 * block);
  for (const bad of [NaN, Infinity, -Infinity]) {
    const x = loud.slice(); x[125] = bad;
    play(x); play(loud);
  }
  assert.equal(m.silence.count, 4);
  off(); m.playing = false; play(loud);
  assert.equal(m.silence.count, 4);
});

const sine = i => .31 * Math.sin(i * 2 * Math.PI * 440 / rate);
const noise = i => .28 * Math.sin(137 * Math.sin(i * 13));
const signals = {
  sine, noise, square: i => i % 256 < 128 ? .3 : -.3,
  saw: i => (i % 256) / 512 - .25,
  drum: i => i < 512 ? 0 : .85 * Math.exp(-(i - 512) / 1700) * Math.cos((i - 512) * .012),
  attack: i => i < 512 ? 0 : sine(i),
};
function signal(fn, step = Infinity) {
  const m = new Meter(rate), x = zero.slice();
  for (let i = 0; i < 8192; i += 128) {
    for (let j = 0; j < 128; j++) x[j] = fn(i + j) + (i + j >= step ? .85 : 0);
    m.mix(i / 48, zero, x, true);
  }
  return m.jump.count;
}
for (const [name, fn] of Object.entries(signals)) {
  test(name + ' with and without an isolated step', () => {
    assert.equal(signal(fn), 0);
    // A step buried under full level noise cannot meet the 12 times rule.
    assert.equal(signal(name === 'noise' ? i => fn(i) / 20 : fn, 4160), 1);
  });
}
test('timestamp belongs to the edge even when a different edge follows soon', () => {
  const m = new Meter(rate);
  for (let i = 0; i < 4096; i += 128) {
    const x = zero.map((_, j) => sine(i + j) + (i + j >= 512 ? .8 : 0) - (i + j >= 700 ? .4 : 0));
    m.mix(i / 48, x, x, true);
  }
  assert.equal(m.jump.count, 2);
  assert.ok(Math.abs(m.jump.wall - 512 / 48) < .01);
});
test('either side can veto a step, even across blocks', () => {
  assert.equal(signal(sine, 4096), 1);
  for (const i of [4096 - 47, 4096 + 47]) {
    assert.equal(signal(j => sine(j) + (i === j ? .09 : 0), 4096), 0);
  }
  assert.equal(signal(i => Math.sin(i * 1.4) * .5, 4096), 0);
});

test('rehearsals have no meter, live reports ride the existing status', async () => {
  const engine = { _s88_init() {}, _s88_status: () => 0, HEAPU8: new Uint8Array(1),
    _s88_out_left: () => 0, _s88_out_right: () => 0, HEAPF32: loud, _s88_process() {} };
  const options = { turns: true };
  const w = await worklet({ engine, options });
  w.p.meter.time(0, 8);
  w.turn(14, 101);
  w.tell({ type: 'turn', playing: true });
  assert.equal(w.said.at(-1).glitches.items[0].kind, 'slow');
  w.tell({ type: 'restart', hidden: true });
  assert.equal(w.p.meter.hidden, true);
  const r = await worklet({ engine, options: { ...options, rehearsal: { strikes: [] } } });
  assert.equal(r.p.meter, null);
});

function page(keeper = false) {
  let t = 0;
  const events = {}, timers = [], sent = [], lines = [];
  const w = {
    document: { documentElement: { dataset: { made: '109 abc' } } },
    location: { hash: '#s=private-song', protocol: 'http:', pathname: '/' }, innerWidth: 3000, innerHeight: 1500, devicePixelRatio: 2,
    performance: { now: () => t, memory: { usedJSHeapSize: 456 } },
    S88Doc: { listeners: [] },
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
    fetch: async (url, o) => {
      if (o.method === 'HEAD') return { headers: new Headers(keeper ? { 'X-Stellate-Log': 'kept' } : {}) };
      sent.push({ url, rows: JSON.parse(o.body) });
    },
    addEventListener(name, fn) { events[name] = fn; },
    console: { info: s => lines.push(s) },
  };
  vm.createContext(w);
  for (const file of ['faults.js', 'glitches.js']) vm.runInContext(read(file), w);
  const G = w.S88Glitches;
  const status = (at, due, bar, wall) => {
    t = at;
    G.status(at, { due, now: at, glitches: wall == null ? null : { avg: 1, peak: 4,
      items: [{ kind: 'gap', count: 2, amount: 7, blocks: 0, call: '', callMs: 0, wall }] } }, bar);
  };
  status(10, 10, 3);
  t = 100; events.pointerdown(); w.S88Doc.listeners[0]('load');
  w.S88Faults.did('transport.play', { name: 'private-song' });
  t = 220; events.scroll();
  status(255, 175, 4);
  t = 500; w.location.hash = '#another'; events.hashchange();
  w.S88Faults.did('after');
  status(800, 800, 5, 300);
  return { w, G, status, timers, sent, lines };
}
test('a delayed report takes the earlier bar, view, activity, stall and size', () => {
  const { G, timers } = page();
  const r = G.list[0];
  assert.equal(r.ms, 300);
  assert.equal(r.press, .2); assert.equal(r.scroll, .08); assert.ok(r.scrolling);
  assert.equal(r.songAgo, .2); assert.equal(r.commandAgo, .2);
  assert.equal(r.command, 'transport.play');
  assert.equal(r.bar, 4); assert.equal(r.stall, 80);
  assert.equal(r.size, '6000x3000'); assert.equal(r.heap, 456);
  assert.equal(r.avg, 1); assert.equal(r.peak, 4);
  assert.ok(!JSON.stringify(r).includes('private-song'));
  assert.match(G.text(), /gap=2/);
});
test('a server that keeps no log is asked once and sent nothing', async () => {
  const { status, timers, sent } = page();
  assert.equal(timers.length, 1);
  await timers[0].fn();
  status(20000, 20000, 5, 20000);
  assert.equal(timers.length, 1); assert.equal(sent.length, 0);
});
test('last 200, by minute, console and keeper limits, no resends', async () => {
  const { G, status, timers, sent, lines } = page(true);
  for (let i = 1; i <= 8; i++) status(i * 1000, i * 1000, 5, i * 1000);
  assert.equal(timers.length, 1); assert.equal(lines.length, 1);
  assert.equal(timers[0].ms, 10000);
  await timers[0].fn();
  assert.equal(sent[0].url, '/audio-log');
  assert.equal(sent[0].rows.length, 9);
  for (let i = 11; i <= 211; i++) status(i * 1000, i * 1000, 5, i * 1000);
  await timers[1].fn();
  assert.equal(sent[1].rows[0].ms, 12000);
  assert.equal(G.list.length, 200);
  assert.match(G.text(), /gap=400/);
  assert.match(G.text(), /1=120/);
  assert.equal(G.list.at(-1).ms, 211000);
  assert.ok(lines.length <= 22);
});
test('the copy command keeps the table', async () => {
  const { w, G } = page();
  let copied;
  const defs = [];
  w.window = w; w.S88App = {}; w.S88C = { defs: (_, d) => defs.push(...d) };
  w.S88Host = { say() {} }; w.navigator = { clipboard: { writeText: s => { copied = s; } } };
  vm.runInContext(read('os/app/faults.js'), w);
  const cmd = defs.find(d => d.id === 'glitches.copy');
  assert.ok(cmd.when() && cmd.tip && cmd.icon && cmd.whyNot);
  await cmd.run();
  assert.equal(copied, G.text());
});
test('keeper checks origin and rows, rotates, and groups both files offline', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88-clicks-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const handler = keeper({ dir }), store = open(dir);
  async function post(rows, origin = 'http://here') {
    const q = Readable.from([Buffer.from(JSON.stringify(rows))]);
    Object.assign(q, { method: 'POST', url: '/audio-log',
      headers: { 'content-type': 'application/json', host: 'here', origin } });
    let status;
    await handler(q, { writeHead(code) { status = code; }, end() {} });
    return status;
  }
  const r = { ...page().G.list[0], song: 'private' };
  assert.equal(await post([r], 'http://elsewhere'), 403);
  assert.equal(await post([{}]), 400);
  assert.equal(await post([r]), 201);
  const line = fs.readFileSync(store.log, 'utf8');
  assert.equal(JSON.parse(line).song, undefined);
  fs.appendFileSync(store.log, '\n'.repeat(5000000 - Buffer.byteLength(line)));
  assert.equal(await post([r]), 201);
  assert.equal(fs.statSync(store.last).size, 5000000);
  assert.equal(fs.readFileSync(store.log, 'utf8'), line);
  const out = execFileSync(process.execPath, ['tools/audio-log/glitches.mjs'],
    { env: { ...process.env, STELLATE_LOG: dir }, encoding: 'utf8' });
  for (const name of ['4 gap', '4 build 109 abc', '4 scrolling', '4 under 1 min'])
    assert.ok(out.includes(name), out);
});

test('cost per stereo block after warm-up', () => {
  const l = zero.map((_, i) => sine(i)), r = zero.map((_, i) => noise(i));
  const m = new Meter(rate);
  function run() {
    const start = performance.now(), blocks = 40000;
    for (let i = 0; i < blocks; ++i) {
      const wall = i * block;
      m.clock(wall, wall); m.mix(wall, l, r, true); m.time(wall, 1);
    }
    return (performance.now() - start) * 1000 / blocks;
  }
  run();
  const us = [run(), run(), run()].sort((a, b) => a - b)[1];
  console.log(us.toFixed(3) + ' us per stereo block');
  assert.ok(us < 3);
});
