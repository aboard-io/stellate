import test from 'node:test';
import assert from 'node:assert/strict';
import { T, table, start, change, same } from './harness.mjs';
import { display, drawn, Stand } from './drawn.mjs';

// At the top of a real bearing surface in thing.spl, in centimetres.
// Put one foot over the target so a narrow neck cannot miss both legs.
const surfaces = {
  piano: [0, 0, 100.5], cello: [0, 1, 125.6], marimba: [0, 0, 88.6],
  snare: [0, 0, 75.2], trombone: [7.5, -17.6, 179.8], floor: [0, 0, 0]
};
const more = { guitar: [0, 0, 108], kick: [0, 0, 57], saxophone: [0, 0, 112] };
const items = { shot: 5, brick: 0, cello: null, marimba: null, piano: null };
const heights = [50, 150, 300], labels = ['·', 'M', 'H', 'B', 'C'];
function drop(source, target, h) {
  const things = target === 'floor' ? [] : [[target, 0, 0, { LID: 0 }]];
  const n = things.length, what = items[source] ?? 100 + n;
  if (what >= 100) things.push([source, 400, 0, { LID: 0 }]);
  const [x, y, z] = surfaces[target] || more[target] || [0, 0, T.kind(target).size[2]];
  const [dx, dy] = source === 'piano' && target !== 'piano' ? [114, 67.4] :
    source === 'marimba' && target !== 'piano' ? [62.5, 0] : [0, 0];
  const r = what === 0 ? 3.25 : what === 5 ? 3.3 : 0;
  return table(things, [], { bars: 8, flings: [[0, what, x + dx, y + dy, z + h + r, 0, 0, 0]] });
}
const read = e => e.status().tabletop;

test('every Room thing has four finite, increasing thresholds in joules', async () => {
  for (const { id } of T.THINGS) {
    const e = await start(table([[id]]), { playing: false });
    e.render(.01);
    const [level, loss, ...thresholds] = read(e).damage[0];
    assert.equal(level, 0, id);
    assert.equal(loss, 0, id);
    assert.equal(thresholds.length, 4, id);
    for (const [i, j] of thresholds.entries())
      assert(Number.isFinite(j) && j > (thresholds[i - 1] ?? 0), id + ' ' + thresholds);
  }
});

test('ninety drops, with damage ordered by mass and height', async () => {
  const errors = [], draw = display(), seen = new Set();
  const lighter = new Map();
  for (const source in items) {
    const line = [source];
    for (const target in surfaces) {
      let prior = [];
      const cell = [];
      for (const h of heights) {
        const s = drop(source, target, h), e = await start(s);
        e.render(1.5);
        const t = read(e), id = [source, target, h].join(' ');
        for (const [i, [level, j, ...thresholds]] of t.damage.entries()) {
          if (!(thresholds[0] > 0 && thresholds.every((v, i) => !i || v > thresholds[i - 1]))) errors.push(id + ' thresholds');
          if (level < prior[i]?.[0] || j < prior[i]?.[1]) errors.push(id + ' regression on ' + i);
          if (!i && target !== 'floor') {
            const key = target + h;
            if (j < lighter.get(key)) errors.push(id + ' lighter hit harder');
            lighter.set(key, j);
          }
          if (level !== thresholds.filter(v => j >= v).length) errors.push(id + ' grade on ' + i);
          const kind = s.things[i].kind;
          if (!seen.has(kind)) { console.log(kind, thresholds.join(' ')); seen.add(kind); }
        }
        if (items[source] != null && !t.bodies.some(b => b[1] < 0 && b[2] === items[source] && b[5] < surfaces[target][2] + h))
          errors.push(id + ' did not fall');
        const bottom = target === 'floor' ? undefined : t.damage[0][0];
        const top = items[source] == null ? t.damage.at(-1)[0] : undefined;
        prior = t.damage;
        if (source === 'shot' && h === 300 && ['cello', 'snare'].includes(target))
          assert(bottom >= 2 && t.damage[0][1] > 6, id);
        if (source === 'piano' && target === 'floor') {
          const share = t.damage[0][1] / (480 * 9.81 * h / 100);
          assert(share > .54 && share < .59, id + ' ' + share);
        }
        cell.push((labels[top] || '–') + (labels[bottom] || '–'));
        if (source === 'brick' && target === 'piano' && bottom !== 1) errors.push(id);
        if (source === 'piano' && target !== 'piano' && target !== 'floor' && bottom !== 4) errors.push(id);
        if (h === 150 && source === 'cello' && target === 'piano' && (top !== 3 || bottom !== 1)) errors.push(id);
        if (h === 150 && source === 'piano') {
          if (target === 'piano' && (top !== 3 || bottom !== 4 || t.things[0][5] !== 7)) errors.push(id);
          if (target === 'floor' && top !== 3) errors.push(id);
          if (bottom === 4) {
            if (!t.bodies.some(b => b[1] === 0 && b[2] >= 0 && b[14] > 0)) errors.push(id + ' no pieces');
            if (!draw(s, t).every(([, matrix]) => matrix.every(Number.isFinite))) errors.push(id + ' draw');
          }
        }
      }
      line.push(cell.join(' '));
    }
    console.log('| ' + line.join(' | ') + ' |');
  }
  assert.deepEqual(errors, []);
});

test('after a crush the stand and each section reopen in the same place, then mend', async () => {
  const s = drop('piano', 'snare', 150);
  const e = await start(s);
  const take = e.render(1.4);
  for (const block of [1, 7, 16]) {
    const again = await start(s, { block });
    same(take, again.render(1.4));
    assert.deepEqual(read(again).bodies, read(e).bodies);
  }
  const impact = read(e);
  e.call('stop');
  e.render(.1);
  e.call('locate', { bar: 0 });
  e.call('play');
  e.render(1.4);
  assert.deepEqual(read(e).bodies, impact.bodies);
  assert.deepEqual(read(e).damage, impact.damage);
  e.render(2.7);
  const jump = await start(s, { from: 2 });
  jump.render(.1);
  assert.deepEqual(read(jump).bodies, read(e).bodies);
  const pieces = t => t.bodies.filter(b => b[1] === 0 && b[2] >= 0).map(b => [b[14], ...b.slice(3, 10)]).sort((a, b) => a[0] - b[0]);
  e.render(4); // Compare after all the sections have settled.
  const before = pieces(read(e));
  assert(before.length >= 4);
  let saved = T.state({ ...s, flings: [] });
  for (const slot of [0, 1]) {
    const raw = e.call('tabletopWorn', 0, 0, slot), list = [];
    for (let i = 0; i < raw.length; i += 3) list.push([T.WORN[raw[i]], raw[i + 1], raw[i + 2]]);
    saved = T.acts.scars(saved, { slot, list, broken: T.shards(e.call('tabletopBroken', 0, 0, slot)) });
  }
  const reopened = await start(T.state(JSON.parse(JSON.stringify(saved))), { playing: false });
  reopened.render(.1);
  const t = read(reopened);
  assert.equal(t.damage[0][0], 4);
  const after = pieces(t);
  assert.equal(after.length, before.length);
  for (const [i, row] of after.entries()) {
    assert.equal(row[0], before[i][0]);
    for (let j = 1; j < row.length; j++)
      assert(Math.abs(row[j] - before[i][j]) < (j <= 3 ? .1 : .001), JSON.stringify([row, before[i]]));
  }
  change(reopened, T.acts.mend(saved, { slot: 0 }));
  reopened.render(.1);
  assert.equal(read(reopened).damage[0][0], 0);
  assert.equal(pieces(read(reopened)).length, 0);
});

test('even at the launch limit coins leave the case standing', async () => {
  const flings = Array.from({ length: 20 }, (_, i) =>
    [i / 2, 2, i * 5 - 50, i % 3 * 17, 210, 0, 0, -3000]);
  const e = await start(table([['piano', 0, 0, { LID: 0 }]], [], { bars: 8, flings }));
  e.render(3);
  const t = read(e);
  assert.equal(t.damage[0][0], 1);
  assert.equal(t.things[0][5], 0);
  assert(!t.bodies.some(b => b[1] === 0 && b[2] <= -2));
});

// In room coordinates the second axis points up. A piece may have
// several different local origins, including one below the floor.
function aboveFloor(rows) {
  for (const [{ v }, m] of rows) {
    let low = Infinity;
    for (let j = 0; j < v.length; j += 8)
      low = Math.min(low, m[1]*v[j] + m[5]*v[j+1] + m[9]*v[j+2] + m[13]);
    assert(low >= 0, low + ' cm');
  }
}

test('the loose tail has no legs or rim and every piece clears the floor', async () => {
  assert.equal(Stand.LOOKS.piano.surfaces('tail')[0].name, 'case-open');
  const detached = i => [2, 3, 4, 8, 9, 10].includes(i) ? 7 : 0;
  const wood = drawn('piano', { detached }).filter(p => p.name === 'case-open');
  assert(wood.length);
  for (const { points } of wood) for (const [x, y, z] of points) {
    assert(y >= 55, 'leg or pedal frame left in the case');
    assert(!(x >= -117 && x <= 75 && z < -67 && y > 61.5), 'rim left in the case');
  }
  const s = drop('piano', 'piano', 300), e = await start(s, { bpm: 60 });
  e.render(16);
  assert(read(e).bodies.some(b => b[2] === 9 && b[14]));
  aboveFloor(display()(s, read(e)));
});

test('a broken frame retains vertices from the original look', async () => {
  const draw = display();
  const key = (x, y, z) => [x, y, z].map(v => Math.round(v * 100)).join('/');
  for (const kind of ['snare', 'trombone', 'kick', 'saxophone', 'marimba', 'cello', 'guitar', 'clarinet', 'harp', 'vibraphone']) {
    const s = drop('piano', kind, 150), e = await start(s);
    e.render(2.5);
    const t = read(e);
    assert.equal(t.damage[0][0], 4, kind);
    const rows = draw(s, t).filter(row => row[6]?.one === 0);
    aboveFloor(rows);
    const original = new Set();
    for (const { points } of drawn(kind)) for (const p of points) original.add(key(...p));
    // A vertex on a seam can occur more than once. Count it only once.
    const count = original.size;
    for (const [{ v }] of rows) for (let j = 0; j < v.length; j += 8)
      original.delete(key(v[j], v[j + 1], v[j + 2]));
    assert(count - original.size > 500, kind + ' ' + (count - original.size));
  }
});

test('a splitting lid gives the falling grand no second kick', async () => {
  // Break the visitor on impact, independently of where the debris lands.
  const lid = { LID: 66.7 };
  const s = table([['piano', 0, 0, lid], ['piano', 400, 0, lid]], [],
    { bars: 8, flings: [[0, 101, 0, 0, 350.5, 0, 0, 0]] });
  const e = await start(s, { bpm: 60 });
  let pieces = 0, until = -1, low = Infinity, rise = 0;
  for (let i = 0; i < 1100; ++i) {
    e.render(.002);
    const { bodies } = read(e);
    const n = bodies.filter(b => b[1] === 1 && b[2] === 0 && b[14] > 0).length;
    const frame = bodies.find(b => b[1] === 1 && b[2] === -2);
    if (n > pieces) { low = frame[14]; until = i + 6; }
    pieces = n;
    if (i <= until) {
      low = Math.min(low, frame[14]);
      rise = Math.max(rise, frame[14] - low);
    }
  }
  assert.equal(read(e).damage[1][0], 3);
  assert(pieces >= 3);
  assert(rise < 15, rise + ' J');
});
