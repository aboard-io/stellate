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
  // (a kind filed in folders, effects/filter/wah.spl: each script's path below the kind, without .spl)
  const filed = d => fs.readdirSync(d).flatMap(f => fs.statSync(path.join(d, f)).isDirectory() ? scripts(path.join(d, f)).map(g => f + '/' + g) : f.endsWith('.spl') ? [f.replace(/\.spl$/, '')] : []).sort();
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

  // the five the machine plays as written in SPL (55): opened from FACTORY as designs to fork, each its script's
  // program; the SPL view shows it as a block that reads back to the same program; USE plays it as a USER mangle
  return T;
};
