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
const run = async (src, head = HEAD) => { const b = await R.run(head + src + '\nplay(r, 200)\n', { lib }); assert(b.ok, b.line + ': ' + b.error); return b.built[0]; };
const effect = (name, more = '') => run(`let e = effect(r, "FX", "${name}")\n` + THROUGH + more);
// Keep the saw below the gate's highest threshold.
const quietGate = more => run('let e = effect(r, "FX", "LIMITLAB")\n' +
  THROUGH + more, HEAD.replace('k.gate', 'k.velocity'));
const mount = async x => { assert(!x.entry.error, x.entry.error); await init(3);
  assert(Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'RACK' }) !== false); return clone(M.song); };
const playing = async song => { const e = await engine(Hosts.expand(song)); return e; };
const loud = q => rms(q.l) + rms(q.r), sane = q => [q.l, q.r].every(x => x.every(Number.isFinite));
const list = FX.all();
/** the settings of effect D as the engine is given them, where they start */
const starts = d => Object.fromEntries(d.settings.map(q => [q.port, q.def * (q.by || 1)]));

test('lab front, Mix and the full board address the same rack ports', async () => {
  for (const type of Object.keys(M.LABS)) {
    const {graph}=await effect(type);
    const m=R.rackOf(graph).modules.find(m=>m.name==='FX');
    assert.equal(FX.front(m).knobs.length,5);
    const x=FX.labSlot(graph,'FX'), wires=clone(graph.wires);
    assert.deepEqual(x.p,M.insert({type}).p);
    x.p[1]=70; x.p[16]=32; x.p[M.LABS[type].matrix+96]=75; x.mix=47;
    assert.ok(FX.labSlot(graph,'FX',x));
    assert.deepEqual(FX.labSlot(graph,'FX'),x);
    assert.deepEqual(graph.wires,wires);
    assert.equal(FX.front(R.rackOf(graph).modules.find(m=>m.name==='FX')).knobs[1].value,70);
  }
});

test('the effect labs run on a rack cord', async () => {
  for (const type of Object.keys(M.LABS)) {
    const x = await effect(type), song = await mount(x), e = await playing(song);
    const net=Net.netOf(x.entry), slot=net.slots.find(s=>s.unit==='fx:lab');
    assert.equal(slot.config.lab,type);
    assert.deepEqual(slot.config.p,M.insert({type}).p);
    assert.equal(Units.get('fx:lab').in.length,12);
    const check = e.call('net.check', JSON.stringify(net));
    assert(check.ok, check.why);
    e.call('noteOn', 1, 45, 110);
    const on = e.stereo(.5);
    assert(sane(on) && loud(on) > .004, type);
  }
});

test('the track looper cannot be patched into a rack', async () => {
  await assert.rejects(effect('LOOPLAB'), /LOOPLAB/i);
});

test('every effect there is: the inserts but placeholders, the track looper and the tempo effect, and the factory\'s programs', () => {
  const none = window.S88.INSERT_TYPES.map(t => t.name).filter(n => !FX.of(n));
  assert.deepEqual(none.sort(), ['ADVANCE NOTICE', 'EXT HW', 'LOOPLAB', 'OFF', 'USER']);
  assert.equal(list.length, window.S88.INSERT_TYPES.length - 5 + Object.keys(MC.OWN).length);
  for (const d of list) { assert(FX.KINDS.some(k => k[0] === d.kind), d.name + ' is on no shelf: ' + d.kind); 
    if(M.LABS[d.name]) { assert(Units.get('fx:lab')); continue; }
    const u = Units.get(d.unit); assert(u, d.unit); for (const q of d.settings) assert(u.in.some(i => i.name === q.port), d.name + ' ' + q.port);
    assert(d.about.length > 5, d.name); assert(!d.settings.some(q => !q.name), d.name); }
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
  const song = await mount(await effect('PITCHLAB', 'turned(e, "mix", 0)\n')), one = [];
  for (const n of [45, 52, 59]) one.push(await held(song, [n]));
  const three = await held(song, [45, 52, 59]), sum = Math.hypot(...one);
  assert(Math.abs(three / sum - 1) < 0.2, three + ' for ' + sum);
});
test('a setting is turned by its knob and by a voltage', async () => {
  const cut = async more => LEV({ l: (await through(await quietGate('turned(e, "kind1", 14)\nturned(e, "mix", 100)\nturned(e, "ratio", 100)\n' + more))).l, r: new Float32Array(1) });
  const through = async x => { const e = await playing(await mount(x)); e.call('noteOn', 1, 45, 18); e.stereo(0.5); return e.stereo(0.5); };
  const id = Net.netOf((await effect('LIMITLAB')).entry).slots[1].config.p, open = await cut('turned(e, "threshold", 1)\n'), shut = await cut('turned(e, "threshold", 100)\n');
  assert(Number.isFinite(id[0])); assert(shut < 0.7 * open, shut + ' of ' + open);
  const volt = await cut('turned(e, "threshold", 1)\nlet n = node(module(r, "ONE"), "v", "NUMBER", {}, {}, {})\nset(n, "v", 1)\nwire(n, cv(e, "threshold").id, 0)\n');
  assert(volt < 0.7 * open, volt + ' of ' + open + ' with a volt added');
});
test('an effect fed back into itself is late by its blocks, and neither runs away nor stops being a number', async () => {
  const x = await run('let e = effect(r, "FX", "BEATLAB")\nlet f = effect(r, "TWO", "LIMITLAB")\n'
    + 'cords([[v.out1, e.in_l], [e.out_l, f.in_l], [f.out_l, e.in_r], [f.out_r, y.in2], [f.out_l, y.in1]])\n');
  const e = await playing(await mount(x)); e.call('noteOn', 1, 45, 110); const a = e.stereo(4);
  assert(sane(a)); assert(peak(a.l) < 8, peak(a.l)); assert(LEV(a) > 0.02, LEV(a));
});
test('a rack holds four heavy effects, by the engine\'s count as by its own, and says so in words', async () => {
  const x = await run(''), g = clone(x.graph), put = (name, k) => Net.add(g, { unit: 'fx:' + name, mod: 'FX ' + k, id: 'fx' + k, x: 0, y: 0 });
  for (let k = 0; k < FX.MOST; ++k) assert.equal(put('WEATHER', k), '');
  const said = put('WEATHER', 8); assert.match(said, /four heavy effects/); assert(!g.nodes.some(n => n.id.startsWith('fx8.')));
  assert.equal(put('LAUGH TRACK', 9), '', 'a light one still goes in');
  const e = await engine(M.song), slot = n => ({ name: 's' + n, unit: 'fx:WEATHER', level: 1 }), net = k => JSON.stringify({ v: 2, slots: Array.from({ length: k }, (_, n) => slot(n)), cables: [] });
  assert.equal(e.call('net.check', net(4)).ok, true); assert.match(e.call('net.check', net(5)).why, /4 heavy/);
  // (each effect alone, five times over: the engine refuses where the rack does)
  for (const d of list) { const s = FX.slot({ unit: d.unit, p: {}, config: d.program ? { program: d.program } : null }), set = M.LABS[d.name] ? {} : starts(d);
    const k = e.call('net.check', JSON.stringify({ v: 2, slots: Array.from({ length: 5 }, (_, n) => ({ name: 's' + n, level: 1, ...s, set })), cables: [] }));
    assert.equal(!k.ok, FX.slotsOf(d.cost(0)) >= FX.HEAVY, d.name + ' ' + k.why); }
});
test('put in, turned and taken out by the commands, each one step of undo', async () => {
  await mount(await run('cords([[v.out1, y.in1]])')); const at = { at: { track: 1 } };
  const now = () => clone(M.song.micro[R.rackAt(M.song, 1).design].graph.nodes.map(n => [n.id, n.p])), was = now();
  const done = await window.S88C.exec('rack.module', { effect: 'BEATLAB' }, at); assert(done !== false, JSON.stringify(done));
  const put = now(); assert(put.length > was.length); assert(M.song.micro[R.rackAt(M.song, 1).design].graph.nodes.some(n => n.unit === 'fx:BEATLAB'));
  Doc.undo(); assert.deepEqual(now(), was); Doc.redo(); assert.deepEqual(now(), put);
  const knob = R.rackOf(clone(M.song.micro[R.rackAt(M.song, 1).design].graph)).modules.find(m => m.name === 'BEATLAB').knobs[0];
  assert(await window.S88C.exec('rack.param', { node: knob.node, name: 'v', value: 80 }, at) !== false); assert.notDeepEqual(now(), put); Doc.undo(); assert.deepEqual(now(), put);
  assert(await window.S88C.exec('rack.remove', { name: 'BEATLAB' }, at) !== false); assert.deepEqual(now(), was); Doc.undo(); assert.deepEqual(now(), put);
  assert.equal(await window.S88C.exec('rack.module', { effect: 'NOTHING' }, at), false);
});
test('every effect comes back from its script as it was', async () => {
  for (const name of ['PITCHLAB', 'MODLAB', 'FILTERLAB', 'LIMITLAB']) {
    const x = await effect(name), src = window.S88App.rackScript({ ...x.entry, name: 'T' }), b = await R.run(src, { lib });
    assert(b.ok, name + ' ' + b.line + ': ' + b.error); assert.deepEqual(Net.netOf(b.built[0].entry), Net.netOf(x.entry), name);
  }
});
test('one of the song\'s own is a module too, with its program in it', async () => {
  const own = { ...clone(window.S88Effect.from('effect TEST\n  knob GAIN = 75\n  left = left * GAIN\n  right = right * GAIN\nend').prog), name: 'MY OWN', tool: 'MUSIC EFFECT' }; assert(!FX.of('MY OWN'));
  assert.equal(FX.all({ micro: [own] }).at(-1).name, 'MY OWN'); const g = clone((await run('')).graph);
  assert.equal(Net.add(g, { unit: 'fx:MY OWN', mod: 'OWN', id: 'own', x: 0, y: 0, config: { program: own } }), '');
  await init(3); assert.ok(Doc.load({ ...M.song, micro: [own] })); const d = FX.defs(M.song).at(-1), put = await R.addModule(clone((await run('')).graph), d, 0, lib);
  assert.equal(d.kind, 'yours'); assert(put.ok, put.error); assert(put.graph.nodes.some(n => n.config && n.config.program.name === 'MY OWN'));
  R.wire(g, MC.NODES, { from: g.nodes.find(n => n.mod === 'OWN' && n.type === 'MODEL OUT').id, out: 0, to: g.nodes.find(n => n.type === 'OUT').id, in: 0 }); const e = R.entry(g, 'T'); assert(!e.error, e.error); assert.equal(Net.netOf(e).slots.find(q => q.config && q.config.program).config.program.name, 'MY OWN');
  assert.match(Net.add(g, { unit: 'fx:NOTHING', mod: 'NO', id: 'no', x: 0, y: 0 }), /no effect called/);
});
test('every panel: its parts on it, in sections with names, a knob for each setting in the effect\'s own words', async () => {
  const K = window.S88RackCase, g0 = (await R.run('use "euro"\nlet r = eurorack("T", 3, 104)', { lib })).built[0].graph;
  for (const d of FX.defs()) {
    const r = await R.addModule(g0, d, 0, lib), e = FX.of(d.title.slice(5)); assert(r.ok, d.title + ': ' + r.error);
    const p = K.places(r.graph).list[0], m = K.faces(r.graph).modules[0], look = K.panel(m, k => R.dial(k, r.graph.nodes.find(n => n.id === k.node).type, m.name));
    // Wide native panels show the whole bank. Labs keep their remaining controls on the board.

    assert(p.hp >= 4 && p.hp <= 42, d.title + ' ' + p.hp + ' HP');
    assert(p.hp <= g0.case.hp && p.plus > 0 && p.group === 'EFFECT', d.title);
    for (const c of look.cells) assert(c.x >= -1 && c.x + c.w <= look.w + 1 && c.y + c.h <= K.BODY + 1, d.title + ' ' + c.part.name + ' is on its panel');
    assert.equal(m.jacks.length + FX.front(m).knobs.length, look.cells.length + look.tables.reduce((n, t) => n + t.rows.reduce((q, w) => q + w.cells.filter(Boolean).length, 0), 0), d.title + ' shows all its parts');
    assert.equal(m.knobs.length, e.settings.length + (e.mix == null ? 0 : 1) + (e.modes ? 1 : 0), d.title);
    for (const k of m.knobs) assert(k.dial, d.title + ' ' + k.name);
    for (const word of ['CV IN', 'SOUND IN', 'SOUND OUT']) assert(JSON.stringify(look.marks).includes(word), d.title + ' ' + word);
  }
});

// ================================================================ what a review asked
const two = `let e = effect(r, "FX", "LAUGH TRACK")\nlet q = effect(r, "SECOND", "WEATHER")\nlet w = effect(r, "THIRD", "WEATHER")\nlet z = effect(r, "FOURTH", "WEATHER")\n`;
/** SONG with the rack ENTRY on operator B of its track */
const beside = (song, entry) => {
  const s = clone(song), ops = s.tracks[1].patch.ops, design = s.micro.length; s.tracks[1].level = 20;
  s.micro.push({ ...clone(entry), name: 'B SIDE' }); s.tables.push({ ...clone(s.tables.find(t => t.name === ops[0].table)), name: 'B SIDE', design });
  ops[1] = { ...clone(ops[0]), table: 'B SIDE' }; return s;
};
test('a setting is kept by its id, whatever its place or its label', async () => {
  for (const name of ['BEATLAB', 'WEATHER', 'LIMITLAB']) {
    const x = await effect(name), d = FX.of(name), nodes = x.graph.nodes.filter(n => n.type === 'MODEL IN' && n.id.includes('.i_'));
    assert.deepEqual(nodes.map(n => n.port).filter(p => p !== 'mix' || d.mix == null), d.settings.map(q => q.id), name);
    assert(!nodes.some(n => /^p\d+$/.test(n.port)), name);
    const slot=Net.netOf(x.entry).slots[1];
    if(M.LABS[name]) { assert.deepEqual(slot.config.p,M.insert({type:name}).p); continue; }
    const set=slot.set; for (const q of d.settings) assert.equal(set[q.port], q.def * (q.by || 1), name + ' ' + q.id);
  }
});
test('a switch and a choice stand in one of their places, and every other setting has a unit', async () => {
  const of = (name, id) => FX.of(name).settings.find(q => q.id === id);
  assert.equal(of('WEATHER','distance').list.length,2);
  for (const d of list) for (const q of d.settings) if (!q.list) assert.match(q.tell(30), /\S(%|x|:1)$| \S+$/, d.name + ' ' + q.name + ': ' + q.tell(30));
});
test('a module with no name has the effect\'s', async () => {
  const g = clone((await run('')).graph), names = () => new Set(g.nodes.map(n => n.mod));
  for (const [k, mod] of ['', '   ', null, undefined].entries()) { const h = clone(g); assert.equal(Net.add(h, { unit: 'fx:BEATLAB', mod, id: 'a' + k, x: 0, y: 0 }), ''); assert(h.nodes.some(n => n.mod === 'BEATLAB') && !h.nodes.some(n => /^(NULL|UNDEFINED)$/.test(n.mod))); }
  assert.equal(Net.add(g, { unit: 'bow', mod: ' ', id: 'b', x: 0, y: 0 }), ''); assert(names().has('BOW'));
});
test('five heavy effects written node by node are refused as the rest', async () => {
  const script = Array.from({ length: 5 }, (_, k) => `design.add type="MODEL" id="m${k}" module="S${k}" unit="fx:WEATHER"\ndesign.add type="MODEL OUT" id="o${k}" module="S${k}" port="sound"`);
  await assert.rejects(run(script.join('\n')), /FOUR HEAVY EFFECTS/i); assert.equal((await run(script.slice(0, 4).join('\n'))).entry.error, undefined);
});
test('the racks of a track share its four heavy effects, in the engine and by the commands', async () => {
  const chain = two + 'turned(e, "mix", 0)\nturned(q, "mix", 0)\nturned(w, "mix", 0)\nturned(z, "mix", 0)\ncords([[v.out1, e.in_l], [e.out_l, q.in_l], [q.out_l, w.in_l], [w.out_l, z.in_l], [z.out_l, y.in1]])\n';
  await mount(await run(chain)); assert.equal(FX.heavy(M.song.micro[R.rackAt(M.song, 1).design].graph), 3);
  const other = async name => (await run(`let e = effect(r, "A", "${name}")\nlet q = effect(r, "B", "${name}")\nturned(e, "mix", 0)\nturned(q, "mix", 0)\ncords([[v.out1, e.in_l], [e.out_l, q.in_l], [q.out_l, y.in1]])\n`)).entry;
  const level = async song => { const e = await playing(song); e.call('noteOn', 1, 45, 100); e.stereo(1); return LEV(e.stereo(1)); };
  const without = beside(M.song, await other('WEATHER')); without.tracks[1].patch.ops[1] = { type: 'OFF' };
  const one = await level(without), heavy = await level(beside(M.song, await other('WEATHER'))), light = await level(beside(M.song, await other('LAUGH TRACK')));
  assert(Math.abs(heavy / one - 1) < 0.1, 'two more heavy ones on operator B are past the four, and silent: ' + heavy + ' for ' + one);
  assert(light > 1.2 * one, 'two light ones are heard: ' + light+' for '+one);
  // (the same design on operator B, and then the page is asked for two more in it)
  const s = clone(M.song); s.tracks[1].patch.ops[1] = clone(s.tracks[1].patch.ops[0]); const at = R.rackAt(s, 1).design, g = s.micro[at].graph;
  assert.match(FX.crowded(s, at, g), /The racks of this track/); assert.equal(FX.crowded(M.song, at, g), ''); assert.match(FX.crowded(M.song, at, g, 1), /this track/);
});
test('two operators that play one rack have an effect each', async () => {
  // (two echoes heard by two notes' worth: with one instance for both, operator B's setting would be operator A's)
  const src = 'turned(e, "kind1", 14)\nturned(e, "ratio", 100)\nturned(e, "mix", 100)\nturned(e, "threshold", 100)\nlet n = node(module(r, "ONE"), "v", "NUMBER", {}, {}, {})\nset(n, "v", 0)\n';
  await mount(await quietGate(src)); const own = M.song.micro[R.rackAt(M.song, 1).design], s = beside(M.song, own), d = s.micro.length - 1;
  const turn = v => { const t = clone(s), g = t.micro[d].graph; g.nodes.find(n => n.port === 'threshold').p.v = v; t.micro[d] = R.entry(g, t.micro[d].name); return t; };
  const level = async song => { const e = await playing(song); e.call('noteOn', 1, 45, 18); e.stereo(1); return LEV(e.stereo(1)); };
  const shut = await level(turn(100)), open = await level(turn(1)); assert(open > 1.5 * shut, 'B open ' + open + ', B shut ' + shut);
});
test('how late a rack\'s effects are is made up for on the other tracks', async () => {
  const lates = async (more, twist) => { await mount(await run(more)); const s = clone(M.song); if (twist) twist(s); const e = await playing(s); e.stereo(0.1); return { e, s, late: e.status().mix.pdc.tracks[1] }; };
  const one = 'let e = effect(r, "FX", "LIMITLAB")\n' + THROUGH, chain = 'let e = effect(r, "FX", "LIMITLAB")\nlet f = effect(r, "TWO", "LIMITLAB")\ncords([[v.out1, e.in_l], [e.out_l, f.in_l], [f.out_l, y.in1], [f.out_r, y.in2]])\n';
  assert.equal((await lates(one)).late, 32); assert.equal((await lates(chain)).late, 48);
  assert.equal((await lates('cords([[v.out1, y.in1]])\n')).late, 0);
  assert.equal((await lates('let e = effect(r, "FX", "LIMITLAB")\ncords([[v.out1, e.in_l], [e.out_l, y.in1], [v.out1, y.in2]])\n')).late, 0, 'beside the dry sound: the dry is on time');
  // (a note on the rack's track, left, and one on another, right: both begin 32 samples later, so still together. By where
  // they begin: an oscillator's phase at the start is another in every patch)
  const plain = 'cords([[v.out1, y.in1], [v.out1, y.in2]])\ndesign.juice amount=0\n', begins = async more => {
    await mount(await run(more)); const s = clone(M.song), [a, b] = [s.tracks[1], s.tracks[2]], other = beside(M.song, (await run(plain)).entry);
    s.micro = other.micro; s.tables = other.tables; a.patch.slop = 0; b.patch = clone(a.patch); b.patch.ops[0] = clone(other.tracks[1].patch.ops[1]); b.mode = a.mode; b.level = a.level;
    a.pan = -100; b.pan = 100; b.inserts = []; a.sends = b.sends = [0, 0, 0];
    const e = await playing(s); e.stereo(0.2); e.call('noteOn', 1, 45, 100); e.call('noteOn', 2, 45, 100); const q = e.stereo(0.3);
    return [q.l, q.r].map(x => x.findIndex(v => Math.abs(v) > 1e-5));
  };
  const was = await begins(plain), now = await begins('let e = effect(r, "FX", "LIMITLAB")\n' + THROUGH + 'turned(e, "mix", 0)\ndesign.juice amount=0\n');
  assert(was[0] > 0 && was[1] > 0); assert.deepEqual(now.map((v, k) => v - was[k]), [32, 32], was + ' then ' + now);
});
