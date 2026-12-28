// Geometry in the original body frame, then the display list after each hit.
// node tests/table/pieces.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { pieces } from '../../tools/table-hulls.mjs';
import { Stand, T, display, drawn } from './drawn.mjs';

const { K } = Stand;
const point = (v, i) => [v[i], v[i+1], v[i+2]];
function area({ v, i }) {
  let sum = 0;
  for (let k = 0; k < i.length; k += 3) {
    const p = point(v, i[k]*8);
    const [a,b,c] = point(v, i[k+1]*8).map((x,j) => x-p[j]);
    const [x,y,z] = point(v, i[k+2]*8).map((x,j) => x-p[j]);
    sum += Math.hypot(b*z-c*y, c*x-a*z, a*y-b*x) / 2;
  }
  return sum;
}

// A T junction needn't have identical indices. Measure both endpoints and the
// midpoint of every torn segment against the closest segment on another board.
function fits(pieces, name) {
  const lines = [];
  pieces.forEach((piece, board) => {
    for (const part of piece) if (part.name === name && part.role === 'edge') {
      const { v } = part.shape;
      for (let j = 0; j < v.length; j += 32) lines.push([board, point(v,j), point(v,j+8)]);
    }
  });
  assert(lines.length > 0, name + ' has a torn edge');
  let gap = 0;
  for (const [board, p, q] of lines) for (const [x,y,z] of [p,q,p.map((v,j) => (v+q[j])/2)]) {
    let best = Infinity;
    for (const [other,a,b] of lines) {
      if (board === other) continue;
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], X=x-a[0], Y=y-a[1], Z=z-a[2];
      const t = Math.min(1,Math.max(0,(dx*X+dy*Y+dz*Z)/(dx*dx+dy*dy+dz*dz || 1)));
      best = Math.min(best, (X-t*dx)**2+(Y-t*dy)**2+(Z-t*dz)**2);
      if (best < 1e-12) break;
    }
    gap = Math.max(gap, Math.sqrt(best));
  }
  assert(gap < 0.1, name + ' gap ' + gap + ' cm');
}

for (const kind of ['cello','guitar','piano']) test(kind + ' holds its outline, finish and mating edges', () => {
  const look = Stand.LOOKS[kind], shapes = look.shapes(K);
  for (const form of T.kind(kind).bodies.slice(0,5)) {
    const sources = look.surfaces(form[0]);
    const mesh = n => shapes[n] ||= look.more(K,n);
    const pieces = K.fracture(form,sources,mesh);
    assert.deepEqual(pieces, K.fracture(form,sources,mesh));
    for (const cell of pieces) {
      const triangles = cell.reduce((a,p) => a+p.shape.i.length/3,0);
      assert(triangles <= 3000, form[0] + ' triangles ' + triangles);
      for (const p of cell) {
        assert(p.shape.v.every(Number.isFinite));
        if (p.role !== 'face') {
          assert(['maple','spruce'].includes(p.material));
          assert(p.colour[0] > .65 && p.colour[1] > .4);
        }
      }
    }
    for (const s of sources) {
      const parts = pieces.flat().filter(p => p.name === s.name);
      const faces = parts.filter(p => p.role === 'face' || p.role === 'inside');
      const share = faces.reduce((a,p) => a+area(p.shape),0) / area(mesh(s.name));
      assert(Math.abs(share-1) < .02, s.name + ' area ' + share);
      if (s.skin || s.cap) fits(pieces,s.name);
      if (s.skin) {
        for (const cell of pieces) {
          const face = cell.find(p => p.name === s.name && p.role === 'face');
          if (!face) continue;
          const inside = cell.find(p => p.name === s.name && p.role === 'inside');
          if (s.name === 'top') {
            assert.equal(face.material, kind === 'cello' ? 'shellac' : 'spruce');
            assert.deepEqual([...face.colour], kind === 'cello' ? [.30,.075,.022] : [.62,.36,.13]);
            assert.equal(inside.material, 'spruce');
          } else assert.equal(inside.material, 'maple');
          const a = face.shape.v, b = inside.shape.v;
          for (let i=0; i<a.length; i+=8) {
            const d = Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]);
            assert(d >= .299 && d <= .801, s.name + ' thickness ' + d);
          }
        }
      }
    }
  }
});

const state = kind => ({ ...T.state({ things: [{ slot: 0, kind, x: 0, y: 0, turn: 0, set: {} }] }), mics: [] });
const body = (form, bits, x = 0, y = 0) => [0,0,form,x,0,y,0,0,0,1,0,0,0,0,bits];
const status = (lost, ...bodies) => ({ things: [[...Array(15).fill(0),lost]], bodies });
for (const kind of ['cello','guitar']) test(kind + ' regroups the same surfaces and frees them on mend', () => {
  const draw = display(), s = state(kind), whole = draw(s,status(0)), initial = new Set(whole.map(r=>r[0]));
  const cells = T.kind(kind).bodies[0].slice(1).map((_,i) => body(0,1<<i,100+i,10));
  const mask = (1<<cells.length)-1;
  const joined = draw(s,status(mask,body(0,mask,100,10)));
  const loose = draw(s,status(mask,...cells));
  for (const row of cells) {
    const bits = loose.filter(([,M]) => Math.abs(M[12]-row[3]) < .001);
    assert(bits.length, 'missing board ' + row[14]);
    assert(bits.some(([m]) => [0,1,2].some(k => new Set(m.v.filter((_,i) => i%8===k)).size > 10)), 'box ' + row[14]);
  }
  // A fresh hole must have exactly the face that left it, once. Reunite
  // the display lists by mesh identity, ignoring the two body transforms.
  const half = mask & 0xaaaaa, split = draw(s,status(half,body(0,half,500,10)));
  const reunited = draw(s,status(0));
  assert.deepEqual(reunited,whole);
  const cuts = joined.filter(([m]) => !initial.has(m) && m.dropped);
  assert(cuts.length > 20);
  for (const [m] of cuts) {
    assert(loose.some(([n]) => n === m));
    assert.equal(split.filter(([n]) => n === m).length,1);
  }
  const data = list => list.map(([{ v, i }, M, mat, colour]) => [v, i, M, mat, colour]);
  assert.deepEqual(data(draw(s,status(mask,...cells))), data(loose));
});
for (const kind of ['saxophone','trombone']) test(kind + ' tears hollow tubes at a damaged joint', () => {
  const told = Array(12).fill(0);
  if (kind === 'saxophone') told[10] = 3; else told[9] = 3000;
  const torn = drawn(kind,{told}).filter(p => p.name.startsWith('torn'));
  assert(torn.length >= 2);
  for (const p of torn) {
    assert(['metal','springSteel','brass'].includes(p.material));
    assert(p.points.flat().every(Number.isFinite));
    assert(p.faces.length > 300);
  }
});

// Read the actual Box3D point arrays, including all lobes of a compound.
function cooked() {
  const url = new URL('../../src/stellate88/table/PieceHulls.inc', import.meta.url);
  const source = readFileSync(url, 'utf8'), hulls = new Map();
  for (const [, id, data] of source.matchAll(/static const char (\w+)_\d\[\] =([^;]+);/g)) {
    const b = Buffer.from([...data.matchAll(/\\x(..)/g)].map(m => parseInt(m[1], 16)));
    // b3HullData.vertexCount and pointOffset, guarded by B3_HULL_VERSION.
    const n = b.readInt32LE(100), at = b.readInt32LE(108);
    assert(n >= 4 && n <= 44, id);
    if (!hulls.has(id)) hulls.set(id, []);
    for (let i = 0; i < n; ++i)
      hulls.get(id).push([0, 4, 8].map(j => b.readFloatLE(at + 12*i + j)));
  }
  return hulls;
}

// Rest a support plane on each side, then try oblique edges and corners.
function* normals() {
  for (const sign of [-1, 1]) for (const axis of [0, 1, 2])
    yield [0, 1, 2].map(i => i === axis ? sign : 0);
  for (let i = 0; i < 256; ++i) {
    const z = (i + .5) / 128 - 1, r = Math.sqrt(1 - z*z);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    yield [r * Math.cos(a), r * Math.sin(a), z];
  }
}
function low(points, [a, b, c]) {
  let bottom = Infinity;
  for (const [x, y, z] of points) bottom = Math.min(bottom, a*x + b*y + c*z);
  return bottom;
}

const hulls = cooked();
for (const kind of ['cello','guitar','piano']) test(kind + ' loose parts touch the table', t => {
  let worst = 0;
  for (const { form, i, meshes, points } of pieces([kind])) {
    const id = [kind, form, i].join('_'), hull = hulls.get(id);
    assert(hull, id);
    const count = meshes.reduce((n, [m]) => n + m.i.length / 3, 0);
    assert(count > 0 && count <= 3000, id + ' triangles ' + count);
    assert(meshes.some(([m]) => [0,1,2].some(k =>
      new Set(m.v.filter((_,i) => i%8 === k)).size > 4)), 'box ' + id);
    for (const normal of normals()) {
      const gap = low(points, normal) - low(hull, normal);
      assert(Math.abs(gap) <= .3, [id, normal, gap].join(' '));
      worst = Math.max(worst, Math.abs(gap));
    }
  }
  t.diagnostic('largest floor error ' + worst.toFixed(3) + ' cm');
});

test('the same recorded brick twice gives the same picture', async t => {
  const { table, start } = await import('./harness.mjs');
  const flings = [[8,0,10,60,30,0,-1200,0,0,0,0]];
  const s = T.state({ ...table([['cello',0,0],['out',190,0]]), flings, bars: 4 });
  const play = async () => {
    const e = await start(s,{note:null,bars:8});
    e.render(2.45);
    return e.status().tabletop;
  };
  const first = await play();
  if (first.things[0].length < 16) return t.skip('Use S88_ENGINE_DIR with board masks');
  const mask = first.things[0][15];
  assert(mask > 0);
  assert.equal(first.bodies.filter(b=>b[1]===0).reduce((bits,b)=>bits|b[14],0),mask);
  const picture = now => display()(s,now).map(([m,M,mat,colour]) => [m.v,m.i,M,mat,colour]);
  assert.deepEqual(picture(first),picture(await play()));
});
