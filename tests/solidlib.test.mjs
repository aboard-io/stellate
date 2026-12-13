// SOLID's LIBRARY (ui/os/app/solid-lib.js; docs/STELLATE88.md 43.34), in node: every item builds within the chip's
// limits and the library's own (closed, the right way out, at most eight corners a face, in the ball), goes into the
// scene list and comes back as the chip reads it, and draws; the folders hold hundreds; finding by words; a model
// brought in (OBJ, STL ASCII and binary) read, thinned to fit and packed into the song's compact form and back.
//   node tests/solidlib.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const MO = require('../ui/os/app/motion-core.js'), SO = require('../ui/os/app/solid-core.js'), LIB = require('../ui/os/app/solid-lib.js');
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };

T('every item builds within limits: closed, the right way out, faces of 3 to 8 corners, in the ball; the scene list takes it and the chip reads it back', () => {
  const bad = [];
  for (const it of LIB.items()) {
    const m = LIB.mesh(it.id), p = LIB.check(m, { closed: !it.as });
    if (p.length) { bad.push(it.id + ': ' + p.join(', ')); continue; }
    const sh = it.as ? MO.defShape(it.as.kind, { n: it.as.n || 12, text: it.as.text || '' }) : MO.defShape('MODEL', { item: it.id });
    const sc = Object.assign(MO.defScene(), { shapes: [sh] }), L = MO.decode(MO.encode(sc));
    if (!L || L.shapes.length !== 1 || L.shapes[0].mesh.f.length !== SO.mesh(sh).f.length) bad.push(it.id + ': the chip did not read it whole');
    else if (L.shapes[0].kind >= MO.CHIP_KINDS) bad.push(it.id + ': a kind the chip does not know');
  }
  assert.deepStrictEqual(bad, []);
});
T('hundreds of items in twelve folders, each folder with a score or more; names unique; the ids those of old songs (SOLID\'s own kinds) among them', () => {
  const items = LIB.items(); assert(items.length >= 500, items.length + ' items');
  assert.strictEqual(LIB.FOLDERS.length, 12);
  for (const f of LIB.FOLDERS) assert(LIB.inFolder(f).length >= 20, f + ': ' + LIB.inFolder(f).length);
  assert.strictEqual(new Set(items.map(it => it.id)).size, items.length, 'ids unique');
  for (const k of MO.SOLIDS.filter(k => k !== 'MODEL' && k !== 'CHART')) assert(items.some(it => it.as && it.as.kind === k), k + ' is in the library'); // (a CHART is made from numbers typed: SOLID's CHART)
  for (const it of items) assert(it.folder.length && it.name.length <= 32 && it.name === it.name.toUpperCase(), it.id);
});
T('a MODEL draws: pixels, triangles priced; one the library does not have is a cube', () => {
  for (const id of ['POLYHEDRA/SNUB DODECAHEDRON', 'VEHICLES/CAR', 'NATURE/TREE', 'ABSTRACT/TORUS KNOT 2-3']) {
    const sc = Object.assign(MO.defScene(), { shapes: [MO.defShape('MODEL', { item: id, w: 140, keys: [Object.assign(MO.defKey(0), { rx: 20, ry: 30 })] })] });
    const r = MO.render(sc, 0); assert(r.pixels > 1500 && r.tris > 10 && r.cost < 512000, id + ': ' + JSON.stringify({ px: r.pixels, tris: r.tris, cost: r.cost }));
  }
  assert.strictEqual(SO.mesh(MO.defShape('MODEL', { item: 'NOWHERE/NOTHING' })).v.length, 8);
});
T('finding: words in names and what an item is, in a folder or in all; nothing found is nothing', () => {
  assert(LIB.find('STAR', null).length >= 8); assert(LIB.find('star', 'SYMBOLS').every(it => it.folder === 'SYMBOLS'));
  assert(LIB.find('KNOT TORUS', null).every(it => it.folder === 'ABSTRACT')); assert(LIB.find('fruit', null).some(it => it.name === 'APPLE'));
  assert.strictEqual(LIB.find('ZZQX', null).length, 0); assert.strictEqual(LIB.find('', 'FOOD').length, LIB.inFolder('FOOD').length);
});
T('a model brought in: an OBJ (quads, negative corners) and an STL (ASCII and binary) read, thinned to fit, packed and unpacked the same', () => {
  // a ball of many corners as OBJ
  const lat = 40, lon = 60, v = [], f = [];
  for (let i = 0; i <= lat; ++i) for (let j = 0; j < lon; ++j) { const a = Math.PI * i / lat, b = 2 * Math.PI * j / lon; v.push([Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]); }
  for (let i = 0; i < lat; ++i) for (let j = 0; j < lon; ++j) { const a = i * lon + j + 1, b = i * lon + (j + 1) % lon + 1; f.push([a, b, b + lon, a + lon]); }
  const obj = v.map(p => 'v ' + p.join(' ')).join('\n') + '\n' + f.map(q => 'f ' + q.map(k => k + '/1/1').join(' ')).join('\n') + '\nf -1 -2 -3\n';
  const m = LIB.parse('ball.obj', new TextEncoder().encode(obj)); assert(m && m.v.length === v.length && m.f.length === f.length * 2 + 1, 'read: ' + (m && m.f.length));
  const d = LIB.decimate(m); assert(d.v.length <= LIB.IMPORT.verts && d.f.length <= LIB.IMPORT.tris && d.f.length > 100, 'thinned: ' + d.v.length + ' ' + d.f.length);
  const s = LIB.pack(d), u = LIB.unpack(s); assert(s.length < 16384, s.length + ' bytes');
  assert.strictEqual(u.f.length, d.f.length); assert(u.v.every((p, i) => p.every((x, k) => Math.abs(x - d.v[i][k]) < 0.01)));
  const sc = Object.assign(MO.defScene(), { shapes: [MO.defShape('MODEL', { item: 'IMPORT', mesh: s, w: 120 })] }); assert(MO.render(sc, 0).pixels > 2000, 'it draws');
  // an STL, ASCII then binary: a tetrahedron
  const P = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], F = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
  const ascii = 'solid t\n' + F.map(q => 'facet normal 0 0 0\nouter loop\n' + q.map(i => 'vertex ' + P[i].join(' ')).join('\n') + '\nendloop\nendfacet').join('\n') + '\nendsolid t\n';
  const a = LIB.parse('t.stl', new TextEncoder().encode(ascii)); assert(a && a.v.length === 4 && a.f.length === 4, 'ASCII STL welded');
  const bin = new Uint8Array(84 + 50 * F.length), dv = new DataView(bin.buffer); dv.setUint32(80, F.length, true);
  F.forEach((q, i) => q.forEach((k, j) => P[k].forEach((x, c) => dv.setFloat32(84 + i * 50 + 12 + j * 12 + c * 4, x, true))));
  const b = LIB.parse('t.stl', bin); assert(b && b.v.length === 4 && b.f.length === 4, 'binary STL welded');
  assert.strictEqual(LIB.parse('x.obj', new TextEncoder().encode('hello')), null, 'nothing in it');
  assert.strictEqual(LIB.unpack('!!'), null);
});
T('a thumbnail: the item drawn small, clear where it is not', () => {
  const t = LIB.thumb('POLYHEDRA/ICOSAHEDRON', 48, 36); let on = 0; for (let i = 3; i < t.length; i += 4) if (t[i]) on++;
  assert(on > 300 && on < 48 * 36, on + ' pixels'); assert.strictEqual(LIB.thumb('POLYHEDRA/ICOSAHEDRON', 48, 36), t, 'made once');
});
// CHART (solid-core.js): business graphics in 3D, a solid a piece
T('a CHART: numbers read from words; each style\'s pieces closed and the right way out, in the ball; a piece a solid in the scene list, each slice its own row; GROW sizes them up in turn; drawn and priced', () => {
  assert.deepStrictEqual(SO.chartData('SALES 12, RENT 7, ADS 4'), [{ name: 'SALES', v: 12 }, { name: 'RENT', v: 7 }, { name: 'ADS', v: 4 }]);
  assert.deepStrictEqual(SO.chartData('12 7 4 9').map(q => q.v), [12, 7, 4, 9]); assert.deepStrictEqual(SO.chartData('jan 3 feb 4.5 mar $7'), [{ name: 'JAN', v: 3 }, { name: 'FEB', v: 4.5 }, { name: 'MAR', v: 7 }]);
  assert.deepStrictEqual(SO.chartData('1 2 3 4 5 6 7 8 9 10').length, SO.CHART_MAX, 'eight at most'); assert.deepStrictEqual(SO.chartData('NOTHING'), [{ name: '', v: 1 }], 'no numbers: one'); assert.deepStrictEqual(SO.chartData('A -3, B 2').map(q => q.v), [0, 2], 'none below 0');
  const key = (o = {}) => [Object.assign(MO.defKey(0), { rx: 25, ry: -20 }, o)];
  for (const chart of SO.CHARTS) for (const data of ['SALES 12, RENT 7, ADS 4, TAX 5', '1 2 3 4 5 6 7 8', '5']) {
    const sh = MO.defShape('CHART', { chart, data, w: 160, keys: key() }), c = SO.chart(sh), n = SO.chartData(data).length, what = chart + ' "' + data + '"';
    assert.strictEqual(c.pieces.length, chart === 'PIE' ? n : chart === 'BARS' ? n + 1 : Math.max(1, n - 1) + 1, what + ': its pieces');
    for (const p of c.pieces) assert.deepStrictEqual(LIB.check({ v: p.v, f: p.f }), [], what);
    const sc = Object.assign(MO.defScene(), { shapes: [sh] }), L = MO.decode(MO.encode(sc));
    assert(L && L.shapes.length === c.pieces.length && L.shapes.every(q => q.kind === MO.CHIP_KINDS - 1), what + ': a solid a piece, of a kind the chip knows'); assert.strictEqual(MO.chipShapes(sc), c.pieces.length);
    assert(L.legend.some(v=>v===1) && L.legend.includes(SO.chartCol(sh.col,0)), 'label text and swatch');
    assert.strictEqual(MO.decode(MO.encode(sc).slice(0,-1)),null,'refuse an incomplete key');
    const cols = SO.pieces(sh).filter((q, i) => c.pieces[i].k >= 0).map(q => SO.ramp(q.col));
    if (chart === 'PIE' || chart === 'BARS') assert.strictEqual(new Set(cols).size, cols.length, what + ': a row of the palette a slice');
    const m = SO.mesh(sh), r = MO.render(sc, 0); assert(m.tris > 20 && m.tris < 600 && m.v.every(q => Math.hypot(...q) <= 1.0001), what + ': ' + m.tris + ' triangles, in the ball');
    assert(r.pixels > 2000 && r.tris > 10 && r.cost > r.tris * SO.COST.tri && r.cost < 200000, what + ': drawn ' + JSON.stringify({ px: r.pixels, tris: r.tris, cost: r.cost }));
    assert.strictEqual(MO.bytes(sc), 64000 + 32 + 24 + 20 + SO.bytes(sh) + L.legend.length); assert(SO.bytes(sh) > c.pieces.length * 100, 'its pieces in the clip memory');
  }
  // GROW: keys of g 0, 500, 1000 over a bar: at 0 a bar chart is its floor alone; half way, half its bars; then whole
  const sh = MO.defShape('CHART', { chart: 'BARS', data: '4 6 8 5', w: 160, keys: [Object.assign(MO.defKey(0), { g: 0 }), Object.assign(MO.defKey(8), { g: 500 }), Object.assign(MO.defKey(16), { g: 1000 })] }), sc = Object.assign(MO.defScene(), { shapes: [sh] });
  const ps = SO.pieces(sh); assert.deepStrictEqual(ps.map(p => p.keys.map(k => k.s)), [[100, 100, 100], [0, 100, 100], [0, 100, 100], [0, 0, 100], [0, 0, 100]], 'the floor whole; the bars in turn');
  const f0 = MO.render(sc, 0), f8 = MO.render(sc, 8), f16 = MO.render(sc, 16); assert(f0.pixels < f8.pixels && f8.pixels < f16.pixels, 'it grows: ' + [f0.pixels, f8.pixels, f16.pixels]);
  const legend = MO.chartKey(sc);
  assert.deepStrictEqual(f0.px.slice(-legend.length),legend);
  assert.deepStrictEqual(f16.px.slice(-legend.length),legend,'stable through growth');
  assert(f0.tris > 0 && f0.px.slice(0,-legend.length).every(v => v === 0 || (v >= 16 && v < 32)), 'at 0 the floor alone, in the greys'); assert(f8.px.slice(0,-legend.length).some(v => v >= 32), 'then bars in colour');
  assert.deepStrictEqual([SO.growAt(sh, 0), SO.growAt(sh, 4), SO.growAt(sh, 12), SO.growAt(sh, 99)], [0, 250, 750, 1000]);
});
console.log('\n' + n + ' passed');
