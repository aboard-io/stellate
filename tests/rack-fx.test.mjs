// Every effect as a module of a rack (ui/os/core/rack-fx.js, src/stellate88/UnitFx.cpp, docs/RACKS.md "Effects as modules"):
// each placed, wired and heard, and what a rack does with them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Doc, Hosts, M, MC, R, SR, clone, engine, init, lib, peak, rms } from './hosts-kit.mjs';
const Net = window.S88RackNet, FX = window.S88RackFx, Units = window.S88NetUnits;
const HEAD = `use "euro-systems"
let r = eurorack("T", 3, 104)
let k = keyed(r, "KEYS")
let o = oscillator(r, "OSCILLATOR", 1)
let v = amplifiers(r, "VCA")
let y = output2(r, "OUTPUT")
cords([[k.gate, v.cv1], [o.saw, v.in1]])
`;
const THROUGH = 'cords([[v.out1, e.in_l], [e.out_l, y.in1], [e.out_r, y.in2]])\n';
const run = async src => { const b = await R.run(HEAD + src + '\nplay(r, 200)\n', { lib }); assert(b.ok, b.line + ': ' + b.error); return b.built[0]; };
const effect = (name, more = '') => run(`let e = effect(r, "FX", "${name}")\n` + THROUGH + more);
const mount = async x => { assert(!x.entry.error, x.entry.error); await init(3);
  assert(Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'RACK' }) !== false); return clone(M.song); };
const playing = async song => { const e = await engine(Hosts.expand(song)); return e; };
const loud = q => rms(q.l) + rms(q.r), sane = q => [q.l, q.r].every(x => x.every(Number.isFinite));
const list = FX.all();

test('every effect there is: the inserts but the three that are none, and the factory\'s programs', () => {
  const none = window.S88.INSERT_TYPES.map(t => t.name).filter(n => !FX.of(n));
  assert.deepEqual(none.sort(), ['EXT HW', 'OFF', 'USER']);
  assert.equal(list.length, window.S88.INSERT_TYPES.length - 3 + Object.keys(MC.OWN).length);
  for (const d of list) { assert(FX.KINDS.some(k => k[0] === d.kind), d.name + ' is on no shelf: ' + d.kind); assert(Units.get(d.unit), d.unit);
    assert(d.about.length > 8, d.name); assert(!d.settings.some(q => !q.name), d.name); }
});

// (an echo, a reverb, a string: silent only once they have rung out. What hisses by itself is faded when nothing comes in)
const RINGS = 14;
if (!process.env.SKIP) for (let part = 0; part < 4; ++part) test(`placed, wired and heard: ${part + 1} of 4`, { timeout: 600000 }, async () => {
  const wrong = [];
  for (const d of list.filter((_, i) => i % 4 === part)) {
    const x = await effect(d.name); if (x.entry.error) { wrong.push(d.name + ': ' + x.entry.error); continue; }
    const song = await mount(x), net = Net.netOf(x.entry), e = await playing(song), ok = e.call('net.check', JSON.stringify(net));
    if (!ok.ok) { wrong.push(d.name + ': ' + ok.why); continue; }
    e.call('noteOn', 1, 45, 110); const on = e.stereo(1.5); e.call('noteOff', 1, 45); const tail = e.stereo(0.5); let end, secs = 0;
    do { end = e.stereo(1); } while (++secs < RINGS && loud(end) > 2e-4);
    const far = Math.max(peak(on.l), peak(on.r)), bad = [];
    if (!sane(on) || !sane(tail) || !sane(end)) bad.push('not a number'); if (!(loud(on) > 0.004)) bad.push('no sound ' + loud(on)); if (far > 4) bad.push('peak ' + far);
    if (loud(end) > 2e-4) bad.push('does not end: ' + loud(end)); if (bad.length) wrong.push(d.name + ': ' + bad.join(', '));
  }
  assert.deepEqual(wrong, []);
});

const LEV = q => rms(q.l) + rms(q.r);
/** how loud SONG is with NOTES held, after it has settled */
const held = async (song, notes) => { song.tracks[1].mode = 0; song.tracks[1].level = 20; const e = await playing(song); for (const n of notes) e.call('noteOn', 1, n, 100); e.stereo(0.6); return LEV(e.stereo(1)); };

test('a chord goes through an effect once, and each note as loud as it is alone', async () => {
  const song = await mount(await effect('SHOEBOX', 'turned(e, "mix", 0)\n')), one = [];
  for (const n of [45, 52, 59]) one.push(await held(song, [n]));
  const three = await held(song, [45, 52, 59]), sum = Math.hypot(...one);
  assert(Math.abs(three / sum - 1) < 0.2, three + ' for ' + sum);
});
test('a setting is turned by its knob and by a voltage', async () => {
  const cut = async more => LEV({ l: (await through(await effect('FILTER', 'turned(e, "sweep", 0)\n' + more))).l, r: new Float32Array(1) });
  const through = async x => { const e = await playing(await mount(x)); e.call('noteOn', 1, 45, 100); e.stereo(0.5); return e.stereo(0.5); };
  const id = Net.netOf((await effect('FILTER')).entry).slots[1].set, open = await cut('turned(e, "cutoff", 95)\n'), shut = await cut('turned(e, "cutoff", 5)\n');
  assert(Number.isFinite(id.p1)); assert(shut < 0.7 * open, shut + ' of ' + open);
  const volt = await cut('turned(e, "cutoff", 95)\nlet n = node(module(r, "ONE"), "v", "NUMBER", {}, {}, {})\nset(n, "v", -1)\nwire(n, cv(e, "cutoff").id, 0)\n');
  assert(volt < 0.7 * open, volt + ' of ' + open + ' with a volt taken off');
});
test('an effect fed back into itself is late by its blocks, and neither runs away nor stops being a number', async () => {
  const x = await run('let e = effect(r, "FX", "HALL")\nlet f = effect(r, "TWO", "FILTER")\n'
    + 'cords([[v.out1, e.in_l], [e.out_l, f.in_l], [f.out_l, e.in_r], [f.out_r, y.in2], [f.out_l, y.in1]])\n');
  const e = await playing(await mount(x)); e.call('noteOn', 1, 45, 110); const a = e.stereo(4);
  assert(sane(a)); assert(peak(a.l) < 8, peak(a.l)); assert(LEV(a) > 0.02, LEV(a));
});
test('a rack holds four heavy effects, by the engine\'s count as by its own, and says so in words', async () => {
  const x = await run(''), g = clone(x.graph), put = (name, k) => Net.add(g, { unit: 'fx:' + name, mod: 'FX ' + k, id: 'fx' + k, x: 0, y: 0 });
  for (let k = 0; k < FX.MOST; ++k) assert.equal(put('SPRING', k), '');
  const said = put('AMP', 8); assert.match(said, /four heavy effects/); assert(!g.nodes.some(n => n.id.startsWith('fx8.')));
  assert.equal(put('ECHO', 9), '', 'a light one still goes in');
  const e = await engine(M.song), slot = n => ({ name: 's' + n, unit: 'fx:SPRING', level: 1 }), net = k => JSON.stringify({ v: 2, slots: Array.from({ length: k }, (_, n) => slot(n)), cables: [] });
  assert.equal(e.call('net.check', net(4)).ok, true); assert.match(e.call('net.check', net(5)).why, /4 heavy/);
  // (each effect alone, five times over: the engine refuses where the rack does)
  for (const d of list) { const s = FX.slot({ unit: d.unit, p: {}, config: d.program ? { program: d.program } : null });
    const k = e.call('net.check', JSON.stringify({ v: 2, slots: Array.from({ length: 5 }, (_, n) => ({ name: 's' + n, level: 1, ...s })), cables: [] }));
    assert.equal(!k.ok, FX.slotsOf(d.cost(0)) >= FX.HEAVY, d.name + ' ' + k.why); }
});
test('put in, turned and taken out by the commands, each one step of undo', async () => {
  await mount(await run('cords([[v.out1, y.in1]])')); const at = { at: { track: 1 } };
  const now = () => clone(M.song.micro[R.rackAt(M.song, 1).design].graph.nodes.map(n => [n.id, n.p])), was = now();
  const done = await window.S88C.exec('rack.module', { effect: 'HALL' }, at); assert(done !== false, JSON.stringify(done));
  const put = now(); assert(put.length > was.length); assert(M.song.micro[R.rackAt(M.song, 1).design].graph.nodes.some(n => n.unit === 'fx:HALL'));
  Doc.undo(); assert.deepEqual(now(), was); Doc.redo(); assert.deepEqual(now(), put);
  const knob = R.rackOf(clone(M.song.micro[R.rackAt(M.song, 1).design].graph)).modules.find(m => m.name === 'HALL').knobs[0];
  assert(await window.S88C.exec('rack.param', { node: knob.node, name: 'v', value: 80 }, at) !== false); assert.notDeepEqual(now(), put); Doc.undo(); assert.deepEqual(now(), put);
  assert(await window.S88C.exec('rack.remove', { name: 'HALL' }, at) !== false); assert.deepEqual(now(), was); Doc.undo(); assert.deepEqual(now(), put);
  assert.equal(await window.S88C.exec('rack.module', { effect: 'NOTHING' }, at), false);
});
test('every effect comes back from its script as it was', async () => {
  for (const name of ['HALL', 'TRANCE GATE', 'FLOAT DELAY', 'RESONATOR', 'COMPRESSOR']) {
    const x = await effect(name), src = window.S88App.rackScript({ ...x.entry, name: 'T' }), b = await R.run(src, { lib });
    assert(b.ok, name + ' ' + b.line + ': ' + b.error); assert.deepEqual(Net.netOf(b.built[0].entry), Net.netOf(x.entry), name);
  }
});
test('one of the song\'s own is a module too, with its program in it', async () => {
  const own = { ...clone(MC.OWN['MID SIDE']), name: 'MY OWN', tool: 'MUSIC EFFECT' }; assert(!FX.of('MY OWN'));
  assert.equal(FX.all({ micro: [own] }).at(-1).name, 'MY OWN'); const g = clone((await run('')).graph);
  assert.equal(Net.add(g, { unit: 'fx:MY OWN', mod: 'OWN', id: 'own', x: 0, y: 0, config: { program: own } }), '');
  await init(3); M.song.micro = [own]; const d = FX.defs(M.song).at(-1), put = await R.addModule(clone((await run('')).graph), d, 0, lib);
  assert.equal(d.kind, 'yours'); assert(put.ok, put.error); assert(put.graph.nodes.some(n => n.config && n.config.program.name === 'MY OWN'));
  const e = R.entry(g, 'T'); assert(!e.error, e.error); assert.equal(Net.netOf(e).slots[1].config.program.name, 'MY OWN');
  assert.match(Net.add(g, { unit: 'fx:NOTHING', mod: 'NO', id: 'no', x: 0, y: 0 }), /no effect called/);
});
test('every panel: its parts on it, in sections with names, a knob for each setting in the effect\'s own words', async () => {
  const K = window.S88RackCase, g0 = (await R.run('use "euro"\nlet r = eurorack("T", 3, 104)', { lib })).built[0].graph;
  for (const d of FX.defs()) {
    const r = await R.addModule(g0, d, 0, lib), e = FX.of(d.title.slice(5)); assert(r.ok, d.title + ': ' + r.error);
    const p = K.places(r.graph).list[0], m = K.faces(r.graph).modules[0], look = K.panel(m, k => R.dial(k, r.graph.nodes.find(n => n.id === k.node).type, m.name));
    assert(p.hp >= 4 && p.hp <= 42 && p.plus > 0 && p.group === 'EFFECT', d.title + ' ' + p.hp + ' HP');
    for (const c of look.cells) assert(c.x >= -1 && c.x + c.w <= look.w + 1 && c.y + c.h <= K.BODY + 1, d.title + ' ' + c.part.name + ' is on its panel');
    assert.equal(m.jacks.length + m.knobs.length, look.cells.length + look.tables.reduce((n, t) => n + t.rows.reduce((q, w) => q + w.cells.filter(Boolean).length, 0), 0), d.title + ' shows all its parts');
    assert.equal(m.knobs.length, e.settings.length + (e.mix == null ? 0 : 1) + (e.modes ? 1 : 0), d.title);
    for (const k of m.knobs) assert(k.dial, d.title + ' ' + k.name);
    for (const word of ['CV IN', 'SOUND IN', 'SOUND OUT']) assert(JSON.stringify(look.marks).includes(word), d.title + ' ' + word);
  }
});
