// A Eurorack case (ui/os/core/rack-case.js, docs/EURORACK.md): modules stood in rows of HP, what each row holds, a case kept
// through its script, a preset and an undo, a module of one's own, every module built and compiled, every patch heard.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { A, Doc, Hosts, M, MC, R, SR, clone, engine, file, init, lib, peak, pitchOf, rms, root } from './hosts-kit.mjs';
const K = window.S88RackCase, data = JSON.parse(readFileSync(new URL('ui/spl/racks.json', root))), euro = data.modules.filter(m => m.lib.startsWith('euro-')), def = t => euro.find(m => m.title === 'EURO ' + t);
const blank = async (rows = 2, hp = 84) => (await R.run(`use "euro"\nlet r = eurorack("T", ${rows}, ${hp})`, { lib })).built[0].graph;
const built = async id => { const b = await R.run(file(id), { lib }); assert(b.ok, id + ' line ' + b.line + ': ' + b.error); return b.built[0]; };
const at = g => Object.fromEntries(K.places(g).list.map(m => [m.name, [m.row, m.x]]));

test('every module makes a panel of whole HP, says what it takes, and each of its outputs compiles', async () => {
  const g0 = await blank(3, 104);
  for (const d of euro) {
    const r = await R.addModule(g0, d, 0, lib); assert(r.ok, d.title + ': ' + r.error);
    const p = K.places(r.graph).list[0], m = K.faces(r.graph).modules[0], look = K.panel(m, k => R.dial(k, r.graph.nodes.find(n => n.id === k.node).type, m.name));
    assert(p.hp >= 4 && p.hp <= 42 && Math.abs(look.w - p.hp * K.HP) < 0.01, d.title + ' ' + p.hp + ' HP'); assert(p.depth >= 20 && p.plus > 0 && p.group && d.about.length > 20, d.title);
    for (const c of look.cells) assert(c.x >= -1 && c.x + c.w <= look.w + 1 && c.y + c.h <= K.BODY + 1, d.title + ' ' + c.part.name + ' is on its panel');
    assert(m.jacks.length + m.knobs.length === look.cells.length + look.tables.reduce((n, t) => n + t.rows.reduce((q, w) => q + w.cells.filter(Boolean).length, 0), 0), d.title + ' shows all its parts');
    for (const j of m.jacks.filter(q => q.dir === 'out' && q.kind !== 'j')) { const g = clone(r.graph); R.wire(g, MC.NODES, { from: j.node, out: j.port, to: 'out', in: 0 }); const e = R.entry(g, 'T'); assert(!e.error, d.title + ' ' + j.name + ': ' + e.error); }
  }
});
test('a knob says its size and its cap: the panel makes room for it, a script keeps both, another size or cap is refused', async () => {
  const g0 = await blank(1, 104), mod = more => `use "euro"\n\n# @module MY FOLD\n# Folds a sound over at its FOLD.\ndef myfold(r, name)\n  let m = unit(r, name, "SHAPE", 25, 40, 30, "")\n  let f = node(m, "f", "FOLD", {in: "IN"}, {out: "OUT"}, {fold: "FOLD"})\n  dialed(f, "fold", 2, "x", 0, 10)\n${more}  return {input: jack(f, 0), out: jack(f, 0)}\nend\n`;
  const put = async more => { const o = K.own(mod(more)); assert(!o.error, o.error); return R.addModule(g0, o.defs[0], 0, lib); }, wide = r => K.places(r.graph).list[0].hp, dial = r => r.graph.nodes.find(n => n.dial).dial.fold;
  const plain = await put(''), mid = await put('  capped(f, "fold", "md", "red")\n'), big = await put('  capped(f, "fold", "lg", "violet")\n'); for (const r of [plain, mid, big]) assert(r.ok, r.error);
  assert.deepEqual([wide(plain), wide(mid), wide(big)], [4, 5, 7]); assert.deepEqual([dial(mid).size, dial(mid).cap, dial(mid).unit, dial(mid).high], ['md', 'red', 'x', 10], 'over the dial that is there');
  const back = await R.run(A.rackScript(R.entry(big.graph, 'T')), { lib }); assert(back.ok, back.error); assert.deepEqual(back.built[0].graph.nodes.map(n => n.dial), big.graph.nodes.map(n => n.dial));
  for (const [size, cap] of [['huge', 'red'], ['lg', 'tartan']]) { const r = await put(`  capped(f, "fold", "${size}", "${cap}")\n`); assert(!r.ok); }
});
test('a module with every sort of part, of every size, still stands in 3U', () => {
  const k = (name, kind, size) => ({ name, node: name, param: 'v', value: 0, dial: { kind, size } }), m = { name: 'ALL', nodes: [], euro: 'YOURS', knobs: [k('A', 'knob', 'lg'), k('B', 'knob', 'md'), k('C', 'knob'), k('D', 'switch'), ...'EFGHI'.split('').map(q => k(q, 'slider'))], jacks: [{ name: 'IN', dir: 'in', node: 'a', port: 0 }, { name: 'OUT', dir: 'out', node: 'a', port: 0 }] };
  const L = K.panel(m, q => q.dial); assert.equal(L.cells.length, 11); assert(L.hp < 30); for (const c of L.cells) assert(c.x >= -1 && c.x + c.w <= L.w + 1 && c.y + c.h <= K.BODY + 1, c.part.name);
});
test('modules make way for one set down among them, and a row that is full refuses', async () => {
  let g = await blank(2, 34); for (const t of ['LADDER', 'VCA', 'LFO', 'FOLDER', 'SWARM']) { const r = await R.addModule(g, def(t), 0, lib); g = r.graph; }
  assert.deepEqual(at(g), { LADDER: [0, 0], VCA: [0, 7], LFO: [0, 14], FOLDER: [0, 19], SWARM: [0, 26] });
  assert(K.move(g, 'LFO', 0, 0)); assert.equal(at(g).LFO[1], 0); assert.equal(at(g).LADDER[1], 5); const xs = K.places(g).list.map(m => [m.x, m.x + m.hp]).sort((a, b) => a[0] - b[0]); xs.reduce((e, [a, b]) => (assert(a >= e, 'none over another'), b), 0);
  assert(K.move(g, 'SWARM', 1, 90)); assert.deepEqual(at(g).SWARM, [1, 27], 'as far right as the case goes');
  const r = await R.addModule(g, def('SEQUENCER'), 0, lib); g = r.graph; assert.equal(at(g).SEQUENCER[0], 1, 'the first room there is'); const was = JSON.stringify(g); assert.equal(K.move(g, 'SEQUENCER', 0, 0), false); assert.equal(JSON.stringify(g), was, 'refused, and nothing moved');
  assert.equal(K.move(g, 'LFO', 2, 0), false, 'no third row');
  const u = K.usage(g); assert.equal(u[0].hp, 26); assert.equal(u[1].hp, 18); assert.deepEqual(u[0].over, []); K.start(g, { depth: 20, plus: 50 }); assert.deepEqual(K.usage(g)[0].over, ['depth', 'plus']);
  K.start(g, { rows: 1 }); const { rows } = K.places(g); assert(rows.length > 1 && rows[1].length, 'a smaller case: what has no room is outside it, not lost'); assert(K.usage(g)[1].over.includes('case'));
  R.removeModule(g, 'LFO'); assert(!g.case.mods.LFO);
});
test('a case comes back from its script, from a preset and from an undo', async () => {
  await init(2); const x = await built('eurorack-pipes'); Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'RACK' }); const g = clone(M.song.micro[0].graph);
  K.move(g, 'SPRINGS', 0, 66); K.start(g, { rows: 3, depth: 60 });
  const edit = R.editOps(M.song, R.rackAt(M.song, 1), g);
  assert(!edit.error, edit.error);
  assert(Doc.dispatch(edit.ops, { label: 'RESIZE' }));
  const b = await R.run(A.rackScript(M.song.micro[0]), { lib }); assert(b.ok, b.line + ' ' + b.error); assert.deepEqual(b.built[0].graph.case, g.case); assert.deepEqual(b.built[0].graph.nodes.map(n => n.dial), g.nodes.map(n => n.dial)); assert.deepEqual(b.built[0].entry.wave.code, R.entry(g, 'T').wave.code);
  const p = await Hosts.read(Hosts.write(M.song, 1)); assert(!p.error, p.error); assert.deepEqual(p.data.graph.case, g.case);
  const before = JSON.stringify(M.song.micro[0].graph.case), n = clone(M.song.micro[0].graph); K.move(n, 'KEYS', 2, 0); const e = R.editOps(M.song, R.rackAt(M.song, 1), n); assert(!e.error); Doc.dispatch(e.ops, { label: 'MOVE' }); assert.notEqual(JSON.stringify(M.song.micro[0].graph.case), before); Doc.undo(); assert.equal(JSON.stringify(M.song.micro[0].graph.case), before);
});
test('a rack without a case has none, and is as it was', async () => { const x = await built('cabinet-15-bass'); assert(!x.graph.case); assert.deepEqual(K.script(x.graph), []); });
test('a module of one\'s own: its source is kept with the rack, and a mistake in it is said', async () => {
  assert.match(K.own('let a = 1').error, /@module/); assert.match(K.own('# @module my thing\ndef x(r, name)\nend').error, /Line 1/); assert.match(K.own('# @module MY THING\nlet a = 1').error, /Line 2/);
  const src = 'use "euro"\n\n# @module MY FOLD\n# Folds.\ndef myfold(r, name)\n  let m = unit(r, name, "SHAPE", 25, 40, 30, "#123456")\n  let f = node(m, "f", "FOLD", {in: "IN"}, {out: "OUT"}, {fold: "FOLD"})\n  dialed(f, "fold", 2, "x", 0, 10)\n  return {input: jack(f, 0), out: jack(f, 0)}\nend\n';
  const o = K.own(src); assert.equal(o.error, ''); const r = await R.addModule(await blank(), o.defs[0], 0, lib); assert(r.ok, r.error); assert.equal(r.graph.case.own['MY FOLD'], src); assert.equal(r.graph.case.mods['MY FOLD'].plate, '#123456');
  const b = await R.run(A.rackScript({ ...R.entry(r.graph, 'T'), graph: r.graph }), { lib }); assert(b.ok, b.error); assert.equal(b.built[0].graph.case.own['MY FOLD'], src);
});
test('an empty input costs a voice nothing, and a turned knob is the same program', async () => {
  const x = await built('eurorack'), code = g => R.entry(g, 'T').wave.code.map(c => c.slice(0, 4).join()).join(';'), was = code(x.graph), g = clone(x.graph);
  for (const n of g.nodes) for (const [k, d] of Object.entries(n.dial || {})) if (!d.whole && !['switch'].includes(d.unit) && !d.unit.includes('/')) { const h = clone(x.graph), q = h.nodes.find(i => i.id === n.id); q.p[k] = (q.p[k] || 0) * 0.9 + 0.013; assert.equal(code(h), was, n.id + ' ' + k); }
  const plain = clone(x.graph); delete plain.case; const e = R.entry(plain, 'T'); assert(e.error || e.wave.code.length > R.entry(x.graph, 'T').wave.code.length + 20, 'leaner in a case');
});
test('every patch is heard, below full, silent after its key, and in tune where it holds the key\'s note', async () => {
  const tuned = { eurorack: 0.5, 'eurorack-empty': 1, 'eurorack-swarm': 1, 'eurorack-choir': 0.5 };
  for (const id of readdirSync(new URL('ui/spl/racks', root)).map(f => f.slice(0, -4)).filter(f => f.startsWith('eurorack') && f !== 'eurorack-sympathy')) { // (an effect: tests/rack-net.test.mjs)
    await init(2); const x = await built(id); assert(!K.usage(x.graph).some(u => u.over.length), id + ' fits its case'); Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'RACK' });
    const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 57, 110); const y = e.play(2.5), p = peak(y), v = rms(y); assert(v > 0.015 && p < 0.9, id + ' rms ' + v + ' peak ' + p); assert(y.every(Number.isFinite), id);
    if (tuned[id]) { const q = pitchOf(y.subarray(SR / 2, SR)), c = 1200 * Math.log2(q.hz / (220 * tuned[id])); assert(Math.abs(c) < 15, id + ' ' + c.toFixed(1) + ' cents'); }
    e.call('noteOff', 1, 57); const t = e.play(5); assert(rms(t.subarray(t.length - 4800)) < 1e-3, id + ' ends');
  }
});

test('every colourway of a rack is its own, in its case too', async () => {
  for (const spl of ['use "euro"\nlet r = eurorack("T", 1, 84)', ...['east', 'west', 'cabinet'].map(s => `use "racks"\nlet r = rack("T")\nstyle(r, "${s}")`)]) {
    const b = await R.run(spl, { lib }); assert(b.ok, spl + ': ' + b.error);
    const looks = b.built[0].graph.looks, worn = new Set(looks.map(l => [l.metal, l.plate, l.paint].join()));
    assert(looks.length > 2 && worn.size === looks.length, looks.map(l => l.name + ' ' + l.plate).join());
  }
});
