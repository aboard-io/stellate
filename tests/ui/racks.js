// THE RACKS (roadmap 6): a modular synth as an SPL program. Each rack's script (ui/spl/racks/NAME.spl) run from an empty
// machine as SCRIPT's RUN runs it: one undo step; the graph it leaves (its modules, their jacks and knobs, its cables),
// compiled; on its track a TABLE operator playing it LIVE; and, through the browser's engine, heard.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, Doc = window.S88Doc;
  const root = path.join(__dirname, '..', '..', 'ui');
  /** the engine, as the browser has it: the song set, a note held on a track (let go at block OFF, if given); the left channel's samples */
  const hear = async (/** @type {Song} */ song, /** @type {number} */ t, /** @type {number} */ note, off = -1, blocks = 150) => {
    const S88Engine = require(path.join(root, 's88engine.js'));
    const m = await S88Engine({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
    m._s88_init(48000, 128);
    const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
    call('setSong', JSON.stringify(song));
    for (let b = 0; b < 8; ++b) m._s88_process(128);
    call('noteOn', t, note, 100);
    /** @type {number[]} */ const out = [];
    for (let b = 0; b < blocks; ++b) { if (b === off) call('noteOff', t, note); m._s88_process(128); const p = m._s88_out_left() >> 2; for (let i = 0; i < 128; ++i) out.push(m.HEAPF32[p + i]); }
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
        assert((name === 'east' ? ['VCO', 'LADDER', 'FUNC', 'GATE', 'DRIFT'] : ['VCO', 'FOLD', 'LPG', 'LADDER', 'FUNC', 'GATE', 'VELOCITY', 'SH']).every(x => types.has(x)) && d.wave.mc === 2, 'made of the rack blocks, a version 2 program: ' + [...types].join(' ') + ' ' + d.wave.mc);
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
  // the rack view: DESIGN's second drawing of the patch. EAST's faceplates, knobs and jacks on the page with the lints;
  // a cable pulled and plugged by its jacks, a knob turned, each through the board's own commands; a hand-made patch
  // a rack too; the cables read aloud; the patch written back as a script that makes the same graph
  T['racks: the rack view draws EAST as faceplates; jacks and knobs work the design commands; TO SCRIPT makes it again'] = async () => {
    const start = V.clone(M.song), K = H.K, U = H.U, view0 = U.design.view, tool0 = U.design.tool, prog0 = U.design.prog, src0 = U.spl.src;
    const lints = (/** @type {string} */ what) => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
      assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what + ' ' + JSON.stringify([...K.lint.values()])); };
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const r = await A.splRun(fs.readFileSync(path.join(root, 'spl', 'racks', 'east.spl'), 'utf8')); assert(r.ok, 'east.spl, line ' + r.line + ': ' + r.error);
      const g = () => M.song.micro[M.song.micro.length - 1].graph, wired = (/** @type {string} */ to, /** @type {string} */ inp) => g().wires.find((/** @type {MicroWire} */ w) => w.to === to && w.in === inp);
      H.page('design'); H.frames(2);
      assert(H.hit('dz.view0') && H.hit('dz.view1') && H.hit('dz.view2'), 'RACK, BOARD and SPL over the patch');
      H.clickId('dz.view1'); H.frames(2); assert.strictEqual(U.design.view, 1, 'RACK'); assert(!H.hit('dz.n.vcf.ladder'), 'the board\'s boxes gone');
      for (const id of ['rk.m.VCF', 'rk.m.KEYS', 'rk.o.vco1.osc.0', 'rk.i.vcf.ladder.0', 'rk.i.vcf.cv.0', 'rk.o.vcf.ladder.0', 'rk.k.vcf.cut.b', 'rk.k.vcf.ladder.res', 'rk.k.env1.a.v', 'rk.o.in.0', 'rk.i.out.0'])
        assert(H.hit(id), 'on the rack: ' + id + ' (of ' + K.hits.filter((/** @type {{ id: string }} */ h) => /^rk\./.test(h.id)).length + ')');
      lints('the rack, EAST');
      // a cable pulled at its input jack, plugged again from the output jack
      assert(wired('vcf.cv', 'in'), 'ENV 2 into the VCF\'s CV');
      H.clickId('rk.i.vcf.cv.0'); H.frames(1); assert(!wired('vcf.cv', 'in'), 'a click on a cabled input pulls its cable');
      H.clickId('rk.o.env1.out.0'); H.frames(1); assert(U.design.wire && U.design.wire.from === 'env1.out', 'an output picked'); lints('the rack, a cable in hand');
      H.clickId('rk.i.vcf.cv.0'); H.frames(1); assert.strictEqual((wired('vcf.cv', 'in') || {}).from, 'env1.out', 'plugged: ENV 1 into the VCF\'s CV');
      assert(A.rackSay(g()).includes('ENV 1 OUT INTO VCF CV'), 'and read aloud');
      // a knob turned by a drag up: the node's setting, through design.param
      const kn = H.hit('rk.k.vcf.cut.b'), cut0 = g().nodes.find((/** @type {MicroNode} */ n) => n.id === 'vcf.cut').p.b;
      H.drag(kn.x + kn.w / 2, kn.y + kn.h / 2, kn.x + kn.w / 2, kn.y + kn.h / 2 - 30); H.frames(1);
      const cut1 = g().nodes.find((/** @type {MicroNode} */ n) => n.id === 'vcf.cut').p.b; assert(cut1 > cut0, 'CUTOFF turned up: ' + cut0 + ' to ' + cut1);
      // a module's name picks its first node: its settings on the right
      H.clickId('rk.m.LFO'); H.frames(1); assert.strictEqual(U.design.sel, 'lfo.osc', 'the LFO picked'); lints('the rack, a module picked');
      // the console reads the rack
      await A.consoleLine('rack'); H.frames(1);
      assert(U.console.log.some((/** @type {{ s: string }} */ e) => e.s === 'VCO 1 PULSE INTO MIXER IN 1'), 'the console says each cable: ' + U.console.log.slice(-4).map((/** @type {{ s: string }} */ e) => e.s).join(' / '));
      // the patch as a script: run on an empty machine it makes the same graph (a hand re-patch kept)
      const want = JSON.stringify(g()), name = M.song.micro[M.song.micro.length - 1].name;
      H.clickId('dz.view2'); H.frames(1); H.clickId('dz.script'); H.frames(2); assert(/^# /.test(U.spl.src) && /design\.wire from="env1\.out" out=0 to="vcf\.cv" in=0 +# ENV 1 OUT INTO VCF CV/.test(U.spl.src), 'AS A SCRIPT: the patch written in SPL, in SCRIPT: ' + U.spl.src.slice(0, 200));
      assert.strictEqual(A.DESIGN_TOOLS[U.design.tool].name, 'SCRIPT', 'SCRIPT shown'); lints('SCRIPT with the rack written in it');
      const src = U.spl.src; await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const r2 = await A.splRun(src); assert(r2.ok, 'the script runs, line ' + r2.line + ': ' + r2.error);
      const d2 = M.song.micro[M.song.micro.length - 1]; U.design.sel = '';
      assert(d2.name === name && !d2.error, 'the design again: ' + d2.name + ' ' + d2.error); const apart = (/** @type {any} */ x, /** @type {any} */ y, p = '') => { if (JSON.stringify(x) === JSON.stringify(y)) return ''; if (x && y && typeof x === 'object' && typeof y === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = apart(x[k], y[k], p + '.' + k); if (d) return d; } return p + ': ' + JSON.stringify(x) + ' against ' + JSON.stringify(y); };
      assert.strictEqual(apart(d2.graph, JSON.parse(want)), '', 'the same graph, node for node and cable for cable');
      // the console patches a rack by name and shows it, and reads it
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); U.design.view = 0;
      await A.consoleLine('rack west'); H.frames(2);
      assert(M.song.micro.length === 1 && M.song.micro[0].name === 'WEST' && U.page === 'design' && U.design.view === 1, 'rack west: patched and shown: ' + U.console.log.slice(-3).map((/** @type {{ s: string }} */ e) => e.s).join(' / '));
      assert(U.console.log.some((/** @type {{ s: string }} */ e) => e.s === 'FOLDER OUT INTO LPG IN'), 'and read aloud'); lints('the rack, WEST');
      // a hand-made patch is a rack too: each node a module of its own, its sockets jacks, its settings knobs
      C.exec('design.tool', { value: 2 }); C.exec('design.new', { factory: 0 }); H.frames(2);
      const R = A.rackOf(A.designProg(M.song).graph); assert(R.modules.length >= 3 && R.modules[0].name === 'IN' && R.cables.length >= 2, 'a factory effect as a rack: ' + R.modules.map((/** @type {{ name: string }} */ m) => m.name));
      assert.strictEqual(U.design.view, 1, 'still the rack'); lints('the rack, a music effect');
      H.clickId('dz.view0'); H.frames(1); assert.strictEqual(U.design.view, 0, 'BOARD'); assert(H.hit('dz.board'), 'the board again');
    } finally { U.design.view = view0; U.design.tool = tool0; U.design.prog = prog0; U.design.sel = ''; U.design.wire = null; U.spl.src = src0; A.setSong(start); H.frames(1); }
  };
  // patching by hand (Paul, 2026-12-12: "I can't break patch cables"): a plug dragged off its input is pulled; an output
  // dragged to an input plugs it; a plug dragged to another input moves; each one undo step; the cables see-through
  T['racks: on the RACK view a plug is dragged out to pull it, an output dragged to an input to patch it, a plug dragged to move it'] = async () => {
    const start = V.clone(M.song), U = V.U, view0 = U.design.view, tool0 = U.design.tool, prog0 = U.design.prog;
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const r = await A.splRun(fs.readFileSync(path.join(root, 'spl', 'racks', 'east.spl'), 'utf8')); assert(r.ok, r.error);
      H.page('design'); C.exec('design.view', { value: 1 }); H.frames(2);
      assert(H.texts.some(x => x.s === 'DRAG TO PATCH'), 'the RACK view says how: ' + H.texts.filter(x => /DRAG|PICK/.test(x.s)).map(x => x.s));
      const cables = () => { const p = A.designProg(M.song); return A.rackOf(/** @type {any} */ (p).graph || p).cables; };
      const at = (/** @type {string} */ id) => { const h = H.hit(id); assert(h, id + ' on the rack'); return [h.x + h.w / 2, h.y + h.h / 2]; };
      const has = (/** @type {string} */ from, /** @type {string} */ to) => cables().some(c => c.from.node + '.' + c.from.port === from && c.to.node + '.' + c.to.port === to);
      assert(has('vca.lvl.0', 'out.0'), 'VCA OUT to OUT L, as written');
      const n0 = cables().length, h0 = Doc.history.length;
      { const [x, y] = at('rk.i.out.0'); H.drag(x, y, x - 120, y - 160); }
      assert.strictEqual(cables().length, n0 - 1, 'the plug pulled out'); assert(!has('vca.lvl.0', 'out.0'), 'VCA to OUT gone'); assert.strictEqual(Doc.history.length, h0 + 1, 'one undo step');
      H.frames(1); { const [x, y] = at('rk.o.vca.lvl.0'), [x1, y1] = at('rk.i.out.0'); H.drag(x, y, x1, y1); }
      assert(has('vca.lvl.0', 'out.0') && cables().length === n0, 'an output dragged to an input: patched');
      H.frames(1); { const [x, y] = at('rk.i.mixer.g3.0'), [x1, y1] = at('rk.o.noise.lvl.0'); H.drag(x1, y1, x, y); }
      assert(has('noise.lvl.0', 'mixer.g3.0'), 'NOISE into the MIXER\'s third input');
      H.frames(1); { const [x, y] = at('rk.i.mixer.g3.0'), [x1, y1] = at('rk.i.vcf.cv2.0'); H.drag(x, y, x1, y1); }
      assert(!has('noise.lvl.0', 'mixer.g3.0') && has('noise.lvl.0', 'vcf.cv2.0'), 'a plug dragged from one input to another moves there');
      V.undo(); H.frames(1); assert(has('noise.lvl.0', 'mixer.g3.0') && !has('noise.lvl.0', 'vcf.cv2.0'), 'undo puts it back');
    } finally { U.design.view = view0; U.design.tool = tool0; U.design.prog = prog0; U.design.sel = ''; U.design.wire = null; A.setSong(start); H.frames(1); }
  };
  return T;
};
