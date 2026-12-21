// MOTION's and SOLID's pure parts (docs/STELLATE88.md 43.33, 43.34), in node: the timeline (tweens, a key that waits
// for a note, a velocity that scales a move, a pitch that picks a position, a path followed), the shapes rasterised
// into a frame of palette indexes, and the solids (meshes, the depth buffer, shading down a row of the palette),
// with what each costs the chip.
//   node tests/motion.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const MO = require('../ui/os/app/motion-core.js'), SO = require('../ui/os/app/solid-core.js');
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const key = (t, o) => Object.assign(MO.defKey(t), o);
const count = (px, f = v => v !== 0) => px.reduce((s, v) => s + (f(v) ? 1 : 0), 0);
const box = (px, f = v => v !== 0) => { let x0 = 320, x1 = -1, y0 = 200, y1 = -1; px.forEach((v, i) => { if (!f(v)) return; const x = i % 320, y = (i / 320) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return [x0, y0, x1, y1]; };
const hash = px => { let x = 2166136261 >>> 0; for (const v of px) { x ^= v; x = Math.imul(x, 16777619) >>> 0; } return x.toString(16); };
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) <= e, a + ' is not ' + b);

T('a tween: LINEAR is even, the eases start or end slow, STEP holds, GLIDE holds then slides, FALL arrives fast; every one ends at the next key', () => {
  const sh = name => MO.defShape('BOX', { keys: [key(0, { x: 0, ease: name }), key(16, { x: 160 })] });
  near(MO.poseAt(sh('LINEAR'), 8).x, 80); near(MO.poseAt(sh('EASE IN'), 8).x, 40); near(MO.poseAt(sh('EASE OUT'), 8).x, 120); near(MO.poseAt(sh('BOTH'), 8).x, 80);
  assert(MO.poseAt(sh('BOTH'), 2).x < 20); near(MO.poseAt(sh('STEP'), 15.9).x, 0); near(MO.poseAt(sh('GLIDE'), 8).x, 0); near(MO.poseAt(sh('GLIDE'), 12).x, 80);
  assert(MO.poseAt(sh('FALL'), 4).x > 100); near(MO.poseAt(sh('RISE'), 8).x, 40);
  for (const e of MO.EASES) { near(MO.poseAt(sh(e), 16).x, 160); near(MO.poseAt(sh(e), 0).x, 0); near(MO.poseAt(sh(e), 99).x, 160); }
});
T('CURVE goes through its keys and bends between them', () => {
  const s = MO.defShape('BOX', { keys: [key(0, { x: 0, y: 0, ease: 'CURVE' }), key(8, { x: 100, y: 100, ease: 'CURVE' }), key(16, { x: 200, y: 0 })] });
  near(MO.poseAt(s, 8).x, 100); near(MO.poseAt(s, 8).y, 100); const p = MO.poseAt(s, 6); assert(p.y > 75 * 1 && p.y < 100 && p.y > p.x * 0.99, 'bent: ' + p.x + ',' + p.y);
});
T('a key that waits holds until the note, and the keys after it come that much later; with no note it holds for ever', () => {
  const s = MO.defShape('BOX', { keys: [key(0, { x: 0, wait: 1 }), key(8, { x: 80 })] });
  const notes = MO.unroll([{ s: 4, n: 60, v: 100 }], 16, 32);
  assert.deepStrictEqual(notes.map(q => q.s), [4, 20]);
  assert.deepStrictEqual(MO.times(s, notes), [4, 12]);
  near(MO.poseAt(s, 3, notes).x, 0); near(MO.poseAt(s, 8, notes).x, 40); near(MO.poseAt(s, 12, notes).x, 80);
  near(MO.poseAt(s, 30, []).x, 0);
});
T('a velocity scales a move; a pitch picks a place across the stage, up it, or along the path', () => {
  const s = MO.defShape('BOX', { vel: 100, keys: [key(0, { x: 0 }), key(16, { x: 127 })] });
  near(MO.poseAt(s, 15.999, [{ s: 0, n: 60, v: 64 }]).x, 64, 0.1); near(MO.poseAt(s, 15.999, [{ s: 0, n: 60, v: 127 }]).x, 127, 0.1);
  s.vel = 50; near(MO.poseAt(s, 15.999, [{ s: 0, n: 60, v: 1 }]).x, 64, 0.6);
  const p = MO.defShape('BOX', { pitch: 'X' }), ns = [{ s: 0, n: 36, v: 100 }, { s: 4, n: 60, v: 100 }, { s: 8, n: 84, v: 100 }];
  near(MO.poseAt(p, 1, ns).x, 16); near(MO.poseAt(p, 5, ns).x, 160); near(MO.poseAt(p, 9, ns).x, 304); near(MO.poseAt(p, 5, []).x, 160);
  p.pitch = 'Y'; near(MO.poseAt(p, 9, ns).y, 16); p.pitch = 'PATH'; near(MO.poseAt(p, 5, ns).p, 500);
});
T('a path: a place by its length, the way it heads; a shape on it goes where it goes, and turns with it if asked', () => {
  const path = [[10, 10], [110, 10], [110, 110]];
  assert.deepStrictEqual(MO.pathAt(path, 0), { x: 10, y: 10, a: 0 }); const m = MO.pathAt(path, 0.75); near(m.x, 110); near(m.y, 60); near(m.a, 90);
  const s = MO.defShape('BOX', { path, follow: 1, keys: [key(0, { p: 0 }), key(16, { p: 1000 })] });
  const at = MO.place(s, MO.poseAt(s, 4)); near(at.x, 60); near(at.y, 10); near(at.r, 0);
  const b = MO.place(s, MO.poseAt(s, 12)); near(b.x, 110); near(b.y, 60); near(b.r, 90);
  s.follow = 0; near(MO.place(s, MO.poseAt(s, 12)).r, 0);
});
T('a box is its pixels; scaled twice it is four times them; turned a quarter it is as tall as it was wide; an outline is its edge', () => {
  const sc = MO.defScene(); sc.shapes.push(MO.defShape('BOX', { w: 40, h: 20, col: 7, keys: [key(0, { x: 100, y: 50 })] }));
  let r = MO.render(sc, 0); assert.strictEqual(count(r.px), 800); assert.deepStrictEqual(box(r.px), [80, 40, 119, 59]); assert.strictEqual(r.pixels, 800); assert.strictEqual(r.px[50 * 320 + 100], 7);
  assert.strictEqual(r.cost, MO.COST.shape + 4 * MO.COST.corner + 800 * MO.COST.fill);
  sc.shapes[0].keys[0].s = 200; r = MO.render(sc, 0); assert.strictEqual(count(r.px), 3200);
  sc.shapes[0].keys[0].s = 100; sc.shapes[0].keys[0].r = 90; r = MO.render(sc, 0); assert.deepStrictEqual(box(r.px), [90, 30, 109, 69]);
  sc.shapes[0].keys[0].r = 0; sc.shapes[0].fill = 0; r = MO.render(sc, 0); assert(count(r.px) > 100 && count(r.px) < 140, 'the outline: ' + count(r.px)); assert.strictEqual(r.px[50 * 320 + 100], 0);
});
T('an oval, a polygon of n sides, a drawn polygon and a line draw; off the stage costs no pixels', () => {
  const one = (kind, o) => { const sc = MO.defScene(); sc.shapes.push(MO.defShape(kind, o)); return MO.render(sc, 0); };
  const ov = one('OVAL', { w: 60, h: 40 }); assert(Math.abs(count(ov.px) - Math.PI * 30 * 20) < 40, 'an oval\'s area: ' + count(ov.px)); assert.deepStrictEqual(box(ov.px), [130, 80, 189, 119]);
  assert(count(one('POLY', { w: 60, h: 60, n: 3 }).px) < count(one('POLY', { w: 60, h: 60, n: 8 }).px));
  const dr = one('POLY', { pts: [[-20, -20], [20, -20], [0, 20]] }); assert.strictEqual(dr.px[100 * 320 + 160], 1); assert.strictEqual(dr.px[115 * 320 + 175], 0);
  const ln = one('LINE', { w: 100, h: 1 }); assert.deepStrictEqual(box(ln.px), [110, 100, 209, 100]); assert.strictEqual(count(one('LINE', { w: 100, h: 6 }).px), 600);
  assert.strictEqual(one('BOX', { keys: [key(0, { x: -500 })] }).pixels, 0);
});
T('text is the machine\'s drawing letters: every glyph has strokes, a line is centred, bigger is more pixels', () => {
  for (const ch of MO.GLYPHS) assert(MO.strokes(ch).length > 0, ch);
  const one = (text, h) => { const sc = MO.defScene(); sc.shapes.push(MO.defShape('TEXT', { text, h, col: 5 })); return MO.render(sc, 0); };
  const a = one('STELLATE 88', 24), b = box(a.px); assert(Math.abs((b[0] + b[2]) / 2 - 160) <= 1 && Math.abs((b[1] + b[3]) / 2 - 100) <= 1, 'centred: ' + b); assert(b[3] - b[1] >= 24 && b[3] - b[1] <= 30);
  assert(count(one('S88', 48).px) > 3 * count(one('S88', 24).px)); assert.strictEqual(count(one('', 24).px), 0);
});
T('a sprite is a picture\'s part that is not key, its middle at the pose, scaled and turned', () => {
  const pic = new Uint8Array(320 * 200); for (let y = 10; y < 20; ++y) for (let x = 30; x < 50; ++x) pic[y * 320 + x] = 9;
  const sc = MO.defScene(); sc.shapes.push(MO.defShape('SPRITE', { clip: 3, keys: [key(0, { x: 200, y: 100 })] }));
  const o = { sprite: k => k === 3 ? { w: 320, h: 200, px: pic } : null };
  let r = MO.render(sc, 0, o); assert.deepStrictEqual(box(r.px), [190, 95, 209, 104]); assert.strictEqual(count(r.px, v => v === 9), 200);
  sc.shapes[0].keys[0].s = 200; r = MO.render(sc, 0, o); assert.strictEqual(count(r.px), 800);
  sc.shapes[0].keys[0].r = 90; r = MO.render(sc, 0, o); assert.deepStrictEqual(box(r.px), [190, 80, 209, 119]);
  assert.strictEqual(MO.render(sc, 0, {}).pixels, 0, 'no picture, nothing');
});
T('a scene moves: frames differ over time, loop comes round, a base picture is under it; its bytes are the frame and its data', () => {
  const sc = MO.defScene(); sc.bars = 1; sc.shapes.push(MO.defShape('BOX', { keys: [key(0, { x: 40 }), key(16, { x: 280 })] }));
  const a = MO.render(sc, 0).px, b = MO.render(sc, 8).px; assert.notStrictEqual(hash(a), hash(b)); assert.strictEqual(hash(MO.render(sc, 24).px), hash(b), 'looped');
  sc.loop = 0; assert.strictEqual(hash(MO.render(sc, 99).px), hash(MO.render(sc, 16).px), 'held at its end');
  const base = new Uint8Array(320 * 200).fill(4); assert.strictEqual(MO.render(sc, 0, { base }).px[0], 4); assert.strictEqual(base[100 * 320 + 40], 4, 'the base is not drawn on');
  assert.strictEqual(MO.bytes(sc), 64000 + 32 + 24 + 40); assert.strictEqual(MO.rate(600000, 512000, 30), 15); assert.strictEqual(MO.rate(1000, 512000, 30), 30);
});
// ---- SOLID
const solid = (kind, o = {}, k = {}) => { const sc = MO.defScene(); sc.shapes.push(MO.defShape(kind, Object.assign({ w: 120 }, o, { keys: [key(0, k)] }))); return sc; };
T('every solid has a closed mesh that fits a ball of radius 1, and draws inside its size', () => {
  for (const kind of MO.SOLIDS) {
    const m = SO.mesh(MO.defShape(kind)); assert(m.v.length >= 4 && m.f.length >= 4 && m.tris >= m.f.length, kind + ': ' + m.v.length + ' corners');
    for (const p of m.v) assert(Math.hypot(p[0], p[1], p[2]) <= 1.0001, kind + ' fits');
    for (const f of m.f) for (const i of f) assert(i >= 0 && i < m.v.length);
    // (a CHART's key is a strip of its own along the foot of the picture, MO.chartKey: the solid is what stands above it)
    const sc = solid(kind, {}, { rx: 20, ry: 30 }), strip = (MO.chartKey(sc) || []).length; assert.strictEqual(strip > 0, kind === 'CHART', kind + ' has a key only if a chart');
    const r = MO.render(sc, 0), b = box(r.px.subarray(0, r.px.length - strip)); assert(r.pixels > 300 && r.tris > 0, kind + ' drew: ' + r.pixels);
    assert(b[0] >= 160 - 75 && b[2] <= 160 + 75 && b[1] >= 100 - 75 && b[3] <= 100 + 75, kind + ' within its size: ' + b); assert(r.cost > r.tris * SO.COST.tri);
  }
  const cube = SO.mesh(MO.defShape('CUBE')); assert.deepStrictEqual([cube.v.length, cube.f.length, cube.e.length, cube.tris], [8, 6, 12, 12]);
  assert(SO.mesh(MO.defShape('TEAPOT', { n: 8 })).tris < SO.mesh(MO.defShape('TEAPOT', { n: 16 })).tris, 'fewer steps, fewer triangles');
});
T('a cube face on is one square of one shade; turned, three faces of three shades; the shades are the colour\'s row of the palette', () => {
  const flat = MO.render(solid('CUBE', { dither: 0, col: 120 }), 0); const shades = new Set(flat.px.filter(v => v)); assert.strictEqual(shades.size, 1);
  const b = box(flat.px); assert(Math.abs((b[2] - b[0]) - (b[3] - b[1])) <= 1, 'a square: ' + b); assert.strictEqual(flat.tris, 2, 'the back faces are not drawn');
  const r = MO.render(solid('CUBE', { dither: 0, col: 120 }, { rx: 30, ry: 40 }), 0), set = new Set(r.px.filter(v => v));
  assert.strictEqual(set.size, 3); assert.strictEqual(r.tris, 6); for (const v of set) assert(v >= SO.ramp(120) && v < SO.ramp(120) + 16, 'in the row: ' + v);
  assert.strictEqual(SO.ramp(120), 112); assert.strictEqual(SO.ramp(33), 32); assert.strictEqual(SO.ramp(5), 16);
});
T('SMOOTH runs the shade across a face; a dither mixes two steps; WIRE is the edges in the colour; a light off is the room alone', () => {
  const sh = o => MO.render(solid('BALL', Object.assign({ n: 8, dither: 0 }, o), { rx: 10 }), 0), n = r => new Set(r.px.filter(v => v)).size;
  const f = sh({ shade: 'FLAT' }), g = sh({ shade: 'SMOOTH' }), w = sh({ shade: 'WIRE', col: 77 });
  assert(n(g) > n(f) - 3 && n(g) >= 8, 'smooth shades: ' + n(g) + ' flat: ' + n(f)); assert(g.cost > f.cost, 'and costs more');
  assert.deepStrictEqual([...new Set(w.px.filter(v => v))], [77]); assert(w.pixels < f.pixels / 2 && w.tris === 0);
  const sc = solid('CUBE', { dither: 1 }, { rx: 30, ry: 40 }); const d = MO.render(sc, 0); assert(new Set(d.px.filter(v => v)).size > 3, 'dithered');
  sc.lights[0].level = 0; sc.amb = 20; sc.shapes[0].dither = 0; assert.deepStrictEqual([...new Set(MO.render(sc, 0).px.filter(v => v))], [SO.ramp(120) + 3]);
});
T('the depth buffer: the nearer solid covers the farther whatever the order; farther is smaller; the camera goes round', () => {
  const two = (za, zb) => { const sc = MO.defScene(); sc.shapes.push(MO.defShape('CUBE', { w: 100, col: 40, dither: 0, keys: [key(0, { z: za })] }), MO.defShape('CUBE', { w: 100, col: 200, dither: 0, keys: [key(0, { x: 180, z: zb })] })); return MO.render(sc, 0).px; };
  const mid = 100 * 320 + 175; assert(two(0, 100)[mid] < 48 && two(0, 100)[mid] >= 32, 'the first is nearer'); assert(two(100, 0)[mid] >= 192, 'the second is nearer');
  const far = MO.render(solid('CUBE', {}, { z: 400 }), 0), nearer = MO.render(solid('CUBE', {}, {}), 0); assert(Math.abs(far.pixels * 4 - nearer.pixels) < nearer.pixels * 0.15, 'twice as far, about a quarter the pixels (its front face is nearer than its middle): ' + far.pixels + ', ' + nearer.pixels);
  const sc = solid('CUBE', { dither: 0 }, {}); sc.cam.yaw = 45; const r = MO.render(sc, 0); assert.strictEqual(r.tris, 4, 'two faces from a corner');
  const pot = solid('TEAPOT', { n: 12 }, { ry: 0 }), a = hash(MO.render(pot, 0).px); pot.shapes[0].keys.push(key(16, { ry: 360 })); pot.bars = 1;
  assert.notStrictEqual(hash(MO.render(pot, 4).px), a, 'a spin is other pixels'); assert.strictEqual(hash(MO.render(pot, 0).px), a);
});
T('the camera keyed: the camera goes round between its keys, the lights move; a scene without keys has its own camera throughout', () => {
  const sc = solid('CUBE', { dither: 0 }, {}); sc.bars = 1;
  const a = MO.render(sc, 8); sc.camKeys = [MO.camKey(sc, 0), Object.assign(MO.camKey(sc, 16), { yaw: 90, level0: 0 })];
  assert.strictEqual(hash(MO.render(sc, 0).px), hash(a.px), 'its first key is the scene\'s own camera');
  assert.strictEqual(MO.render(sc, 8).tris, 4, 'half way round: two faces, from a corner'); assert.notStrictEqual(hash(MO.render(sc, 8).px), hash(a.px));
  assert.strictEqual(MO.decode(MO.encode(sc)).cams.length, 2);
});
T('the camera lifted looks down: a cube lit from above shows its bright top above its front; lowered, its dark bottom below', () => {
  const sc = solid('CUBE', { dither: 0 }, {}); sc.lights[0] = { az: 0, el: 80, level: 80 };
  const faces = pitch => { sc.cam.pitch = pitch; const r = MO.render(sc, 0), f = {}; r.px.forEach((v, i) => { if (v) { const y = (i / 320) | 0; f[v] = f[v] || [999, 0]; f[v][0] = Math.min(f[v][0], y); f[v][1] = Math.max(f[v][1], y); } }); return Object.entries(f).sort((a, b) => a[1][0] - b[1][0]).map(e => +e[0]); };
  const up = faces(40), down = faces(-40); assert.deepStrictEqual([up.length, down.length], [2, 2]);
  assert(up[0] > up[1] && up[0] > down[0] && down[1] < up[1], 'looking down, the lit top above the front: ' + up + '; looking up, the front above the dark bottom: ' + down);
});
console.log('\n' + n + ' passed');
