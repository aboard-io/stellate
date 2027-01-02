// THE RACKS (roadmap 6): a modular synth as an SPL program. Each rack's script (ui/spl/racks/NAME.spl) run from an empty
// machine as SCRIPT's RUN runs it: one undo step; the graph it leaves (its modules, their jacks and knobs, its cables),
// compiled; on its track a TABLE operator playing it LIVE; and, through the browser's engine, heard.
'use strict';
const fs = require('fs'), path = require('path');
// a 36-module cabinet to look at (the rack view's test): three rows of twelve, cables across the rows
const RACK36 = "# A 36-module test cabinet for the rack view: three rows of twelve, cables across the rows\nuse \"cabinet\"\ntrack.select track=1\nlet r = rack(\"RACK 36\")\nstyle(r, \"east\")\nlet keys = keyboard951(r, \"951 KEYBOARD\")\nlet rib = ribbon956(r, \"956 RIBBON\", 0)\nlet drv = driver921a(r, \"921A DRIVER\")\nlet o1 = bank921b(r, \"921B OSC 1\", drv, 1)\nlet o2 = bank921b(r, \"921B OSC 2\", drv, 1.5)\nlet o3 = bank921b(r, \"921B OSC 3\", drv, 0.5)\nlet v1 = vco921(r, \"921 VCO 1\", 1)\nlet v2 = vco921(r, \"921 VCO 2\", 2)\nlet v3 = vco921(r, \"921 VCO 3\", 0.5)\nlet lfo = lfo901(r, \"901 LFO\", 5)\nlet nz = noise903a(r, \"903A NOISE\")\nlet nz2 = noise903a(r, \"903A NOISE 2\")\nrow(r)\nlet mix = mixercp3(r, \"CP3 MIXER\")\nlet mix2 = mixercp3(r, \"CP3 MIXER 2\")\nlet lp = lowpass904a(r, \"904A LOW PASS\")\nlet hp = highpass904b(r, \"904B HIGH PASS\")\nlet cpl = coupler904c(r, \"904C COUPLER\", lp, hp, 0)\nlet lp2 = lowpass904a(r, \"904A LOW PASS 2\")\nlet bank = filterbank914(r, \"914 FILTER BANK\")\nlet fixed = fixedfilter907(r, \"907 FIXED FILTER\")\nlet vca1 = vca902(r, \"902 VCA 1\")\nlet vca2 = vca902(r, \"902 VCA 2\")\nlet vca3 = vca902(r, \"902 VCA 3\")\nlet rev = reverb905(r, \"905 REVERB\")\nrow(r)\nlet env1 = envelope911(r, \"911 ENVELOPE 1\", 4, 180, 0.4, 220)\nlet env2 = envelope911(r, \"911 ENVELOPE 2\", 2, 260, 0.1, 300)\nlet env3 = envelope911(r, \"911 ENVELOPE 3\", 20, 600, 0.7, 900)\nlet dly = trigdelay911a(r, \"911A DELAY\", 0.25, 0.5)\nlet fol = follower912(r, \"912 FOLLOWER\", 20, 0.1)\nlet seq = seq960(r, \"960 SEQUENCER\", 6)\nlet sw = switch962(r, \"962 SWITCH\", seq)\nlet face = interface961(r, \"961 INTERFACE\", 0.5, 0.01)\nlet att = attenuators995(r, \"995 ATTENUATORS\")\nlet mult = multiple(r, \"MULTIPLE 1\")\nlet mult2 = multiple(r, \"MULTIPLE 2\")\nlet mx = matrix984(r, \"984 MATRIX\")\npatch(seq.rowa, att.in1)\npatch(att.out1, drv.freq1)\npatch(o1.saw, mix.in1)\npatch(o2.pulse, mix.in2)\npatch(o3.saw, mix.in3)\npatch(mix.out, cpl.input)\npatch(seq.clock, mult.input)\npatch(mult.out1, env1.trigger)\npatch(mult.out2, env2.trigger)\npatch(env2.out, cpl.cv)\npatch(cpl.out, vca1.in1)\npatch(env1.out, vca1.cv1)\npatch(vca1.out, bank.input)\npatch(bank.out, rev.input)\npatch(rev.out, r.out)\n";
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, Doc = window.S88Doc;
  const root = path.join(__dirname, '..', '..', 'ui');
  /** the engine, as the browser has it: the song set, a note held on a track (let go at block OFF, if given); the left channel's samples */
  const hear = async (/** @type {Song} */ song, /** @type {number} */ t, /** @type {number} */ note, off = -1, blocks = 150, then = 0) => {
    const S88Engine = require(path.join(root, 's88engine.js'));
    const m = await S88Engine({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
    m._s88_init(48000, 128);
    const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
    call('setSong', JSON.stringify(song));
    for (let b = 0; b < 8; ++b) m._s88_process(128);
    call('noteOn', t, note, 100);
    /** @type {number[]} */ const out = [];
    for (let b = 0; b < blocks; ++b) { if (b === off) call('noteOff', t, note); if (then && b === 20) call('noteOn', t, then, 100); m._s88_process(128); const p = m._s88_out_left() >> 2; for (let i = 0; i < 128; ++i) out.push(m.HEAPF32[p + i]); }
    return out;
  };
  const rms = (/** @type {number[]} */ a, /** @type {number} */ from, /** @type {number} */ to) => Math.sqrt(a.slice(from, to).reduce((x, y) => x + y * y, 0) / (to - from));
  // [the script, its track, a note to hear it by, its modules, cables it must have (from > to, by faceplate), knobs named]
  const RACKS = /** @type {[string, number, number, string[], string[], string[]][]} */ ([
    ['east', 1, 33, ['PANEL', 'VCO 1', 'VCO 2', 'NOISE', 'MIXER', 'VCF', 'ENV 1', 'ENV 2', 'LFO', 'VCA'],
      ['KEYS PHASE > VCO 1 KEY', 'VCO 1 PULSE > MIXER IN 1', 'VCO 2 SAW > MIXER IN 2', 'MIXER OUT > VCF IN', 'ENV 2 OUT > VCF CV', 'LFO OUT > VCF MOD', 'VCF OUT > VCA IN', 'ENV 1 OUT > VCA CV', 'VCA OUT > OUT L'], ['SHAPE', 'PULSE']],
    ['west', 2, 45, ['PANEL', 'COMPLEX', 'FOLDER', 'LPG', 'FUNC 1', 'FUNC 2', 'RANDOM', 'CV MIX'],
      ['KEYS PHASE > COMPLEX KEY', 'COMPLEX OUT > FOLDER IN', 'FUNC 2 OUT > FOLDER CV', 'FOLDER OUT > LPG IN', 'FUNC 1 OUT > LPG CV', 'LPG OUT > OUT L', 'CV MIX OUT > COMPLEX FM'], ['SHAPE']],
  ]);
  T['racks: HUNDRED, patched and turned by commands'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const r = await A.splRun(fs.readFileSync(path.join(root, 'spl', 'racks', 'hundred.spl'), 'utf8')); H.frames(1); assert(r.ok, r.error);
      const design = () => M.song.micro[M.song.micro.length - 1], rack = () => A.rackOf(design().graph), cords = () => A.rackSay(design().graph);
      const jack = (/** @type {string} */ m, /** @type {string} */ n, /** @type {string} */ dir) => rack().modules.find((/** @type {{ name: string }} */ q) => q.name === m).jacks.find((/** @type {{ name: string, dir: string }} */ q) => q.name === n && q.dir === dir);
      const from = jack('165 RANDOM', 'NOISE', 'out'), to = jack('106 MIXER', 'IN 3', 'in'), said = '165 RANDOM NOISE INTO 106 MIXER IN 3';
      C.exec('design.wire', { from: from.node, out: from.port, to: to.node, in: to.port }); H.frames(1); assert(cords().includes(said), 'a cord');
      C.exec('design.unwire', { to: to.node, in: to.port }); H.frames(1); assert(!cords().includes(said), 'and out again');
      const k = rack().modules.find((/** @type {{ name: string }} */ q) => q.name === '140 CLOCK').knobs.find((/** @type {{ name: string }} */ q) => q.name === 'TEMPO');
      C.exec('design.param', { id: k.node, name: k.param, value: 90 }); H.frames(1); assert.strictEqual(design().graph.nodes.find((/** @type {MicroNode} */ n) => n.id === k.node).p[k.param], 90); assert(!design().error, design().error);
      const out = await hear(V.clone(M.song), 2, 48); assert(out.every(Number.isFinite) && rms(out, 480, 17800) > 0.02, 'heard');
    } finally { A.setSong(start); H.frames(1); }
  };
  for (const [name, t, note, mods, cables, knobs] of RACKS)
    T['racks: ' + name.toUpperCase() + ', a rack written in SPL, patches itself from an empty machine and is heard'] = async () => {
      const start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        // (a full history first, as late in a long session: the run is one step all the same)
        for (let k = 0; Doc.history.length < 200 && k < 400; ++k) { C.exec('song.bpm', { value: 100 + (k % 50) }); Doc.seal(); }
        const n0 = Doc.history.length; assert.strictEqual(n0, 200, 'the history full');
        const r = await A.splRun(fs.readFileSync(path.join(root, 'spl', 'racks', name + '.spl'), 'utf8')); H.frames(1);
        assert(r.ok, name + '.spl, line ' + r.line + ': ' + r.error);
        assert(Doc.history.length === n0 && Doc.history[n0 - 1].label === 'RUN', 'one undo step (the oldest let go): ' + Doc.history.length + ' ' + Doc.history.slice(n0).map((/** @type {{ label: string }} */ e) => e.label));
        Doc.undo(); H.frames(1); assert(!M.song.micro || M.song.micro.length === 0, 'UNDO takes the whole rack back: ' + (M.song.micro || []).length + ' designs, history ' + Doc.history.slice(n0 - 1).map((/** @type {{ label: string }} */ e) => e.label));
        Doc.redo(); H.frames(1);
        const d = M.song.micro[M.song.micro.length - 1], g = d.graph;
        assert(d.tool === 'VOICE' && d.name === name.toUpperCase() && !d.error && d.wave && d.wave.code.length > 20, 'a voice design that compiles: ' + d.name + ' ' + d.error);
        // the modules, as the rack view reads them back (A.rackOf): every node in one, each with jacks; the cables by faceplate
        const R = A.rackOf(g);
        assert.deepStrictEqual(R.modules.map((/** @type {{ name: string }} */ m) => m.name), ['KEYS'].concat(mods, ['OUT']), 'its modules, in the order made, OUT last');
        assert(g.nodes.every((/** @type {MicroNode} */ n) => n.mod || n.type === 'IN' || n.type === 'OUT'), 'every node belongs to a module');
        assert(R.modules.every((/** @type {{ jacks: unknown[] }} */ m) => m.jacks.length > 0), 'every module has a jack');
        const said = A.rackSay(g);
        for (const c of cables) assert(said.includes(c.replace(' > ', ' INTO ')), 'the cable ' + c + ': ' + said.join('; '));
        assert.deepStrictEqual(d.knobs.slice(0, knobs.length), knobs, 'its knobs named');
        // on its track: operator A a TABLE playing the set printed from it, LIVE; notes to hear it by
        const tr = M.song.tracks[t], op = tr.patch.ops[0];
        assert(op.type === 'TABLE' && op.live === 1 && M.song.tables.some((/** @type {{ name: string, design: number }} */ x) => x.name === op.table && x.design === M.song.micro.length - 1), 'operator A plays it LIVE: ' + op.type + ' ' + op.table + ' ' + op.live);
        assert(tr.patterns[0].notes.length >= 4, 'a bar of notes on ' + tr.name);
        assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
        // heard, through the browser's engine: not silent, finite, and not as loud at the end of the note as at its start (the envelopes)
        const out = await hear(V.clone(M.song), t, note);
        assert(out.every(Number.isFinite), 'finite');
        const a = rms(out, 480, 5280), b = rms(out, 13000, 17800);
        assert(a > 0.02, 'heard: ' + a.toFixed(4)); assert(b < a * 0.9 && b > 0.0005, 'its envelope falls: ' + a.toFixed(4) + ' then ' + b.toFixed(4));
        // its insides THE RACKS' blocks, and (EAST) its envelopes on the key's GATE: let go, the rack's envelope falls
        // though the operator's is held open (its release made long here)
        const types = new Set(g.nodes.map((/** @type {MicroNode} */ n) => n.type));
        assert((name === 'east' ? ['VCO', 'LADDER', 'FUNC', 'GATE', 'DRIFT'] : ['VCO', 'FOLD', 'LPG', 'LADDER', 'FUNC', 'GATE', 'VELOCITY', 'SH']).every(x => types.has(x)) && d.wave.mc >= 2, 'made of the rack blocks, in a program of version 2 or later: ' + [...types].join(' ') + ' ' + d.wave.mc);
        if (name === 'east') {
          for (const key of ['Brightness', 'Pulse']) {
            const changed = V.clone(M.song);
            if (key === 'Brightness') changed.tracks[t].patch.ops[0].pos = 127;
            else changed.micro[changed.micro.length - 1].defaults[1] = 80;
            const other = await hear(changed, t, note);
            assert(rms(other.map((v, i) => v - out[i]), 480, 5280) > 0.001, key + ' changes the sound');
          }
          const s2 = V.clone(M.song); s2.tracks[t].patch.ops[0].env.r = 5000;
          const held = await hear(V.clone(s2), t, note, -1, 240), gone = await hear(V.clone(s2), t, note, 40, 240);
          const h = rms(held, 40 * 128 + 19200, 40 * 128 + 24000), l = rms(gone, 40 * 128 + 19200, 40 * 128 + 24000);
          assert(h > 0.005 && l < h * 0.5, 'the key let go, its envelope releases (0.4 s after: ' + l.toFixed(4) + ' against ' + h.toFixed(4) + ' held)');
          // (49.2) ENV's RELEASE, a knob of its own: as long as DECAY to begin with; turned short, the release is short and
          // the decay as it was
          const env1 = R.modules.find((/** @type {{ name: string }} */ m) => m.name === 'ENV 1');
          assert.deepStrictEqual(env1.knobs.map((/** @type {{ name: string }} */ k) => k.name), ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'], 'ENV 1\'s knobs');
          assert.strictEqual(env1.knobs[3].value, env1.knobs[1].value, 'RELEASE starts as long as DECAY');
          C.exec('design.param', { id: 'env1.r', name: 'v', value: 15 }); H.frames(1);
          const g2 = M.song.micro[M.song.micro.length - 1].graph, n = (/** @type {string} */ id) => g2.nodes.find((/** @type {MicroNode} */ x) => x.id === id);
          assert(n('env1.r').p.v === 15 && n('env1.d').p.v === 500, 'RELEASE 15 ms, DECAY still 500');
          const s3 = V.clone(M.song); s3.tracks[t].patch.ops[0].env.r = 5000;
          const quick = await hear(V.clone(s3), t, note, 40, 240), heldQ = await hear(V.clone(s3), t, note, -1, 240);
          const at = (/** @type {number[]} */ x) => rms(x, 40 * 128 + 4800, 40 * 128 + 9600); // (0.1 to 0.2 s after the key)
          assert(at(quick) < 0.1 * at(gone) && Math.abs(rms(heldQ, 480, 5280) - rms(held, 480, 5280)) < 1e-6, 'a short RELEASE: gone in 0.1 s where the decay\'s release still sounds (' + at(quick).toFixed(5) + ' against ' + at(gone).toFixed(5) + '), the held note the same');
        }
      } finally { A.setSong(start); H.frames(1); }
    };
  // several cords in one jack are added; a signal goes into a control; a module is patched to itself; OUT is stereo
  T['racks: cords share a jack and are added, one goes from a module to itself, and OUT plays on both sides'] = () => {
    const MC = window.S88Micro, R = window.S88Racks, N = MC.NODES, g0 = () => ({ knobs: ['K1', 'K2', 'K3', 'K4'], defaults: [0, 50, 50, 50], nodes: [
      { id: 'in', type: 'IN', p: {} }, { id: 'out', type: 'OUT', p: {} }, { id: 'a', type: 'LFO', mod: 'A', p: { hz: 3 }, jin: { hz: 'RATE' }, jout: { out: 'OUT' } }, { id: 'b', type: 'LFO', mod: 'B', p: { hz: 5 }, jin: { hz: 'RATE' }, jout: { out: 'OUT' } }, { id: 'c', type: 'LFO', mod: 'C', p: { hz: 7 }, jin: { hz: 'RATE' }, jout: { out: 'OUT' } }], wires: /** @type {any[]} */ ([]) });
    const wire = (/** @type {any} */ g, /** @type {string} */ from, /** @type {string} */ to, /** @type {number} */ into, more = {}) => R.wire(g, N, { from, out: 0, to, in: into, ...more }), feeds = (/** @type {any} */ g, /** @type {string} */ id) => { const flat = /** @type {any} */ (MC.flatten(g)), by = new Map(flat.nodes.map((/** @type {any} */ n) => [n.id, n])), l = /** @type {string[]} */ ([]); const go = (/** @type {string} */ to, /** @type {any} */ port) => { for (const w of flat.wires.filter((/** @type {any} */ q) => q.to === to && (port == null || q.in === port || (N[by.get(to).type].ins[port] || [])[0] === q.in))) if (/^(ADD|C\+|CONTROL)$/.test(by.get(w.from).type)) go(w.from, null); else l.push(w.from); }; go(id, 0); return l.sort().join(); };
    const g = g0(); wire(g, 'a', 'out', 0); wire(g, 'b', 'out', 0, { add: 1 }); wire(g, 'c', 'out', 0, { add: 1 }); wire(g, 'c', 'out', 0, { add: 1 });
    assert.strictEqual(g.wires.length, 3, 'three cables, the same one once'); assert.strictEqual(feeds(g, 'out'), 'a,b,c'); const all = MC.compile(g); assert(all.ok, all.error);
    R.unwire(g, N, { to: 'out', in: 0, from: 'b', out: 0 }); assert.strictEqual(feeds(g, 'out'), 'a,c', 'one pulled, the others stay'); wire(g, 'b', 'out', 0); assert.strictEqual(feeds(g, 'out'), 'b', 'without ADD it takes their place');
    // (into a control, two signals; and a module's own output into its own rate)
    wire(g, 'a', 'b', 0); wire(g, 'c', 'b', 0, { add: 1 }); wire(g, 'b', 'b', 0, { add: 1, cord: 1 }); assert.strictEqual(feeds(g, 'b'), 'a,b,c'); const own = MC.compile(g); assert(own.ok, own.error);
    const rack = R.rackOf(/** @type {any} */ (g)); assert(rack.cables.some(c => c.a === 'B' && c.b === 'B'), 'its own cable is one you see'); const out = rack.modules.find(m => m.name === 'OUT'); assert(out); assert.deepStrictEqual(out.jacks.map(j => j.name), ['L', 'R'], 'OUT has both sides');
    // (only the right side plugged: heard on both, as only the left is)
    const r = g0(); wire(r, 'a', 'out', 1); assert.strictEqual(feeds(r, 'out'), 'a'); assert(MC.compile(/** @type {any} */ (r)).ok);
    // (an ordinary design still refuses two)
    const d = g0(); d.nodes.forEach(n => { delete n.mod; }); d.wires = [{ from: 'a', out: 0, to: 'out', in: 0 }, { from: 'b', out: 0, to: 'out', in: 0 }]; assert(/two cables/i.test(MC.compile(/** @type {any} */ (d)).error || ''));
  };
  // the same patch by its commands, written back as a script, and run: the same cables; and both sides of the song hear it
  T['racks: shared jacks and a cable to itself are written as a script that patches them again'] = async () => {
    const start = V.clone(M.song), R = window.S88Racks, wires = (/** @type {any} */ g) => R.rackOf(g).cables.map(c => c.a + ' ' + c.from.name + ' > ' + c.b + ' ' + c.to.name).sort();
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); let r = await A.splRun(fs.readFileSync(path.join(root, 'spl', 'racks', 'east.spl'), 'utf8')); H.frames(1); assert(r.ok, r.error);
      const g = () => M.song.micro[M.song.micro.length - 1].graph, find = (/** @type {string} */ m, /** @type {string} */ n, /** @type {string} */ d) => { const j = R.rackOf(g()).modules.find(q => q.name === m)?.jacks.find(q => q.name === n && q.dir === d); assert(j, m + ' ' + n); return j; };
      const plug = (/** @type {any} */ a, /** @type {any} */ b, more = {}) => { C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port, add: 1, ...more }); H.frames(1); }, before = wires(g());
      const lfo = find('LFO', 'OUT', 'out'), cv = find('VCF', 'CV', 'in'), vcf = find('VCF', 'OUT', 'out'); plug(lfo, cv); plug(vcf, cv, { cord: 1 });
      const now = wires(g()); assert.strictEqual(now.length, before.length + 2, now.join('; ')); assert(now.includes('VCF OUT > VCF CV') && now.includes('LFO OUT > VCF CV'));
      // (through the engine: each cable changes the sound, and one side of OUT is heard on both)
      const loud = await hear(V.clone(M.song), 1, 33), apart = (/** @type {number[]} */ a, /** @type {number[]} */ b) => rms(a.map((v, i) => v - b[i]), 4800, 19200), full = rms(loud, 4800, 19200); assert(loud.every(Number.isFinite) && full > 0.003, 'heard: ' + full);
      Doc.undo(); H.frames(1); const without = await hear(V.clone(M.song), 1, 33); Doc.undo(); H.frames(1); const bare = await hear(V.clone(M.song), 1, 33); assert(apart(loud, without) > full * 0.02, 'its own cable is heard: ' + apart(loud, without) + ' of ' + full); assert(apart(without, bare) > full * 0.02, 'the second cable is heard: ' + apart(without, bare) + ' of ' + full);
      { const out = find('OUT', 'L', 'in'), r2 = find('OUT', 'R', 'in'), vca = find('VCA', 'OUT', 'out'); C.exec('design.unwire', { to: out.node, in: out.port }); C.exec('design.wire', { from: vca.node, out: vca.port, to: r2.node, in: r2.port }); H.frames(1); const right = await hear(V.clone(M.song), 1, 33); assert(apart(right, bare) < 1e-6, 'plugged into R alone, the left has it too: ' + apart(right, bare)); Doc.undo(); Doc.undo(); H.frames(1); }
      assert.deepStrictEqual(wires(g()), before); plug(lfo, cv); plug(vcf, cv, { cord: 1 });
      const p = M.song.micro[M.song.micro.length - 1]; assert(!p.error, p.error); const text = A.rackScript(p); assert(/ add=1/.test(text) && / cord=1/.test(text));
      r = await A.splRun(text); H.frames(1); assert(r.ok, 'line ' + r.line + ': ' + r.error); assert.deepStrictEqual(wires(g()), now);
      C.exec('design.unwire', { to: cv.node, in: cv.port, from: lfo.node, out: lfo.port }); H.frames(1); assert.deepStrictEqual(wires(g()), now.filter(x => x !== 'LFO OUT > VCF CV'), 'one of three pulled'); Doc.undo(); H.frames(1); assert.deepStrictEqual(wires(g()), now, 'and put back');
    } finally { A.setSong(start); H.frames(1); }
  };
  T['racks: the room and the repeats a rack brings come once, go with it, and are kept in a preset of your own'] = async () => {
    const start = V.clone(M.song), { S88Racks: R, S88Hosts: Hosts, S88Ops: O, S88Schema: S } = H.W;
    try {
      const types = () => M.song.tracks[1].inserts.map((/** @type {{ type: string }} */ x) => x.type), src = fs.readFileSync(path.join(root, 'spl', 'racks', 'eurorack-undertones.spl'), 'utf8');
      const b = await R.run(src, { lib: (/** @type {string} */ n) => A.splHost.lib(n) }); assert(b.ok, b.error); const own = b.built[0].inserts; assert(own.length > 1);
      const mount = () => assert(Doc.dispatch(R.mountOps(M.song, 1, b.built[0], { notes: false })));
      // (an effect of the song's own, of a kind that the rack brings too)
      assert(Doc.dispatch([O.set(['tracks', 1, 'inserts'], [M.insert({ type: own[0], mix: 33 })])]));
      mount(); assert.deepStrictEqual(types(), [...own, own[0]]); mount(); assert.deepStrictEqual(types(), [...own, own[0]], 'twice is the same as once');
      assert.deepStrictEqual(S.validate(M.song), []);
      const { data, error } = await Hosts.read(Hosts.script(Hosts.dataOf(M.song, 1))); assert(!error, error);
      assert.strictEqual((data.inserts || []).filter(Hosts.brought).length, own.length, 'a script of it keeps which are its own');
      assert(Doc.dispatch(Hosts.soundOps(M.song, 1, { patch: M.patch({}) }))); assert.deepStrictEqual(types(), [own[0]], 'they go with the rack'); assert.strictEqual(M.song.tracks[1].inserts[0].mix, 33);
      mount(); assert(C.exec('insert.copy', { t: 1, slot: 0, toT: 2 })); assert(!M.song.tracks[2].inserts.some(Hosts.brought), 'a copy on another track is the track\'s own');
    } finally { Doc.load(start); }
  };
  T['racks: the rack a track plays is changed by name: a knob, a cord, a module, its corners, and back by one undo each'] = async () => {
    const start = V.clone(M.song), R = window.S88Racks;
    try {
      const src = fs.readFileSync(path.join(root, 'spl', 'racks', 'east.spl'), 'utf8'), b = await R.run(src, { lib: (/** @type {string} */ n) => A.splHost.lib(n) }); assert(b.ok, b.error);
      const at = { at: { track: 1 } }, g = () => M.song.micro[R.rackAt(M.song, 1).design].graph, step = async (/** @type {string} */ id, /** @type {any} */ args) => { const n = Doc.history.length, r = await C.exec(id, args, at); assert(r !== false, id + ': ' + (A.rackError || 'refused')); assert.strictEqual(Doc.history.length, n + 1, id + ' is one step'); };
      const notes = JSON.stringify(M.song.tracks[1].patterns); await step('sound.put', { sound: { built: b.built[0] }, name: 'EAST' }); assert.strictEqual(M.song.tracks[1].name, 'EAST'); assert.strictEqual(JSON.stringify(M.song.tracks[1].patterns), notes, 'the notes stay');
      const rack = () => R.rackOf(g()), knob = rack().modules.find((/** @type {any} */ m) => m.name === 'VCF').knobs[0], n = () => g().nodes.find((/** @type {any} */ q) => q.id === knob.node).p[knob.param];
      const v = (knob.min + knob.max) / 2; await step('rack.param', { node: knob.node, name: knob.param, value: v, even: true }); assert(Math.abs(n() - v) < 1e-6);
      const c = rack().cables[0], cord = { to: c.to.node, in: c.to.port, from: c.from.node, out: c.from.port }, count = g().wires.length; await step('rack.unwire', { cords: [cord] }); assert.strictEqual(g().wires.length, count - 1); await step('rack.wire', cord); assert.strictEqual(g().wires.length, count);
      const had = rack().modules.length, def = A.modularModules().find((/** @type {any} */ m) => m.lib === 'east' && m.fn === 'oscillator'); await step('rack.module', { def }); assert.strictEqual(rack().modules.length, had + 1); const name = rack().modules.map((/** @type {any} */ m) => m.name).find((/** @type {string} */ x) => /OSC/.test(x));
      await step('rack.move', { name, row: 1 }); await step('rack.remove', { name }); assert.strictEqual(rack().modules.length, had);
      await step('rack.cube', {}); await step('rack.param', { node: knob.node, name: knob.param, value: knob.min, corner: 3 }); assert.strictEqual(window.S88RackCube.differs(g()).knobs, 1, 'at one corner only'); await step('rack.copy', { from: 3, to: 5 }); await step('rack.flat', { corner: 5 }); assert(!g().cube); assert(Math.abs(n() - knob.min) < 1e-6);
      assert.strictEqual(C.exec('rack.flat', {}, at), false, 'one patch has no corners'); assert.strictEqual(C.exec('rack.param', { node: 'nobody', name: 'x', value: 1 }, at), false);
      // twelve of its knobs can be moved, and a controller moves one
      const key = window.S88Hosts.params(M.song, 1).find((/** @type {any} */ q) => !q.why && q.slot < 0).key; await step('instrument.assign', { t: 1, key }); await step('instrument.cc', { t: 1, cc: 20, key }); assert.strictEqual(M.song.tracks[1].host.cc[20], key); await step('instrument.release', { t: 1, key });
      // a plain patch in its place leaves nothing of it on the track
      await step('sound.put', { sound: { patch: V.clone(start.tracks.find((/** @type {any} */ x) => x.mode === 0).patch) } }); assert(!M.song.tracks[1].host); assert.strictEqual(R.rackAt(M.song, 1), null); Doc.undo(); assert(R.rackAt(M.song, 1));
      assert.deepStrictEqual(C.argErrors, []); assert.deepStrictEqual(C.writeErrors, []);
    } finally { A.setSong(start); H.frames(1); }
  };
  // the rack view: DESIGN's second drawing of the patch. EAST's faceplates, knobs and jacks on the page with the lints;
  // a cable pulled and plugged by its jacks, a knob turned, each through the board's own commands; a hand-made patch
  // a rack too; the cables read aloud; the patch written back as a script that makes the same graph
  // patching by hand (Paul, 2026-12-12: "I can't break patch cables"): a plug dragged off its input is pulled; an output
  // dragged to an input plugs it; a plug dragged to another input moves; each one undo step; the cables see-through
  // a big cabinet (the whole East Coast modular, 2026-12-15): 36 modules in three rows, as the cabinet is built.
  // The rack view keeps its rows, scrolls both ways and zooms (the wheel, a drag on the empty panel, FIT, the bar's
  // buttons), finds a module by name, says where a cable's far end is, and follows a cable in the hand to the edge so
  // a cable is patched from one row to a jack off the view on another
  const BIG = RACK36;
  const rackTrack = async id => {
    await C.exec('song.init', {}, { confirmed: true });
    const r = await A.splRun(fs.readFileSync(path.join(root, 'spl/racks', id + '.spl'), 'utf8'));
    H.frames(1);
    assert(r.ok, r.error);
    C.exec('track.select', { t: 1 });
  };
  const hosts = window.S88Hosts;
  const make = (name, label = 'Blend', more = {}, opts = {}) =>
    C.exec('rack.instrument', { name, family: 'Keys',
      slots: [{ name: label, targets: [{ key: 'mixer.g1.amt' }] }], ...more }, opts);
  const graph = (t = 1) => M.song.micro[hosts.at(M.song, t).design].graph;
  T['rack instrument: validate every face'] = async () => {
    await rackTrack('east');
    assert.equal(make('Empty', '', { slots: [] }), false);
    assert(make('Face'));
    const { data } = await hosts.read(hosts.write(M.song, 1));
    assert(hosts.save(M.song, 1, 'New\nLine'));
    const invalid = V.clone(M.song.micro[hosts.at(M.song, 1).design]);
    invalid.graph.instrument.slots = [];
    assert.equal(C.exec('rack.patch', { entry: invalid }), false);
    for (const change of [
      d => d.name = 'Bad\nLine', d => d.graph.instrument.family = 'Bad\r',
      d => d.graph.instrument.slots[0].name = 'A\nB',
      d => d.graph.instrument.slots = [], d => d.graph.moves[0].hi = 9999
    ]) {
      const bad = V.clone(data);
      change(bad);
      assert.equal(C.exec('instrument.put', { t: 1, data: bad }), false);
    }
    assert(C.exec('instrument.release', { t: 1, key: 'Blend' }));
    assert(!hosts.face(M.song, 1));
  };
  T['rack instrument: duplicate and reorder'] = async () => {
    await rackTrack('east');
    assert(make('Twin'));
    C.exec('auto.add', { track: 1, param: 'host:Blend' });
    const lane = () => M.song.automation[0].target.track;
    C.exec('track.duplicate', { t: 1 });
    assert.notEqual(hosts.at(M.song, 1).design, hosts.at(M.song, 2).design);
    C.exec('instrument.release', { t: 2, key: 'Blend' });
    assert(hosts.face(M.song, 1));
    assert(!hosts.face(M.song, 2));
    Doc.undo();
    Doc.undo();
    C.exec('track.duplicate', { t: 0 });
    assert.equal(lane(), 2);
    C.exec('track.move', { from: 2, to: 1 });
    assert.equal(lane(), 1);
    C.exec('track.remove', { t: 0 });
    assert.equal(lane(), 0);
    C.exec('track.remove', { t: 0 });
    assert.equal(M.song.automation.length, 0);
  };
  T['rack instrument: bindings survive rename'] = async () => {
    await rackTrack('east');
    assert(make('Kept wires'));
    C.exec('instrument.cc', { t: 1, cc: 75, key: 'Blend' });
    C.exec('auto.add', { track: 1, param: 'host:Blend' });
    const key = M.song.tracks[1].host.cc[75];
    assert.notEqual(key, 'Blend');
    assert.equal(M.song.automation[0].target.param, 'host:' + key);
    assert(make('Kept wires', 'Bite', { replace: true }));
    assert.equal(hosts.main(M.song, 1)[0].key, key);
    assert(A.midiKnob(75, 127));
    assert.equal(hosts.main(M.song, 1)[0].value, 100);
    assert(hosts.automation(M.song, 0, 1, (_, bar) => bar).auto.length);
    assert.equal(hosts.effectNames(M.song.micro[hosts.at(M.song, 1).design])[4], 'Bite');
    const { slots } = hosts.draft(M.song, 1);
    slots.unshift({ name: 'More', targets: [{ key: 'mixer.g2.amt' }] });
    assert(make('Kept wires', '', { slots, replace: true }));
    assert(A.midiKnob(75, 0));
    assert.equal(hosts.main(M.song, 1)[1].value, 0);
    assert.equal(hosts.main(M.song, 1)[1].key, key);
  };
  T['rack instrument: library names and history'] = async () => {
    await rackTrack('east');
    const n = Doc.history.length;
    assert(make('Velvet', 'Mix', {}, { history: false }));
    assert.equal(Doc.history.length, n);
    assert.equal(make('velvet'), false);
    await window.S88Library.ready();
    assert.equal(make('Poly Synth'), false);
    const r = await A.splRun('rack.instrument name="Lost" family="Keys"\ntrack.select track=999');
    assert(!r.ok);
    assert.equal(hosts.at(M.song, 1).name, 'Lost', r.error);
    assert(!hosts.saved().some(x => x.name === 'Lost'));
    const opts = { merge: 'make' };
    const start = Doc.history.length;
    assert(make('Grouped', 'A', {}, opts));
    assert(make('Grouped', 'B', { replace: true }, opts));
    assert.equal(Doc.history.length, start + 1);
    Doc.undo();
    assert(!hosts.kept('Grouped'));
    Doc.redo();
    assert.equal((await hosts.read(hosts.kept('Grouped').src))
      .data.graph.instrument.slots[0].name, 'B');
  };
  T['rack instrument: a control wired at another corner retires'] = async () => {
    await rackTrack('east');
    assert(make('Cube'));
    assert(C.exec('rack.cube', {}));
    const move = graph().moves[0];
    const node = graph().nodes.find(n => n.id === move.node);
    const ins = window.S88Micro.NODES[node.type].ins;
    const from = graph().nodes.find(n => n.type === 'NUMBER');
    assert(C.exec('rack.wire', { corner: 1, from: from.id, out: 0, to: move.node,
      in: ins.findIndex(i => i[0] === move.param) }), A.rackError);
    assert(!hosts.face(M.song, 1));
    Doc.undo();
    assert(hosts.face(M.song, 1));
  };
  T['rack instrument: made from a small panel'] = async () => {
    await rackTrack('silverfish');
    assert(C.exec('rack.instrument', { name: 'Bright bass', family: 'Bass' }), A.rackError);
    assert.equal(hosts.main(M.song, 1).length, 8);
  };
  T['rack instrument: bounds and discrete targets'] = async () => {
    await rackTrack('cabinet-15-bass');
    const use = key => make('Reach', '', { slots: [{ name: 'Range', targets: [{ key }] }] });
    assert.equal(use('911adelay.together.x'), false);
    assert(use('921vco.drifted.amt'), A.rackError);
    assert.equal(graph().moves[0].hi, 16);
  };
  T['rack instrument: expression has room'] = async () => {
    await rackTrack('eurorack-shadow');
    const list = hosts.draft(M.song, 1).list.filter(p => !p.why && p.slot < 0);
    const slots = list.slice(0, 8).map((p, i) => ({ name: 'K' + i, targets: [{ key: p.key }] }));
    const extra = M.route({ src: 1, dst: 'RACK 1', amt: 22 });
    H.write(s => {
      const g = s.micro[hosts.at(s, 1).design].graph, { patch } = s.tracks[1];
      g.moves = list.slice(8, 12).map((p, i) => ({
        node: p.node, param: p.param, slot: i + 8, lo: p.min / p.scale, hi: p.max / p.scale, curve: 0
      }));
      patch.mod = window.S88RackPasses.wants(g).routes.map(r =>
        M.route({ src: M.MOD_SRCS.indexOf(r.src), dst: 'RACK ' + (1 + r.slot), amt: 100 }));
      assert.equal(patch.mod.length, 3);
      patch.mod[0].amt = 73;
      patch.mod.push(extra);
    });
    assert.equal(make('Slow touch', '', { slots }), false);
    assert.match(A.rackError, /expression/);
    // Taking three of the rear controls onto the front frees their old slots.
    for (let j = 0; j < 3; j++) slots[j].targets[0].key = list[9 + j].key;
    assert(make('Slow touch', '', { slots }), A.rackError);
    const next = M.song.tracks[1].patch;
    const routes = window.S88RackPasses.wants(graph()).routes;
    assert.equal(routes.length, 3);
    assert.deepStrictEqual(next.mod.find(r => r.amt === 22), extra);
    assert.equal(next.mod[0].amt, 73);
    const { data } = await hosts.read(hosts.kept('Slow touch').src);
    assert.deepStrictEqual(data.mod, next.mod);
    assert.deepStrictEqual(data.rack, next.rack);
    for (const { src, slot } of routes) {
      assert(slot >= 8);
      assert(next.mod.some(r => r.src === M.MOD_SRCS.indexOf(src) && r.dst === 'RACK ' + (slot + 1)));
      assert.equal(next.rack[slot], 0);
    }
  };
  T['rack instrument: save at rest during playback'] = async () => {
    await rackTrack('east');
    assert(make('Played'));
    const before = hosts.main(M.song, 1)[0].value;
    C.exec('auto.add', { track: 1, param: 'host:Blend',
      points: [{ bar: 0, val: 1 }, { bar: 1, val: 1 }] });
    window.S88Plain ||= {};
    require('../../ui/song-automation.js');
    require('../../ui/chord-flow.js');
    require('../../ui/daw-rows.js');
    const rows = window.S88DawRows({});
    rows.run(0);
    assert.equal(hosts.main(M.song, 1)[0].value, 100);
    assert.equal(hosts.main(window.S88Doc.own(), 1)[0].value, before);
    assert(make('Playing'));
    const saved = hosts.saved().find(p => p.name === 'Playing');
    const { data } = await hosts.read(saved.src);
    assert.equal(data.rack[0], before);
    assert.equal(data.graph.instrument.slots[0].start, before);
    rows.rest();
  };
  T['rack instrument: layered library and nested controls'] = async () => {
    await rackTrack('east');
    await C.exec('op.modular', { k: 1, name: 'west' });
    const tr = M.song.tracks[1];
    assert.equal(tr.patch.ops[1].type, 'TABLE');
    assert(make('Pair'));
    const { data } = await hosts.read(hosts.write(M.song, 1));
    assert(C.exec('instrument.put', { t: 2, data }));
    const op = M.song.tracks[2].patch.ops[1];
    assert.equal(op.type, 'TABLE');
    assert.notEqual(op.table, tr.patch.ops[1].table);
    const inner = graph();
    const flat = window.S88Micro.flatten({ nodes: [
      { id: 'nested', type: 'BLOCK', block: { graph: inner } }
    ], wires: [] });
    assert(flat.nodes.some(n => n.type === 'KNOB' && n.p.knob === 4 &&
      !flat.wires.some(w => w.to === n.id)));
  };
  T['rack instrument: one undo for the song and library, independent copies'] = async () => {
    await rackTrack('east');
    assert(C.exec('instrument.cc', { t: 1, key: 'mixer.g1.amt', cc: 21 }));
    const B = window.S88Hosts, before = M.song, n = Doc.history.length;
    const name = 'Two reeds', opt = { name, family: 'Keys' };
    const slots = [{ name: 'Blend', targets: [
      { key: 'mixer.g1.amt', from: 0, to: 100 },
      { key: 'mixer.g2.amt', from: 80, to: 0 }
    ] }];
    const kept = () => B.saved().find(x => x.name === name);
    const draft = B.draft(before, 1);
    assert.equal(draft.slots.length, 8);
    assert.equal(draft.slots[0].name, 'Cutoff');
    for (const bad of [Array(9).fill(slots[0]), [slots[0], slots[0]],
      [{ name: 'Bad', targets: [{ key: 'none' }] }],
      [{ name: 'Bad', targets: [{ key: 'mixer.g1.amt', from: 101 }] }]]) {
      assert.equal(C.exec('rack.instrument', { ...opt, slots: bad }), false);
      assert(A.rackError);
    }
    assert.equal(kept(), undefined);
    assert(C.exec('rack.instrument', { ...opt, slots }), A.rackError);
    assert.equal(Doc.history.length, n + 1);
    assert.deepStrictEqual(M.song.tracks[1].host, before.tracks[1].host);
    const { src } = kept();
    assert.match(src, /let instrument =/);
    assert.match(src, /Blend/);
    Doc.undo();
    assert.equal(kept(), undefined);
    assert.deepStrictEqual(M.song, before);
    Doc.redo();
    assert.equal(kept().src, src);
    const held = B.expand(M.song);
    assert(C.exec('track.knob', { t: 1, key: 'Blend', value: 75 }));
    assert.deepStrictEqual(M.editsBetween(held, B.expand(M.song)),
      [[['tracks', 1, 'patch', 'rack', 0], 75]]);
    const params = B.params(M.song, 1);
    assert.equal(params.find(p => p.key === 'mixer.g1.amt').value, 75);
    assert(Math.abs(params.find(p => p.key === 'mixer.g2.amt').value - 20) < .001);
    assert(C.exec('instrument.cc', { t: 1, key: 'Blend', cc: 73 }));
    assert(A.midiKnob(73, 127));
    assert.equal(B.main(M.song, 1)[0].value, 100);
    assert(C.exec('auto.add', { track: 1, param: 'host:Blend' }));
    const job = B.automation(M.song, 0, 1, (_, bar) => bar);
    assert(job.auto.length && job.auto.every(x => x[1] === 'setValues'));
    const carried = window.S88SongSpl.write(M.song);
    await C.exec('song.init', {}, { confirmed: true });
    const found = await C.exec('library.find', { text: name, shelf: 'sounds' });
    assert.equal(found.items[0].family, opt.family);
    assert(await C.exec('library.use', { id: found.items[0].id, t: 2 }));
    assert.equal(B.slotNames(M.song, 2)[0], 'Blend');
    assert.equal(B.main(M.song, 2)[0].value, 50);
    B.forget(name);
    const reopened = await A.splRun(carried);
    assert(reopened.ok, reopened.error);
    assert.equal(B.main(M.song, 1)[0].value, 100);
    assert.equal(B.face(M.song, 1).family, 'Keys');
    const change = await B.read(src.replaceAll('Two reeds', 'Night').replace('Blend', 'Bite'));
    assert(C.exec('instrument.put', { t: 1, data: change.data }), change.error);
    assert.equal(B.at(M.song, 1).name, 'Night');
    assert.equal(B.main(M.song, 1)[0].name, 'Bite');
    assert(A.midiKnob(73, 0));
    assert.equal(B.main(M.song, 1)[0].value, 0);
    assert(C.exec('instrument.release', { t: 1, key: 'Bite' }));
    assert.deepStrictEqual(B.main(M.song, 1), []);
  };
  T['rack instrument: a panel on its own must make sound'] = async () => {
    await rackTrack('east');
    const args = { name: 'Pulse', family: 'Synth' };
    assert.equal(C.exec('rack.instrument', { ...args, module: 'VCF' }), false);
    assert.match(A.rackError, /audio/);
    assert(C.exec('rack.instrument', { ...args, module: 'VCO 1' }), A.rackError);
    const B = window.S88Hosts, a = B.at(M.song, 1);
    assert.deepStrictEqual(A.rackOf(M.song.micro[a.design].graph).modules.map(m => m.name),
      ['KEYS', 'VCO 1', 'OUT']);
    assert(rms(await hear(M.song, 1, 48), 480, 16000) > .01);
    B.forget(args.name);
  };
  T['rack instrument: the same eight on Sound and a device'] = async () => {
    const B = window.S88Hosts, menu = window.S88Menu;
    for (const id of ['silverfish', 'walnut', 'quintet', 'orrery', 'snapper', 'basement', 'cricket', 'tandem', 'taproot', 'triphammer', 'telltale', 'fever', 'chandelier', 'promenade', 'turnstile', 'vespers']) {
      await rackTrack(id);
      const names = B.main(M.song, 1).map(p => p.name);
      assert.equal(new Set(names).size, 8, id);
      if (id === 'silverfish') assert.deepStrictEqual(names,
        ['Cutoff', 'Reso', 'Env', 'Decay', 'Accent', 'Tune', 'Wave', 'Drive']);
      const page = n => menu.controls('Track 2 > Sound', { knobs: 4, page: n }).knobs;
      assert.deepStrictEqual([...page(0), ...page(1)].map(k => k.short), names);
      const held = B.expand(M.song);
      assert(menu.set(page(0)[0], 21));
      assert.equal(B.main(M.song, 1)[0].value, 21);
      assert.deepStrictEqual(M.editsBetween(held, B.expand(M.song)),
        [[['tracks', 1, 'patch', 'rack', 0], 21]]);
    }
  };
  T['rack: TRIVET, three in one case, plays each knob as its preset has it'] = async () => {
    await rackTrack('trivet');
    const at = M.song.tracks[1].patch.rack;
    assert(Math.abs(at[6] - 90) < 0.01, 'RAIN, the seventh of the twelve, is ' + at[6]);
    assert(Math.abs(at[0] - 46) < 0.1, 'CUTOFF, the first, is ' + at[0]);
  };
  T['rack: TANDEM is two notes on two keys, whichever came first'] = async () => {
    await rackTrack('tandem');
    const song = window.S88Hosts.expand(M.song), hz = (/** @type {number} */ k) => 440 * 2 ** ((k - 69) / 12);
    const at = (/** @type {number[]} */ x, /** @type {number} */ f) => {
      let re = 0, im = 0;
      x.forEach((v, i) => {
        const h = .5 - .5 * Math.cos(2 * Math.PI * i / x.length), a = 2 * Math.PI * f * i / 48000;
        re += h * v * Math.cos(a); im += h * v * Math.sin(a);
      });
      return 2 * Math.hypot(re, im) / x.length;
    };
    for (const keys of [[45, 51], [51, 45]]) {
      const x = (await hear(song, 1, keys[0], -1, 400, keys[1])).slice(-24000);
      for (const k of keys) assert(at(x, hz(k)) > .005, `key ${k} of ${keys}: ${at(x, hz(k))}`);
    }
  };
  T['rack: patched by the words on its panels, and says why it is silent'] = async () => {
      C.exec('track.add', { mode: 0 }); const t = M.song.tracks.length - 1; A.U.track = t; await C.exec('op.modular', { k: 0, name: 'eurorack-empty' });
      const R = window.S88Racks, g = () => window.S88RackTracks.rackOf(M.song, t).e.graph, cables = () => R.rackOf(g()).cables.map(c => `${c.a} ${c.from.name} > ${c.b} ${c.to.name}`), has = (...l) => { for (const x of l) assert(cables().includes(x), x + ' in ' + cables().join(' | ')); };
      const run = (id, a = {}) => C.run(id, a), why = async () => (await run('rack.why')).gave;
      assert.equal((await why()).sounds, true);
      // a module goes into the cable, or in the place of another with its cables and its knobs
      await run('rack.module', { name: 'LADDER', to: 'VCA IN 1' }); has('OSCILLATOR TRI > LADDER IN', 'LADDER OUT > VCA IN 1'); assert(!cables().includes('OSCILLATOR TRI > VCA IN 1'));
      await run('rack.param', { name: 'LADDER CUTOFF', value: 2 }); await run('rack.module', { name: 'DIODE FILTER', instead: 'LADDER' }); has('OSCILLATOR TRI > DIODE FILTER IN', 'DIODE FILTER OUT > VCA IN 1');
      assert.equal(R.rackOf(g()).modules.find(m => m.name === 'DIODE FILTER').knobs.find(k => k.name === 'CUTOFF').value, 2);
      await run('rack.module', { name: 'COMPLEX OSC', instead: 'OSCILLATOR' }); has('COMPLEX OSC OUT > DIODE FILTER IN'); // (it has no TRI: its own way out)
      // an envelope is started by the key
      await run('rack.unwire', { at: 'VCA CV 1' }); const cut = await why(); assert.equal(cut.module, 'VCA'); assert.equal(cut.part, 'CV 1');
      assert((await run(...cut.mend)).ok); assert.equal((await why()).sounds, true);
      await run('rack.unwire', { at: 'VCA CV 1' }); await run('rack.module', { name: 'ENVELOPE', to: 'VCA CV 1' }); has('KEYS GATE > ENVELOPE GATE', 'ENVELOPE OUT > VCA CV 1');
      await run('rack.param', { name: 'OUTPUT LEVEL 1', value: 0 }); const down = await why(); assert.equal(down.module, 'OUTPUT'); assert.equal(down.part, 'LEVEL 1'); await run(...down.mend); assert.equal((await why()).sounds, true);
      // what there is not is said, with what there is
      const no = await run('rack.wire', { from: 'VCA SQUARE', to: 'DIODE FILTER IN' }); assert(!no.ok); assert(/VCA has no output SQUARE. It has OUT 1/.test(no.why), no.why);
      const self = await run('rack.module', { name: 'LFO', from: 'LFO' }); assert(!self.ok); assert(!R.rackOf(g()).modules.some(m => m.name === 'LFO'));
  };
  return T;
};
