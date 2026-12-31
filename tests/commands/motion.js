'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, MA = A.motion, MO = window.S88Motion, library = A.drawings;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const hash = px => { let x = 2166136261 >>> 0; for (const v of px) { x ^= v; x = Math.imul(x, 16777619) >>> 0; } return x; };
  const fresh = k => { C.exec('motion.scene', { value: k }); if (MA.scene(M.song)) C.exec('motion.remove'); C.exec('motion.new', {}); return MA.scene(M.song); };

  T['motion: a scene from commands alone: shapes, keys at the cursor, tweens, a path; its frames change over time; undo takes a step back'] = async () => {
    const sc0 = fresh(0); assert(sc0 && sc0.shapes.length === 0 && sc0.bars === 2, 'an empty scene of two bars');
    assert.strictEqual(C.exec('motion.key', {}), false, 'no shape, no key');
    C.exec('motion.add', { kind: 'TEXT', text: 'Tonight', y: 60, col: 5 }); C.exec('motion.add', { kind: 'BOX', w: 40, h: 20, x: 40, y: 150 });
    let sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes.map(s => s.kind), ['TEXT', 'BOX']); assert.strictEqual(sc.shapes[0].text, 'Tonight', 'editable captions preserve typed case'); assert.strictEqual(MA.sel(M.song), 1, 'the new shape is picked');
    C.exec('motion.at', { value: 16 }); C.exec('motion.key', { x: 280 }); C.exec('motion.ease', { value: MO.EASES.indexOf('BOTH') });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[1].keys.map(k => [k.t, k.x, k.y]), [[0, 40, 150], [16, 280, 150]]); assert.strictEqual(sc.shapes[1].keys[1].ease, 'BOTH');
    C.exec('motion.at', { value: 8 }); assert.strictEqual(MA.poseNow(M.song).x, 160, 'half way at the cursor');
    C.exec('motion.pose', { key: 'r', value: 45 }); assert.strictEqual(MA.scene(M.song).shapes[1].keys.length, 3, 'a number set between two keys is a key');
    C.exec('motion.keyRemove'); assert.strictEqual(MA.scene(M.song).shapes[1].keys.length, 2);
    C.exec('motion.keyGo', { d: 1 }); assert.strictEqual(MA.at(M.song), 16); C.exec('motion.keyGo', { d: -1 }); assert.strictEqual(MA.at(M.song), 0);
    const f = t => hash(MA.render(M.song, 0, t).px); assert.notStrictEqual(f(0), f(8)); assert.notStrictEqual(f(8), f(16));
    // a path: the first one drawn is a move along it
    C.exec('motion.pick', { value: 0 }); C.exec('motion.path', { pts: [[40, 40], [280, 40], [280, 160]] }); C.exec('motion.set', { key: 'follow', value: 1 });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[0].keys.map(k => [k.t, k.p]), [[0, 0], [32, 1000]]); assert.strictEqual(sc.shapes[0].follow, 1);
    C.exec('motion.set', { key: 'pitch', value: 3 }); assert.strictEqual(MA.scene(M.song).shapes[0].pitch, 'PATH'); C.exec('motion.wait'); assert.strictEqual(MA.scene(M.song).shapes[0].keys[0].wait, 1);
    C.exec('motion.track', { value: 1 }); assert.strictEqual(MA.scene(M.song).track, 0); C.exec('motion.bars', { value: 4 }); C.exec('motion.loop'); C.exec('motion.bg', { value: 17 });
    sc = MA.scene(M.song); assert.deepStrictEqual([sc.bars, sc.loop, sc.bg], [4, 0, 17]);
    C.exec('motion.raise', { d: 1 }); assert.deepStrictEqual(MA.scene(M.song).shapes.map(s => s.kind), ['BOX', 'TEXT']); C.exec('motion.removeShape'); assert.deepStrictEqual(MA.scene(M.song).shapes.map(s => s.kind), ['BOX']);
    V.undo(); assert.strictEqual(MA.scene(M.song).shapes.length, 2, 'undone');
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song is as its schema says');
    assert.deepStrictEqual(C.argErrors.filter(e => /motion|solid/.test(e)), []);
    C.exec('motion.remove'); assert(!MA.scene(M.song));
  };

  // the pictures written in SPL (ui/spl/pictures): each run from an empty machine through the app's host, as RUN runs it
  for (const [file, what] of [['title', 'a moving title'], ['pulse','a square path with a custom palette']])
    T['motion: ' + what + ' in SPL (ui/spl/pictures/' + file + '.spl), from an empty machine: it runs, a drawing plays it, its frames change over time within the frame budget'] = async () => {
      const fs = require('fs'), path = require('path'), start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        const src = fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'spl', 'pictures', file + '.spl'), 'utf8');
        const draft=await MA.draft(src,M.song,MA.ui().scene);
        assert(draft.result.ok,draft.result.error);
        const r = await window.S88Spl.run(src,A.splHost);
        assert(r.ok, file + '.spl, line ' + r.line + ': ' + r.error);
        const sc = MA.scenes(M.song).find(Boolean); assert(sc && sc.shapes.length >= 3, 'a scene with its shapes');
        const picture=t=>library.picture(M.song,sc.slot,t);
        assert.notStrictEqual(hash(picture(0).px),hash(picture(12).px));
        assert.deepStrictEqual(picture(0),library.picture(draft.song,sc.slot,0));
        const k = MA.scenes(M.song).indexOf(sc), fr = Array.from({length:8},(_,i)=>MA.render(M.song,k,i*MO.len(sc)/8));
        assert.deepStrictEqual(MA.scene(draft.song,k),sc);
        if (file==='pulse') {
          const colours = MA.palOf(draft.song,sc);
          assert.deepStrictEqual(colours.slice(1,5),[0x113,0x348,0x6ed,0xf84]);
          assert.deepStrictEqual(colours,MA.palOf(M.song,sc));
          assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
        }
        assert.strictEqual(new Set(fr.map(f => hash(f.px))).size, fr.length, 'eight frames over the two bars, each its own');
      } finally { A.setSong(start); H.frames(1); }
    };
  return T;
};
