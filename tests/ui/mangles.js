// Mangles written in SPL (docs/STELLATE88.md 55), through the app's host and the real design commands, each script run
// from an empty machine. ui/spl/mangles/patched/NAME.spl (the plain way: the `mangles` library's functions, a node and a
// cable at a time) builds the very graph OPEN THE MACHINE'S opens; ui/spl/mangles/NAME.spl (a `mangle` block of formulas)
// builds a design whose program is the machine's own, step for step; a run is one undo step; `design.use` plays it on
// the pattern as a USER mangle; MANGLER DESIGN shows a design as it is written. (The notes each plays, against the
// factory's own mangle, through the engine: tests/mangle.test.mjs.)
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, { M, K, V, U } = H, A = window.S88App, C = window.S88C, Doc = window.S88Doc, NT = window.S88Note, S = window.S88Schema;
  const dir = path.join(__dirname, '..', '..', 'ui', 'spl', 'mangles');
  const scripts = d => fs.readdirSync(d).filter(f => f.endsWith('.spl')).map(f => f.replace(/\.spl$/, '')).sort();
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what + ' ' + JSON.stringify([...K.lint.values()])); };
  // a graph, whatever order its nodes were added in: the nodes by name, the cables as they are
  const shape = g => ({ knobs: g.knobs, defaults: g.defaults, nodes: g.nodes.map(n => ({ id: n.id, type: n.type, x: n.x, y: n.y, p: n.p || {} })).sort((a, b) => a.id < b.id ? -1 : 1),
    wires: g.wires.map(w => [w.from, w.out, w.to, w.in].join(' ')).sort() });
  /** a script run from an empty machine: the design it leaves */
  const made = async file => {
    await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
    const r = await A.splRun(fs.readFileSync(file, 'utf8')); assert(r.ok, path.basename(file) + ', line ' + r.line + ': ' + r.error);
    assert.strictEqual(M.song.micro.length, 1, path.basename(file) + ': one design made'); return M.song.micro[0];
  };
  /** the machine's own, opened as OPEN THE MACHINE'S opens it */
  const opened = async k => { await C.exec('song.init', {}, { confirmed: true }); C.exec('design.tool', { value: 3 }); C.exec('design.open', { value: A.DESIGN_MANGLE_OWN.indexOf(k) }); return V.clone(M.song.micro[0]); };

  T['mangle-spl: the seven the machine opens as designs, patched by a script a node and a cable at a time, are the machine\'s own graphs'] = async () => {
    const start = V.clone(M.song);
    try {
      assert.deepStrictEqual(scripts(path.join(dir, 'patched')), Object.keys(NT.OWN).map(k => k.toLowerCase()).sort(), 'a script for each of the machine\'s own patched seven');
      for (const k of Object.keys(NT.OWN)) {
        const own = await opened(k), p = V.clone(await made(path.join(dir, 'patched', k.toLowerCase() + '.spl')));
        assert.deepStrictEqual(shape(p.graph), shape(own.graph), k + ': the graph, node for node and cable for cable');
        assert.deepStrictEqual([p.name, p.about, p.knobs, p.defaults, p.kind, p.nm, p.error, p.tool], [own.name, own.about, own.knobs, own.defaults, own.kind, own.nm, own.error, own.tool], k + ': its name, its words, its knobs, its program');
      }
    } finally { Doc.load(start); H.frames(1); }
  };

  T['mangle-spl: every mangle written as formulas builds a design that compiles; the machine\'s seven to the machine\'s own program; one undo step; USE plays it'] = async () => {
    const start = V.clone(M.song);
    try {
      const all = scripts(dir); assert(all.length >= 12, all.length + ' mangles written in SPL');
      for (const f of all) {
        const p = V.clone(await made(path.join(dir, f + '.spl'))), k = p.name;
        assert(p.tool === 'MANGLER' && !p.error && p.nm.length > 0 && NT.verify(p).ok && p.about, f + ': a mangle that compiles, with a line of help: ' + p.error);
        assert.strictEqual(k.toLowerCase().replace(/ /g, '-'), f, f + ': named as its file');
        assert.deepStrictEqual(M.song.micro[0].graph.nodes.filter(n => n.type === 'OUT' || n.type === 'MAKE').map(n => n.id), ['out'], f + ': one end');
        if (NT.OWN[k]) { const own = await opened(k); assert.deepStrictEqual([p.name, p.about, p.knobs, p.defaults, p.kind, p.nm], [own.name, own.about, own.knobs, own.defaults, own.kind, own.nm], k + ': the machine\'s own program, step for step, its knobs and words'); }
      }
      // one run, one undo step; USE puts it on the pattern in front with its knobs where the script starts them
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const h0 = Doc.history.length, r = await A.splRun(fs.readFileSync(path.join(dir, 'canon.spl'), 'utf8') + '\ndesign.use\n'); assert(r.ok, 'canon.spl and design.use: line ' + r.line + ' ' + r.error);
      assert.strictEqual(Doc.history.length, h0 + 1, 'the run is one undo step');
      const t = U.track, m = (M.song.tracks[t].patterns[M.song.tracks[t].cur || 0].mangles || []).find(x => x.type === 'USER');
      assert(m && m.prog === 0, 'USE: a USER mangle on the pattern in front'); assert.deepStrictEqual([m.p.k1, m.p.k2, m.p.k3, m.p.k4], [16, 4, 0, 0], 'its knobs where CANON starts them: a bar later, a fifth up');
      assert.deepStrictEqual(S.validate(M.song), [], 'the song valid');
      // the page: the design drawn with its block beside the patch, the lints holding
      H.page('design'); C.exec('design.tool', { value: 3 }); H.frames(2); lints('MANGLER DESIGN with CANON, written in SPL, open');
      assert.deepStrictEqual(window.S88Mangle.text(M.song.micro[0].graph, 'CANON', '', M.song.micro[0].defaults), ['mangle CANON', '  knob DELAY = 16', '  knob UP = 4', '  knob DOWN = 0', '  note = degrees(note, UP - DOWN)', '  shift = DELAY * 12', 'end'], 'CANON as the page writes it');
      Doc.undo(); assert.strictEqual((M.song.micro || []).length, 0, 'UNDO takes the design and its mangle back');
      // a mistake in a block: nothing runs, the line said
      const bad = await A.splRun('song.bpm value=99\nmangle X\n  note = nope\nend\n'); assert(!bad.ok && bad.line === 3 && /NO NAME NOPE/.test(bad.error) && M.song.bpm !== 99, 'a mistake in a block stops the script before it runs, at its line: ' + bad.line + ' ' + bad.error);
    } finally { Doc.load(start); H.frames(1); }
  };
  // the five the machine plays as written in SPL (55): opened from FACTORY as designs to fork, each its script's
  // program; the SPL view shows it as a block that reads back to the same program; USE plays it as a USER mangle
  T['mangle-spl: CHORD, HARMONY, ROLL, ECHO and SPLIT open from FACTORY as their scripts, as SPL, and play as USER mangles'] = async () => {
    const start = V.clone(M.song);
    try {
      for (const k of ['CHORD', 'HARMONY', 'ROLL', 'ECHO', 'SPLIT']) {
        C.exec('design.tool', { value: 3 }); assert(A.DESIGN_MANGLE_OWN.includes(k) && A.designOpenOpts().some(o => o.label === k), k + ': offered by FACTORY');
        const own = await opened(k), p = V.clone(await made(path.join(dir, k.toLowerCase() + '.spl')));
        assert.deepStrictEqual([own.name, own.knobs, own.defaults, own.kind, own.nm, own.error], [p.name, p.knobs, p.defaults, p.kind, p.nm, p.error], k + ': opened, the program its script makes');
        assert(own.nm.some(q => NT.OPS[q[0]][0] === 'EMIT'), k + ': more than one note of one (an EMIT)');
        await opened(k); H.page('design'); C.exec('design.tool', { value: 3 }); U.design.prog = 0; C.exec('design.view', { value: 2 }); H.frames(2);
        const src = A.designText(M.song.micro[0]); assert(src.includes('mangle ' + k) && /copies = /.test(src) && src.includes('# ' + k + ': the machine\'s own'), k + ' as SPL, as its script writes it, comments too: ' + src);
        assert(H.hit('dz.text') && H.hit('dz.apply'), k + ': the text and APPLY'); lints(k + ' as SPL');
        const r = await A.designFromText(src); assert(r.ok && M.song.micro[M.song.micro.length - 1].nm.length && JSON.stringify(M.song.micro[M.song.micro.length - 1].nm) === JSON.stringify(own.nm), k + ': its text makes it again, the same program: ' + r.error);
        U.design.view = 0;
      }
      // a fork: ECHO with more repeats, USEd on the pattern in front
      await opened('ECHO'); C.exec('design.use', {}); H.frames(1);
      const t = U.track, m = (M.song.tracks[t].patterns[M.song.tracks[t].cur || 0].mangles || []).find(x => x.type === 'USER');
      assert(m && m.prog === 0 && m.p.k2 === 2 && m.p.k4 === 24, 'USE: ECHO as a USER mangle, its knobs where the factory\'s start'); assert.deepStrictEqual(S.validate(M.song), [], 'the song valid');
      H.page('design'); C.exec('design.tool', { value: 3 }); H.frames(2); lints('MANGLER DESIGN with ECHO open');
    } finally { U.design.view = 0; Doc.load(start); H.frames(1); }
  };
  T['mangle-spl: an EFFECT written in SPL, run through the real commands, is a design a USER insert plays; its SPL view the block as written'] = async () => {
    const start = V.clone(M.song), edir = path.join(__dirname, '..', '..', 'ui', 'spl', 'effects');
    try {
      for (const f of scripts(edir)) {
        const p = await made(path.join(edir, f + '.spl')), r = window.S88Micro.verify(p);
        assert(p.tool === 'MUSIC EFFECT' && r.ok && p.cost === r.cost && p.code.some(c => c[0] === 'SAMPLE') && /^effect /m.test(p.spl || '') && !p.graph, f + ': a program, checked, the block kept: ' + JSON.stringify([p.tool, r, (p.spl || '').slice(0, 40)]));
        H.page('design'); C.exec('design.tool', { value: 2 }); U.design.prog = 0; H.frames(2); lints(f + ' open on DESIGN');
        assert(H.hit('dz.text') && H.hit('dz.apply'), f + ': shown as its SPL, to edit');
        const src = A.designText(M.song.micro[0]); assert(src.startsWith('spl 2\n') && src.includes('# ') && src.includes('end'), f + ': its text the block with its comments');
        const again = await A.designFromText(src.replace(/knob (\w+) = \d+/, 'knob $1 = 7')); assert(again.ok && M.song.micro.length === 1 && M.song.micro[0].defaults[0] === 7, f + ': APPLY makes it again from the text, in its place: ' + again.error);
        const t = U.track; C.exec('design.use', {}); H.frames(1);
        const ins = A.inserts(M.song.tracks[t]).find(x => x.type === 'USER');
        assert(ins && ins.prog === 0, f + ': USE puts it on the track as a USER insert'); assert.deepStrictEqual(S.validate(M.song), [], 'the song valid');
      }
      // the walk's way in: a program given whole, refused when the engine would refuse it
      await C.exec('song.init', {}, { confirmed: true });
      assert(!C.can('design.program', { prog: { mc: 4, name: 'X', lines: [], init: [], code: [['SAMPLE', 0, 0, 0]] } }), 'a program the engine refuses is refused');
      assert(C.exec('design.program', C.get('design.program').gen(C.ctx(), Math.random)) !== false && M.song.micro.length === 1 && M.song.micro[0].spl, 'its own example added');
    } finally { U.design.view = 0; Doc.load(start); H.frames(1); }
  };
  T['spl: a VOICE written in SPL, run through the real commands, is a VOICE design; USE prints it on the operator, LIVE plays it; its SPL view the block'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro, file = path.join(__dirname, '..', '..', 'ui', 'spl', 'voices', 'synth.spl');
    try {
      const p = await made(file);
      assert(p.tool === 'VOICE' && !p.error && p.wave && MC.verify(p.wave).ok && p.wave.code.length <= MC.MAXLIVE && p.code.length === 0 && /^voice /m.test(p.spl || '') && !p.graph && p.gain > 0,
        'a VOICE design, its program the wave: ' + JSON.stringify([p.tool, p.error, p.wave && p.wave.code.length, p.gain]));
      assert.deepStrictEqual(p.knobs, ['SHAPE', 'TONE', 'RELEASE', 'K4'], 'its knobs, SHAPE first');
      H.page('design'); C.exec('design.tool', { value: 5 }); U.design.prog = 0; H.frames(2); lints('SPL SYNTH open on DESIGN');
      assert(A.designText(M.song.micro[0]).includes('voice "SPL SYNTH"'), 'its text the block as written');
      const t = M.song.tracks.findIndex(tr => tr.mode === 0 || tr.mode === 1); C.exec('track.select', { t }); U.op = 0;
      assert(C.when('design.use', {}), 'USE: ' + C.whyNot('design.use', {})); C.exec('design.use');
      const set = (M.song.tables || []).find(x => x.design === 0), op = A.patch().ops[0];
      assert(set && set.frames.length === 16 && op.type === 'TABLE' && op.table === set.name, 'USE: sixteen frames along SHAPE, on operator A');
      assert(C.when('op.live', { k: 0 }), 'LIVE offered: ' + C.whyNot('op.live', { k: 0 })); C.exec('op.live', { k: 0 }); assert.strictEqual(A.patch().ops[0].live, 1, 'LIVE on');
      assert.deepStrictEqual(S.validate(M.song), [], 'the song valid');
      const again = await A.designFromText(A.designText(M.song.micro[0]).replace('knob TONE = 60', 'knob TONE = 20'));
      assert(again.ok && M.song.micro.length === 1 && M.song.micro[0].defaults[1] === 20 && M.song.micro[0].tool === 'VOICE', 'APPLY makes it again from the text, in its place: ' + again.error);
    } finally { U.design.view = 0; Doc.load(start); H.frames(1); }
  };
  return T;
};
