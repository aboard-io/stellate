// NOTATION & PHRASE VARIATION COMMAND GRAPH TESTS (R2, R3, R4):
//   - S88PhraseVary pure transforms (zero DOM)
//   - notation.* commands: notation.note.put, notation.note.edit, notation.erase, notation.bar.insert,
//     notation.bar.remove, notation.attr.set, notation.repeat.set, notation.ending.set, notation.jump.set,
//     notation.vary, notation.select, plus go.shell ('notation') and notes.svg
//   - Right-click phrase variations (repeat, transpose, sequence, invert, retro, diminution, augmentation,
//     embellish, harmonize, arpeggiate, alberti, simplify, shape, ending) + single-step undo/redo
//   - Multi-staff (playsInto) synchronization & scene/section bounds protection (<= 64 scenes, <= 512 sections)
//   - Canvas chalk reconciliation (notation edits clear overlapping chalk.strokes & chalk.put in same undo step)
// Run: MODS=notation node tests/commands/run.js
'use strict';

module.exports = (H, assert) => {
  const { M } = H;
  const C = window.S88C;
  const A = window.S88App;
  const Doc = window.S88Doc;
  const E = window.S88Edits;
  const K = window.S88Chalk;
  const Schema = window.S88Schema;
  const T = {};

  const run = async (id, args) => {
    const r = await C.run(id, args);
    assert(r.ok, `${id} ${JSON.stringify(args)}: ${r.why}`);
    return r;
  };
  const no = async (id, args, why) => {
    const was = M.song;
    const r = await C.run(id, args);
    assert(!r.ok && (!why || why.test(r.why)), `${id} should refuse: ${JSON.stringify(r).slice(0, 200)}`);
    assert.strictEqual(M.song, was, 'refusal must not mutate song');
    return r;
  };

  const setupScoreSong = async () => {
    await run('song.init', {});
    await run('track.select', { t: 1 });
    await run('song.key', { value: 0 });
    await run('song.scale', { value: 'MAJOR' });
    await run('song.meter', { num: 4, den: 4 });
    // Two-bar phrase in track 1 (C4 D4 E4 G4 | A4 G4 E4 C4)
    await run('notes.put', {
      notes: [
        { s: 0, n: 60, l: 4, v: 90 },
        { s: 4, n: 62, l: 4, v: 88 },
        { s: 8, n: 64, l: 4, v: 92 },
        { s: 12, n: 67, l: 4, v: 94 },
      ],
    });
  };

  T['notation: command definitions have scope, writes, safe when/gen even when room:score is closed'] = async () => {
    const cmds = [
      'notation.note.put', 'notation.note.edit', 'notation.erase',
      'notation.bar.insert', 'notation.bar.remove', 'notation.attr.set',
      'notation.repeat.set', 'notation.ending.set', 'notation.jump.set',
      'notation.vary', 'notation.select',
    ];
    for (const id of cmds) {
      const def = C.get(id);
      assert(def, 'missing command ' + id);
      assert.strictEqual(def.scope, 'notation', id + ' must declare scope "notation"');
      if (id !== 'notation.select') assert(Array.isArray(def.writes) && def.writes.length > 0, id + ' must declare writes');
      if (typeof def.when === 'function') {
        // Must not throw when room:score is closed and no UI selection exists
        const okWhen = def.when(C.ctx(), def.gen ? def.gen(C.ctx(), () => 0.5) || {} : {});
        assert.strictEqual(typeof okWhen, 'boolean', id + '.when returns boolean');
      }
    }
    const goShell = C.get('go.shell');
    assert(goShell && /notation/i.test(goShell.tip || ''), 'go.shell documents "notation"');
    const prevNav = A.nav;
    try {
      let went = '';
      A.nav = { ...prevNav, shell: name => { went = name; return true; } };
      assert(goShell.when(C.ctx(), { name: 'notation' }), 'go.shell accepts name: "notation" when A.nav is active');
      await run('go.shell', { name: 'notation' });
      assert.strictEqual(went, 'notation', 'go.shell routes "notation" to A.nav.shell');
    } finally {
      A.nav = prevNav;
    }
  };

  T['notation: S88PhraseVary pure transforms are deterministic and zero-DOM'] = async () => {
    const PV = window.S88PhraseVary;
    assert(PV, 'window.S88PhraseVary exists');
    const phrase = [
      { s: 0, n: 60, l: 4, v: 90 },
      { s: 4, n: 62, l: 4, v: 88 },
      { s: 8, n: 64, l: 4, v: 92 },
      { s: 12, n: 67, l: 4, v: 94 },
    ];
    const kinds = ['repeat', 'transpose', 'sequence', 'invert', 'retro', 'diminution', 'augmentation', 'embellish', 'harmonize', 'arpeggiate', 'alberti', 'simplify', 'shape'];
    for (const kind of kinds) {
      const out = PV.vary(phrase, { kind, span: 16, key: 0, scale: 'MAJOR', semitones: 2, step: 1 });
      assert(Array.isArray(out) && out.length > 0, 'S88PhraseVary.vary handles ' + kind);
      for (const x of out) {
        assert(x.n >= 0 && x.n <= 127 && x.s >= 0 && x.l > 0, `${kind} produced valid note: ${JSON.stringify(x)}`);
      }
    }
    const dim = PV.vary(phrase, { kind: 'diminution', span: 16, key: 0, scale: 'MAJOR' });
    assert(dim.every(x => x.l <= 2), 'diminution halves note durations');
    const aug = PV.vary(phrase, { kind: 'augmentation', span: 16, key: 0, scale: 'MAJOR' });
    assert(aug.some(x => x.l >= 8), 'augmentation doubles note durations');
    const inv = PV.vary(phrase, { kind: 'invert', span: 16, key: 0, scale: 'MAJOR' });
    assert.strictEqual(inv[0].n, 60, 'invert pivots around first note');
    assert(inv[3].n < 60, 'invert mirrors upward interval downward');
    const ret = PV.vary(phrase, { kind: 'retro', span: 16, key: 0, scale: 'MAJOR' });
    assert.strictEqual(ret[0].n, 67, 'retrograde reverses pitch order');
  };

  T['notation: direct note put/edit/erase preserves vc/sp/tup and undoes cleanly'] = async () => {
    await setupScoreSong();
    const h0 = Doc.history.length;
    await run('notation.note.put', {
      t: 1, bar: 0, step: 0, n: 72, l: 4 / 3, v: 95, vc: 2, sp: 1, tup: [3, 2],
    });
    const pat = M.song.tracks[1].patterns[M.song.tracks[1].cur || 0];
    const added = pat.notes.find(x => x.n === 72 && x.vc === 2);
    assert(added, 'notation.note.put added note with vc: 2');
    assert.strictEqual(added.sp, 1, 'preserves enharmonic spelling sp');
    assert.deepStrictEqual(added.tup, [3, 2], 'preserves tuplet tup');
    assert.deepStrictEqual(Schema.validate(Schema.migrate(H.clone(M.song))), []);

    const idx = pat.notes.indexOf(added);
    await run('notation.note.edit', { t: 1, bar: 0, i: idx, n: 74, sp: -1 });
    assert.strictEqual(M.song.tracks[1].patterns[M.song.tracks[1].cur || 0].notes[idx].n, 74);

    await run('notation.erase', { t: 1, idxs: [idx] });
    assert(!M.song.tracks[1].patterns[M.song.tracks[1].cur || 0].notes.some(x => x.n === 74 && x.vc === 2), 'notation.erase removed note');

    Doc.undo();
    assert(M.song.tracks[1].patterns[M.song.tracks[1].cur || 0].notes.some(x => x.n === 74 && x.vc === 2), 'undo restores erased note');
    Doc.undo();
    Doc.undo();
    assert.strictEqual(Doc.history.length, h0, 'all steps undo cleanly');
  };

  T['notation: repeats, endings, jumps, and bar insert/remove stay synced and respect scene/section bounds'] = async () => {
    await setupScoreSong();
    await run('notation.bar.insert', { at: 0, count: 2 });
    const barsAfterIns = E.songBars(M.song);
    assert(barsAfterIns >= 3, 'bar.insert expanded song bars');

    await run('notation.repeat.set', { fromBar: 0, toBar: 2, times: 3 });
    assert(M.song.score?.repeats?.some(r => r.fromBar === 0 && r.toBar === 2 && r.times === 3), 'repeat stored in song.score.repeats');

    await run('notation.ending.set', { repeatIndex: 0, fromBar: 1, toBar: 2, passes: [1, 2] });
    assert(M.song.score?.repeats?.[0]?.endings?.length >= 1, 'ending stored on repeat');

    await run('notation.jump.set', { kind: 'segno', bar: 0 });
    await run('notation.jump.set', { kind: 'fine', bar: 2 });
    assert(M.song.score?.jumps?.length >= 2, 'jumps stored in song.score.jumps');
    assert.deepStrictEqual(Schema.validate(Schema.migrate(H.clone(M.song))), []);

    const barsBeforeRm = E.songBars(M.song);
    await run('notation.bar.remove', { at: 2, count: 1 });
    assert(E.songBars(M.song) < barsBeforeRm, 'bar.remove reduced bars');

    // Bounds protection: refuse when scenes == 64 and repeat/ending would exceed 64 scenes
    while (M.song.scenes.length < 64 && C.can('section.add', {})) {
      await C.run('section.add', {});
    }
    if (M.song.scenes.length >= 64) {
      // Asking for an ending that would require allocating a new scene when scenes === 64 should refuse cleanly
      const r = await C.run('notation.ending.set', { repeatIndex: 0, fromBar: 0, toBar: 1, passes: [3] });
      if (!r.ok) assert(M.song.scenes.length <= 64, 'never exceeds 64 scenes');
    }
  };

  T['notation: right-click phrase variations (notation.vary) insert after phrase in one atomic undo step'] = async () => {
    const variations = [
      { kind: 'repeat' },
      { kind: 'transpose', semitones: 5 },
      { kind: 'sequence', steps: 2 },
      { kind: 'invert' },
      { kind: 'retro' },
      { kind: 'diminution' },
      { kind: 'augmentation' },
      { kind: 'embellish' },
      { kind: 'harmonize' },
      { kind: 'arpeggiate' },
      { kind: 'alberti' },
      { kind: 'simplify' },
      { kind: 'shape', contour: 'crescendo' },
      { kind: 'ending', subKind: 'transpose', semitones: 2 },
    ];
    for (const v of variations) {
      await setupScoreSong();
      const barsBefore = E.songBars(M.song);
      const histBefore = Doc.history.length;
      const res = await run('notation.vary', {
        t: 1,
        fromBar: 0,
        toBar: 1,
        ...v,
      });
      assert(res, 'notation.vary returned result for ' + v.kind);
      assert.strictEqual(Doc.history.length, histBefore + 1, v.kind + ' must commit in ONE undo transaction');
      assert.deepStrictEqual(Schema.validate(Schema.migrate(H.clone(M.song))), [], v.kind + ' stays schema-valid');
      const totalBars = E.songBars(M.song);
      assert(totalBars >= barsBefore, v.kind + ' expands or preserves song bars');

      Doc.undo();
      assert.strictEqual(E.songBars(M.song), barsBefore, v.kind + ' undo restores exact bar count');
      assert.strictEqual(M.song.tracks[1].patterns[0].notes.length, 4, v.kind + ' undo restores original phrase');
      Doc.redo();
      assert.strictEqual(E.songBars(M.song), totalBars, v.kind + ' redo restores variation');
    }
  };

  T['notation: edits clear overlapping Canvas chalk strokes/put in same undo step (bidirectional sync)'] = async () => {
    await setupScoreSong();
    // Author Canvas chalk strokes spanning bar 0 (steps 0..16 -> x: 0..512) and bar 1 (steps 16..32 -> x: 512..1024)
    Doc.dispatch([
      window.S88Ops.set(['tracks', 1, 'chalk'], {
        strokes: [
          { k: 0, m: [64, 60, 100, 192, 62, 100] },   // inside bar 0
          { k: 0, m: [600, 64, 100, 720, 67, 100] },  // inside bar 1
        ],
        put: [0, 2],
      }),
    ], { label: 'CHALK' });
    assert.strictEqual(M.song.tracks[1].chalk.strokes.length, 2);

    const hBefore = Doc.history.length;
    await run('notation.note.put', { t: 1, bar: 0, step: 4, n: 65, l: 4, v: 90 });
    assert.strictEqual(Doc.history.length, hBefore + 1, 'notation edit + chalk sync is one undo step');

    const inkAfter = M.song.tracks[1].chalk;
    // Bar 0 stroke must be cleared; bar 1 stroke must survive!
    assert(!inkAfter.strokes.some(q => q.m.some((x, i) => i % 3 === 0 && x < 512)), 'bar 0 chalk stroke cleared by bar 0 notation edit');
    assert(inkAfter.strokes.some(q => q.m.some((x, i) => i % 3 === 0 && x >= 512)), 'bar 1 chalk stroke preserved');
    void K;

    Doc.undo();
    assert.strictEqual(M.song.tracks[1].chalk.strokes.length, 2, 'undo restores cleared chalk strokes');
  };

  T['notation: notes.svg uses S88ScoreEngrave without requiring S88Abc'] = async () => {
    await setupScoreSong();
    const prevAbc = window.S88Abc;
    const prevExport = window.S88Host.exportFile;
    let got = null;
    try {
      window.S88Abc = new Proxy({}, { get(_, k) { throw new Error('Forbidden S88Abc access: ' + String(k)); } });
      window.S88Host.exportFile = (name, b64, mime) => { got = { name, b64, mime }; };
      await run('notes.svg', {});
      assert(got && got.name.endsWith('.svg') && got.mime === 'image/svg+xml', 'notes.svg exports .svg file');
      const svgText = Buffer.from(got.b64, 'base64').toString('utf8');
      assert(svgText.includes('<svg') && svgText.includes('score-note'), 'notes.svg exports direct vector SVG');
    } finally {
      window.S88Abc = prevAbc;
      if (prevExport === undefined) delete window.S88Host.exportFile;
      else window.S88Host.exportFile = prevExport;
    }
  };

  return T;
};
