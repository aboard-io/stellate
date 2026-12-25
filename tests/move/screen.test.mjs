// The Move's screen code (move/screen.js) as Schwung runs it: in an engine with no page and no Node, sent what a Move sends.
//   node tests/move/screen.test.mjs [FOLDER]     with a folder: the pictures too, eight times as large
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..'), shots = process.argv[2];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'move-ui-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const run = (...a) => execFileSync(process.execPath, a, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
run('plugins/bake.mjs', dir, 'silverfish');
run('move/bake.mjs', dir, 'silverfish', path.join(dir, 'out'));
const file = name => fs.readFileSync(path.join(dir, 'out/module', name), 'utf8');
const stands = fs.readFileSync(path.join(dir, 'silverfish/bank.txt'), 'utf8').trim().split('\n').map(l => JSON.parse(l).p);
const names = JSON.parse(fs.readFileSync(path.join(dir, 'silverfish/plugin.json'), 'utf8')).presets;

/** a Move: its screen's dots, its lights, a clock we move, and the sound's side of the module */
function move(name = 'ui_chain.js', sound = {}) {
  const m = { t: 1000, dots: new Uint8Array(128 * 64), lights: new Map(), sent: 0, fills: 0, asks: 0, sets: [],
    now: { preset: 0, at: [...stands[0]], bpm: 120, playing: 0, ready: 1, error: '', ...sound } };
  const world = {
    clear_screen: () => m.dots.fill(0),
    fill_rect: (x, y, w, h, on) => { ++m.fills; for (let j = y; j < y + h; ++j) m.dots.fill(on, j * 128 + x, j * 128 + x + w); },
    host_module_get_param: k => { ++m.asks; return k === 'now' ? JSON.stringify(m.now) : null; },
    host_module_set_param: (k, v) => {
      m.sets.push([k, v]);
      if (k === 'preset') Object.assign(m.now, { preset: +v, at: [...stands[+v]] });
    },
    move_midi_internal_send: p => { ++m.sent; m.lights.set(p[2], p[3]); },
  };
  vm.createContext(world);
  // (what QuickJS may not have, or a module may not use)
  vm.runInContext('delete String.prototype.normalize; delete String.prototype.trimEnd; delete globalThis.console; delete globalThis.WebAssembly;'
    + 'const RealDate = Date; globalThis.Date = { now: () => clock() };', Object.assign(world, { clock: () => m.t }));
  vm.runInContext('"use strict";' + file(name), world);
  m.world = world; m.ui = world.chain_ui;
  m.tick = (n = 1, ms = 50) => { let most = 0; while (n--) { m.t += ms; m.sent = 0; m.ui.tick(); most = Math.max(most, m.sent); } return most; };
  m.cc = (c, v) => m.ui.onMidiMessageInternal([0xb0, c, v]);
  m.touch = (k, on) => m.ui.onMidiMessageInternal([0x90, k, on ? 127 : 0]);
  m.ui.init(); m.tick(2);
  return m;
}
/** a PNG of the dots, eight times as large, as the screen is: light on dark */
function shoot(m, name) {
  if (!shots) return;
  const K = 8, w = 128 * K, raw = Buffer.alloc((w + 1) * 64 * K);
  for (let y = 0; y < 64 * K; ++y) for (let x = 0; x < w; ++x) raw[y * (w + 1) + 1 + x] = m.dots[(y >> 3) * 128 + (x >> 3)] ? 235 : 12;
  const part = (type, data) => {
    const b = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([len, b, crc]);
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(64 * K, 4); head[8] = 8;
  fs.mkdirSync(shots, { recursive: true });
  fs.writeFileSync(path.join(shots, name + '.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    part('IHDR', head), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]));
}
const lit = m => m.dots.reduce((n, d) => n + d, 0);

test('the first page has the eight knobs in their order, with values in words', () => {
  const m = move(), v = m.ui.view();
  assert.deepEqual([...v.knobs].map(k => k.short), ['Cutoff', 'Reso', 'Env', 'Decay', 'Accent', 'Tune', 'Wave', 'Drive']);
  assert.match(v.knobs[0].text, /Hz$/); assert.equal(v.title, ''); assert.equal(v.pages, 2);
  for (const k of ['path', 'title', 'page', 'pages', 'track', 'shows', 'rows', 'row', 'knobs', 'touched', 'pads', 'steps', 'bar', 'bars', 'bpm', 'playing']) assert(k in v, k);
  assert(lit(m) > 500); shoot(m, '1-knobs');
  m.cc(14, 1); m.tick();
  assert.deepEqual([...m.ui.view().knobs].filter(Boolean).map(k => k.short), ['Wild', 'Sweep', 'Vol']); shoot(m, '2-page-two');
  m.cc(14, 127); m.tick(); assert.equal(m.ui.view().page, 0);
});
test('a finger on a knob shows it large and changes nothing; it goes a moment after', () => {
  const m = move(), small = Uint8Array.from(m.dots);
  m.touch(0, true); m.tick(); assert.equal(m.ui.view().touched, 0); assert.notDeepEqual(m.dots, small); assert.equal(m.sets.length, 0);
  shoot(m, '3-touched');
  m.touch(0, false); m.tick(6); assert.equal(m.ui.view().touched, 0);
  m.tick(8); assert.equal(m.ui.view().touched, -1); assert.deepEqual(m.dots, small);
});
test('a slow turn is fine and a fast one goes far, and both stop at the ends', () => {
  const m = move(), at = () => m.ui.view().knobs[1].at, was = at();
  m.cc(72, 127); assert(Math.abs(was - at() - 0.01) < 1e-9); m.t += 400;
  m.cc(72, 1); assert(Math.abs(at() - was) < 1e-9); m.tick();
  assert.deepEqual(m.sets.pop(), ['resonance', was.toFixed(4)]);
  for (let i = 0; i < 30; ++i) { m.t += 10; m.cc(72, 1); } assert.equal(at(), 1);
  for (let i = 0; i < 30; ++i) { m.t += 10; m.cc(72, 127); } assert.equal(at(), 0);
  m.tick(); assert.deepEqual(m.sets.pop(), ['resonance', '0.0000']);
});
test('eight knobs turned at once all arrive, a few in each tick', () => {
  const m = move();
  for (let k = 0; k < 8; ++k) m.cc(71 + k, 2);
  let before = 0; for (let i = 0; i < 6; ++i) { m.tick(); assert(m.sets.length - before <= 2); before = m.sets.length; }
  assert.equal(new Set(m.sets.map(s => s[0])).size, 8);
});
test('the wheel goes through the sounds by name, a click takes one, Back goes up and then is the host\'s', () => {
  const m = move();
  m.cc(3, 127); m.cc(3, 0); m.tick(); assert.equal(m.ui.view().path, 'Sounds');
  assert.deepEqual([...m.ui.view().rows].map(r => r.label), names);
  m.cc(14, 1); m.cc(14, 1); m.tick(); shoot(m, '4-sounds');
  m.cc(3, 127); m.tick(2); assert.deepEqual(m.sets.pop(), ['preset', '2']); assert.equal(m.ui.view().knobs[0].at, stands[2][0]);
  assert.equal(m.ui.handleBack(), true); m.tick(); assert.equal(m.ui.view().path, ''); shoot(m, '5-menu');
  assert.equal(m.ui.handleBack(), false);
  m.cc(14, 2); m.cc(3, 127); m.tick(); assert.equal(m.ui.view().page, 1); assert.equal(m.ui.view().title, names[2]);
});
test('Shift, a finger on the volume and a click are left to the host', () => {
  const m = move();
  m.cc(49, 127); m.touch(8, true); m.cc(3, 127); m.cc(3, 0); m.tick();
  assert.equal(m.ui.view().path, 'Knobs'); assert.equal(m.ui.view().touched, -1);
  m.touch(8, false); m.cc(49, 0); m.cc(3, 127); assert.equal(m.ui.view().path, 'Sounds');
});
test('no light is sent unless the host lends the pads; then no more than 60 at once, and only what changed', () => {
  const m = move(); assert.equal(m.tick(20), 0); assert.equal(m.lights.size, 0);
  m.ui.onSurfaceClaimed(3); const most = m.tick(3); assert(most <= 60 && most > 0, String(most));
  assert.equal(m.lights.size, 48); assert.equal(m.tick(20), 0);
  m.ui.onMidiMessageInternal([0x90, 70, 100]); assert.equal(m.tick(), 1); assert.equal(m.lights.get(70), 120);
});
test('it says when the sound is not ready or is missing', () => {
  const m = move('ui_chain.js', { ready: 0 }); assert.equal(m.ui.view().said, 'Loading'); shoot(m, '6-loading');
  m.now.error = 'bank.txt cannot be read'; m.tick(20); assert.match(m.ui.view().said, /bank/); shoot(m, '7-error');
});
test('by itself, the module sets the three functions the host calls; in a chain it leaves them alone', () => {
  assert.equal(typeof move('ui.js').world.tick, 'function'); assert.equal(move().world.tick, undefined);
  const about = JSON.parse(file('module.json')); assert.equal(about.api_version, 2); assert(file('module.json').length < 8192);
  assert.equal(about.capabilities.component_type, 'sound_generator');
});
test('nonsense from every side throws nothing', () => {
  const m = move(); let s = 7; const r = n => (s = (s * 48271) % 2147483647) % n;
  const odd = [null, '', '{}', '{"at":3}', 'x', '{"at":["a",null,9],"preset":99,"bpm":-1}'];
  for (let i = 0; i < 5000; ++i) {
    m.ui.onMidiMessageInternal([[undefined, 0x90, 0x80, 0xb0, 0xf8][r(5)], r(140), r(140)]);
    if (!r(50)) m.ui.handleBack(); if (!r(90)) m.ui.onSurfaceClaimed(r(4));
    if (!r(40)) m.world.host_module_get_param = () => odd[r(odd.length)];
    assert(m.tick(1, r(60)) <= 60);
    const v = m.ui.view(); assert(v.knobs.every(k => !k || (k.at >= 0 && k.at <= 1)) && v.row >= 0 && names[v.preset ?? 0]);
  }
  m.ui.onMidiMessageInternal(null); m.ui.onMidiMessageInternal([]);
});
test('however fast a knob is turned, there are no more than 23 pictures a second', () => {
  const m = move(); let n = 0; m.world.clear_screen = () => ++n;
  for (let i = 0; i < 344; ++i) { m.cc(71, i & 1 ? 1 : 127); m.tick(1, 1000 / 344); }
  assert(n >= 15 && n <= 23, String(n));
});
test('how long it takes (to read, not to pass)', () => {
  const m = move(); m.fills = 0;
  const N = 2000, t0 = performance.now();
  for (let i = 0; i < N; ++i) { m.cc(71, i & 1 ? 1 : 127); m.t += 200; m.ui.tick(); }
  const all = (performance.now() - t0) / N; m.asks = 0; m.tick(63, 16);
  console.log(`# a picture: ${all.toFixed(3)} ms, ${Math.round(m.fills / N)} rectangles; asked ${m.asks} times a second`);
  assert(m.fills / N < 700);
});

test('no modern operators, clock, globalThis or optional host calls required', () => {
  const code = file('ui.js');
  assert.doesNotMatch(code, /\?\?|\?\./);
  const world = vm.createContext({});
  vm.runInContext('delete Date.now; delete globalThis.globalThis;', world);
  vm.runInContext('"use strict";' + code, world);
  world.init();
  world.chain_ui.onSurfaceClaimed(3);
  world.onMidiMessageInternal([0xb0, 71, 1]);
  for (let i = 0; i < 300; ++i) world.tick();
  assert.equal(world.chain_ui.view().touched, -1);
});
test('bad packets and plausible but ill-typed replies leave the knobs alone', () => {
  const m = move(), before = m.ui.view().knobs[0].at;
  for (const bad of [NaN, Infinity, -1, 1.5, '1', null, {}, 128]) {
    m.cc(71, bad); m.cc(bad, 1); m.ui.onSurfaceClaimed(bad);
    m.now.at[0] = bad; m.now.error = { length: 9 }; m.now.preset = 'map';
    m.tick(6);
  }
  assert.equal(m.ui.view().knobs[0].at, before);
  assert.equal(m.sets.length, 0);
  m.world.host_module_get_param = () => { throw Error(); };
  m.world.host_module_set_param = undefined;
  m.cc(71, 1); m.tick(20);
});
test('acceleration resets on reversal and never multiplies a combined turn', () => {
  const m = move(), at = () => m.ui.view().knobs[1].at;
  m.cc(72, 1); const first = at(); m.t += 10; m.cc(72, 1);
  assert(at() - first > 0.09);
  const fast = at(); m.cc(72, 127); m.cc(72, 125);
  assert(Math.abs(fast - at() - 0.04) < 1e-8);
});
test('a repeated claim leaves the lights alone, a new claim changes only its own bank', () => {
  const m = move();
  m.ui.onSurfaceClaimed(1); assert.equal(m.tick(), 32);
  m.ui.onSurfaceClaimed(1); assert.equal(m.tick(), 0);
  m.ui.onSurfaceClaimed(3); assert.equal(m.tick(), 16);
  m.ui.onSurfaceClaimed(2); assert.equal(m.tick(), 0);
  m.touch(8, true); m.cc(3, 127); assert.equal(m.ui.view().path, 'Knobs');
});
