// Run with node tests/atlas-access.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Access from '../ui/lib/atlas/access.js';
import * as Marks from '../ui/lib/atlas/marks.js';
import { lookNamed } from '../ui/lib/atlas/src/look/compile.js';
import { variables } from '../ui/lib/atlas/src/look/css.js';
import * as Scene from '../ui/lib/atlas/scene.js';
import * as Space from '../ui/lib/atlas/space.js';
const { tree, card, size, say } = Access;
const part = 'root/p0', bass = part + '/t0', lead = part + '/t1';
const chunks = new Map([
  ['root', {
    v: 1, id: 'root', rev: 'r0', aspect: 1.6,
    ids: ['root', part], up: [-1, 0], names: ['Studio', 'Verse'],
    kinds: ['folder', 'part'], kind: [0, 1], colors: ['#c9cfd0'], color: [0, 0],
    size: [2, 2], more: [0, 1], rects: [0, 0, 1, 1, 0, 0.12, 1, 0.88], notes: ['', ''],
  }],
  [part, {
    v: 1, id: part, rev: 'r1', aspect: 1.6,
    ids: [part, bass, lead], up: [-1, 0, 0], names: ['Verse', 'Bass', 'Lead'],
    kinds: ['part', 'item'], kind: [0, 1, 1], colors: ['#c9cfd0'], color: [0, 0, 0],
    size: [2, 1, 1], more: [0, 1, 1], rects: [0, 0, 1, 1, 0, 0.12, 1, 0.42, 0, 0.56, 1, 0.42], notes: ['', '', ''],
  }],
  [bass, {
    v: 1, id: bass, rev: 'r2', aspect: 1.6,
    ids: [bass, bass + '/n0'], up: [-1, 0], names: ['Bass', 'C4'],
    kinds: ['item', 'leaf'], kind: [0, 1], colors: ['#c9cfd0'], color: [0, 0],
    size: [1, 1], more: [0, 0], rects: [0, 0, 1, 1, 0.05, 0.15, 0.9, 0.7], notes: ['', ''],
  }],
]);
const source = { root: 'root', chunk: async id => chunks.get(id) || null };
const space = Space.create(source);
const load = async id => {
  space.begin(); space.get(id, 0); space.end();
  await new Promise(ok => setImmediate(ok));
};
assert.deepEqual(tree(space, {}, null), []);
const lengths = [];
for (const id of ['root', part, bass]) {
  await load(id);
  const before = space.size, rows = tree(space, {}, bass);
  assert.deepEqual(space.size, before);
  lengths.push(rows.length);
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
}
assert.deepEqual(lengths, [2, 4, 5]);
const rows = tree(space, {}, bass), r = rows[2];
assert.deepEqual(rows.map(r => [r.level, r.setsize, r.posinset, r.expanded]),
  [[1,1,1,true], [2,1,1,true], [3,2,1,true], [4,1,1,undefined], [3,2,2,false]]);
assert.equal(r.chosen, true);
assert(r.box.y < rows[4].box.y);
assert(rows[3].box.x >= r.box.x && rows[3].box.y >= r.box.y);
assert.equal(tree(space, { expanded: new Set(['root']) }, part).length, 2);
const news = [1, 3, 2].map(at => ({ who: 'Agent A', id: bass, at, verb: at === 2 ? 'read' : 'edit', what: 'take' }));
const notes = [{ on: bass, text: 'Keep', moved_from: 'Old' }, { on: bass, deleted_at: 'then' }, { on: part }];
const c = card(r, news, notes, [{ id: part, dir: 'in' }]);
assert.deepEqual(c.news.map(e => e.at), [3, 2]);
assert.deepEqual(c.notes, [notes[0]]);
assert.deepEqual(c.where.map(n => n.name), ['Studio', 'Verse']);
assert.deepEqual(c.beside.map(n => n.name), ['Lead']);
assert.deepEqual(c.inside.map(n => n.name), ['C4']);
assert.equal(c.usedBy.length, 1);
for (const [event, expected] of [
  [{ name: 'Studio', facts: '412 files', working: 3 }, 'Studio, 412 files, 3 being worked on.'],
  [{ type: 'find', total: 0, space: 'Studio' }, 'No matches in Studio.'],
  [{ type: 'find', total: 1, space: 'Studio' }, '1 match in Studio.'],
  [{ type: 'lock' }, 'Opened Bass.'], [{ type: 'unlock' }, 'Back to Bass.'],
  [{ type: 'person', who: 'Guest', locked: 'Bass' }, 'Guest has Bass open.'],
  [{ who: 'Guest', point: { id:'Verse', x:.5, y:.5 } }, 'Guest is at Verse.'],
  [{ type: 'quiet', missed: 5 }, 'Quiet off, 5 updates missed.'],
  [{ type: 'only', name: 'My things', total: 7 }, 'Only My things, 7 matches.'],
  [{ type: 'follow', who: 'Guest', on: false }, 'Stopped following Guest.'],
  [news[0], 'Agent A is editing Bass, take.'], [{ type: 'news', total: 3 }, '3 updates.'],
  [{ reason: 'Read only.' }, 'Read only.']
]) assert.equal(say({ node: r }, event), expected);
console.log('tree rows', lengths.join(' → '), 'levels', Math.max(...rows.map(n => n.level)));

// Read what the stylesheet names, and what the look has for it. Use the scene's luminance calculation.
const css = readFileSync(new URL('../ui/lib/atlas/access.css', import.meta.url), 'utf8');
const names = [...css.split('.atlas[data-ground] {')[1].split('}')[0].matchAll(/--(\w+): var\((--za-color-\w+)\)/g)];
const ratios = [];
for (const [ground, bg] of Object.entries(Marks.grounds)) {
  const all = variables(lookNamed(ground)), pairs = Object.fromEntries(names.map(m => [m[1], all[m[2]]]));
  assert.equal(pairs.paper, bg);
  const check = (ink, min) => {
    const a = Scene.lum(ink) + .05, b = Scene.lum(bg) + .05, ratio = Math.max(a / b, b / a);
    assert(ratio >= min, [ground, ink, ratio]); ratios.push(ratio); return ratio;
  };
  const words = Math.min(check(pairs.ink, 7), check(pairs.facts, 7));
  const edges = Math.min(check(pairs.edge, 3), check(pairs.focus, 3));
  const signs = Math.min(...Array.from({ length: 512 }, (_, i) => check(Marks.color(i, ground), 4.5)));
  console.log(ground, 'min words / edges / workers', ...[words, edges, signs].map(x => x.toFixed(3)));
}
console.log(ratios.length, 'contrast pairs');
const measure = t => t.length * .64;
const hit = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
let checks = 0, drawn = 0;
function verify(result, list, win) {
  const reserved = list.filter(q => q.op === 'text').map(q => ({ x: q.x, y: q.y-q.size, w: measure(q.text)*q.size, h: q.size*1.35 }));
  assert(result.marks.length <= 24);
  for (const { boxes } of result.marks) for (const b of boxes) {
    assert(b.x >= 0 && b.y >= 0 && b.x+b.w <= win.w && b.y+b.h <= win.h);
    for (const a of reserved) { ++checks; assert(!hit(a,b), JSON.stringify([a,b])); }
    reserved.push(b);
  }
  for (const op of result.ops) {
    const b = op.op === 'rect' ? op : { x: op.x, y: op.y-op.size, w: measure(op.text)*op.size, h: op.size*1.35 };
    assert(result.marks.some(m => m.boxes.some(a => a.x <= b.x && a.y <= b.y && a.x+a.w >= b.x+b.w && a.y+a.h >= b.y+b.h)));
  }
  drawn += result.marks.length;
}
for (const u of [1,2,3,4]) {
  const d = size(u);
  assert.equal(d.near, 160*u); assert.equal(d.title[0], 20*u); assert(d.target >= 44);
  assert(d.phone.bar >= d.target && d.desktop.bar >= d.target && d.band >= d.heading[1]);
  const scene = Scene.create({ space, unit: u, measure }), win = { w: 1280, h: 800 };
  for (const z of [400, 1200, 2300, 4400]) {
    const { list } = scene.build({ x: 0, y: 0, z }, win, 16, { still: true });
    verify(Marks.build(scene.shown, win, { list, measure, u, doing: news, notes, ancestor: () => 'root' }), list, win);
  }
  const s = { id: 'a', x: 0, y: 0, w: 1280, h: 800, size: 100, near: true };
  const list = [{ op: 'text', x: 600, y: 404, size: 16*u, text: 'Name', weight: 600, id: 'a', role: 'face' }];
  const build = q => Marks.build([s], win, { u, list, measure, ...q });
  const doing = [{ id: 'a', who: 'Agent A', verb: 'edit', from: 30, to: 31 }];
  const marks = build({ doing, notes: [{ on: 'a' }], joined: ['in','out'].map(dir => ({ id: 'a', dir, n: 3 })) });
  verify(marks, list, win); assert.deepEqual(marks.marks.map(m => m.kind), ['worker', 'note', 'in', 'out']);
  assert.equal(marks.marks[0].boxes[1].y, 240);
  const across = build({ doing: [{ ...doing[0], from:49, to:51 }] });
  verify(across, list, win);
  assert.equal(across.marks[0].boxes.length, 3, 'the line breaks at the name');
  const timed = now => build({ doing:[{ ...doing[0], at:1 }], now });
  assert.notEqual(timed(1).ops[2].color, timed(60001).ops[2].color);
  assert.equal(timed(120001).marks.length, 0);
  assert.deepEqual(build({ doing:[{ ...doing[0], at:1 }], now:60001, still:true }).ops, timed(1).ops);
  const presence = [{ who: 'Guest', point: { id: 'a', x: .25, y: .25 } }, { who: 'Visitor', locked: 'far' }];
  const p = build({ presence, locate: id => ({ ...s, id, x: 2000 }) });
  verify(p, list, win); assert.deepEqual(p.marks.map(m => m.kind), ['pointer','edge']);
  const edge = p.marks[1].boxes[0]; assert.equal(edge.x+edge.w, win.w);
  const quiet = build({ presence, doing, quiet: true }); assert.equal(quiet.ops.length, 0); assert.equal(quiet.missed, 3);
  const found = { ids: [], under: {} }, face = { ...s, op:'rect', color:'#111111', r:0, a:1 };
  const sparse = build({ found, calm:'sparse', list:[face,...list] });
  assert.deepEqual(sparse.list.map(q => q.line), [undefined, 2]);
  assert.equal(build({ found, list:[face,...list] }).list[1].a, 1);
  const closed = Marks.build([{ ...s, near:false, more:1 }], win, { list, measure, u, doing, found:{ ids:[], under:{a:7} } });
  assert.deepEqual(closed.marks.map(m => m.kind), ['news','found']);
  const many = Array.from({ length: 32 }, (_, i) => ({ ...s, id:String(i), x:i%8*160, y:(i>>3)*200, w:160, h:200 }));
  const busy = Marks.build(many, win, { list:[], u, measure, notes:many.map(n => ({ on:n.id })) });
  verify(busy, [], win); assert.equal(busy.marks.length, 24); assert.equal(busy.more, 8);
  const joined = many.slice(0, 14).map(({ id }, i) => ({ id, dir:'in', n:i+1, under:2 }));
  const wide = { w:2560, h:800 };
  const links = Marks.build(many.map(s => ({ ...s, x:2*s.x, w:320 })), wide, { list:[], u, measure, joined });
  assert.equal(links.more, 2); assert.equal(links.marks.length, 12);
  assert.equal(links.marks[0].id, '13'); assert.equal(links.marks.at(-1).id, '2');
  verify(links, [], wide);
}
space.close();
console.log(drawn, 'marks,', checks, 'collision checks, 0 overlaps, peak 24 with 8 counted');
