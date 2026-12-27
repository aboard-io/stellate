// What a camera sees and what glass does with light, reckoned (ui/room/optics.js): no picture is drawn here. node tests/optics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = f => new URL('../ui/' + f, import.meta.url), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js').pathname) }); ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js', 'table/things.js', 'table/solid.js', 'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/tabletop.js', 'room/optics.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const O = ctx.S88RoomOptics, T = ctx.S88Tabletop, near = (a, b, by = 1e-6, m = '') => assert(Math.abs(a - b) <= by, `${a} is not ${b} ${m}`), plain = x => JSON.parse(JSON.stringify(x));
const dial = (kind, key, v) => { const d = T.dial(T.kind(kind), key); for (let lo = 0, hi = 100, i = 0; ; ++i) { const m = (lo + hi) / 2; if (i > 50) return m; if (T.meant(d, m) < v) lo = m; else hi = m; } };
const table = (things, more = {}) => T.state({ things: things.map(([slot, kind, x, y, set = {}, turn = 0]) => ({ slot, kind, x, y, turn, set })), strings: [], ...more });
const LFO = { shape: 0, div: 0, rate: 90, phase: 0, depth: 100 };

test('a camera keeps in its picture what it is pointed at, wherever that stands', () => {
  for (const [x, y] of [[80, 0], [-120, 60], [10, -150]]) {
    const s = table([[0, 'camera', 0, 0, { AIM: 100 / 24 * 2 }], [1, 'pegwheel', x, y]]), at = O.from(s), cam = at.thing(0), t = at.thing(1), p = at.pose(cam, 0);
    assert.equal(at.aimed(cam, 0).slot, 1); near(p.to[0], t.x); near(p.to[1], t.y); near(p.far, Math.hypot(t.x - p.eye[0], t.y - p.eye[1], p.to[2] - p.eye[2]), 1e-6);
  }
  const s = table([[0, 'camera', 0, 0, {}, 90]]), p = O.from(s).pose(s.things[0], 0); near(p.to[0], p.eye[0], 1e-6); assert(p.to[1] > p.eye[1], 'pointed at nothing it looks the way it stands');
});

test('where it is at a beat is a matter of the song and the beat: played, jumped to and gone back to are the same', () => {
  const s = table([[0, 'camera', 0, 0, { AIM: 100 / 24 * 2, BOOM: 50, LAZY: 40 }], [1, 'pegwheel', 100, 40]], { gestures: [[0, 'ROUND', [0, 20, 16, 80, 40, 10]]] }), o = { bpm: 97, lfos: [LFO], sways: [[0, 'HIGH', 1, 25]] };
  const played = O.from(s, o), way = []; for (let pos = 0; pos <= 64; pos += 0.25) way.push(plain(played.pose(played.thing(0), pos)));
  for (const k of [200, 3, 77, 256]) { const jumped = O.from(s, o); assert.deepEqual(plain(jumped.pose(jumped.thing(0), k / 4)), way[k]); }
  assert(way.some(p => Math.abs(p.eye[2] - way[0].eye[2]) > 3), 'the LFO moves it'); assert(way.some(p => Math.abs(p.eye[0] - way[0].eye[0]) > 10), 'the lane moves it');
});

test('every dial of every new thing can be moved by a lane and by an LFO, and stays within its ends', () => {
  let n = 0; for (const kind of ['camera', 'pane', 'panewheel', 'mirror', 'prism', 'lens', 'kaleidoscope', 'screen']) for (const d of T.kind(kind).dials) {
    const one = (more, o) => { const s = table([[0, kind, 0, 0]], more), at = O.from(s, o); return p => at.raw(s.things[0], d.id, p); };
    const lane = one({ gestures: [[0, d.id, [0, 0, 8, 50, 9, 60]]] }); near(lane(8), 50, 1e-6, kind + ' ' + d.id); near(lane(8.5), 55, 1e-6); near(lane(0), 0); const sway = one({}, { lfos: [LFO], sways: [[0, d.id, 1, 100]] }), l = Array.from({ length: 200 }, (_, i) => sway(i)); assert(Math.max(...l) > Math.min(...l), kind + ' ' + d.id); assert(l.every(v => v >= 0 && v <= 100)); ++n;
  } assert(n > 40);
});

test('glass: two panes one behind the other multiply, and thick takes more than thin', () => {
  for (const g of O.GLASS) { const a = O.through(g, 1), b = O.through(g, 2); a.forEach((v, i) => { assert(v > 0 && v <= 1); assert(b[i] <= v + 1e-9); near(b[i], v * v, 0.02, 'twice as thick is twice through'); }); }
  assert.equal(new Set(O.GLASS.map(g => g.face)).size, O.GLASS.length, 'each has a face of its own, for who sees no colour');
});

test('a prism bends blue more than red, a lens gathers no more light than falls on it', () => {
  const d = O.unit([0.3, -0.95]), roll = O.least(d, 1), way = [650, 590, 530, 460].map(nm => O.bends(d, roll, nm)); assert(way.every(Boolean)); const by = way.map(o => Math.acos(o[0] * d[0] + o[1] * d[1])); assert(by.every((v, i) => !i || v > by[i - 1])); assert(by[3] - by[0] > 0.02);
  for (const F of [15, 40, 90]) for (const down of [10, 40, 80]) { const q = O.gather(9, F, down); assert(q.light * q.r * q.r <= 81 + 1e-6); assert(q.light <= 14); }
});

test('a kaleidoscope: every place comes back between the mirrors, and a mirror is met without a step', () => {
  for (const how of [2, 3, 4]) for (let i = 0; i < 400; ++i) {
    const x = O.dice(i, 1) * 6 - 3, y = O.dice(i, 2) * 6 - 3, a = O.fold(x, y, how, 6), b = O.fold(x + 1e-5, y, how, 6); assert(Math.hypot(a.x - b.x, a.y - b.y) < 2.1e-5, 'no seam'); const again = O.fold(a.x, a.y, how, 6); near(again.x, a.x, 1e-6); near(again.y, a.y, 1e-6);
    const [p, q, r, s] = a.flips; near(Math.abs(p * s - q * r), 1, 1e-6); near(Math.hypot(a.x, a.y) <= Math.hypot(x, y) + 1e-9 ? 0 : 1, 0);
  }
  for (let t = 0; t < 3; t += 0.001) O.bits(9, t, 4).forEach((b, i) => { const w = O.bits(9, t + 0.001, 4)[i]; assert(Math.hypot(b[0] - w[0], b[1] - w[1]) < 0.08, 'a bit slides, it does not jump'); });
});

test('a wheel of panes turns as any gear does, with the wheel that drives it', () => {
  const bare = table([[0, 'mainspring', 0, 0], [1, 'panewheel', 200, 0]]), FAR = T.rim(bare.things[0]) + T.rim(bare.things[1]);
  const at = O.from(table([[0, 'mainspring', 0, 0], [1, 'panewheel', FAR, 0]])), a = at.turned(1, 0)[0], b = at.turned(1, 16)[0];
  if (T.trains(at.state)[1]) assert(a !== b); else assert.fail('its teeth do not meet the drive');
});

test('glass breaks into pieces that are all of it', () => { const l = O.shards(3, 20, 30, [2, 5], 1); near(l.reduce((n, p) => n + Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2, 0), 600, 1e-3); });

test('a wheel of panes never flashes: past 2.4 panes a second its colours run into one', () => {
  for (const passes of [0, 0.5, 1.2]) assert.equal(O.blend(passes), 0); for (const passes of [2.4, 3, 40, -40]) assert.equal(O.blend(passes), 1); assert(O.STEADY < 3);
});

test('the six tables that show it: every one is whole, and says what it is in few words', () => {
  const mine = T.START.filter(p => /^glass-/.test(p.id)); assert.equal(mine.length, 6);
  for (const p of mine) { const s = T.state(p); assert.equal(s.things.length, p.things.length, p.id); assert.equal(s.strings.length, p.strings.length, p.id); for (const t of p.things) { const q = T.at(s, t.slot); assert(Math.hypot(q.x - t.x, q.y - t.y) < 0.5, p.id + ' ' + t.kind + ' stands where it was put'); } assert(p.name.length <= 40, p.name); }
});
