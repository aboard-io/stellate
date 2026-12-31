// What a camera in the room sees, reckoned (ui/room/camera.js): no picture is drawn here. node tests/camera.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = f => new URL('../ui/' + f, import.meta.url), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js').pathname) }); ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js', 'table/things.js', 'table/solid.js', 'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/tabletop.js', 'room/camera.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const C = ctx.S88RoomCamera, T = ctx.S88Tabletop, near = (a, b, by = 1e-6, m = '') => assert(Math.abs(a - b) <= by, `${a} is not ${b} ${m}`), plain = x => JSON.parse(JSON.stringify(x));
const table = (things, more = {}) => T.state({ things: things.map(([slot, kind, x, y, set = {}, turn = 0]) => ({ slot, kind, x, y, turn, set })), strings: [], ...more });
const AT = slot => (slot + 1) / 64 * 100, LFO = { shape: 0, div: 0, rate: 90, phase: 0, depth: 100 }, all = q => plain({ ...q, on: null });

test('a camera keeps a subject centred inside the stops', () => {
  for (const [x, y] of [[80, 0], [-120, 60], [10, -150]]) {
    const at = C.from(table([[0, 'camera', 0, 0, { AIM: AT(1), HIGH: 8 }], [1, 'pegwheel', x, y]])), t = at.thing(1), p = at.snapshot(0).cameras[0];
    assert.equal(p.on.slot, 1); near(p.to[0], t.x); near(p.to[1], t.y);
  }
  const p = C.from(table([[0, 'camera', 0, 0, {}, 90]])).snapshot(0).cameras[0]; near(p.to[0], p.eye[0], 1e-6); assert(p.to[1] > p.eye[1], 'pointed at nothing it looks the way it stands');
});

test('film has 25 pictures a second from the first beat, at any tempo', () => {
  for (const bpm of [60, 97, 120, 173.5]) { assert.equal(C.frameAt(0, bpm), 0); for (const f of [1, 24, 25, 1000, 99999]) { const b = C.beatOf(f, bpm); near(b * 60 / bpm, f / 25, 1e-6); assert.equal(C.frameAt(b, bpm), f); assert.equal(C.frameAt(b + 0.03 * bpm / 60, bpm), f); } }
});

test('a snapshot is a matter of the song and its number: played, jumped to and gone back to are the same', () => {
  const s = table([[0, 'camera', 0, 0, { AIM: AT(1), BOOM: 50, LAZY: 40 }], [1, 'pegwheel', 100, 40], [2, 'pane', -60, 0]], { gestures: [[0, 'ROUND', [0, 20, 16, 80, 40, 10]]] }), o = { bpm: 97, lfos: [LFO], sways: [[0, 'HIGH', 1, 25], [2, 'COLOUR', 1, 50]] };
  const played = C.from(s, o), way = []; for (let f = 0; f < 200; ++f) way.push(all(played.snapshot(f)));
  for (const f of [199, 3, 77, 150]) assert.deepEqual(all(C.from(s, o).snapshot(f)), way[f]);
  const eye = way.map(q => q.cameras[0].eye), glass = way.map(q => q.table.things[2].set.COLOUR); assert(eye.some(p => Math.abs(p[2] - eye[0][2]) > 3), 'the LFO moves it'); assert(eye.some(p => Math.abs(p[0] - eye[0][0]) > 10), 'the lane moves it');
  assert(Math.max(...glass) - Math.min(...glass) > 30, 'glass is given to the picture with the colour the LFO has taken it to'); assert.equal(way[0].table.chosen, -1, 'nothing is chosen on film');
});

test('every dial of the camera and of glass can be moved by a lane and by an LFO, and stays within its ends', () => {
  let n = 0; for (const kind of ['camera', 'pane', 'glasswheel', 'mirror', 'prism', 'lens', 'kaleidoscope']) for (const d of T.kind(kind).dials) {
    const one = (more, o) => { const s = table([[0, kind, 0, 0]], more), at = C.from(s, o); return p => at.raw(s.things[0], d.id, p); };
    const lane = one({ gestures: [[0, d.id, [0, 0, 8, 50, 9, 60]]] }); near(lane(8), 50, 1e-6, kind + ' ' + d.id); near(lane(8.5), 55, 1e-6); near(lane(0), 0); const sway = one({}, { lfos: [LFO], sways: [[0, d.id, 1, 100]] }), l = Array.from({ length: 200 }, (_, i) => sway(i)); assert(Math.max(...l) > Math.min(...l), kind + ' ' + d.id); assert(l.every(v => v >= 0 && v <= 100)); ++n;
  } assert(n > 30);
});

test('its lens goes to the eyepiece of a kaleidoscope, and looks down the tube wherever it stands and is turned', () => {
  for (const [x, y, turn] of /** @type {const} */ ([[0, 0, 0], [40, -30, 70], [-90, 10, 200]])) {
    // Set the foot on the eyepiece side so the pan stop is clear.
    const a = turn * Math.PI / 180;
    const at = C.from(table([[0, 'camera', x - 110*Math.sin(a), y + 110*Math.cos(a), { AIM: AT(1), THROUGH: 100, PAN: 80 }], [1, 'kaleidoscope', x, y, {}, turn]])), p = at.snapshot(5).cameras[0], t = at.thing(1), front = at.spot(t, [0, 27, 14]);
    const d = [0, 1, 2].map(i => p.to[i] - p.eye[i]), l = Math.hypot(...d), e = front.map((v, i) => v - p.eye[i]), along = e.reduce((n, v, i) => n + v * d[i] / l, 0); near(along, 17, 1e-6); near(Math.hypot(...e), 17, 1e-6, 'the eyepiece is in the middle of the picture');
  }
});

test('its arm goes round with the wheel that drives it, a turn for so many of the wheel', () => {
  const s = T.state(T.START.find(p => p.id === 'glass-crane')), at = C.from(s, { bpm: 120 }), cam = at.cameras()[0]; assert(T.trains(s)[cam.slot], 'the belt drives it');
  const way = Array.from({ length: 640 }, (_, i) => at.pose(cam, i / 2.5)), a = way.map(p => Math.atan2(p.eye[1] - p.rig.shoulder[1], p.eye[0] - p.rig.shoulder[0])); assert(a.some(v => v > 2) && a.some(v => v < -2), 'all the way round'); for (const p of way) near(Math.hypot(p.eye[0] - p.rig.shoulder[0], p.eye[1] - p.rig.shoulder[1]), at.value(cam, 'BOOM', 0), 1e-6);
});

test('the six tables that show it are whole, have few words, and each has a film', () => {
  const mine = T.START.filter(p => /^glass-(crane|noon|wheel|dark|tube|behind)$/.test(p.id)); assert.equal(mine.length, 6);
  for (const p of mine) { const s = T.state(p); assert.equal(s.things.length, p.things.length, p.id); assert.equal(s.strings.length, p.strings.length, p.id); for (const t of p.things) { const q = T.at(s, t.slot); assert(Math.hypot(q.x - t.x, q.y - t.y) < 0.5, p.id + ' ' + t.kind + ' stands where it was put'); } assert(p.name.length <= 40, p.name); assert.equal(C.from(s).cameras().length, 1, p.id); const j = Object.entries(T.trains(s)).filter(([, q]) => q.jam); assert.equal(j.length, 0, p.id + ' jams'); }
});

test('a wheel of panes never flashes: from 2.4 panes a second its colours are one', () => {
  vm.runInContext(readFileSync(ui('room/optics-kit.js'), 'utf8'), ctx); const K = ctx.S88OpticsKit, at = passes => [K.runs({ told: [0, passes / 6 * 44, 3], rim: { steps: 44 } }, 6), K.runs({ told: [0, 0], rim: { steps: 44, pace: passes / 6 * 44 } }, 6)];
  for (const v of [0, 0.6, 1.2]) for (const f of at(v)) near(f, 0); for (const v of [2.4, -2.4, 3, 40]) for (const f of at(v)) near(f, 1); assert(K.STEADY < 3);
});
