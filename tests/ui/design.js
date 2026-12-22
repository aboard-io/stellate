// DESIGN's GENRE DESIGN (docs/STELLATE88.md section 49), against the real band: a factory genre opened as one of your
// own (the factory's untouched), its drum grid and its theme grids taking clicks, its chords and its meter, SAVE
// keeping it where the band and COMPOSE find it (never under a factory genre's name), HEAR IT making a song of it,
// DELETE asking first; the lints holding on the page at every stage.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, L } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, D = window.S88D, S = window.S88Schema;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what + ' ' + JSON.stringify([...K.lint.values()])); };
  const json = o => JSON.stringify(o);
  T['design: Notes reads selected intervals and inversions on both displays'] = async () => {
    const start=V.clone(M.song), track=U.track, roll=V.clone(U.roll);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      C.exec('track.select',{t:M.song.tracks.findIndex(t=>t.mode!==3)});
      H.page('notes'); C.exec('roll.select');
      const notes=C.ctx().pat.notes=[64,67,72].map(n=>({n,s:0,l:1,v:88,p:100}));
      C.exec('sel.set',{idxs:[0,1]});
      assert.strictEqual(A.readSelection(),'minor 3rd · 3 semitones');
      C.exec('sel.set',{idxs:[0,1,2]});
      notes[2].s=1;
      assert.strictEqual(A.readSelection(),'3 notes');
      notes[2].o=-25;
      const song=json(M.song), history=Doc.history.length;
      const label='C major · 1st inversion · E bass';
      assert.deepStrictEqual([...A.selectedKeys()],[64,67,72]);
      assert.strictEqual(A.readSelection(),label);
      lints('selection on the roll');
      assert(H.texts.some(t=>t.s===label));
      C.exec('view.lores',{on:1}); V.lo.go('notes');
      lints('touch selection');
      assert(H.texts.some(t=>t.s===label));
      assert.strictEqual(json(M.song),song);
      assert.strictEqual(Doc.history.length,history);
      C.exec('sel.none'); assert.strictEqual(A.selectedKeys().size,0);
    } finally {
      C.exec('view.lores',{on:0}); Doc.load(start); U.track=track; Object.assign(U.roll,roll);
    }
  };
  // a click on a grid's cell: the grid one region, cols by rows
  const cell = (id, c, r, cols, rows) => { H.frames(1); const h = H.hit(id); assert(h, 'the grid ' + id); H.click(h.x + (c + 0.5) * h.w / cols, h.y + (r + 0.5) * h.h / rows); };

  T['design: GENRE DESIGN opens a factory genre as yours, its grids take clicks, SAVE keeps it for the band and COMPOSE, HEAR IT makes a song of it, DELETE asks first'] = async () => {
    const start = V.clone(M.song), D = A.DESIGN_GENRE, band = L.band(), NAME = 'TEST GENRE 88';
    // (what the walk left: its saved genres away, and the band told of yours alone, not of a draft it heard)
    for (const p of (L.user.genres || []).slice()) await C.exec('design.genre.remove', { name: p.name }, { confirmed: true });
    U.design.g = null; U.design.gdirty = 0; U.design.gsel = ''; U.design.gq = ''; await A.designGenreSync();
    const factory = json(band.stellateGenre('HOUSE')), n0 = band.genres().length;
    assert(n0 >= 500 && band.genres().every(x => band.isFactoryGenre(x.name)), 'the band starts with the factory\'s genres alone: ' + n0);
    H.page('design'); C.exec('design.tool', { value: 0 }); H.frames(2);
    assert.strictEqual(U.page, 'design'); assert(H.hit('dg.new') && H.hit('dg.list.0'), 'GENRE DESIGN is ready: NEW and the genres');
    assert(!H.hit('dg.beat') && !H.hit('dg.tl'), 'no genre open yet, no sketch'); lints('GENRE DESIGN with nothing open');
    // the genres to open: the factory's, those the search finds
    const all = A.designGenreList(); assert(all.length >= 500 && all.every(r => !r.own), 'the factory\'s genres, none yours yet: ' + all.length);
    C.exec('design.genre.search', { value: 'house' });
    const found = A.designGenreList(); assert(found.length > 1 && found.length < all.length && found.every(r => r.name.includes('HOUSE')), 'the search narrows the list: ' + found.length);
    // one opened: a copy under a name of your own, the factory's as it was
    assert.strictEqual(C.exec('design.genre.remove', { name: 'HOUSE' }), false, 'a factory genre cannot be deleted');
    C.exec('design.genre.open', { name: 'HOUSE' }); H.frames(2);
    const g = () => U.design.g;
    assert(g() && g().name === 'HOUSE MINE' && g().parent === 'HOUSE' && !U.design.gdirty, 'HOUSE opened as HOUSE MINE: ' + json(g() && [g().name, g().parent]));
    const P = () => A.designGenreParts.partsOf(g()), secs = () => A.designGenreSeq.secsOf(g()), undos = () => (U.design.gundo || []).length;
    assert(H.hit('dg.tl') && H.hit('dg.tlc') && H.hit('dg.chords') && H.hit('dg.beat') && [0, 1, 2].every(c => H.hit('dg.tune' + c)) && H.hit('dg.hear') && H.hit('dg.save'),
      'SKETCH: the form, its chords, the progression, three themes, the drums, HEAR IT and SAVE');
    assert(['prog', 'tune0', 'tune1', 'tune2', 'beat'].every(k => H.hit('dg.pal.' + k + '.0') && H.hit('dg.pal.' + k + '.add')), 'the parts down the right, each kind with +');
    assert(!H.hit('dg.sq0.0') && !H.hit('dg.feel.wire'), 'VARY and FEEL a tab away');
    lints('GENRE DESIGN with HOUSE open');
    // the drum grid: a hit, an accent, nothing; each click one undo step
    const lane = 'T', li = D.LANES.indexOf(lane), beat = () => String(P().beats[0].lanes[lane] || '.'.repeat(16));
    assert.strictEqual(beat()[5], '.', 'HOUSE has no tom on step 6');
    let u0 = undos();
    cell('dg.beat', 5, li, 16, D.LANES.length); assert.strictEqual(beat()[5], 'x', 'a click: a hit'); assert.strictEqual(U.design.gdirty, 1, 'and the genre is changed');
    assert.strictEqual(undos(), u0 + 1, 'one undo step');
    cell('dg.beat', 5, li, 16, D.LANES.length); assert.strictEqual(beat()[5], 'X', 'again: an accent');
    cell('dg.beat', 5, li, 16, D.LANES.length); assert.strictEqual(beat()[5], '.', 'again: nothing');
    cell('dg.beat', 15, 0, 16, D.LANES.length); assert.notStrictEqual(String(P().beats[0].lanes.K)[15], '.', 'the last step of the first lane is under the mouse too');
    // a theme's grid: a row a degree, the same again a rest; a drag on to the right holds it on, one undo step
    const rows = D.ROWS.length, r5 = D.ROWS.indexOf('5'), leadT = () => P().tunes[2][0].text;
    cell('dg.tune2', 3, r5, 16, rows); assert.strictEqual(leadT()[3], '5', 'a click on the row of 5');
    cell('dg.tune2', 3, r5, 16, rows); assert.strictEqual(leadT()[3], '.', 'the same again: a rest');
    u0 = undos(); H.frames(1);
    { const h = H.hit('dg.tune2'), cy = h.y + (r5 + 0.5) * h.h / rows; H.drag(h.x + 3.5 * h.w / 16, cy, h.x + 5.5 * h.w / 16, cy); }
    assert.strictEqual(leadT().slice(3, 6), '5--', 'a drag holds it on'); assert.strictEqual(undos(), u0 + 1, 'the drag one undo step');
    C.exec('design.genre.undo'); assert.strictEqual(leadT()[3], '.', 'UNDO takes the whole drag back');
    C.exec('design.genre.type', { t: 0, value: '1-..5-..3-zz..1---' }); assert.strictEqual(g().themes[0], '1-..5-..3-..1---', 'a typed theme keeps only what a theme can hold');
    // the form: HOUSE plays its family's, outlined; a click on a section makes it its own, that section chosen
    assert.strictEqual(secs().length, 0, 'no form of its own yet');
    const tl = () => H.hit('dg.tl'), total = () => secs().reduce((a, q) => a + (q.bars || g().secbars || 8) * Math.max(1, q.reps || 1), 0);
    H.click(tl().x + 3, tl().y + tl().h / 2); H.frames(2);
    assert(secs().length > 1 && U.design.gsi === 0, 'the form its own, the first section chosen: ' + secs().length);
    H.click(tl().x + (secs()[0].bars || g().secbars || 8) * tl().w / total() + 4, tl().y + tl().h / 2); H.frames(2);
    assert.strictEqual(U.design.gsi, 1, 'a click on the second section chooses it');
    assert(H.hit('dg.srole') && H.hit('dg.sbars') && H.hit('dg.shear') && H.hit('dg.sdel'), 'its role, bars, HEAR, DELETE'); lints('GENRE SKETCH, a section chosen');
    // a second progression and a second lead theme for it, by clicks on the parts
    const si = U.design.gsi, sp = () => L.band().sectionParts(g(), secs()[si], P());
    assert(P().progs.length > 1, 'HOUSE has more than one progression');
    u0 = undos(); H.clickId('dg.pal.prog.1'); H.frames(2);
    assert.strictEqual(secs()[si].prog, 1, 'the section plays the second progression'); assert.strictEqual(undos(), u0 + 1, 'one undo step');
    assert(H.texts.some(t => t.s.includes('PROGRESSION') && t.s.includes(P().progs[1].name)), 'and the progression panel shows it');
    u0 = undos(); H.clickId('dg.pal.tune2.add'); H.frames(2);
    assert.deepStrictEqual([P().tunes[2].length, sp().tunes[2]], [2, 1], 'a second lead theme, a copy, the section plays it'); assert.strictEqual(undos(), u0 + 1, 'one undo step');
    cell('dg.tune2', 0, D.ROWS.indexOf('9'), 16, rows); assert.strictEqual(P().tunes[2][1].text[0], '9', 'its grid edits the second theme');
    assert.notStrictEqual(P().tunes[2][0].text[0], '9', 'the first as it was');
    H.clickId('dg.pal.tune2.0'); assert.strictEqual(sp().tunes[2], 0, 'a click on the first gives it back');
    C.exec('design.genre.undo'); assert.strictEqual(sp().tunes[2], 1, 'UNDO: the second again');
    lints('GENRE SKETCH, two progressions, two lead themes');
    // a section's right edge dragged: its bars, one undo step
    H.frames(2);
    { const b0 = secs()[si].bars || g().secbars || 8, bw = tl().w / total(), x1 = tl().x + (secs()[0].bars || g().secbars || 8) * Math.max(1, secs()[0].reps || 1) * bw + b0 * Math.max(1, secs()[si].reps || 1) * bw - 3, y = tl().y + tl().h / 2;
      u0 = undos(); H.drag(x1, y, x1 + 4 * bw * Math.max(1, secs()[si].reps || 1), y);
      assert.strictEqual(secs()[si].bars, b0 + 4, 'four bars longer: ' + secs()[si].bars); assert.strictEqual(undos(), u0 + 1, 'the drag one undo step');
      C.exec('design.genre.undo'); assert.strictEqual(secs()[si].bars || g().secbars || 8, b0, 'UNDO: as it was'); }
    lints('GENRE SKETCH after a drag');
    // 3/4: twelve steps a bar, the lanes and the themes cut to fit
    C.exec('design.genre.pick', { f: 'meter', value: 1 }); H.frames(2);
    assert.strictEqual(D.stepsOf(g()), 12); assert(P().tunes.every(l => l.every(t => t.text.length % 12 === 0)) && P().beats.every(b => Object.values(b.lanes).every(s => s.length === 12)), 'twelve steps everywhere');
    cell('dg.beat', 11, 0, 12, D.LANES.length); assert.notStrictEqual(String(P().beats[0].lanes.K)[11], '.', 'the grid has twelve columns');
    lints('GENRE DESIGN in 3/4');
    C.exec('design.genre.pick', { f: 'meter', value: 0 }); C.exec('design.genre.num', { f: 'bpm', value: 131 }); C.exec('design.genre.num', { f: 'swing', value: 500 });
    assert.deepStrictEqual([g().bpm, g().swing], [131, 90], 'the tempo, and the swing kept in its range');
    assert.strictEqual(json(band.stellateGenre('HOUSE')), factory, 'the factory\'s HOUSE is as it was');
    // SAVE: never under a factory genre's name; yours first in the list, the band's to compose from
    await C.exec('design.genre.save', { value: 'HOUSE' }); assert(!D.isOwn('HOUSE') && g().name === 'HOUSE MINE', 'not saved over the factory\'s name');
    await C.exec('design.genre.save', { value: NAME.toLowerCase() }); C.exec('design.genre.search', { value: '' }); H.frames(2);
    assert(D.isOwn(NAME) && g().name === NAME && !U.design.gdirty, 'saved as ' + NAME);
    assert.deepStrictEqual(A.designGenreList()[0], { name: NAME, own: true }, 'yours first in the list');
    assert(band.genres().some(x => x.name === NAME) && band.genres().length === n0 + 1 && !band.isFactoryGenre(NAME), 'the band has it, beside the factory\'s');
    lints('GENRE DESIGN with a genre saved');
    // opened again it is itself, not a copy
    C.exec('design.genre.blank'); assert.strictEqual(g().name, 'MY GENRE'); C.exec('design.genre.open', { name: NAME });
    assert(g().name === NAME && g().bpm === 131 && secs()[si].prog === 1 && P().tunes[2].length === 2, 'yours opens as itself, its form and parts with it');
    // HEAR IT: a song of it plays in place of yours, and STOP gives yours back
    const r = await C.exec('design.genre.hear'); for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); }
    assert.notStrictEqual(r, false, 'HEAR IT ran'); assert.notStrictEqual(json(M.song), json(start), 'a new song');
    assert.strictEqual(M.song.bpm, 131, 'at the genre\'s tempo: ' + M.song.bpm);
    C.exec('transport.stop'); H.frames(1);
    assert.strictEqual(json(M.song), json(start), 'STOP: the song as it was');
    // HEAR IT again while it plays stops it (the button lit is its own STOP)
    await C.exec('design.genre.hear'); for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); }
    assert(A.designGenreHearing() && C.get('design.genre.hear').on(C.ctx(), {}), 'heard, and HEAR IT lit');
    await C.exec('design.genre.hear'); H.frames(1);
    assert(!A.designGenreHearing() && json(M.song) === json(start), 'HEAR IT again: the song as it was');
    // HELP: from GENRE DESIGN the manual opens at its own chapter, and SHOW ME comes back to the tool
    H.page('design'); C.exec('design.tool', { value: 0 }); H.frames(1);
    C.exec('help.open', { cmd: '' }); await A.help.load(); H.frames(2); assert.strictEqual(U.help.ch, 'genre', 'HELP from GENRE DESIGN: its chapter');
    C.exec('help.open', { cmd: 'design.genre.drum' }); assert.deepStrictEqual([U.help.ch, U.help.cmd], ['genre', 'design.genre.drum'], 'F1 over the drum grid: the chapter, at DRUMS');
    U.design.tool = 2; C.exec('help.show', { ch: 'genre' }); H.frames(2); assert.deepStrictEqual([U.page, U.design.tool], ['design', 0], 'SHOW ME: DESIGN, at GENRE DESIGN');
    U.design.tool = 2; C.exec('help.open', { cmd: '' }); assert.strictEqual(U.help.ch, 'design', 'from MUSIC EFFECT DESIGN: DESIGN\'s chapter'); C.exec('design.tool', { value: 0 });
    // DELETE asks, then it is gone from the list and from the band
    H.page('design'); H.frames(2);
    assert.strictEqual(C.exec('design.genre.remove', { name: NAME }), 'asked', 'DELETE asks first'); K.dialog = null; assert(D.isOwn(NAME), 'and nothing goes until the answer');
    await C.exec('design.genre.remove', { name: NAME }, { confirmed: true }); H.frames(2);
    assert(!D.isOwn(NAME) && !band.genres().some(x => x.name === NAME) && band.genres().length === n0, 'gone from the list and from the band');
    assert.strictEqual(V.errors.length, 0);
    // FROM THE LIBRARY (spec 50): for each chair the patterns near the genre, its family's first; one taken fits its grid
    C.exec('design.genre.open', { name: 'DEEP HOUSE' }); H.frames(2); assert(H.hit('dg.lib'), 'the menu beside SAVE');
    const items = A.designGenreLibItems(), takes = items.filter(i => i.cmd === 'design.genre.take');
    for (let t = 0; t < 4; ++t) assert(takes.some(i => i.args.t === t), 'something for chair ' + t);
    const lib = A.patternLibrary(), fam = g().tradition || g().family, first = takes.find(i => i.args.t === 1), rec = lib.find(r => r.name === first.args.name);
    assert.strictEqual(rec.family, fam, 'the family first: ' + rec.name);
    C.exec('design.genre.take', first.args); assert.strictEqual(g().themes[0], rec.text, 'the bass theme taken');
    const lead = lib.find(r => r.name === 'WALTZ LEAD'); if (lead) { C.exec('design.genre.take', { t: 3, name: 'WALTZ LEAD' }); assert.strictEqual(g().themes[2].length % 16, 0, 'fitted to bars of 16 steps'); }
    C.exec('design.genre.take', { t: 0, name: 'HOUSE DRUMS' }); assert.strictEqual(g().drums.K, 'x...x...x...x...', 'the drums taken'); assert(U.design.gdirty, 'a change');
    assert.strictEqual(C.exec('design.genre.take', { t: 0, name: 'HOUSE BASS' }), false, 'a theme is not a drum pattern');
    lints('GENRE DESIGN after FROM THE LIBRARY');
    // a theme past one bar: two bars, the second a copy to change, its grid twice as long; the band plays it in turn
    if (g().themes[0].length > 16) C.exec('design.genre.length', { t: 0 }); const t1 = g().themes[0]; C.exec('design.genre.length', { t: 0 }); assert.strictEqual(g().themes[0], t1 + t1, 'two bars, the second a copy');
    C.exec('design.genre.note', { t: 0, step: 20, value: '5' }); assert.strictEqual(g().themes[0][20], '5', 'a note in the second bar');
    assert.strictEqual(C.exec('design.genre.note', { t: 0, step: 32, value: '5' }), false, 'not past two bars');
    H.frames(2); const hr = H.hit('dg.tune0'); assert(hr && hr.w % 32 === 0, 'its grid 32 columns: ' + (hr && hr.w));
    H.click(hr.x + hr.w * (24.5 / 32), hr.y + 4); assert.strictEqual(P().tunes[0][0].text[24], '9', 'a click in the second bar, at the top row');
    lints('GENRE DESIGN with a theme of two bars');
    const bth = band.parseTheme(g().themes[0], 16); assert.deepStrictEqual([bth.len, bth.bars], [16, 2], 'the band reads two bars');
    C.exec('design.genre.length', { t: 0 }); assert.strictEqual(g().themes[0], t1, 'one bar again, the first kept');
    U.design.g = null; U.design.gdirty = 0; U.design.gsel = ''; U.design.gq = '';
    Doc.load(start); H.frames(1);
  };
  // MUSIC EFFECT DESIGN opens the machine's own effects (section 49): every insert, from OPEN THE MACHINE'S. The ECHO
  // and the simple inserts (49.3), ported, open as their programs (no patch to edit), at their own prices, their knobs
  // where the insert starts; the rest as a native block, the insert's four settings on the four knobs and set where the
  // insert starts, at the insert's price. Each plays as a USER insert; a FILTER's mode reaches a native block's name;
  // the lints hold on the page throughout.
  T['design: with nothing open, DESIGN offers EMPTY and the machine\'s own as tiles; one opens on its rack, patch cables first'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      assert.strictEqual(A.designProg(M.song), null, 'nothing open');
      assert(H.hit('dz.start0') && H.hit('dz.start1'), 'EMPTY and the first of the machine\'s own, to open'); lints('DESIGN with nothing open');
      const shown = A.designOpenOpts().filter((_, k) => H.hit('dz.start' + (k + 1))); assert(shown.length >= 8, 'a screenful of them');
      const h = H.hit('dz.start1'); H.click(h.x + h.w / 2, h.y + h.h / 2); H.frames(2);
      const p = A.designProg(M.song); assert(p, 'a tile opens a design');
      if (p.graph) { assert.strictEqual(U.design.view, 1, 'on its rack'); assert(H.hit('dz.view1') && !H.hit('dz.start0'), 'RACK lit, the tiles gone'); }
      lints('the design opened from a tile');
      await C.exec('song.init', {}, { confirmed: true }); H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      const e = H.hit('dz.start0'); H.click(e.x + e.w / 2, e.y + e.h / 2); H.frames(2);
      assert(A.designProg(M.song)?.graph && U.design.view === 1 && H.hit('dz.view1') && H.hit('dz.add'), 'EMPTY: a patch, on the rack, ADD MODULE to begin');
      C.exec('design.view', { value: 0 }); H.frames(1); assert.strictEqual(U.design.view, 0, 'BOARD when asked');
    } finally { U.design.view = 1; Doc.load(start); H.frames(1); }
  };
  T['design: HEAR plays the design open on DESIGN with no track: a rack voice as a note, an effect over the buzz, silence said; AS I TURN plays it again after a knob'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'acid-line' }); const k = U.room.prog; C.exec('room.leave');
      // the room's rack, a design of the song now: open it on DESIGN with no track playing it
      await C.exec('room.open', { name: 'acid-line' }); C.exec('room.edit'); H.page('design'); C.exec('design.tool', { value: 5 }); U.design.prog = k; C.exec('design.view', { value: 1 }); H.frames(2);
      assert(H.hit('dz.hear') && H.hit('dz.hearOn') && H.texts.some(x => x.s === 'DRAG TO PATCH'), 'HEAR and AS I TURN on the rack, beside its hint'); lints('DESIGN with HEAR');
      C.exec('design.hear'); const v = A.designHeard(); assert(v && v.peak > 0.05 && v.length > 32000, 'a note of the acid box: ' + JSON.stringify(v));
      C.exec('design.hear', { note: 36 }); assert.strictEqual(U.design.hearNote, 36, 'at the note asked');
      // AS I TURN: a knob turned, the design heard again
      C.exec('design.hearOn'); assert(U.design.hear, 'on'); const before = A.designHeard();
      const g = M.song.micro[k].graph, knob = A.rackOf(g, 'VOICE').modules.flatMap(m => m.knobs)[0];
      C.exec('design.param', { id: knob.node, name: knob.param, value: (knob.min + knob.max) / 2 }); H.wait(400); await H.tick(1);
      assert.notStrictEqual(A.designHeard(), before, 'heard again after the knob'); C.exec('design.hearOn'); assert(!U.design.hear, 'off');
      // an effect over the buzz
      C.exec('design.open', { tool: 2, value: A.DESIGN_MACHINE.findIndex(m => m.name === 'FORMANT') }); H.frames(1);
      if (C.can('design.hear', {})) { C.exec('design.hear'); assert(A.designHeard().peak > 0.01, 'the buzz through the effect'); }
      // a rack with nothing patched to its output: silent, and said so
      await C.exec('room.open', { name: 'east-coast' }); const e = U.room.prog; C.exec('room.edit'); U.design.tool = 5; U.design.prog = e; H.page('design'); H.frames(1);
      C.exec('design.hear'); assert(A.designHeard().peak < 1e-4, 'the East Coast box starts unpatched: silence');
    } finally { if (U.room.id) C.exec('room.leave'); U.design.hear = 0; for (const id of ['acid-line', 'east-coast']) A.roomDropTakes(id); Doc.load(start); H.frames(1); }
  };
  T['design: MUSIC EFFECT DESIGN opens the machine\'s own effects: the ported in SPL, the rest as native blocks'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro, D = A.DESIGN_MACHINE, at = n => D.findIndex(m => m.name === n);
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      assert(H.hit('dz.open'), 'OPEN THE MACHINE\'S on the page'); lints('MUSIC EFFECT DESIGN with no designs');
      const OWN = ['CHAOS VOCODER', 'BAND SHUFFLE', 'ZDF FILTER', 'PLUCKED STRING', 'OTA FILTER', 'FUZZ 2X', 'FOLDER', 'ZDF LADDER', 'DIODE WDF', 'DIFFUSER', 'STIFF STRING', 'SMOOTHER', 'LINE ENHANCER', 'LOOK COMP', 'FLOAT DELAY', 'THREE COMBS', 'PITCH RING', 'MID SIDE', 'HALF SQUASH', 'MAGNETIC TAPE', 'THICK BASS', 'ONE CELL', 'EIGHT STRINGS'];
      const pitch=V.effectFace(MC.OWN['PLUCKED STRING']).controls[0];
      assert.strictEqual(V.faceValue(pitch,40,100),'E3');
      assert.strictEqual(V.faceValue(pitch,41,100),'F3-40c');
      assert.strictEqual(A.faceValue(pitch,41,100),'52.6MIDI');
      const motion=V.effectFace(MC.PORTED.WAH).controls[0];
      const cycle=V.effectFace(MC.PORTED.FILTER).controls[3];
      for (let n=0;n<=100;n++) {
        assert.strictEqual(V.faceValue(motion,n,100),n<25?'Manual':n<75?'Up':'Down');
        const period=16/2**Math.round(n/100*7);
        assert.strictEqual(V.faceValue(cycle,n,100),period<1?'1/'+(1/period)+' beat':period===1?'1 beat':period+' beats');
      }
      assert.strictEqual(D.length, MC.NATIVES.length + OWN.length, 'every insert of the machine is there to open, and the factory\'s own after them: ' + D.length);
      assert.deepStrictEqual(D.slice(MC.NATIVES.length).map(m => m.name), OWN, 'the factory\'s own (49.4) last');
      const PORTS = ['TRANCE GATE', 'CHOPPER', 'FILTER', 'DRIVE', 'CRUSHER', 'AUTOPAN', 'COMPRESSOR', 'NOISE GATE', 'WAH', 'TREMOLO', 'EXCITER', 'DE-ESSER', 'RING MOD', 'LO-FI', 'ECHO', 'PING-PONG', 'WIDER', 'DOUBLER', 'FLANGER', 'TRANSIENT', 'SPONSOR DUCK', 'ENSEMBLE', 'FORMANT', 'TAPE', 'VHS', 'VINYL'].concat(OWN);
      assert.deepStrictEqual(D.filter(m => m.ported).map(m => m.name).sort(), PORTS.slice().sort(), 'the ECHO and the simple inserts are ported to microcode, the others open as native blocks');
      assert.deepStrictEqual(A.designOpenOpts().map(o=>o.hint),D.map(m=>m.ported?'SPL':'NATIVE'));
      // (the screen's prices for the DSP-88's budget are the engine's: S88Micro.NATIVES is held to Model.cpp by s88micro)
      assert.deepStrictEqual(MC.NATIVES.filter(([n, c]) => M.INS_COST[n] !== c), [], 'M.INS_COST prices every insert as the engine does');
      // the menu: every one of them, by a click
      H.click(...H.center(H.hit('dz.open'))); H.frames(1);
      assert(K.menu && K.menu.id === 'dz.open' && K.menu.opts.length === D.length && M.song.micro.length === 0, 'the menu lists them all, and nothing opened yet: ' + json([K.menu && K.menu.id, K.menu && K.menu.opts.length, M.song.micro.length]));
      const menu = K.menu; menu.set(menu.opts.findIndex(x => x.label === 'PHASER')); K.menu = null; H.frames(1);
      assert(M.song.micro.length === 1 && M.song.micro[0].name === 'PHASER', 'PHASER picked from it: opened');
      // each opened: it compiles at the insert's price, its knobs the insert's settings
      const KEEP = ['PHASER', 'ECHO', 'TREMOLO', 'CHAOS VOCODER']; // (wanted below; the rest make room under the 64)
      for (const m of D) {
        if (M.song.micro.length >= 60) { M.song.micro = M.song.micro.filter(p => KEEP.includes(p.name)); U.design.prog = 0; }
        const had = M.song.micro.findIndex(p => p.name === m.name);
        if (had >= 0) C.exec('design.prog', { value: had }); else C.exec('design.open', { value: at(m.name) });
        const p = M.song.micro[U.design.prog];
        assert.strictEqual(p.name, m.name, m.name + ' opened as a design of its name');
        assert(!p.error && (p.code || []).length > 0, m.name + ' compiles: ' + (p.error || ''));
        if (m.ported) {
          const src = (['C','D'].includes(M.song.machine?.dsp) && MC.REV_C[m.name]) || MC.PORTED[m.name] || MC.OWN[m.name], own = MC.verify(src);
          H.frames(2);
          assert(p.spl && A.designText(p).trimEnd()===src.spl && p.about===src.about && H.hit('dz.text') && H.hit('dz.apply'),
            m.name+' opens its editable SPL with its description and Apply');
          lints('factory '+m.name);
          assert(!p.graph && p.ported === m.name && own.ok && p.cost === own.cost && json(p.code) === json(src.code), m.name + ': its own program, at its price (' + p.cost + ')');
          continue;
        }
        const t = M.INSERT_TYPES.find(x => x.name === m.name), own = M.insertCost(M.song, M.insert({ type: m.name })); // (a CONVOLVER: its first impulse's length)
        assert(p.natives && p.natives[0] === m.name && p.cost >= own && p.cost <= own + 24, m.name + ': a native block at the insert\'s price (' + p.cost + ' for ' + own + ')');
        assert.deepStrictEqual(p.knobs, [0, 1, 2, 3].map(k => t.params[k] ? t.params[k].label.slice(0, 10) : 'P' + (k + 1)), m.name + '\'s knobs are its settings');
      }
      // the ECHO: editable SPL with no graph patch
      C.exec('design.prog', { value: M.song.micro.findIndex(p => p.name === 'ECHO') }); H.frames(1);
      assert(!C.when('design.add', { type: 'GAIN' }) && /no patch/i.test(C.whyNot('design.add', { type: 'GAIN' })), 'no node can be added to the ECHO: ' + C.whyNot('design.add', { type: 'GAIN' }));
      lints('the ECHO open: its listing');
      // the PHASER on a track, its knobs where the insert starts
      const k = M.song.micro.findIndex(p => p.name === 'PHASER'); C.exec('design.prog', { value: k }); H.frames(1); lints('the PHASER open: its patch');
      const tr = U.track, n0 = A.inserts(M.song.tracks[tr]).length; C.exec('design.use');
      const x = A.inserts(M.song.tracks[tr])[n0], t = M.INSERT_TYPES.find(q => q.name === 'PHASER');
      assert(x && x.type === 'USER' && x.prog === k, 'USE: a USER insert playing it');
      assert.deepStrictEqual(x.p, t.params.slice(0, 4).map(q => Math.round((q.def - q.min) / (q.max - q.min) * 100)), 'its knobs where the PHASER starts');
      // the TREMOLO, ported: on a track as a USER insert, its knobs where the insert starts (MODE TREMOLO, RATE 45, DEPTH 50, FREE)
      const tk = M.song.micro.findIndex(p => p.name === 'TREMOLO'); C.exec('design.prog', { value: tk }); H.frames(1); lints('the TREMOLO open: its listing');
      assert(!C.when('design.add', { type: 'GAIN' }), 'TREMOLO has SPL source and no patch');
      U.track = M.song.tracks.findIndex(q => A.inserts(q).length < 3); // (another track: the PHASER's may be full)
      assert(U.track >= 0 && C.when('design.use'), 'USE: ' + C.whyNot('design.use'));
      const n1 = A.inserts(M.song.tracks[U.track]).length; C.exec('design.use');
      const y = A.inserts(M.song.tracks[U.track])[n1];
      U.track = tr;
      assert(y && y.type === 'USER' && y.prog === tk && json(y.p) === json([0, 45, 50, 0]), 'USE: the TREMOLO a USER insert, its knobs where the insert starts: ' + json(y && y.p));
      // (49.4) the CHAOS VOCODER on a track: its KEY, picked as a VOCODER's, the program's second input
      const ck = M.song.micro.findIndex(p => p.name === 'CHAOS VOCODER'); C.exec('design.prog', { value: ck }); H.frames(1); lints('the CHAOS VOCODER open: its listing');
      U.track = M.song.tracks.findIndex(q => A.inserts(q).length < 3);
      const n2 = A.inserts(M.song.tracks[U.track]).length; C.exec('design.use');
      const kw = { t: U.track, slot: n2, value: 1 }, z = A.inserts(M.song.tracks[U.track])[n2];
      assert(z && z.type === 'USER' && z.prog === ck && C.when('insert.key', kw) && /^Second input/.test(C.tipOf('insert.key', kw)), 'USE: the CHAOS VOCODER, a USER insert with a KEY: ' + C.tipOf('insert.key', kw));
      C.exec('insert.key', kw);
      const zk = A.inserts(M.song.tracks[U.track])[n2], kt = A.keyChoices(M.song, kw)[1].key;
      assert(zk.key === kt && kt !== U.track && /^Second input: /.test(C.tipOf('insert.key', kw)), 'its KEY another track: ' + C.tipOf('insert.key', kw));
      assert(MC.readsSide(M.song.micro[ck]));
      assert(MC.readsSide({code:[[MC.OPS.findIndex(op=>op[0]==='BSIDE'),0,0,0,1]]}));
      assert(A.activeKey(M.song,zk));
      for (const value of [tk,-1,ck]) {
        C.exec('insert.prog',{...kw,value});
        const slot=A.inserts(M.song.tracks[kw.t])[n2];
        assert.strictEqual(slot.key,kt);
        assert.strictEqual(A.activeKey(M.song,slot),value===ck);
        assert.strictEqual(A.keyCaption(M.song,slot),value===ck?'INPUT B':'B UNUSED');
        assert.strictEqual(C.tipOf('mix.slot',kw).includes('INPUT B'),value===ck);
        assert.strictEqual(C.tipOf('insert.key',kw).includes('ignores'),value!==ck);
      }
      U.track = tr;
      // a FILTER, HIGH as a native block (the ported FILTER is its low-pass): the mode in the block's name
      C.exec('design.new', {}); C.exec('design.add', { type: 'NATIVE', id: 'fx' });
      C.exec('design.wire', { from: 'fx', out: 0, to: 'out', in: 0 }); C.exec('design.param', { id: 'fx', name: 'fx', value: at('FILTER') });
      C.exec('design.param', { id: 'fx', name: 'mode', value: 2 });
      assert.deepStrictEqual(M.song.micro[U.design.prog].natives, ['FILTER:2'], 'FILTER\'s mode HIGH: FILTER:2'); H.frames(1); lints('a FILTER, HIGH');
    } finally { K.menu = null; Doc.load(start); H.frames(1); }
  };
  // YOUR BLOCKS (51): a MUSIC EFFECT design kept as a block; added to another design as one node, its insert knobs on
  // the block's four, it compiles to the same sound as the design itself; DELETE asks first; the lints hold.
  T['design: a design kept as a block plays as the design itself inside another; deleting it asks first'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro, NAME = 'MY TREM';
    try {
      for (const b of (L.user.blocks || []).slice()) await C.exec('design.block.remove', { name: b.name }, { confirmed: true });
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 2 }); C.exec('design.view', { value: 0 }); H.frames(2); // (the board's ADD A NODE)
      assert(!C.when('design.block.add', { name: NAME }), 'no block yet');
      C.exec('design.new', { factory: A.DESIGN_FACTORY.findIndex(f => f.name === 'TREMOLO') }); H.frames(1);
      const trem = M.song.micro[U.design.prog]; assert(!trem.error, 'the TREMOLO compiles');
      await C.exec('design.block.save', { value: NAME }); H.frames(1);
      assert.deepStrictEqual(A.designBlocks().map(b => b.name), [NAME], 'kept as a block');
      C.exec('design.new', {}); H.frames(1);
      const k = U.design.prog; await C.exec('design.block.add', { name: NAME }); H.frames(1);
      const id = U.design.sel, g = M.song.micro[k].graph;
      assert(g.nodes.find(n => n.id === id && n.type === 'BLOCK' && n.block.name === NAME), 'the block added as one node: ' + id);
      for (const [f, o, t, i] of [['in', 0, id, 0], ['in', 1, id, 1], [id, 0, 'out', 0], [id, 1, 'out', 1]]) C.exec('design.wire', { from: f, out: o, to: t, in: i });
      H.frames(1); const p = M.song.micro[k]; assert(!p.error, 'the design with the block compiles: ' + p.error);
      lints('a design with a block in it'); assert(H.hit('dz.blockDel'), 'the block picked: DELETE THE BLOCK on the page');
      // the same sound: the block's knobs where the TREMOLO's insert knobs start
      const knobs = (trem.graph.defaults || [50, 50, 50, 50]).map(v => v == null ? 50 : v);
      const x = new Float32Array(2048).map((_, i) => Math.sin(i * 0.05));
      const play = gr => { const c = MC.compile(gr, 't'); assert(c.ok, c.error); return MC.machine(c.prog, 32000).run(x, x, knobs, 120, 0, 0); };
      const a = play(trem.graph), b = play(M.song.micro[k].graph);
      const d = Math.max(...a.L.map((v, i) => Math.abs(v - b.L[i])), ...a.R.map((v, i) => Math.abs(v - b.R[i])));
      assert(d < 1e-4 && Math.max(...a.L.map(Math.abs)) > 0.1, 'the block sounds as the TREMOLO: ' + d);
      // the menu lists it first
      H.click(...H.center(H.hit('dz.add'))); H.frames(1);
      assert(K.menu && K.menu.opts[0].label === NAME, 'ADD A NODE lists the block first: ' + json(K.menu && K.menu.opts.slice(0, 3))); K.menu = null; H.frames(1);
      // DELETE asks; the design keeps its copy
      assert.strictEqual(C.exec('design.block.remove', { name: NAME }), 'asked', 'DELETE asks first'); K.dialog = null;
      assert(A.designBlocks().length === 1, 'and nothing goes until the answer');
      await C.exec('design.block.remove', { name: NAME }, { confirmed: true }); H.frames(1);
      assert(A.designBlocks().length === 0 && !M.song.micro[k].error, 'deleted; the design keeps its copy');
    } finally { K.menu = null; K.dialog = null; Doc.load(start); H.frames(1); }
  };
  // FORMULA (roadmap 5): an EXPR node, its formula written with WRITE THE FORMULA, compiles to the nodes it spells and
  // sounds as them; a formula that does not read leaves the design not compiling, saying why
  // the library's factory designs (section 71): the ISOLATOR's three bands add back flat, each turned off alone; the FDN 4
  // rings longer as its DECAY goes up; both opened on the page, the lints holding
  T['design: the factory ISOLATOR adds back flat and kills a band; the FDN 4 rings by its DECAY'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro, SR = 32000;
    try {
      const x = new Float32Array(SR); x[0] = 1;
      const prog = name => { const f = A.DESIGN_FACTORY.find(e => e.name === name); assert(f, name + ' in the factory');
        const g = { knobs: f.knobs, nodes: f.nodes.map(([id, type, nx, ny, p]) => ({ id, type, x: nx, y: ny, p: Object.assign({}, p || {}) })), wires: f.wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) };
        const c = MC.compile(g, 't'); assert(c.ok, name + ': ' + c.error); return c.prog; };
      const iso = prog('ISOLATOR'), run = (p, k) => MC.machine(p, SR).run(x, x, k, 120, 0, 0);
      const db = (h, fr) => { let re = 0, im = 0; for (let i = 0; i < 8192; ++i) { re += h[i] * Math.cos(2 * Math.PI * fr * i / SR); im -= h[i] * Math.sin(2 * Math.PI * fr * i / SR); } return 20 * Math.log10(Math.hypot(re, im)); };
      const flat = run(iso, [50, 50, 50, 50]).L;
      assert([50, 300, 1000, 2300, 8000].every(f => Math.abs(db(flat, f)) < 0.05), 'flat with every band at unity');
      assert(db(run(iso, [0, 50, 50, 50]).L, 50) < -40 && db(run(iso, [50, 0, 50, 50]).L, 800) < -20 && db(run(iso, [50, 50, 0, 50]).L, 8000) < -40, 'each band killed alone');
      const fdn = prog('FDN 4'), e = (k, a, b) => { const r = run(fdn, k); let s = 0; for (let i = a; i < b; ++i) s += r.L[i] * r.L[i] + r.R[i] * r.R[i]; return s; };
      assert(e([90, 50, 50, 50], 16000, 19200) > 1e3 * e([20, 50, 50, 50], 16000, 19200) && e([90, 50, 50, 50], 16000, 19200) > 1e-4, 'DECAY up: a longer tail');
      const first = k => { const r = run(fdn, k).L; return r.findIndex(v => Math.abs(v) > 1e-6); };
      assert(Math.abs(first([50, 50, 0, 50]) - Math.round(0.0446 * 0.5 * SR)) <= 1 && Math.abs(first([50, 50, 100, 50]) - Math.round(0.0446 * 2 * SR)) <= 1, 'SIZE scales the lines: the first echo at x0.5 and x2');
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      for (const name of ['ISOLATOR', 'FDN 4', 'BANK VOCODER']) {
        C.exec('design.new', { factory: A.DESIGN_FACTORY.findIndex(f => f.name === name) }); H.frames(1);
        assert(!M.song.micro[U.design.prog].error, name + ' compiles on the page'); lints('DESIGN with ' + name);
      }
    } finally { Doc.load(start); H.frames(1); }
  };
  T['design: a FORMULA node compiles its formula to the nodes it spells, and sounds as them patched'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro;
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      C.exec('design.new', {}); H.frames(1);
      const k = U.design.prog; C.exec('design.add', { type: 'EXPR' }); H.frames(1);
      const id = U.design.sel; assert(M.song.micro[k].graph.nodes.find(n => n.id === id && n.type === 'EXPR' && n.f === 'A'), 'a FORMULA node, A to start');
      for (const [f, o, t, i] of [['in', 0, id, 0], [id, 0, 'out', 0], [id, 0, 'out', 1]]) C.exec('design.wire', { from: f, out: o, to: t, in: i });
      H.frames(1); assert(H.hit('dz.formula'), 'the formula on the page, in its module');
      // written in the module: a click opens the field on the formula, typing and Return keep it
      H.clickId('dz.formula'); H.key('a', { metaKey: true }); H.type('a * 0.25'); H.key('Enter'); H.frames(2);
      assert.equal(M.song.micro[k].graph.nodes.find(n => n.id === id).f.toUpperCase(), 'A * 0.25', 'typed in the module and kept');
      assert(!M.song.micro[k].error, 'the typed formula compiles: ' + M.song.micro[k].error);
      await C.exec('design.formula', { id, value: 'lowpass(a * 0.5, 300 + k1 * 2000)' }); H.frames(1);
      const p = M.song.micro[k]; assert(!p.error, 'it compiles: ' + p.error);
      lints('a design with a formula');
      const hand = { nodes: [{ id: 'i', type: 'IN', p: {} }, { id: 'o', type: 'OUT', p: {} }, { id: 'g', type: 'GAIN', p: { amt: 0.5 } }, { id: 'k', type: 'KNOB', p: { knob: 0, lo: 300, hi: 2300 } }, { id: 'l', type: 'LOWPASS', p: {} }],
        wires: [{ from: 'i', out: 0, to: 'g', in: 0 }, { from: 'g', out: 0, to: 'l', in: 0 }, { from: 'k', out: 0, to: 'l', in: 1 }, { from: 'l', out: 0, to: 'o', in: 0 }, { from: 'l', out: 0, to: 'o', in: 1 }] };
      const x = new Float32Array(2048).map((_, i) => Math.sin(i * 0.3) + Math.sin(i * 0.01));
      const play = gr => { const c = MC.compile(gr, 't'); assert(c.ok, c.error); return MC.machine(c.prog, 32000).run(x, x, [40, 50, 50, 50], 120, 0, 0).L; };
      const a = play(M.song.micro[k].graph), b = play(hand), d = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      assert(d < 1e-4 && Math.max(...a.map(Math.abs)) > 0.05, 'the formula sounds as the nodes patched by hand: ' + d);
      await C.exec('design.formula', { id, value: 'a * wobble' }); H.frames(1);
      assert(/NO NAME WOBBLE/.test(M.song.micro[k].error || ''), 'a name it does not know: the design does not compile, and says why: ' + M.song.micro[k].error);
    } finally { Doc.load(start); H.frames(1); }
  };
  T['design: text fields treat edits as data and reject invalid defaults and presets'] = async () => {
    const saved={...U.spl}, song=M.song;
    const run=async src=>{ U.spl.src=src; return A.splRun(src); };
    try {
      H.page('notes');
      const src='use "panels"\nlet title="Labels"\nlet tag=field("tag","Label",16,"First")\nlet panel=[tag,caption(tag.value),presetbutton("tag","Reset","First")]';
      assert((await run(src)).ok); lints('a panel text field');
      H.clickId('sp.panel.0'); H.key('a',{metaKey:true}); H.type('say "hello"'); H.key('Enter');
      assert(await H.until(()=>A.scriptPanel()?.widgets[1].label==='say "hello"'));
      await C.exec('spl.action',{action:'preset',row:2});
      assert.strictEqual(A.scriptPanel().widgets[1].label,'First');
      for (const bad of [src.replace('16,','25,'),src.replace('16,','2,'),src.replace('"Reset","First"','"Reset",0')]) {
        const r=await run(bad); assert(!r.ok && /field limit|Reset.*Label.*16 characters/.test(r.error),r.error);
      }
      assert.strictEqual(M.song,song);
    } finally { K.cancelEdit(); A.closePanel(); Object.assign(U.spl,saved); }
  };
  T['design: interval study changes spelling without changing keys or notes'] = async () => {
    const saved={...U.spl}, song=json(M.song), history=Doc.history.length;
    try {
      H.page('notes'); C.exec('spl.text',{value:''});
      await C.exec('spl.tool',{name:'interval'}); H.frames(2);
      const view=A.scriptPanel();
      assert(view?.study,U.spl.err);
      assert.strictEqual(view.widgets[2].label,'augmented fourth');
      assert.strictEqual(view.widgets[2].value.join(),'60,66');
      assert(!H.hit('pat.scope0')); lints('interval study');
      await C.exec('spl.action',{action:'preset',row:3}); H.frames(2);
      const changed=A.scriptPanel();
      assert.strictEqual(changed.widgets[2].label,'diminished fifth');
      assert.strictEqual(changed.widgets[2].value.join(),'60,66');
      assert.strictEqual(changed.widgets[4].label,'C D E F G (5)');
      await C.exec('spl.control',{key:'first',value:17});
      assert.strictEqual(A.scriptPanel().widgets[4].label,'C B A G (4)');
      assert.strictEqual(json(M.song),song); assert.strictEqual(Doc.history.length,history);
      for(const [low,value] of [[61,[61]],[60,[59]],[60,[73]],[60,[60.5]],[60,'C4']])
        assert.throws(()=>A.checkControls([{kind:'keylights',label:'Keys',low,value}],false),/Start on C/);
    } finally { A.closePanel(); Object.assign(U.spl,saved); }
  };
  T['design: SPL control errors identify the constructor, even inside a helper'] = async () => {
    const saved={...U.spl}, song=json(M.song), history=Doc.history.length;
    try {
      H.page('notes');
      const top='use "panels"\nlet title="Test"\n';
      for (const [body,line,detail] of [
        ['let panel=[\nslider("a","First",0,5,1),\nslider("a","Second",0,5,2)]',5,/Second.*distinct key.*"a"/],
        ['def switches(bits)\n  return steps("gate","Gate",bits)\nend\nlet panel=[switches([1,2])]',4,/Gate.*zeroes or ones/],
        ['let panel=[\nbutton("aply","Keep")]',4,/Keep.*Try "apply"/],
        ['let panel=[\nbutton("sequence","Listen")]',4,/Listen.*loopbutton/],
        ['let panel=[\npresetbutton("trun","Reset",0),\nslider("turn","Rotation",-8,8,1)]',4,/Reset.*Try "turn"/],
        ['let panel=[slider("turn","Rotation",-8,8,1),\npresetbutton("turn","Reset",20)]',4,/Reset.*Rotation.*-8 to 8/],
        ['let panel=[steps("gate","Switches",[0,1,1]),\npresetbutton("gate","Clear",[0,0])]',4,/Clear.*Switches.*3 switches/],
        ['let panel=[choice("mode","Shape",["A","B"],0),\npresetbutton("mode","Next",2)]',4,/Next.*Shape.*index.*0 to 1/],
        ['let panel=[\nslider("n","Size",5,2,3)]',4,/Size.*minimum below/],
        ['let panel=[caption("Check")]\nlet changes=[\nnewnote(0,0,1,130)]',5,/velocity.*130.*1 to 127/],
        ['let panel=[caption("Check")]\nlet changes=[\n{add:1,s:0,n:0,velocity:90}]',5,/Use v for velocity/],
        ['def edit(x)\n  return {add:1,s:0,n:0,v:x}\nend\nlet panel=[caption("Check")]\nlet changes=[edit(1),edit(1.5)]',4,/Edit 2.*velocity.*whole number/],
        ['let panel=[loopbutton("Try",1,[{rep:1,changes:[\nnewnote(0,0,0,90)]}])]',4,/duration.*0.01 to 256/]
      ]) {
        U.spl.src=top+body;
        const bad=await A.splRun(U.spl.src);
        assert(!bad.ok); assert.match(bad.error,detail);
        assert.strictEqual(bad.line,line); assert.strictEqual(U.spl.line,line);
        assert(!A.scriptPanel()); assert.strictEqual(json(M.song),song); assert.strictEqual(Doc.history.length,history);
      }
    } finally { A.closePanel(); Object.assign(U.spl,saved); }
  };
  T['design: SPL choices provide names, validate labels and follow a preset without editing the pattern'] = async () => {
    const saved={...U.spl}, song=M.song;
    try {
      H.page('notes');
      const src='use "panels"\nlet title = "Compare"\nlet mode = choice("mode","Display",["First","Second"],0)\nlet panel = [mode,caption(mode.selected),presetbutton("mode","Other",1)]';
      U.spl.src=src;
      const r=await A.splRun(src); assert(r.ok,r.error); lints('a named choice');
      assert.strictEqual(A.scriptPanel().widgets[1].label,'First');
      await C.exec('spl.action',{action:'preset',row:2});
      assert.strictEqual(A.scriptPanel().widgets[1].label,'Second');
      await C.exec('spl.control',{key:'mode',value:0});
      assert.strictEqual(A.scriptPanel().widgets[1].label,'First');
      for (const names of ['["A","a"]','["A"," "]','["only"]','["A",3]']) {
        U.spl.src=src.replace('["First","Second"]',names); const bad=await A.splRun(U.spl.src);
        assert(!bad.ok && /distinct names/.test(bad.error),bad.error); assert(!A.scriptPanel());
      }
      assert.strictEqual(M.song,song);
    } finally { A.closePanel(); Object.assign(U.spl,saved); }
  };
  T['design: SPL panels preview an authored subset and apply one undoable edit'] = async () => {
    const start = V.clone(M.song), original = { ...U.spl }, oldTrack = U.track, hear = A.hearPattern;
    try {
      H.page('design');
      U.track = M.song.tracks.findIndex(t => t.mode !== 3);
      const track = M.song.tracks[U.track], p = track.cur || 0;
      track.patterns[p].notes = [{s:3,n:67,v:88},{s:0,n:60,l:2},{s:1,n:61},{s:2,n:64}];
      Doc.load(V.clone(M.song));
      const before = json(track.patterns[p].notes), count = Doc.history.length;
      await A.splOpen('orbit'); await C.exec('spl.run', {}); lints('orbit');
      assert(A.scriptPanel(), U.spl.err);
      assert.deepStrictEqual(A.scriptPanel().preview.map(n => n.n), [64,67,61,60]);
      assert(H.hit('sp.panel.1.0') && H.hit('sp.panel.3'), 'steps and slider');
      await C.exec('spl.action', { action: 'preset', row: 2 });
      assert.deepStrictEqual(A.scriptPanel().widgets[1].value, [0,1,0,0,1,0,1,0]);
      await C.exec('spl.control', { key: 'gate', value: 3 });
      await C.exec('spl.control', { key: 'turn', value: -1 });
      let heard;
      A.hearPattern = (t, pat) => { heard = pat.notes.map(n => n.n); };
      await C.exec('spl.action', { action: 'after' });
      assert.deepStrictEqual(heard, [61,60,67,64]);
      assert.strictEqual(json(M.song.tracks[U.track].patterns[p].notes), before);
      assert.strictEqual(Doc.history.length, count, 'preview ' + Doc.history.map(h=>h.label));
      await C.exec('spl.action', { action: 'apply' });
      const notes = () => M.song.tracks[U.track].patterns[p].notes;
      assert.strictEqual(Doc.history.length, count + 1, 'apply ' + Doc.history.map(h=>h.label));
      assert.deepStrictEqual(notes().map(n => n.n), heard);
      assert.strictEqual(notes()[0].v, 88);
      Doc.undo(); assert.strictEqual(json(notes()), before);
      H.page('notes'); C.exec('sel.set', { idxs: [0,1] });
      await C.exec('spl.panel', {}); lints('Orbit on Notes');
      assert(H.hit('pat.spl') && H.hit('sp.panel.1.0'));
      assert.deepStrictEqual(A.scriptPanel().preview.map(n => n.n), [60,67,61,64]);
      C.exec('sel.none', {});
      assert(!A.scriptPanel(), 'changing selection invalidates the panel');
      H.page('design');
      await A.splOpen('fold'); await C.exec('spl.run', {}); lints('fold');
      await C.exec('spl.control', { key: 'axis', value: 96 });
      assert(!C.when('spl.action', {action:'apply'}), 'SPL hid Apply');
      const src = U.spl.src;
      for (const line of ['song.bpm value=42', 'changes = [{i: 0, n: 128}]', 'changes = [{i: 0, s: here.length}]', 'changes = [{i: 0, w: 1}]']) {
        C.exec('spl.text', { value: src + '\n' + line });
        const bpm = M.song.bpm;
        assert(!(await A.splRun(U.spl.src)).ok && !A.scriptPanel() && M.song.bpm === bpm, line);
      }
      await A.splOpen('orbit'); await C.exec('spl.run', {});
      C.exec('note.add', { notes: [{s:4,n:72}] });
      assert(!A.scriptPanel() && !C.when('spl.action', {action:'apply'}), 'discard stale changes');
    } finally { A.hearPattern = hear; A.closePanel(); Object.assign(U.spl, original); U.track = oldTrack; Doc.load(start); H.frames(1); }
  };

  T['design: SPL revisions preserve notes newly enclosed by a wider cycle and respect neighboring SUBs'] = async () => {
    const E = window.S88Edits;
    const a = M.note({s:2,n:60}), extra = M.note({s:4,n:63,v:78}), outside = M.note({s:9,n:74});
    const pat = {len:16, notes:[a,extra,outside], subs:[{s:2,len:2,lo:60,hi:61,sel:0,vars:[
      {rep:1,notes:[]},{rep:3,notes:[{s:1,n:1,v:66,w:'la'}]},{rep:1,notes:[]}
    ]}]};
    const passes = [{rep:1,notes:pat.notes},{rep:1,notes:[{...a,s:5,n:64},extra,outside]}];
    const before = json(pat), proposed = E.makeCycle(pat,passes,0);
    assert.deepStrictEqual(E.subRect(proposed),{s:2,len:4,lo:60,hi:64});
    const saved = E.expandCycle(pat,0,proposed);
    const play = v => E.variantNotes({...pat,subs:[saved]},0,v).map(n=>[n.s,n.n,n.v,n.w]);
    assert.deepStrictEqual(play(1),[[3,61,66,'la'],[4,63,78,undefined]]);
    assert.deepStrictEqual(play(2),[[4,63,78,undefined]]);
    assert.strictEqual(json(pat),before);
    const neighbor = {s:5,len:1,lo:63,hi:64,vars:[{rep:1,notes:[]}]};
    assert.match(E.makeCycle({...pat,subs:pat.subs.concat(neighbor)},passes,0),/overlap/);
  };

  T['design: SPL drum tools follow each pad clock in the preview and engine'] = async () => {
    const saved=V.clone(M.song), track=U.track, roll=V.clone(U.roll), script={...U.spl}, hear=A.hearPattern;
    try {
      await H.ready;
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(0); H.page('notes'); C.exec('spl.text',{value:''});
      const pat=()=>V.pattern();
      pat().padSteps=[5,20];
      pat().notes=[{s:7,n:0},{s:4,n:0},{s:17,n:1}].map(n=>M.note({...n,l:1}));
      Doc.load(V.clone(M.song)); C.exec('sel.set',{idxs:[]});
      const before=json(pat());
      await C.exec('spl.tool',{name:'drift'});
      const view=A.scriptPanel();
      assert(view,U.spl.err);
      assert.deepEqual(view.preview.map(n=>n.s),[7,0,18]);
      assert.equal(A.panelRoll(view).to,20);
      assert.deepEqual(A.panelRoll(view).notes.map(n=>n.s),[4,17]);
      assert.equal(view.cycle.len,20);
      let heard;
      A.hearPattern=(_,p)=>{heard=p;};
      await C.exec('spl.action',{action:'sequence'});
      const steps=notes=>notes.map(n=>n.s).sort((a,b)=>a-b);
      assert.equal(heard.len,64);
      assert.deepEqual(steps(heard.notes.filter(n=>n.n===1)),[18,39,60]);
      assert.equal(json(pat()),before);
      await C.exec('spl.action',{action:'loop'});
      assert.deepEqual(S.validate(M.song),[]);
      assert.deepEqual(steps(H.eng('render',[0,0,4])),steps(heard.notes));
      Doc.undo(); assert.equal(json(pat()),before);
      await C.exec('spl.tool',{name:'ripple'});
      assert(A.scriptPanel(),U.spl.err);
      await C.exec('spl.action',{action:'after'});
      assert.equal(heard.len,20);
      assert.deepEqual(steps(heard.notes.filter(n=>n.n===0)),[4,9,14,19]);
      assert.deepEqual(steps(heard.notes.filter(n=>n.n===1)),[17,18]);
      await C.exec('spl.action',{action:'apply'});
      assert.equal(pat().notes[0].s,7,'hidden hit unchanged');
      Doc.undo(); assert.equal(json(pat()),before);
    } finally {
      A.closePanel(); A.hearPattern=hear; Doc.load(saved); V.selectTrack(track);
      Object.assign(U.roll,roll); Object.assign(U.spl,script);
    }
  };
  T['design: SPL recall distinguishes unisons from hits 64 steps later'] = async () => {
    const saved=V.clone(M.song), track=U.track, roll=V.clone(U.roll), script={...U.spl};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(0); H.page('notes'); C.exec('spl.text',{value:''});
      const p=V.pattern();
      p.padSteps=[128];
      p.notes=[0,0,64].map(s=>M.note({s,n:0,l:1}));
      Doc.load(V.clone(M.song)); C.exec('sel.set',{idxs:[1,2]});
      await C.exec('spl.tool',{name:'drift'});
      assert(A.scriptPanel()?.cycle,U.spl.err);
      await C.exec('spl.action',{action:'loop'});
      assert.deepEqual(S.validate(M.song),[]);
      Doc.load(S.migrate(JSON.parse(json(M.song)))); C.exec('sel.set',{idxs:[]});
      await C.exec('spl.recall',{k:0},{confirmed:true});
      assert.deepEqual(A.notesSel(),[1,2]);
    } finally {
      A.closePanel(); Doc.load(saved); V.selectTrack(track);
      Object.assign(U.roll,roll); Object.assign(U.spl,script);
    }
  };
  T['design: SPL cycles keep the original, play each variation, save the source and undo together'] = async () => {
    const start = V.clone(M.song), original = { ...U.spl }, oldTrack = U.track, hear = A.hearPattern, E = window.S88Edits;
    try {
      H.page('notes');
      const t = U.track = M.song.tracks.findIndex(tr => tr.mode === 3);
      const tr = M.song.tracks[t], p = tr.cur || 0, pat = () => M.song.tracks[t].patterns[p];
      pat().len = 16; pat().subs = [];
      pat().notes = [{s:15,n:2,v:84,l:1,o:5},{s:7,n:2,v:60,l:1},{s:3,n:0,l:1}].map(n => M.note(n));
      Doc.load(V.clone(M.song)); C.exec('sel.set', { idxs: [0] });
      C.exec('spl.text', {value:''}); H.frames(2);
      H.click(...H.center(H.hit('pat.spl')));
      assert(K.menu && K.menu.opts.some(o => o.args?.name === 'drift'));
      K.menu = null;
      await C.exec('spl.tool', { name:'drift' });
      assert(A.scriptPanel(), U.spl.err); lints('Drift');
      await C.exec('spl.control', {key:'hold',value:2});
      await C.exec('spl.control', {key:'stride',value: -1});
      await C.exec('spl.control', {key:'stride',value:1});
      const before = json(pat()), count = Doc.history.length;
      const cycle = A.scriptPanel().cycle;
      assert.deepStrictEqual([cycle.s,cycle.len,cycle.lo,cycle.hi], [0,16,2,2]);
      assert.deepStrictEqual(cycle.vars.map(v => v.rep), [2,2,2,2]);
      let heard;
      A.hearPattern = (_, q) => { heard = q; };
      await C.exec('spl.action', {action:'sequence'});
      assert.strictEqual(heard.len, 128);
      assert.deepStrictEqual(heard.notes.filter(n => n.v === 84).map(n => n.s), [15,31,32,48,65,81,98,114]);
      assert.strictEqual(heard.notes.filter(n => n.v === 60).length, 8, 'stationary note within the rectangle');
      assert.strictEqual(heard.notes.filter(n => n.n === 0).length, 8, 'stationary note outside the rectangle');
      assert.strictEqual(json(pat()), before);
      await C.exec('spl.action', {action:'loop'});
      assert.strictEqual(Doc.history.length, count + 1);
      assert.deepStrictEqual(S.validate(M.song), []);
      lints('saved cycle'); assert(H.hit('sub.source'));
      const saved = json(M.song);
      Doc.undo(); assert.strictEqual(json(pat()),before);
      Doc.load(S.migrate(JSON.parse(saved)));
      const u = pat().subs[0];
      assert.deepStrictEqual([0,1,2,3,4,5,6,7,8].map(i => E.variantAt(u,i)), [0,0,1,1,2,2,3,3,0]);
      assert.deepStrictEqual(E.variantNotes(pat(),0,3).map(n => [n.s,n.n,n.v,n.o]), [[2,2,84,5],[7,2,60,0]]);
      const src = U.spl.src;
      C.exec('sub.show',{k:0,v:1});
      await C.exec('spl.recall',{k:0},{confirmed:true}); await C.exec('spl.run',{});
      assert(/Show A/.test(A.scriptPanel().problem));
      assert(!C.when('spl.action',{action:'loop'}));
      C.exec('sub.show',{k:0,v:0});
      C.exec('sub.rep',{k:0,v:1,value:3});
      const edited = json(pat());
      C.exec('spl.text',{ value:'say 42' });
      await C.exec('spl.recall', {k:0}, {confirmed:true});
      assert.strictEqual(U.spl.src,src); assert.strictEqual(U.page,'design'); assert(!A.scriptPanel());
      assert.deepStrictEqual(A.notesSel().map(i => pat().notes[i].v),[84], 'restored selected note after reordering');
      await C.exec('spl.run',{});
      assert.strictEqual(A.scriptPanel().widgets[3].value, 2, 'saved control value');
      assert(!C.when('spl.action',{action:'loop'}), 'never overwrite an overlapping SUB');
      const review = () => A.scriptPanel().review;
      assert(review(), A.scriptPanel().problem);
      assert.deepStrictEqual(review().different,[false,true,false,false]);
      lints('saved versus edited');
      await C.exec('spl.control',{key:'stride',value:2});
      const token = review().token;
      assert.deepStrictEqual(review().use,[false,false,false,false]);
      C.exec('spl.compare',{action:'toggle',i:2});
      assert(!C.when('spl.update',{token}),'stale approval is invalid');
      assert(C.when('spl.update',{token:review().token}));
      C.exec('spl.compare',{action:'mix'});
      assert.strictEqual(heard.len,144);
      assert.strictEqual(json(pat()),edited);
      assert.strictEqual(C.exec('spl.update',{token:review().token}),true,'no question: undo restores the previous SUB (HIG 11)');
      assert.deepStrictEqual(pat().subs[0].vars.map(v=>v.rep),[2,3,2,2]);
      assert.strictEqual(E.variantNotes(pat(),0,2).find(n=>n.v===84).s,3,'C takes the proposed shift');
      assert.strictEqual(E.variantNotes(pat(),0,3)[0].s,2,'D keeps the saved shift');
      Doc.undo(); assert.strictEqual(json(pat()),edited);
      await A.splOpen('drift'); await C.exec('spl.run',{});
      assert(/overlap/.test(A.scriptPanel().problem)); lints('overlapping cycle');
    } finally { A.hearPattern = hear; A.closePanel(); Object.assign(U.spl, original); U.track = oldTrack; U.roll.sel = []; Doc.load(start); H.frames(1); }
  };

  T['design: SPL tool switching protects edits and ignores a late file'] = async () => {
    const saved={...U.spl}, before=json(M.song);
    try {
      H.page('notes'); C.exec('spl.text',{value:''});
      await C.exec('spl.tool',{name:'accent'}); assert(A.factoryPanelOpen());
      await C.exec('spl.tool',{name:'drift'});
      assert.strictEqual(U.spl.name,'panels/drift'); assert(!K.dialog);
      const draft=U.spl.src+'\n# a change';
      const late=C.exec('spl.tool',{name:'accent'});
      C.exec('spl.text',{value:draft});
      await late; assert.strictEqual(U.spl.src,draft);
      assert(!A.factoryPanelOpen());
      await C.exec('spl.tool',{name:'ripple'});
      assert(K.dialog); assert.strictEqual(U.spl.src,draft);
      assert.strictEqual(json(M.song),before);
    } finally { K.dialog=null; A.closePanel(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['design: SPL direct Notes preview picks a section by bar range and refuses a stale target'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, track=U.track, t=1;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(t);
      V.pattern().notes=V.clone(start.tracks.flatMap(tr=>tr.patterns).find(p=>p.notes.length>=3).notes.slice(0,3));
      Doc.load(V.clone(M.song));
      C.exec('cell.set',{k:0,t,p:0}); C.exec('section.ghost',{k:0});
      H.page('notes'); delete U.roll.editCell;
      C.exec('spl.text',{value:''});
      const before=json(M.song), count=Doc.history.length;
      await C.exec('spl.tool',{name:'accent'});
      lints('direct picker');
      assert(!C.when('spl.scope',{only:true,k:2}));
      H.clickId('pat.scope1'); H.frames(2);
      assert.strictEqual(K.menu.opts.length,2);
      assert.match(K.menu.opts[1].hint,/BARS/);
      H.click(...H.center(K.hits.find(h=>h.menuItem===1))); H.frames(2);
      await C.exec('spl.control',{key:'amount',value:-30});
      const view=A.scriptPanel();
      assert(view.only); assert.strictEqual(A.panelTarget(view),1);
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,count);
      C.exec('section.remove',{k:1});
      assert(!C.when('spl.action',{action:'apply'}));
      assert(!C.when('spl.action',{action:'loop'}));
      Doc.undo();
      assert.strictEqual(json(M.song),before);
      C.exec('spl.scope',{only:true,k:1});
      await C.exec('spl.action',{action:'apply'});
      assert.strictEqual(Doc.history.length,count+1);
      assert.strictEqual(window.S88Edits.sceneOf(M.song,0).pats[t],0);
      assert.notStrictEqual(window.S88Edits.sceneOf(M.song,1).pats[t],0);
      assert.strictEqual(json(V.pattern().notes),json(view.preview));
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { A.closePanel(); Object.assign(U.spl,saved); U.track=track; U.roll.sel=[]; Doc.load(start); H.frames(1); }
  };
  T['design: SPL section scope isolates notes or a loop and restores the shared selection on undo'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, track=U.track, t=1;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(t);
      if (!M.song.sections.length) C.exec('section.add');
      const source=start.tracks.flatMap(tr=>tr.patterns).find(p=>p.notes.length>=3);
      V.pattern().notes=V.clone(source.notes.slice(0,3));
      Doc.load(V.clone(M.song));
      C.exec('cell.set',{k:0,t,p:0}); C.exec('section.ghost',{k:0}); C.exec('pattern.new');
      const index=k=>window.S88Edits.sceneOf(M.song,k).pats[t];
      for (const action of ['apply','loop']) {
        C.exec('cell.editNotes',{k:1,t}); C.exec('sel.set',{idxs:[0,1]});
        const before=json(M.song), count=Doc.history.length;
        C.exec('spl.text',{value:''}); await C.exec('spl.tool',{name:'accent'});
        lints('shared preview'); assert(!A.scriptPanel().only);
        H.clickId('pat.scope1'); await C.exec('spl.control',{key:'amount',value:-30});
        const view=A.scriptPanel(); assert(view.only);
        assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,count);
        await C.exec('spl.action',{action});
        assert.strictEqual(index(0),0); assert.notStrictEqual(index(1),0);
        assert.strictEqual(A.patternIndex(t),index(1));
        const pat=M.song.tracks[t].patterns[index(1)];
        if (action==='apply') {
          assert.strictEqual(json(pat.notes),json(view.preview));
          assert.deepStrictEqual(A.notesSel(),view.resultSelection);
        } else assert(pat.subs.at(-1).panel);
        const after=json(M.song);
        Doc.undo(); assert.strictEqual(json(M.song),before);
        assert.deepStrictEqual(A.notesSel(),[0,1]);
        Doc.redo(); assert.strictEqual(json(M.song),after); assert.strictEqual(A.patternIndex(t),index(1));
        Doc.undo();
      }
    } finally { A.closePanel(); Object.assign(U.spl,saved); U.track=track; U.roll.sel=[]; Doc.load(start); H.frames(1); }
  };
  T['design: SPL Moving accents counts selected attacks, chords and rests, then saves a SUB'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('notes'); V.selectTrack(1);
      const pat=()=>V.pattern();
      pat().notes=[[5,60,88],[0,67,120],[2,62,80],[0,60,60],[3,65,70],[1,55,75]].map(([s,n,v])=>M.note({s,n,v,l:1}));
      Doc.load(V.clone(M.song)); C.exec('sel.set',{idxs:[0,1,2,3,4]});
      const before=json(pat()), history=Doc.history.length;
      C.exec('spl.text',{value:''});
      const item=A.panelItems().find(o=>o.args?.name==='accent');
      assert.strictEqual(item.icon,'noteEmphasis'); await C.exec(item.cmd,item.args);
      const view=()=>A.scriptPanel(), adjust=(key,value)=>C.exec('spl.control',{key,value});
      assert(view(),U.spl.err); lints('Moving accents');
      assert.deepStrictEqual(view().levels.map(o=>[o.before,o.after]),[[60,84],[120,127],[80,80],[70,70],[88,112]]);
      C.exec('spl.action',{action:'apply'});
      assert.deepStrictEqual(A.notesSel(),[0,1,3]);
      Doc.undo(); assert.deepStrictEqual(A.notesSel(),[0,1,2,3,4]);
      await C.exec('spl.panel',{});
      await adjust('count',1);
      assert.deepStrictEqual(view().levels.map(o=>o.after),[84,127,80,94,88]);
      await adjust('shift',2); await adjust('amount',-64);
      assert.deepStrictEqual(view().levels.map(o=>o.after),[60,120,16,70,24]);
      await adjust('period',2);
      assert.strictEqual(view().widgets[2].value,1);
      assert.strictEqual(view().preview[5].v,75);
      assert.strictEqual(json(pat()),before); assert.strictEqual(Doc.history.length,history);
      assert(view().cycle,view().problem);
      await C.exec('spl.action',{action:'loop'});
      assert.strictEqual(pat().subs[0].vars.length,2);
      assert.strictEqual(pat().subs[0].panel.controls.length,4);
      Doc.undo(); assert.strictEqual(json(pat()),before);
    } finally { A.closePanel(); Object.assign(U.spl,saved); U.track=t; U.roll.sel=[]; Doc.load(start); H.frames(1); }
  };
  T['design: SPL Ripple adds and omits notes without disturbing other voices or words'] = async () => {
    const start = V.clone(M.song), original = { ...U.spl }, oldTrack = U.track;
    try {
      H.page('notes');
      const t = U.track = M.song.tracks.findIndex(tr => tr.mode !== 3);
      const p = M.song.tracks[t].cur || 0, pat = () => M.song.tracks[t].patterns[p];
      pat().len = 16; pat().subs = [];
      pat().notes = [M.note({s:0,n:60,v:99,l:1}), M.note({s:9,n:72,v:66,l:2}), { ...M.note({s:4,n:56,l:2}), w:'la', ph:'LA' }];
      Doc.load(V.clone(M.song));
      const before = json(pat()), count = Doc.history.length;
      C.exec('sel.set',{idxs:[0]});
      await A.splOpen('ripple'); await C.exec('spl.panel',{});
      assert(A.scriptPanel(),U.spl.err); lints('Ripple');
      const tap = value => C.exec('spl.control', {key:'taps',value});
      await tap(0);
      const view = A.scriptPanel();
      assert.strictEqual(view.added,2);
      assert.deepStrictEqual([...view.removed],[0]);
      assert.deepStrictEqual(view.preview.map(n=>[n.s,n.n,n.v]),[[9,72,66],[4,56,100],[1,60,74],[3,60,50]]);
      assert.deepStrictEqual([view.cycle.s,view.cycle.len,view.cycle.lo,view.cycle.hi],[0,4,60,60]);
      assert.strictEqual(json(pat()), before);
      C.exec('spl.action',{action:'apply'});
      assert.strictEqual(Doc.history.length,count+1);
      assert.strictEqual(json(pat().notes),json(view.preview));
      assert.strictEqual(pat().notes[1].w,'la');
      assert.deepStrictEqual(A.notesSel(),[2,3]);
      Doc.undo(); assert.strictEqual(json(pat()),before);
      assert.deepStrictEqual(A.notesSel(),[0]);
      Doc.redo(); assert.deepStrictEqual(A.notesSel(),[2,3]);
      Doc.undo(); await C.exec('spl.panel',{});
      await tap(0); await tap(1); await tap(3);
      assert.strictEqual(A.scriptPanel().cycle.vars[1].notes.length,0,'a silent variation');
      C.exec('spl.action',{action:'loop'});
      assert.deepStrictEqual(S.validate(M.song),[]);
      assert.strictEqual(window.S88Edits.variantNotes(pat(),0,1).length,0);
      Doc.undo();
      C.exec('sel.set',{idxs:[2]});
      for (const edit of ['omitnote(0)','omitnote(1)','newnote(16,60,1,100)','newnote(0,200,1,100)']) {
        C.exec('spl.text',{value:'use "panels"\nlet title = "test"\nlet panel = [button("apply","Keep")]\nlet changes = ['+edit+']'});
        assert(!(await A.splRun(U.spl.src)).ok,edit);
      }
      assert.strictEqual(json(pat()),before);
    } finally { A.closePanel(); Object.assign(U.spl, original); U.track = oldTrack; U.roll.sel = []; Doc.load(start); H.frames(1); }
  };

  // SCRIPT (53): SPL on DESIGN. A script runs the commands as the page does, its reads of the song, its loops; what it
  // did is one undo step; a refused command stops it at its line, saying why; the page drawn with the lints.
  // the headless scripts' spl and expect lines (src/machine/main.cpp; tests/native, tools): each reads as SPL, each
  // command it names is one SPL may run, with arguments of names the command takes (the native machine is not built here)
  // GENRE DESIGN's THEMES (section 49): a theme or a variation large on a grid, edited with the mouse; variations added
  // from the menu, worked out from the theme until edited by hand
  T['design: GENRE FEEL is a cube: TEMPO, SWING, DENSITY; the point is the genre, a drag sets its tempo and swing, DENSITY thins or fills its own bar a hit at a time; a set list made by WANDER and by clicks on genres; the bars under MORE; the lints holding'] = async () => {
    const GC = A.designGenreCube, start = V.clone(M.song), hist = Doc.history.length;
    try {
      H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.open', { name: 'DISCO' }); C.exec('design.genre.view', { value: 3 }); H.frames(2);
      const g = () => U.design.g;
      assert(H.hit('dg.feel.wire') && H.hit('dg.feel.wire.pt'), 'FEEL: the cube and its point'); assert(!H.hit('dg.num.bpm'), 'TEMPO and SWING as numbers on CAST');
      assert(GC.places().length >= 500, 'the factory\'s genres are places: ' + GC.places().length);
      lints('GENRE FEEL');
      // a drag of the point: tempo and swing move, nothing in the song
      const pt = H.hit('dg.feel.wire.pt'), b0 = g().bpm, s0 = g().swing;
      H.drag(pt.x + 6, pt.y + 6, pt.x + 46, pt.y - 30, 8); H.frames(1);
      assert(g().bpm !== b0 || g().swing !== s0, 'the drag moved the genre: ' + json([b0, s0, g().bpm, g().swing]));
      assert.strictEqual(U.design.gdirty, 1, 'the genre is changed'); assert.strictEqual(Doc.history.length, hist, 'a draft, not the song: no undo step');
      // DENSITY: the genre's own bar swept by rank: a step of one is one hit, every hit kept a hit, and back as it was
      const hitsOf = dr => Object.keys(dr).flatMap(l => [...dr[l]].map((ch, i) => /[xX]/.test(ch) ? l + i : null).filter(Boolean));
      const own = JSON.stringify(g().drums), d0 = GC.density(g()), set0 = new Set(hitsOf(g().drums));
      C.exec('design.genre.density', { value: d0 - 1 }); const fewer = hitsOf(g().drums);
      assert.strictEqual(fewer.length, set0.size - 1, 'one fewer: one hit taken away'); assert(fewer.every(h => set0.has(h)), 'the rest of its own bar kept');
      assert(!set0.has('K0') || fewer.includes('K0'), 'the kick on the one is the last to go');
      C.exec('design.genre.density', { value: d0 + 2 }); const more = hitsOf(g().drums);
      assert.strictEqual(more.length, set0.size + 2, 'two more: two hits added'); assert([...set0].every(h => more.includes(h)), 'over its own bar');
      C.exec('design.genre.density', { value: d0 }); assert.strictEqual(JSON.stringify(g().drums), own, 'back to its own bar exactly');
      C.exec('design.genre.density', { value: 0 }); assert.strictEqual(GC.density(g()), 0, 'none');
      C.exec('design.genre.density', { value: d0 }); assert.strictEqual(JSON.stringify(g().drums), own, 'from none, its own bar again');
      assert.strictEqual(Doc.history.length, hist, 'a draft, not the song: no undo step');
      H.frames(1); lints('GENRE FEEL after a drag');
      // a set list: a path of the song's library standing on genres. WANDER walks one from here (one undo step)
      const lib0 = (M.song.paths || []).length;
      C.exec('design.genre.wander', { seed: 7 }); H.frames(2);
      const sl = M.song.paths[lib0]; assert(sl && sl.places.length === 6 && U.design.gset === sl.name, 'WANDER: six genres in the library: ' + json(sl && sl.name));
      assert.strictEqual(Doc.history.length, hist + 1, 'one undo step');
      const GP = GC.places(), on = q => GP.some(p => { const a = GC.cubeAt(p); return Math.abs(a[0] - q.x) <= 1 && Math.abs(a[1] - q.y) <= 1 && Math.abs(a[2] - q.z) <= 1; });
      assert(sl.places.every(on), 'each place a genre\'s');
      // a click on a genre adds it after the chosen place (once the double-click's wait is over)
      const mk = K.hits.find(h => /^dg\.feel\.wire\.k\d+$/.test(h.id)); assert(mk, 'the genres are places to click');
      H.click(...H.center(mk)); H.frames(14);
      assert.strictEqual(M.song.paths[lib0].places.length, 7, 'a click on a genre: one more in the set list');
      assert(M.song.paths[lib0].places.every(on), 'still each a genre\'s'); lints('GENRE FEEL with a set list');
      // CAST: every choice, and the bars
      C.exec('design.genre.view', { value: 2 }); H.frames(2);
      assert(H.hit('dg.num.bpm') && H.hit('dg.num.swing') && H.hit('dg.pick.amp') && H.hit('dg.snd0') && !H.hit('dg.feel.wire'), 'CAST: the bars, every choice, the sounds');
      lints('GENRE CAST');
    } finally { U.design.gview = 0; U.design.g = null; U.design.gdirty = 0; U.design.gset = ''; U.design.gdref = null; Doc.load(start); }
  };
  T['design: GENRE VARY: a theme edited on its grid by click and drag, a variation added and edited, the lints holding'] = async () => {
    const D = A.DESIGN_GENRE, S = A.DESIGN_GENRE && A.designGenreSeq, g = () => U.design.g, rows = D.ROWS.length;
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.blank'); C.exec('design.genre.view', { value: 0 }); H.frames(2);
    assert(!H.texts.some(x => /CHAIR 3|THIRD CHAIR/.test(x.s)), 'no CHAIR 3: KEYS'); assert(H.texts.some(x => x.s === 'KEYS'), 'KEYS named');
    // VARY: the keys theme open from the list
    C.exec('design.genre.view', { value: 1 }); H.frames(2); H.clickId('dg.sq1.0'); H.frames(2);
    assert.deepStrictEqual([U.design.gview, U.design.gt, U.design.gv], [1, 1, 0], 'the keys theme open on VARY');
    lints('GENRE VARY, a theme open');
    const hb = H.hit('dg.big'), cols = 16, cellXY = (c, r) => [hb.x + (c + 0.5) * hb.w / cols, hb.y + (r + 0.5) * hb.h / rows];
    assert(hb && Math.abs(hb.w / cols - Math.round(hb.w / cols)) < 1e-9, 'the grid: 16 columns: ' + (hb && hb.w));
    C.exec('design.genre.type', { t: 1, value: '................' });
    H.click(...cellXY(2, D.ROWS.indexOf('5'))); assert.strictEqual(g().themes[1][2], '5', 'a click: a note');
    H.click(...cellXY(2, D.ROWS.indexOf('5'))); assert.strictEqual(g().themes[1][2], '.', 'again: a rest');
    H.drag(...cellXY(4, D.ROWS.indexOf('3')), ...cellXY(7, D.ROWS.indexOf('3'))); assert.strictEqual(g().themes[1].slice(4, 9), '3---.', 'a drag right: the note held on');
    H.drag(...cellXY(5, 0), ...cellXY(6, 0)); assert.strictEqual(g().themes[1].slice(4, 8), '39--', 'a drag of a new note from inside a held one: it holds on');
    // two bars: the grid twice as long, on the same width
    C.exec('design.genre.length', { t: 1 }); H.frames(2);
    assert(H.hit('dg.big').w % 32 === 0, 'two bars: 32 columns'); lints('GENRE VARY, two bars');
    C.exec('design.genre.length', { t: 1 }); H.frames(2);
    // a variation from the + menu: UP 2, worked out from the theme
    H.click(...H.center(H.hit('dg.add1'))); assert(K.menu && K.menu.id === 'dg.add1', 'the kinds');
    const menu = K.menu; menu.set(menu.opts.findIndex(o => /UP/.test(o.label))); K.menu = null; H.frames(2);
    assert.deepStrictEqual([g().vars[1].length, g().vars[1][0].kind, g().vars[1][0].n, U.design.gv], [1, 'UP', 2, 1], 'UP 2 added and open');
    const theme = g().themes[1], up = S.seqText(g(), 1, 1);
    assert.strictEqual(theme.slice(4, 8) + up.slice(4, 8), '39--59--', 'two degrees up, 9 the top: ' + up);
    assert(H.hit('dg.vkind') && H.hit('dg.vn') && H.hit('dg.vw') && H.hit('dg.sq1.1'), 'its kind, amount, weight, in the list'); lints('GENRE VARY, a variation open');
    C.exec('design.genre.var.n', { t: 1, v: 1, value: 4 }); assert.strictEqual(S.seqText(g(), 1, 1)[4], '7', 'up four');
    C.exec('design.genre.type', { t: 1, value: '1...............' }); assert.strictEqual(S.seqText(g(), 1, 1)[0], '5', 'it follows the theme');
    // a click on it: written down (EDIT), the theme untouched
    H.frames(2); const hb2 = H.hit('dg.big'); H.click(hb2.x + 8.5 * hb2.w / 16, hb2.y + (D.ROWS.indexOf('2') + 0.5) * hb2.h / rows);
    assert.deepStrictEqual([g().vars[1][0].kind, g().vars[1][0].text, g().themes[1]], ['EDIT', '5.......2.......', '1...............'], 'edited: its own text now');
    C.exec('design.genre.var.w', { t: 1, v: 1, value: 3 }); assert.strictEqual(g().vars[1][0].w, 3);
    C.exec('design.genre.var.add', { t: 2, kind: 'REV' }); C.exec('design.genre.var.add', { t: 2, kind: 'SHIFT', n: 3, w: 0 }); H.frames(2);
    assert.deepStrictEqual(g().vars[2], [{ kind: 'REV', w: 1 }, { kind: 'SHIFT', n: 3, w: 0 }]); lints('GENRE VARY, variations under two themes');
    C.exec('design.genre.var.remove', { t: 2, v: 1 }); assert.deepStrictEqual(g().vars[2], [{ kind: 'SHIFT', n: 3, w: 0 }], 'one deleted');
    C.exec('design.genre.view', { value: 0 }); H.frames(2); lints('GENRE SKETCH, with variations');
    U.design.g = null; U.design.gdirty = 0; U.design.gview = 0;
  };
  // the song's rules and the seed (section 49): a form of the genre's own, what each theme plays in it, the chance; the
  // same seed the same song; what it is (year, place, tempo range, tags, notes) kept with it, saved and loaded back
  T['design: GENRE SONG and ABOUT: a form of its own, variations by section, the seed making the same song, the metadata saved and loaded'] = async () => {
    const band = L.band(), g = () => U.design.g, NAME = 'TEST SONGMAKER';
    for (const p of (L.user.genres || []).slice()) await C.exec('design.genre.remove', { name: p.name }, { confirmed: true });
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.open', { name: 'HOUSE' }); C.exec('design.genre.view', { value: 0 }); H.frames(2);
    assert(H.hit('dg.sadd') && H.hit('dg.sfill'), 'SKETCH: ADD, EDIT FORM'); lints('GENRE SKETCH, the FORM\'s');
    C.exec('design.genre.view', { value: 1 }); H.frames(2);
    assert(H.hit('dg.vary') && H.hit('dg.seed') && H.hit('dg.reseed'), 'VARY: VARY, SEED, NEW SEED'); lints('GENRE VARY, the FORM\'s');
    C.exec('design.genre.sec.fill'); assert(g().sections.length >= 6 && g().sections[0].role === 'INTRO', 'the form to change: ' + g().sections.length);
    C.exec('design.genre.view', { value: 0 }); H.frames(2); lints('GENRE SKETCH, its own form');
    C.exec('design.genre.sec.clear'); assert(!('sections' in g()));
    C.exec('design.genre.var.add', { t: 0, kind: 'UP', n: 2 }); C.exec('design.genre.var.add', { t: 2, kind: 'THIN', n: 1 });
    C.exec('design.genre.sec.add', { role: 'intro', bars: 4 }); C.exec('design.genre.sec.add', { role: 'VERSE', bars: 8, reps: 2 }); C.exec('design.genre.sec.add', { role: 'CHORUS', bars: 8 }); C.exec('design.genre.sec.add', {});
    assert.deepStrictEqual(g().sections.map(q => [q.role, q.bars, q.reps]), [['INTRO', 4, 1], ['VERSE', 8, 2], ['CHORUS', 8, 1], ['CHORUS', 0, 1]]);
    C.exec('design.genre.sec.pick', { i: 2 }); C.exec('design.genre.seq', { t: 0, v: 0 }); H.frames(2); assert(H.hit('dg.suse'), 'what the chosen section plays of the open theme');
    C.exec('design.genre.sec.use', { i: 2, t: 0, value: 2 }); C.exec('design.genre.sec.use', { i: 2, t: 2, value: 1 }); C.exec('design.genre.sec.use', { i: 0, t: 0, value: 1 });
    assert.deepStrictEqual(g().sections[2].use, [1, -1, 0, -1], 'the chorus: the bass UP 2, the keys any, the lead its theme, the drums any');
    C.exec('design.genre.sec.bars', { i: 3, value: 1 }); C.exec('design.genre.sec.keep', { i: 3, value: 2 }); C.exec('design.genre.sec.move', { i: 3, by: -1 });
    assert.deepStrictEqual([g().sections[2].bars, g().sections[2].keep, g().sections[3].role], [1, 50, 'CHORUS']);
    C.exec('design.genre.sec.remove', { i: 2 }); C.exec('design.genre.vary', { value: 100 }); C.exec('design.genre.seed', { value: 42 }); H.frames(2);
    lints('GENRE VARY, four sections');
    // the seed: the same song each time; its form as the screen says it
    const f = A.designGenreForm(); assert.deepStrictEqual(f.secs.map(s => [s.role, s.bars]), [['INTRO', 4], ['VERSE', 8], ['VERSE', 8], ['CHORUS', 8]], 'the form: ' + JSON.stringify(f.secs));
    assert.deepStrictEqual([f.secs[0].vars[0], f.secs[3].vars[0], f.secs[3].vars[2]], [0, 1, 0], 'what the sections asked for');
    assert(f.secs.slice(1, 3).every(s => s.vars[0] === 1 && s.vars[2] === 1), 'VARY 100: the rest a variation each');
    assert(H.texts.some(x => x.s === f.total + ' BARS  ·  ' + f.bpm + ' BPM'), 'the seed\'s song shown');
    await C.exec('design.genre.save', { value: NAME }); assert(A.DESIGN_GENRE.isOwn(NAME));
    const a = await A.bandMake(NAME, 42), b = await A.bandMake(NAME, 42), c = await A.bandMake(NAME, 43);
    const notes = s => JSON.stringify(s.tracks.map(t => t.patterns));
    assert.strictEqual(notes(a), notes(b), 'the same seed: the same song'); assert.notStrictEqual(notes(a), notes(c), 'another seed: another');
    assert.deepStrictEqual(a.band.form.map(s => [s.role, s.bars, s.vars]), f.secs.map(s => [s.role, s.bars, s.vars]), 'the song is the form shown');
    // NEW SEED: the next seed, heard
    await C.exec('design.genre.reseed'); for (let i = 0; i < 3; ++i) { H.frames(1); await H.tick(2); }
    assert.deepStrictEqual([U.design.gseed, M.song.band.seed, M.song.band.genre], [43, 43, NAME], 'heard at seed 43');
    C.exec('design.genre.view', { value: 4 }); H.frames(2);
    assert(H.hit('dg.practice') && H.hit('dg.tuning')); lints('GENRE RULES');
    C.exec('design.genre.tuning', { value: window.S88D.TUNINGS.findIndex(t => t.name === 'MEANTONE') });
    C.exec('design.genre.practice', { value: 1 });
    C.exec('design.genre.pick', { f: 'plan', value: Object.keys(L.band().FORMS).indexOf('RONDO') });
    // ABOUT: year, place, tempo range, tags, notes
    C.exec('design.genre.view', { value: 6 }); H.frames(2);
    assert(['dg.year', 'dg.place', 'dg.lo', 'dg.hi', 'dg.tags', 'dg.notes'].every(id => H.hit(id)), 'ABOUT\'s fields'); lints('GENRE ABOUT');
    C.exec('design.genre.year', { value: 1987 }); C.exec('design.genre.place', { value: 'a warehouse by the river' }); C.exec('design.genre.tags', { value: 'late, four on the floor,, ' });
    C.exec('design.genre.notes', { value: 'Kick on every beat.' }); C.exec('design.genre.range', { f: 'lo', value: 118 }); C.exec('design.genre.range', { f: 'hi', value: 126 });
    assert.deepStrictEqual([g().year, g().place, g().tags, g().notes, g().bpmLo, g().bpmHi], [1987, 'A WAREHOUSE BY THE RIVER', ['LATE', 'FOUR ON THE FLOOR'], 'Kick on every beat.', 118, 126]);
    await C.exec('design.genre.save', { value: NAME }); C.exec('design.genre.blank'); C.exec('design.genre.open', { name: NAME });
    assert.deepStrictEqual([g().year, g().place, g().tags, g().notes, g().bpmLo, g().bpmHi, g().sections.length, g().vars[0][0].kind], [1987, 'A WAREHOUSE BY THE RIVER', ['LATE', 'FOUR ON THE FLOOR'], 'Kick on every beat.', 118, 126, 3, 'UP'], 'loaded back as saved');
    assert.deepStrictEqual([g().tuning.name, g().practice, g().plan], ['MEANTONE', 'DRONE', 'RONDO']);
    const t1 = await A.bandMake(NAME, 5); assert.deepStrictEqual(t1.tuning, g().tuning); assert(t1.bpm >= 118 && t1.bpm <= 126, 'the tempo in its range: ' + t1.bpm);
    // as a script: the same genre again
    const mine = V.clone(g()); await C.exec('design.genre.script'); assert(U.spl.src.includes('section("VERSE", 8, 2, 100, -1, -1, -1)') && U.spl.src.includes('variation(0, "UP", 2, 1)') && U.spl.src.includes('tempos(118, 126)'), 'its script: ' + U.spl.src);
    U.design.g = null; const r = await A.splRun(U.spl.src); assert(r.ok, 'it runs: line ' + r.line + ' ' + r.error);
    const x = Object.assign({}, g()), y = Object.assign({}, mine); for (const k of ['order', 'own']) { delete x[k]; delete y[k]; } assert.deepStrictEqual(x, y, 'made again');
    C.exec('design.tool', { value: 0 }); await C.exec('design.genre.remove', { name: NAME }, { confirmed: true });
    U.design.g = null; U.design.gdirty = 0; U.design.gview = 0; U.design.gsel = ''; U.spl.src = '';
  };

  // the drums varied too, a variation each bar, the song's rules (length, musts, no repeats, energy, the key change),
  // a sequence heard alone, and the preview the song built, a FORM the style lays over included
  T['design: GENRE drums and rules: drum variations, variations each bar, length, musts, no repeats, energy, key change, a sequence heard alone'] = async () => {
    const band = L.band(), g = () => U.design.g, S = A.designGenreSeq, D = A.DESIGN_GENRE, NAME = 'TEST RULEMAKER';
    for (const p of (L.user.genres || []).slice()) await C.exec('design.genre.remove', { name: p.name }, { confirmed: true });
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.blank'); C.exec('design.genre.seq', { t: 3, v: 0 }); H.frames(2);
    assert(H.hit('dg.dbig') && H.hit('dg.sq3.0') && H.hit('dg.add3'), 'the drums on VARY: the grid, the list, +'); lints('GENRE VARY, the drums');
    // the drums by click: a hit, an accent, nothing
    const hb = H.hit('dg.dbig'), at = (c, l) => [hb.x + (c + 0.5) * hb.w / 16, hb.y + (D.LANES.indexOf(l) + 0.5) * hb.h / 8];
    H.click(...at(3, 'T')); assert.strictEqual(g().drums.T[3], 'x', 'a hit'); H.click(...at(3, 'T')); assert.strictEqual(g().drums.T[3], 'X', 'an accent');
    H.click(...at(3, 'T')); assert(!g().drums.T, 'nothing: the lane gone');
    // a drum variation: a FILL, worked out from the drums, then written down by a click
    C.exec('design.genre.var.add', { t: 3, kind: 'FILL', n: 1 }); H.frames(2);
    assert.deepStrictEqual([U.design.gt, U.design.gv, g().vars[3][0].kind], [3, 1, 'FILL'], 'FILL added, open');
    const fl = band.lanesOf(S.seqText(g(), 3, 1)); assert(/x/.test(fl.S.slice(12)) && /x/.test(fl.T.slice(12)) && !/x/.test(fl.H.slice(12)), 'a roll on the last beat, the hats out: ' + JSON.stringify(fl));
    assert.strictEqual(C.exec('design.genre.var.add', { t: 3, kind: 'UP' }), false, 'the drums go up no degrees'); lints('GENRE VARY, a drum variation');
    H.frames(2); H.click(...at(0, 'B')); assert.deepStrictEqual([g().vars[3][0].kind, band.lanesOf(g().vars[3][0].text).B[0]], ['EDIT', 'x'], 'a click on it: written down');
    // a sequence heard alone, on its member's track (the engine's notes: the drums' pads)
    const heard = []; const was = A.hearPattern; A.hearPattern = (t, p) => heard.push([t, p]);
    try { H.click(...H.center(H.hit('dg.listen'))); C.exec('design.genre.listen', { t: 0, v: 0 }); } finally { A.hearPattern = was; }
    assert(heard.length === 2 && heard[0][1].notes.every(x => x.n >= 0 && x.n < 8) && heard[1][1].notes.length > 0 && heard[1][1].notes.every(x => x.n > 20), 'the drums\' pads, then the bass\'s notes: ' + JSON.stringify(heard.map(h => h[1].notes.length)));
    // RULES: a variation each bar, the length, the sections it must have, no repeats, the energy, the key change
    C.exec('design.genre.var.add', { t: 2, kind: 'UP', n: 2 }); C.exec('design.genre.vary', { value: 50 }); C.exec('design.genre.view', { value: 4 }); H.frames(2);
    assert(['dg.each', 'dg.curve', 'dg.lift', 'dg.blo', 'dg.bhi', 'dg.norep', 'dg.must0'].every(id => H.hit(id)), 'RULES\' controls'); lints('GENRE RULES');
    C.exec('design.genre.each', { value: 1 }); C.exec('design.genre.span', { f: 'lo', value: 72 }); C.exec('design.genre.span', { f: 'hi', value: 96 });
    H.click(...H.center(H.hit('dg.must3'))); C.exec('design.genre.norep', {}); C.exec('design.genre.curve', { value: 1 }); C.exec('design.genre.lift', { value: 3 });
    assert.deepStrictEqual([g().each, g().barsLo, g().barsHi, g().must, g().norep, g().curve, g().lift], [1, 72, 96, ['BRIDGE'], 1, 'RISE', 2], 'the rules kept');
    for (let seed = 1; seed <= 12; ++seed) {
      const f = band.formOf(g(), seed), roles = f.secs.map(x => x.role);
      assert(f.total >= 72 && f.total <= 96 && roles.includes('BRIDGE') && roles.every((r, i) => !i || r !== roles[i - 1]), 'seed ' + seed + ': ' + f.total + ' ' + roles.join(' '));
      assert(f.secs.every((x, i) => !i || x.level >= f.secs[i - 1].level) && f.lift && f.lift.by === 2, 'rising, up two at the peak');
      assert(f.secs.some(x => x.vb && new Set(x.vb[2]).size > 1), 'the lead\'s variation changing bar by bar');
    }
    H.frames(2); lints('GENRE RULES, its energy shown');
    await C.exec('design.genre.save', { value: NAME });
    const f = A.designGenreForm(), a = await A.bandMake(NAME, U.design.gseed), b2 = await A.bandMake(NAME, U.design.gseed);
    assert.deepStrictEqual(a.band.form.map(x => [x.role, x.bars]), f.secs.map(x => [x.role, x.bars]), 'the song is the form shown');
    assert.deepStrictEqual([a.band.lift, JSON.stringify(a.tracks.map(t => t.patterns))], [f.lift, JSON.stringify(b2.tracks.map(t => t.patterns))], 'the key change shown, the same seed the same song');
    // the script says the rules, and makes them again
    await C.exec('design.genre.script'); const src = U.spl.src;
    assert(['each(1)', 'songlength(72, 96)', 'must(["BRIDGE"])', 'norepeat()', 'energy("RISE")', 'keychange(2)', 'edited(3, "'].every(w => src.includes(w)), 'the rules as words');
    const mine = V.clone(g()); U.design.g = null; const r = await A.splRun(src); assert(r.ok, 'it runs: line ' + r.line + ' ' + r.error);
    const x = Object.assign({}, g()), y = Object.assign({}, mine); for (const k of ['order', 'own', 'family', 'place']) { delete x[k]; delete y[k]; } assert.deepStrictEqual(x, y, 'made again (a blank\'s family and empty place aside)');
    // a FORM the style lays over (a hip-hop genre's RAP): the preview is the song built
    C.exec('design.tool', { value: 0 }); C.exec('design.genre.open', { name: 'BOOM BAP' }); C.exec('design.genre.seed', { value: 7 });
    await C.exec('design.genre.save', { value: NAME + ' 2' });
    const f2 = A.designGenreForm(), a2 = await A.bandMake(NAME + ' 2', 7);
    assert.deepStrictEqual([f2.total, f2.bpm, f2.secs.map(x => x.role)], [a2.band.bars, a2.bpm, a2.band.form.map(x => x.role)], 'BOOM BAP\'s preview, as built');
    for (const n of [NAME, NAME + ' 2']) await C.exec('design.genre.remove', { name: n }, { confirmed: true });
    U.design.g = null; U.design.gdirty = 0; U.design.gview = 0; U.design.gsel = ''; U.spl.src = '';
  };
  // CODE (section 49): the rules as SPL the generator calls, the same for the same seed; the preview and the song with
  // them; a mistake marked on its line
  T['design: a new chord under the same choir changes the sounding return'] = async () => {
    const b = L.band(), g = b.genre('SYNTHPOP');
    const source = await L.fetchText('spl/libraries/river-form.spl');
    const rules = await A.genreRules({ ...g, code: source }, 1);
    assert(!rules.error, rules.error);
    const build = plan => b.build(null, { genre: g.name, seed: 1, rules: plan });
    const original = await A.genreRules({ ...g, code: source.replace('[0, 1]', '[0, 0]') }, 1);
    const before = build(original), after = build(rules);
    const pitches = (song, track, bar) => (b.flatten(song, track)[bar] || []).map(n => n.n);
    const scene = bar => window.S88Edits.sceneOf(after, after.band.units.findIndex(u => u.start === bar));
    const choir = after.band.added.find(p => after.tracks[p.track].name === 'CHOIR').track;
    assert.strictEqual(scene(72).pats[choir], scene(80).pats[choir]);
    assert.notStrictEqual(scene(72).prog, scene(80).prog);
    assert.deepStrictEqual(pitches(after, choir, 72), [50, 53, 58]);
    assert.deepStrictEqual(pitches(before, choir, 80), pitches(after, choir, 72));
    assert.deepStrictEqual(pitches(after, choir, 80), [53, 57, 62]);
    assert.deepStrictEqual(pitches(after, choir, 81), pitches(before, choir, 81));
    assert.deepStrictEqual(b.flatten(after, 0), b.flatten(before, 0));
    const alternating = await A.genreRules({ ...g, code: source.replace('roots: [landing]', 'roots: [0, 0, 5, 0]') }, 1);
    assert.deepStrictEqual(build(alternating).band.harm.slice(80, 84).map(h => h[0]), [5, 5, 4, 3]);
    assert.deepStrictEqual(after.band.harm.slice(80,84).map(h => h[0]), [0,5,3,3]);
    for (const value of ['[8]', '[2.5]', '["I"]', '[]', '2', '[1,2,3,4,5]']) {
      const bad = await A.genreRules({ ...g, code: source.replace('roots: [landing]', 'roots: ' + value) }, 1);
      assert.match(bad.error, /Section 15/);
    }
    assert.deepStrictEqual(S.validate(after), []);
  };
  T['design: River form keeps named parts across a break and gives the lead a late entrance'] = async () => {
    const name = 'RIVER TEST', previous = U.band.genre;
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.open', { name: 'SYNTHPOP' });
    C.exec('design.genre.view', { value: 5 }); H.frames(2);
    assert(H.hit('dg.river'));
    await C.exec('design.genre.codeExample', { river: true });
    const rules = await A.designGenreRules(); assert(rules && !rules.error, rules?.error);
    assert.strictEqual(A.designGenreForm().total, 96);
    lints('River form');
    await A.help.load();
    const beforeHelp = JSON.stringify(U.design.g);
    for (let pass = 0; pass < 2; ++pass) {
      H.clickId('dg.returns'); H.frames(2);
      assert(H.texts.some(t => t.s === 'WHEN A TUNE RETURNS') && H.texts.some(t => t.s.includes('Mozart')));
      assert(H.texts.some(t => t.s.includes('Beethoven')));
      K.scrolls['hp.text'].v = 0; H.frames(1);
      assert(!H.texts.some(t => t.s === 'WHEN A TUNE RETURNS'), 'the reader can scroll away');
      H.clickId('hp.back'); H.frames(2);
      assert(H.hit('dg.code') && JSON.stringify(U.design.g) === beforeHelp);
    }
    await C.exec('design.genre.save', { value: name });
    try {
      H.page('band'); A.band.genres(); A.band.select(name);
      const cast = A.band.lineup(A.band.genreRec(name)); await cast.ready;
      assert.deepStrictEqual(cast.players.map(p => p.name), ['DRUMS', 'BASS', 'KEYS', 'LEAD', 'BELLS', 'CHOIR']);
      assert.deepStrictEqual(cast.players.slice(4).map(p => p.role), [3, 2]);
      lints('Compose with two guests');
      assert.strictEqual(A.band.lineup(A.band.genreRec(name)), cast, 'drawing another frame keeps the resolved cast');
      const song = await A.bandMake(name, 3);
      assert.strictEqual(song.band.form.length, 20);
      const guests = song.band.added.map(a => song.tracks[a.track]);
      assert.deepStrictEqual(guests.map(t => [t.name, t.sound]), [['BELLS', 'FM bell'], ['CHOIR', 'Alto, sung']]);
      const guestAt = (bar, i) => window.S88Edits.sceneOf(song, song.band.units.findIndex(u => u.start === bar)).pats[song.band.added[i].track];
      assert.strictEqual(guestAt(36, 0), -1);
      assert(guestAt(40, 0) >= 0);
      assert.strictEqual(guestAt(40, 0), guestAt(76, 0));
      assert.strictEqual(guestAt(40, 1), -1);
      assert(guestAt(72, 1) >= 0);
      assert.strictEqual(guestAt(72, 1), guestAt(84, 1));
      const pattern = (bar, m) => {
        const i = song.band.units.findIndex(u => u.start === bar), scene = song.scenes.find(x => x.id === song.sections[i].scene);
        return scene.pats[song.band.members[m]];
      };
      assert.strictEqual(pattern(28, 3), -1);
      assert.strictEqual(pattern(32, 3), -1);
      assert(pattern(36, 3) >= 0 && pattern(40, 3) >= 0);
      assert.notStrictEqual(pattern(36, 3), pattern(40, 3));
      assert.strictEqual(pattern(60, 0), -1); assert.strictEqual(pattern(60, 1), -1);
      assert.strictEqual(pattern(60, 2), pattern(8, 2));
      for (const b of [72, 80]) {
        assert.strictEqual(pattern(b, 3), pattern(36, 3)); assert.strictEqual(pattern(b + 4, 3), pattern(40, 3));
        assert.strictEqual(pattern(b, 1), pattern(4, 1));
      }
      assert.deepStrictEqual(S.validate(song), []);
      const bad = await A.genreRules({ ...U.design.g, code: 'def sections(form)\n return [{role: "VERSE", parts: {BAAS: "REST"}}]\nend' }, 3);
      assert(/BAAS/.test(bad.error), 'misspelled players are reported');
    } finally {
      await C.exec('design.genre.remove', { name }, { confirmed: true });
      U.band.genre = previous; U.band.reveal = null;
    }
  };
  T['design: eight musicians play independent parts and the four role switches govern their families'] = async () => {
    const b = L.band(), g = b.genre('SYNTHPOP');
    const list = ['{name:"RIM", role:"DRUMS", sound:"Club kit"}', '{name:"LOW", role:"BASS", theme:"1-------5-------"}', '{name:"AIR", role:"KEYS", sound:"Harp, sampled"}', '{name:"HIGH", role:"LEAD", sound:"FM bell"}'];
    const read = parts => A.genreRules({ ...g, code: 'def players()\n return [' + parts.join(',') + ']\nend' }, 27);
    const record = { ...g, code: 'def players()\n return [' + list.join(',') + ']\nend' };
    const preview = A.band.lineup(record), seed = U.band.seed;
    try {
      C.exec('band.seed', { value: seed === 27 ? 28 : 27 });
      const next = A.band.lineup(record);
      assert.notStrictEqual(preview, next);
      await Promise.all([preview.ready, next.ready]);
      assert.strictEqual(A.band.lineup(record), next);
      assert.deepStrictEqual(next.players.map(p => p.name), ['DRUMS', 'BASS', 'KEYS', 'LEAD', 'RIM', 'LOW', 'AIR', 'HIGH']);
      assert.deepStrictEqual(next.players.slice(4).map(p => p.role), [0, 1, 2, 3]);
    } finally { U.band.seed = seed; }
    const rules = await read(list);
    assert(!rules.error, rules.error);
    const build = opts => b.build(null, { genre: g.name, seed: 27, rules, ...opts });
    const song = build({}), bare = build({ rules: null });
    assert.strictEqual(song.tracks.length, 8);
    assert.deepStrictEqual(song.tracks.slice(4).map(t => t.name), ['RIM', 'LOW', 'AIR', 'HIGH']);
    assert(song.tracks.every(t => t.patterns.some(p => p.notes.length)));
    assert.deepStrictEqual(song.tracks.slice(0, 4).map(t => t.patterns), bare.tracks.slice(0, 4).map(t => t.patterns));
    assert.deepStrictEqual(song.tracks.map(t => t.patterns), build({}).tracks.map(t => t.patterns));
    assert.deepStrictEqual(S.validate(song), []);
    const pair = build({ members: ['keys'] });
    assert.deepStrictEqual(pair.band.added.map(a => pair.tracks[a.track].name), ['AIR']);
    assert.deepStrictEqual(S.validate(pair), []);
    assert.match((await read(Array(13).fill(list[0]))).error, /Sixteen tracks/);
    assert.match((await read([list[0], list[0]])).error, /Two players/);
    assert.match((await read(['{name:"AIR",role:"KEYS",sound:"BAD PATCH"}'])).error, /BAD PATCH/);
  };
  T['design: GENRE CODE: sections, variation and bar hooks in SPL, the preview and the song with them, a mistake shown'] = async () => {
    const band = L.band(), g = () => U.design.g, NAME = 'TEST CODEMAKER';
    for (const p of (L.user.genres || []).slice()) await C.exec('design.genre.remove', { name: p.name }, { confirmed: true });
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.blank'); C.exec('design.genre.view', { value: 5 }); H.frames(2);
    assert(H.hit('dg.code') && H.hit('dg.cex'), 'CODE: the editor, EXAMPLE'); lints('GENRE CODE, empty');
    const TX = window.S88Text;
    H.clickId('dg.code'); TX.selectAll(K.edit); H.type('def sec'); H.key('Tab');
    assert.strictEqual(K.edit.value, 'def sections(form)');
    H.key('Enter'); assert.strictEqual(K.edit.value, 'def sections(form)\n  '); K.cancelEdit();
    const command = 'song.bpm value=90';
    assert(A.splInspect(command).ok && !A.splInspect(command, 'genre').ok);
    assert(!A.splComplete('song.bp', 7, 'genre').insert);
    const wrong = A.splInspect('def sections()\n  return []\nend', 'genre');
    assert(!wrong.ok && wrong.line === 1 && wrong.error.includes('sections(form)'));
    C.exec('design.genre.var.add', { t: 2, kind: 'UP', n: 2 }); C.exec('design.genre.seed', { value: 3 });
    C.exec('design.genre.code', { value: ['def sections(form)', '  let out = [{role: "INTRO", bars: 4}]', '  repeat 3', '    push(out, {role: "VERSE", bars: 8})', '    push(out, {role: "CHORUS", bars: 8})', '  end', '  return out', 'end',
      'def variation(part, section, bar, now)', '  if part == "LEAD"', '    return bar % 2', '  end', '  return 0', 'end',
      'def bar(part, section, bar, steps)', '  if part == "BASS" and section.role == "CHORUS"', '    return "1-1-1-1-1-1-1-1-"', '  end', '  return none', 'end'].join('\n') });
    const rules = await A.designGenreRules(); assert(rules && !rules.error, 'it runs: ' + JSON.stringify(rules && rules.error));
    const f = A.designGenreForm(); assert.deepStrictEqual(f.secs.map(x => x.role + x.bars), ['INTRO4', 'VERSE8', 'CHORUS8', 'VERSE8', 'CHORUS8', 'VERSE8', 'CHORUS8'], 'its sections');
    assert(f.secs.every(x => x.vb && x.vb[2].every((k, i) => k === i % 2) && x.vb[0].every(k => k === 0)), 'the lead every other bar UP 2');
    H.frames(2); lints('GENRE CODE, the example running');
    await C.exec('design.genre.save', { value: NAME });
    const a = await A.bandMake(NAME, 3), b = await A.bandMake(NAME, 3);
    assert.deepStrictEqual(a.band.form.map(x => x.role + x.bars), f.secs.map(x => x.role + x.bars), 'the song: the code\'s sections');
    assert.strictEqual(JSON.stringify(a.tracks.map(t => t.patterns)), JSON.stringify(b.tracks.map(t => t.patterns)), 'the same seed, the same song');
    const bass = band.flatten(a, a.band.members[1]), ch = a.band.form[2];
    assert(bass[ch.start] && bass[ch.start].length === 8, 'the chorus\'s bass: the bar the code wrote, eight notes: ' + JSON.stringify(bass[ch.start]));
    // a mistake: its line marked, said
    C.exec('design.genre.code', { value: 'def variation(part, section, bar, now)\n  return nope\nend' });
    const before = M.song;
    assert.strictEqual(A.designGenreForm(), null, 'no default form while the rules run');
    const bad = await A.designGenreRules(); H.frames(2);
    assert.strictEqual(A.designGenreForm(), null, 'no default form on a rule error');
    await C.exec('design.genre.hear', {}, { confirmed: true });
    assert.strictEqual(M.song, before, 'a broken rule keeps the current song');
    assert(bad && bad.error && bad.line === 2 && A.designGenreCodeState().line === 2, 'line 2 said: ' + JSON.stringify(bad));
    assert(H.texts.some(x => /^LINE 2: /.test(x.s)), 'shown'); lints('GENRE CODE, a mistake');
    H.clickId('dg.code'); TX.selectAll(K.edit);
    TX.insert(K.edit, 'def sections(form)\n  return form\nend', 'paste'); H.frames(2);
    assert(!H.texts.some(x => /^LINE 2: /.test(x.s)), 'edited text hides the previous error');
    K.cancelEdit(); H.frames(2);
    assert(H.texts.some(x => /^LINE 2: /.test(x.s)), 'cancel restores the previous error');
    C.exec('design.genre.codeExample'); assert(g().code.includes('def sections(form)')); const ex = await A.designGenreRules(); assert(ex && !ex.error, 'the example runs');
    await C.exec('design.genre.remove', { name: NAME }, { confirmed: true });
    U.design.g = null; U.design.gdirty = 0; U.design.gview = 0; U.design.gsel = '';
  };

  // LO-RES's GENRES card (a card of MORE): find and open a genre, a new seed heard; its SKETCH by touch (the form a row of
  // blocks, a section given a new progression and a new theme from its lists, a chord, the grids), RULES and ABOUT
  T['design: LO-RES GENRES: a genre found and opened by touch, NEW SEED heard; SKETCH by touch: the form as blocks, a section\'s parts from its lists, a chord, the grids; RULES and ABOUT; the lints holding'] = async () => {
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true }, g = () => U.design.g, parts = () => L.band().genreParts(g());
    const tap = (h, what) => { assert(h, 'a target to tap: ' + (what || new Error().stack.split('\n')[2])); const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    const find = f => { let h = null; U.lo.scr['lo.gn'] = { y: 0, v: 0 }; for (let k = 0; k < 40 && !h; ++k) { H.frames(1); h = K.hits.find(q => f(q) && q.h >= 12); if (!h) U.lo.scr['lo.gn'].y += 20; } return h; };
    const lo = what => { K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], []], 'the lints hold on LO-RES GENRES, ' + what); };
    // a row of the list open (a sheet), by its label: scrolled to, tapped; the list closes
    const sheetTap = label => { const items = V.lo.sheetDef(U.lo.sheet).items, k = items.findIndex(it => it.label === label); assert(k >= 0, label + ' in ' + items.map(it => it.label || it.head).join(', '));
      let h = null; U.lo.sheet.sc = { y: 0, v: 0 }; for (let n = 0; n < 40 && !h; ++n) { H.frames(1); h = K.hits.find(q => q.id === 'lo.sh.' + k && q.h >= 20); if (!h) U.lo.sheet.sc.y += 14; } tap(h, label); assert(!U.lo.sheet, 'the list closes'); };
    U.design.g = null; U.design.gq = '';
    try {
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'genre' }); H.frames(2);
      assert(U.lo.card === 'genre' && !H.texts.some(x => x.s === 'NONE OPEN') && H.hit('lo.gn.q'), 'the card, nothing open: the search, and no caption saying so'); lo('nothing open');
      C.exec('lo.view', { page: 'genre', v: 'sketch' }); H.frames(1); assert(H.hit('lo.gn.q'), 'nothing open: every view finds one'); C.exec('lo.view', { page: 'genre', v: 'genres' });
      C.exec('design.genre.search', { value: 'DEEP HOUSE' }); H.frames(2);
      const b = find(r => r.cmd === 'design.genre.open' && r.args && r.args.name === 'DEEP HOUSE'); assert(b, 'DEEP HOUSE found'); tap(b);
      assert(g() && g().parent === 'DEEP HOUSE', 'opened as yours'); lo('a genre open');
      const ns = find(r => r.cmd === 'design.genre.reseed'); assert(ns, 'NEW SEED'); const s0 = U.design.gseed; tap(ns); for (let i = 0; i < 3; ++i) { H.frames(1); await H.tick(2); }
      assert.deepStrictEqual([U.design.gseed, M.song.band.seed, M.song.band.genre], [s0 % 9999 + 1, s0 % 9999 + 1, g().name], 'the next seed, heard');
      assert(find(r => r.cmd === 'design.genre.hear'), 'HEAR IT');
      const view = (v, sc) => { C.exec('lo.view', { page: 'genre', v }); U.lo.scr[sc] = { y: 0, v: 0 }; H.frames(2); };
      const findIn = (sc, f) => { let h = null; U.lo.scr[sc] = { y: 0, v: 0 }; for (let k = 0; k < 240 && !h; ++k) { H.frames(1); h = K.hits.find(q => f(q) && q.h >= 12); if (!h) U.lo.scr[sc].y += 5; } return h; };
      // SKETCH: the plan's form as blocks; a tap makes it the genre's own and picks the section; a drag along moves one
      view('sketch', 'lo.gk'); lo('SKETCH, the plan\'s form'); assert(!g().sections, 'the plan\'s form, not its own yet');
      const blk = k => findIn('lo.gk', r => r.id === 'lo.gk.b' + k);
      tap(blk(1)); assert(g().sections.length > 2 && U.design.gsi === 1, 'a tap: the form its own, the section picked');
      const roles = g().sections.map(q => q.role), b0 = blk(0), b1 = K.hits.find(q => q.id === 'lo.gk.b1'); assert(b1 && b1.y === b0.y, 'two blocks side by side');
      H.drag(...H.center(b0), ...H.center(b1), 6, touch); assert.deepStrictEqual(g().sections.map(q => q.role), [roles[1], roles[0], ...roles.slice(2)], 'a drag along: moved');
      tap(blk(1)); assert.strictEqual(U.design.gsi, 1, 'picked'); lo('SKETCH, a section picked');
      // its progression from its list: a new one, a copy of the one it plays, given it
      const np = parts().progs.length; tap(findIn('lo.gk', r => r.id === 'lo.gk.prog')); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'genreProg', 'the progressions'); lo('the progressions');
      sheetTap('+ NEW'); assert.deepStrictEqual([parts().progs.length, g().sections[1].prog], [np + 1, np], 'a new progression, the section plays it');
      tap(findIn('lo.gk', r => r.id === 'lo.gk.ch0')); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'genreChord', 'a chord'); lo('a chord');
      sheetTap('MIN'); assert.strictEqual(parts().progs[np].chords[0].q, 'MIN', 'its quality, by a tap'); assert.notStrictEqual(parts().progs[0].chords[0].q, 'MIN', 'the one it was copied from as it was');
      // a theme from its list: a new lead theme, on its grid
      tap(findIn('lo.gk', r => r.id === 'lo.gk.tune2')); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'genreTune'); sheetTap('+ NEW');
      assert.deepStrictEqual([parts().tunes[2].length, g().sections[1].tunes[2]], [2, 1], 'a new lead theme, the section plays it');
      tap(findIn('lo.gk', r => r.cmd === 'design.genre.seq' && r.args && r.args.t === 2 && r.args.v === 0)); assert.strictEqual(U.design.gt, 2, 'the lead\'s grid');
      const lead0 = parts().tunes[2][0].text; C.exec('design.genre.tune.set', { c: 2, k: 1, value: '................' }); U.design.grow = 2; H.frames(1);
      tap(findIn('lo.gk', r => r.cmd === 'design.genre.rows' && r.args.by === -1)); assert.strictEqual(U.design.grow, 1, 'HIGHER'); C.exec('design.genre.rows', { by: 1 }); H.frames(1);
      const grid = findIn('lo.gk', r => r.id === 'lo.gk.grid' && r.h === 8 * 13), RW = A.DESIGN_GENRE.ROWS.slice(2, 9), tapAt = (c, rr) => { const [x, y] = [grid.x + (c + 0.5) * grid.w / 16, grid.y + (rr + 0.5) * grid.h / 8]; H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
      assert(grid, 'the grid, whole on the screen');
      tapAt(3, RW.indexOf('5')); assert.strictEqual(parts().tunes[2][1].text[3], '5', 'a tap: a note in the new theme');
      tapAt(3, RW.indexOf('5')); assert.strictEqual(parts().tunes[2][1].text[3], '.', 'again: a rest'); assert.strictEqual(parts().tunes[2][0].text, lead0, 'theme A as it was');
      // the variations, folded
      tap(findIn('lo.gk', r => r.cmd === 'view.more' && r.args && r.args.id === 'lo.gk.vars'));
      tap(findIn('lo.gk', r => r.cmd === 'design.genre.var.add' && r.args && r.args.kind === 'SHIFT')); assert.deepStrictEqual([g().vars[2].slice(-1)[0].kind, U.design.gv], ['SHIFT', g().vars[2].length], 'SHIFT added by a tap, open'); lo('SKETCH, a variation open');
      // the drums: the bar the section plays, on its grid; UNDO in the header
      tap(findIn('lo.gk', r => r.cmd === 'design.genre.seq' && r.args && r.args.t === 3 && r.args.v === 0)); assert.strictEqual(U.design.gt, 3, 'the drums');
      const dg = findIn('lo.gk', r => r.id === 'lo.gk.grid' && r.h === 8 * 13), dTap = (c, l) => { const [x, y] = [dg.x + (c + 0.5) * dg.w / 16, dg.y + (A.DESIGN_GENRE.LANES.indexOf(l) + 0.5) * dg.h / 8]; H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
      assert(dg, 'the drums\' grid, whole'); const T0 = parts().beats[0].lanes.T || '', hadT = T0[2] || '.'; dTap(2, 'T'); assert.strictEqual((parts().beats[0].lanes.T || '')[2] || '.', hadT === '.' ? 'x' : hadT === 'x' ? 'X' : '.', 'a tap on the drums');
      lo('SKETCH, the drums'); tap(H.hit('lo.gk.undo'), 'UNDO'); assert.strictEqual(parts().beats[0].lanes.T || '', T0, 'UNDO in the header: the hit gone');
      // HEAR: the section alone, made; the draft as it was
      const n = g().sections.length; tap(findIn('lo.gk', r => r.cmd === 'design.genre.hear' && r.args && r.args.i === 1)); for (let i = 0; i < 3; ++i) { H.frames(1); await H.tick(2); }
      assert.deepStrictEqual([M.song.band.genre, g().sections.length], [g().name, n], 'the section heard, the form as it was');
      // every view of it at every width and held upright, scrolled through: no overflow, no overlap, no words over words
      const G = window.S88G; try { for (const { w, h: gh } of V.lo.WIDTHS.map(w => ({ w, h: 200 })).concat(V.lo.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })))) { V.lo.grid = { w, h: gh, d: 2 }; H.frames(1);
        for (const [v, sc] of [['genres', 'lo.gn'], ['sketch', 'lo.gk'], ['rules', 'lo.gs'], ['about', 'lo.ga']]) { C.exec('lo.view', { page: 'genre', v }); for (let y = 0; y < 900; y += 60) { U.lo.scr[sc] = { y, v: 0 }; K.lint.clear(); K.overlaps.clear(); H.frames(1);
          G.texts = []; G.clips = []; H.frames(1); const texts = G.texts; G.texts = null; const words = K.textCheck(texts, K.hits), off = K.hits.filter(h => !h.layer && (h.x + h.w > w + 0.5 || h.y + h.h > gh + 0.5)).map(h => h.id);
          assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], words, off], [[], [], [], []], w + 'x' + gh + ' ' + v + ' at ' + y); } } } } finally { V.lo.grid = null; H.frames(1); }
      // RULES: the study, a must, no repeats; ABOUT: what it is
      view('rules', 'lo.gs'); lo('RULES');
      await A.help.load();
      tap(findIn('lo.gs', r => r.cmd === 'help.open' && r.args?.topic === 'returns'));
      H.frames(2);
      assert(H.texts.some(t => t.s === 'WHEN A TUNE RETURNS'), 'the title stands on its own');
      assert(H.texts.some(t => t.s.includes('Mozart')), 'touch opens the score study at the first example');
      tap(H.hit('lo.hp.back')); H.frames(2);
      assert.strictEqual(U.lo.card, 'genre');
      assert.strictEqual(V.lo.viewOf('genre'), 'rules');
      tap(findIn('lo.gs', r => r.cmd === 'design.genre.must' && r.args && r.args.role === 'CHORUS')); assert.deepStrictEqual(g().must, ['CHORUS'], 'a must by a tap');
      tap(findIn('lo.gs', r => r.cmd === 'design.genre.norep')); assert.strictEqual(g().norep, 1, 'no repeats'); lo('RULES, set');
      view('about', 'lo.ga'); lo('ABOUT'); assert(findIn('lo.ga', r => r.cmd === 'design.genre.year') && findIn('lo.ga', r => r.cmd === 'design.genre.notes'), 'YEAR and NOTES');
      C.exec('lo.view', { page: 'genre', v: 'genres' });
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); U.lo.card = ''; U.lo.sheet = null; U.design.g = null; U.design.gq = ''; U.design.gdirty = 0; U.design.gsi = -1; U.design.gundo = []; U.design.gredo = []; }
  };

  // a genre is a program (spec 54, step 6): ui/spl/genres/NAME.spl in the words of ui/spl/libraries/genres.spl, over the typed commands
  T['design: a factory GENRE is its SPL script: run, it makes the genre; the typed commands; SCRIPT opens it, and yours as it stands'] = async () => {
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..', 'ui'), band = L.band(), g = () => U.design.g;
    const same = (a, b) => { const x = Object.assign({}, a), y = Object.assign({}, b); delete x.order; delete y.order; delete x.own; delete y.own; assert.deepStrictEqual(x, y); };
    for (const name of ['BULGARIAN', 'KHYAL', 'TASNIF', 'POLKA', 'STRING QT', 'HOUSE', 'WALTZ', 'AMBIENT', 'HONKY-TONK']) { // (a family, a genre in 3, a name with a hyphen)
      const file = A.designGenreFile(name); U.design.g = null;
      const r = await A.splRun(fs.readFileSync(path.join(root, 'spl', 'genres', file + '.spl'), 'utf8'));
      assert(r.ok, file + '.spl, line ' + r.line + ': ' + r.error); assert.strictEqual(g().as, name);   // (it opens as yours, made as the factory's is)
      const plays = x => { const q = band.genreParts(x); return [q.progs.map(p => p.chords), q.tunes.map(l => l.map(t => t.text.replace(/^\.+$/, ''))), q.beats, x.then, x.dials, x.melody, x.bassline, x.comping, x.beat, x.flow, x.style, x.tag, x.sounds, x.feel, x.meter, x.key]; };
      assert.deepStrictEqual(plays(g()), plays(band.stellateGenre(name)), name);
    }
    assert.strictEqual(A.designGenreFile('MUSIC HALL'), 'music-hall'); assert.strictEqual(A.designGenreFile('CLUB R&B'), 'club-r_b');
    // the typed commands, as the script and the screen both run them
    C.exec('design.tool', { value: 0 }); H.page('design'); C.exec('design.genre.blank'); H.frames(2);
    C.exec('design.genre.name', { value: 'night bus', family: 'house' }); assert.deepStrictEqual([g().name, g().family, g().parent], ['NIGHT BUS', 'HOUSE', 'HOUSE']);
    C.exec('design.genre.name', { value: 'night bus' }); assert.deepStrictEqual([g().family, g().parent], ['NIGHT BUS', null], 'no family: its own');
    C.exec('design.genre.drums', { value: 'Kx..x..x.x..x..x. O..x...x...x...x.zz S................' }); assert.deepStrictEqual(g().drums, { K: 'x..x..x.x..x..x.', O: '..x...x...x...x.' }, 'the drums typed, an empty lane left out');
    C.exec('design.genre.lane', { lane: 'S', value: '....X' }); assert.strictEqual(g().drums.S, '....X...........', 'a lane fitted to the bar');
    C.exec('design.genre.lane', { lane: 'O', value: '' }); assert(!('O' in g().drums), 'a lane typed empty goes'); assert.strictEqual(C.exec('design.genre.lane', { lane: 'Z', value: 'x' }), false);
    C.exec('design.genre.chords', { c: 0, value: 'i i iv iv i i v iv i i i v', name: 'twelve' }); assert.deepStrictEqual([g().cycles[0], g().cycleNames], [[0, 0, 3, 3, 0, 0, 4, 3, 0, 0, 0, 4], ['TWELVE', null, null]], 'twelve bars, named');
    assert.strictEqual(C.exec('design.genre.chords', { c: 1, value: 'I IX' }), false, 'not a numeral');
    C.exec('design.genre.member', { m: 2, sound: 'FM6:ORGAN', who: 'ORGAN', look: 'KEYS', trim: -6, tone: 2 }); assert.deepStrictEqual([g().sounds[2], g().who[1], g().look[0], g().trim, g().tone], ['FM6:ORGAN', 'ORGAN', 'KEYS', [0, 0, -6, 0], [0, 0, 2, 0]]);
    assert.strictEqual(C.exec('design.genre.member', { m: 0, who: 'NOBODY' }), false, 'the drummer has no chair to name');
    C.exec('design.genre.colour', { m: 3, insert: 'CHOR', amount: 60, mix: 100, chorus: 0, delay: 45, reverb: 35, lfo: 'NONE', depth: 0, sync: 'FREE', pan: 12 });
    assert.deepStrictEqual([g().colour.length, g().colour[3], g().colour[0][0]], [4, ['CHOR', 60, 100, 0, 45, 35, 'NONE', 0, 'FREE', 12], 'OFF'], 'a colour, the others plain');
    const motion = { m: 2, type: 'BBD', low: 25, high: 10 };
    assert.strictEqual(C.exec('design.genre.motion', { ...motion, type: 'UNKNOWN' }), false);
    C.exec('design.genre.motion', motion);
    assert.deepStrictEqual(g().motion, [motion]);
    C.exec('design.genre.motion', { ...motion, type: 'OFF' }); assert(!g().motion);
    C.exec('design.genre.motion', motion);
    C.exec('design.genre.rule', { f: 'glue', value: 6 }); C.exec('design.genre.rule', { f: 'walk', value: 5 }); assert.deepStrictEqual([g().glue, g().walk], [6, 1]);
    C.exec('design.genre.flag', { name: 'ACID', on: true }); C.exec('design.genre.flag', { name: 'ACID', on: true }); C.exec('design.genre.flag', { name: 'ROLLS' }); assert.deepStrictEqual(g().flags, ['ACID', 'ROLLS']);
    C.exec('design.genre.flag', { name: 'ACID' }); assert.deepStrictEqual(g().flags, ['ROLLS'], 'a habit off again');
    C.exec('design.genre.origin', { year: 1988, place: 'A CELLAR', source: 'common' }); C.exec('design.genre.map', { x: 0.25, y: 2 }); C.exec('design.genre.kin', { value: 'house, dub' });
    assert.deepStrictEqual([g().year, g().place, g().yearSource, g().x, g().y, g().placed, g().kin], [1988, 'A CELLAR', 'common', 0.25, 1, 'map', ['HOUSE', 'DUB']]);
    assert.deepStrictEqual(C.argErrors, [], 'the commands took their arguments');
    // SCRIPT: the genre as it stands, as a program that makes it again
    H.frames(2); assert(H.hit('dg.script'), 'SCRIPT beside FROM THE LIBRARY'); lints('GENRE DESIGN, a genre typed');
    const mine = V.clone(g()); await C.exec('design.genre.script'); H.frames(2);
    assert.strictEqual(A.DESIGN_TOOLS[U.design.tool].name, 'SCRIPT'); assert(U.spl.src.includes('genre("NIGHT BUS", "")') && U.spl.src.includes('S: "....X..........."'), 'yours as a script: ' + U.spl.src);
    U.design.g = null; const r2 = await A.splRun(U.spl.src); assert(r2.ok, 'it runs: line ' + r2.line + ' ' + r2.error); same(g(), mine);
    // a factory genre, opened and not yet changed, shows the factory's own script
    C.exec('design.genre.open', { name: 'HOUSE' }); await C.exec('design.genre.script');
    assert.strictEqual(U.spl.src, fs.readFileSync(path.join(root, 'spl', 'genres', 'house.spl'), 'utf8'), 'the factory\'s script');
    C.exec('design.genre.num', { f: 'bpm', value: 131 }); await C.exec('design.genre.script'); assert(U.spl.src.includes('genre("HOUSE MINE", "HOUSE")') && U.spl.src.includes('tempo(131, 0)'), 'changed: as it stands');
    U.design.g = null; U.design.gdirty = 0; U.design.gsel = ''; U.spl.src = ''; C.exec('design.tool', { value: 0 });
  };

  T['design: the headless scripts\' spl and expect lines read as SPL and name commands SPL runs'] = async () => {
    const fs = require('fs'), path = require('path'), SPL = window.S88Spl, host = A.splHost, root = path.join(__dirname, '..', '..');
    const files = ['tests/native', 'tools'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.s88')).map(f => path.join(d, f)));
    const bad = []; let n = 0;
    for (const f of files) fs.readFileSync(path.join(root, f), 'utf8').split('\n').forEach((l, i) => {
      const m = /^(spl|expect) (.*)$/.exec(l); if (!m) return; ++n;
      const pr = SPL.parse(m[1] === 'spl' ? m[2] : 'if not (' + m[2] + ')\nfail "expect"\nend');
      if (!pr.ok) { bad.push(f + ':' + (i + 1) + ' ' + pr.error); return; }
      for (const st of pr.prog) if (st.k === 'cmd') {
        if (!host.has(st.id)) bad.push(f + ':' + (i + 1) + ' no command SPL runs: ' + st.id);
        else { const want = C.get(st.id).args || {}; for (const k of Object.keys(st.args)) if (!(k in want) && k !== 'value') bad.push(f + ':' + (i + 1) + ' ' + st.id + ' takes no ' + k); }
      }
    });
    assert(n > 60, 'the scripts have their spl lines: ' + n);
    assert.deepStrictEqual(bad, []);
  };
  T['design: SCRIPT runs an SPL script as one undo step, and stops at the line that fails'] = async () => {
    const start = V.clone(M.song), SPL = window.S88Spl;
    try {
      H.page('design'); C.exec('design.tool', { value: A.DESIGN_TOOLS.findIndex(t => t.name === 'SCRIPT') }); H.frames(2);
      assert(H.hit('sp.run') && H.hit('sp.src') && H.hit('sp.cmds.0'), 'SCRIPT: RUN, the script and the commands on the page: ' + json(['sp.run', 'sp.src', 'sp.cmds.0'].map(i => !!H.hit(i))) + ' tool ' + U.design.tool); lints('SCRIPT, empty');
      assert(!C.when('spl.run', {}), 'nothing to run yet');
      const bpm0 = M.song.bpm, n0 = Doc.history.length;
      C.exec('spl.text', { value: 'let b = 100\nrepeat 3 as i\n  b = b + i * 5\nend\nsong.bpm value=b\nsay "TEMPO " + song.bpm + ", " + len(song.tracks) + " TRACKS"\nsong.swing value=60' });
      const r = await C.exec('spl.run', {}); H.frames(1);
      assert(M.song.bpm === 115 && M.song.swing === 60, 'the script set the tempo (100 + 0 + 5 + 10) and the swing: ' + M.song.bpm + ' ' + M.song.swing);
      assert.deepStrictEqual(U.spl.out, ['TEMPO 115, ' + M.song.tracks.length + ' TRACKS'], 'SAY reads the song');
      assert(Doc.history.length === n0 + 1 && Doc.history[Doc.history.length - 1].label === 'RUN', 'one undo step, RUN: ' + Doc.history.slice(n0).map(e => e.label));
      Doc.undo(); assert(M.song.bpm === bpm0, 'UNDO takes the whole run back');
      lints('SCRIPT after a run');
      // a refused command: the line and why; what ran before it is still one step
      C.exec('spl.text', { value: 'song.bpm value=130\ndesign.removeNode id="NOPE"\nsong.bpm value=140' });
      await C.exec('spl.run', {}); H.frames(1);
      assert(U.spl.line === 2 && /REFUSED/.test(U.spl.err) && M.song.bpm === 130, 'stopped at line 2, refused: ' + U.spl.line + ' ' + U.spl.err);
      lints('SCRIPT with a line that failed');
      // a mistake in the language: no run at all
      C.exec('spl.text', { value: 'repeat 2\nsay 1' }); await C.exec('spl.run', {});
      assert(U.spl.line === 1 && /WITHOUT END/.test(U.spl.err), 'REPEAT without END: ' + U.spl.err);
      assert.strictEqual(SPL.parse('nope.cmd').ok, true, '(an unknown command is found when it runs)');
      // COMMANDS: a line added for one, its arguments to fill in
      C.exec('spl.text', { value: '' }); C.exec('spl.insert', { id: 'track.select' }); assert.strictEqual(U.spl.src, 'track.select t=0\n', 'COMMANDS adds a line: ' + JSON.stringify(U.spl.src));
      await C.exec('spl.example', {}); assert.strictEqual(U.spl.name, 'examples/first');
      await C.exec('spl.run', {}); assert(!U.spl.err, 'the example runs: ' + U.spl.err);
      // SPL in the app: a library from ui/spl through the app's host, its rhythm drawn as hits on a drum track
      const lib = await A.splRun('use "euclid"\nsay picture(8, 3, 0)\nlet t = 0\nfor tr in song.tracks as i\n  if tr.mode == 3\n    t = i\n    break\n  end\nend\ntrack.select t=t\nfor s in onsets(8, 3, 0)\n  drum.hit pad=0 s=s\nend');
      assert(lib.ok && lib.out[0] === 'X..X..X.' && lib.cmds === 4, 'a library in the app: ' + json(lib));
    } finally { Doc.load(start); C.exec('design.tool', { value: 2 }); H.frames(1); }
  };
  T['design: Script previews Echo on a private DSP and keeps the settings through Use'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, play=L.playBuffer;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      const before=json(M.song), h=Doc.history.length;
      await C.exec('spl.open',{name:'effects/echo'});
      const src=U.spl.src, d=()=>A.effectDraft();
      assert(!A.effectPlan(src+'\nsong.init') && !A.effectPlan('design.new\n'+src));
      H.wait(100); H.frames(2); lints('Echo preview');
      const first=d(); assert(first.hit && first.wet);
      assert(H.texts.some(t=>t.s===first.read.registers.used+'/172 REG'));
      const dsp=window.S88Micro.machine(first.read.prog,32000);
      const ref=dsp.run(first.dry,first.dry,first.values,M.song.bpm,0,M.song.bpm/(15*32000));
      assert.deepStrictEqual(first.wet,[ref.L,ref.R]);
      const beat=Math.round(first.samplesPerBeat);
      assert(first.wet[0].slice(beat,beat+500).some(v=>Math.abs(v)>0.01));
      const heard=[];
      L.playBuffer=(buf,hz)=>{assert.strictEqual(hz,32000); heard.push(buf); return true;};
      H.clickId('sp.effect.dry'); H.clickId('sp.effect.wet');
      assert.strictEqual(heard.length,2);
      assert(heard[0][0].slice(beat).every(v=>Math.abs(v)<1e-6));
      assert(heard[1][0].slice(beat).some(v=>Math.abs(v)>0.001));
      H.clickId('sp.effect.signal'); assert(!d().hit); H.frames(1);
      H.clickId('sp.effect'); assert(d().hit); H.frames(1);
      H.clickId('sp.effect.0'); assert.notStrictEqual(d().values[0],20);
      // A click moves the clock, so the slider's own draft may finish. The one
      // the next knob replaces before any timer runs must not.
      C.exec('spl.effect',{k:0,value:20}); const obsolete=d(); C.exec('spl.effect',{k:1,value:64});
      H.wait(150); assert(!obsolete.wet && d().wet);
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,h);
      await C.exec('spl.run',{});
      assert.strictEqual(U.spl.src,src.replace('knob FEEDBACK = 45','knob FEEDBACK = 64'));
      assert.strictEqual(A.splBuilt().spl,U.spl.src.trimEnd());
      C.exec('design.use');
      assert.deepStrictEqual(A.inserts(M.song.tracks[1])[0].p.slice(0,4),[20,64,60,35]);
      Doc.undo(); Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { L.playBuffer=play; Doc.load(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['design: Stereo scope follows the two sides of Autopan'] = async () => {
    const saved={...U.spl}, design={...U.design};
    try {
      H.page('design');
      await C.exec('spl.open',{name:'effects/autopan'});
      C.exec('spl.effect',{k:0,value:57}); H.wait(600);
      const d=A.effectDraft();
      assert(d.read.face.stereo && d.scopeSamples===Math.round(4*d.samplesPerBeat));
      const energy=(k,q)=>d.wet[k].slice(Math.round(d.samplesPerBeat*q/4),Math.round(d.samplesPerBeat*(q+1)/4))
        .reduce((sum,v)=>sum+v*v,0);
      assert(energy(1,0)>energy(0,0) && energy(0,2)>energy(1,2));
      lints('Autopan stereo');
    } finally { Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Band meters follow the SPL bank count and second input'] = async () => {
    const saved={...U.spl}, design={...U.design}, play=L.playBuffer, heard=[];
    try {
      L.playBuffer=(buf,hz)=>{assert.strictEqual(hz,32000); heard.push(buf); return true;};
      H.page('design');
      for (const [name,count] of [['band-shuffle',7],['chaos-vocoder',32]]) {
        await C.exec('spl.open',{name:'effects/'+name});
        U.spl.src=U.spl.src.replace('let count = 16','let count = '+count);
        C.exec('spl.effect',{}); H.wait(600);
        const d=A.effectDraft(), k=d.read.knobs.indexOf('EVERY');
        assert.strictEqual(V.faceValue(d.read.face.controls[k],0,100),'1 beat');
        assert.strictEqual(V.faceValue(d.read.face.controls[k],75,100),'8 beats');
        assert.ok(d.side && d.wet && d.bandMeter.every(ch=>ch.length===count && ch.some(v=>v>0)));
        C.exec('spl.effect',{side:false}); H.wait(600);
        const own=A.effectDraft();
        assert.ok(!own.side && own.wet && own.bandMeter.every(ch=>ch.length===count && ch.some(v=>v>0)));
        assert.notStrictEqual(d.bandMeter,own.bandMeter);
        H.frames(2);
        const area=H.hit('sp.effect.bands'), wet=own.wet, src=U.spl.src;
        H.click(area.x+area.w-1,area.y+1); H.frames(2);
        assert.strictEqual(own.heardBand,count-1);
        assert.ok(heard.at(-1).every(ch=>ch.length===32000 && ch.some(v=>v!==0) && ch.every(v=>Math.abs(v)<0.181)));
        assert.strictEqual(own.wet,wet);
        assert.strictEqual(U.spl.src,src);
        lints(name);
        H.click(...H.center(H.hit('sp.effect.wet')));
        assert.strictEqual(own.heardBand,undefined);
        assert.strictEqual(heard.at(-1)[0].length,wet[0].length);
      }
    } finally { L.playBuffer=play; Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: SPL labels exact positions on a continuous filter control'] = async () => {
    const saved={...U.spl}, design={...U.design};
    try {
      H.page('design');
      await C.exec('spl.open',{name:'effects/zdf-filter'});
      C.exec('spl.effect',{k:2,value:50}); H.wait(300);
      const d=A.effectDraft(), mode=d.read.face.controls[2];
      assert.deepStrictEqual([0,49,50,51,100].map(n=>V.faceValue(mode,n,100)),['Low','49%','Band','51%','High']);
      assert.strictEqual(A.faceValue(mode,50,100),'50%');
      assert.strictEqual(V.faceValue(mode,1,2),'Band');
      assert.ok(d.wet); lints('ZDF filter');
    } finally { Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Signed waves follow the rate in Script'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      for (const name of ['effects/folder-2x','effects/fuzz-2x']) {
        await C.exec('spl.open',{name}); C.exec('spl.effect',{}); H.wait(300);
        const d=A.effectDraft();
        assert.ok(d.read.face.wave && d.scopeSamples===512 && d.wet[0].some(v=>v<0) && d.wet[0].some(v=>v>0));
        U.spl.src=U.spl.src.replace('BIAS), 2)','BIAS), 4)');
        C.exec('spl.effect',{}); H.wait(300);
        assert.ok(A.effectDraft().read.prog.code.some(c=>c[0]==='BUP' && c[4]===1));
        lints(name);
      }
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Look Comp carries its timing through preview, Mix and Undo'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      await C.exec('spl.open',{name:'effects/look-comp'});
      const before=json(M.song);
      C.exec('spl.effect',{k:1,value:0}); C.exec('spl.effect',{k:3,value:0});
      H.wait(300); lints('Look Comp preview');
      const d=A.effectDraft();
      assert.strictEqual(d.wet[0][48],d.dry[0]);
      for (const c of d.read.face.controls) for (let n=0;n<=100;n++)
        assert.strictEqual(window.S88Spl.knobValue(c,A.faceValue(c,n,100)).value,n);
      H.clickId('sp.effect.apply'); H.frames(2);
      assert.strictEqual(U.page,'mix');
      const slot=A.inserts(M.song.tracks[1])[0], p=M.song.micro[slot.prog];
      assert.strictEqual(window.S88Micro.lateSamples(p,slot.p,48000),72);
      assert.strictEqual(window.S88Micro.lateSamples(p,[60,0,30,100],48000),480);
      lints('Look Comp Mix');
      Doc.undo(); assert.strictEqual(json(M.song),before);
      await C.exec('spl.run');
      const savedProgram=JSON.parse(json(M.song.micro.at(-1)));
      assert.strictEqual(window.S88Micro.lateSamples(savedProgram,savedProgram.defaults,48000),72);
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['design: Formant shows the moving resonances on a fixed frequency scale'] = async () => {
    const start=V.clone(M.song), design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('design.open',{tool:2,value:A.DESIGN_MACHINE.findIndex(m=>m.name==='FORMANT')});
      H.frames(2);
      // The 125 Hz saw only excites whole harmonics. EE and OO both
      // favour its second harmonic, but differ at the second formant.
      for (const [position,expected,second] of [[0,250,2250],[50,750,1125],[100,250,875]]) {
        H.hit('sp.design.0').set(position); H.frames(2); H.wait(600); H.frames(1);
        const {hz,binHz,levels,limit}=A.testSound.draft.spectrum;
        assert.equal(hz*limit,5000);
        const first=levels.slice(0,Math.floor(800/binHz));
        const peak=first.indexOf(Math.max(...first))*binHz;
        assert(Math.abs(peak-expected)<20,'Vowel '+position+' has its first peak at '+peak);
        const band=levels.slice((second-125)/binHz,(second+125)/binHz+1);
        assert.equal(band.indexOf(Math.max(...band))*binHz,125,'Second resonance at '+second);
        lints('Formant frequency scale');
      }
    } finally {Doc.load(start);Object.assign(U.design,design);H.frames(1);}
  };
  T['design: Stiff String shows the measured partials against the selected pitch'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      await C.exec('spl.open',{name:'effects/stiff-string'});
      const before=json(M.song);
      const partial=(k)=>{
        const {hz,binHz,levels}=A.effectDraft().spectrum;
        assert(Math.abs(hz-329.628)<0.01);
        let peak=0;
        for (let i=1;i<levels.length;i++)
          if (Math.abs(i*binHz/hz-k)<0.4 && levels[i]>levels[peak]) peak=i;
        return peak*binHz/hz;
      };
      C.exec('spl.effect',{k:0,value:60});
      for (const stiff of [0,100]) {
        C.exec('spl.effect',{k:2,value:stiff}); H.wait(300); H.frames(2);
        assert(Math.abs(partial(1)-1)<0.01);
        assert(Math.abs(partial(6)-(stiff?6.275:6))<0.025);
        lints('partial spectrum');
      }
      assert.strictEqual(json(M.song),before);
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Diffuser magnifies early reflections and keeps the full audition'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      await C.exec('spl.open',{name:'effects/diffuser'});
      C.exec('spl.effect',{k:3,value:100}); H.wait(300); H.frames(2);
      const d=A.effectDraft();
      assert.strictEqual(d.scopeSamples,5120);
      assert.strictEqual(d.dry.length,80000);
      assert.strictEqual(d.wet[0].length,d.dry.length);
      assert(d.wet[0].some((v,i)=>i>d.scopeSamples && v!==0));
      lints('Diffuser preview');
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Ensemble opens the current DSP revision and preserves earlier copies'] = async () => {
    const original=V.clone(M.song), saved={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      const value=A.DESIGN_MACHINE.findIndex(m=>m.name==='ENSEMBLE');
      M.song.machine={dsp:'B'};
      C.exec('design.tool',{value:2});
      C.exec('design.open',{value});
      const first=U.design.prog;
      C.exec('machine.dsp',{});
      C.exec('design.open',{value});
      const second=U.design.prog;
      assert.notStrictEqual(first,second);
      C.exec('machine.dsp',{});
      for (const [i,source] of [[first,window.S88Micro.PORTED.ENSEMBLE],[second,window.S88Micro.REV_C.ENSEMBLE]]) {
        const p=M.song.micro[i];
        assert.strictEqual(p.spl,source.spl);
        assert.strictEqual(p.about,source.about);
        assert.strictEqual(p.cost,source.cost);
        assert.strictEqual(p.automation,'step');
      }
    } finally { Doc.load(original); Object.assign(U.design,saved); H.frames(1); }
  };
  T['design: Sponsor Duck previews the eighth bar without playing seven bars first'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('song.bpm',{value:120});
      await C.exec('spl.open',{name:'effects/sponsor-duck'});
      C.exec('spl.effect',{k:0,value:100});
      for (const bpm of [120,160]) {
        if (bpm!==120) C.exec('song.bpm',{value:bpm});
        assert(await H.until(()=>A.effectDraft()?.wet));
        const d=A.effectDraft();
        assert.strictEqual(d.wet[0].length,7*60*32000/bpm);
        const gain=beat=>{
          const i=Math.round((beat-28)*d.samplesPerBeat)+23;
          return d.wet[0][i]/d.dry[i];
        };
        assert(gain(30)>0.99 && gain(32)<0.15 && gain(34)>0.98);
        lints('Sponsor Duck '+bpm);
      }
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Ping-Pong previews two long repeats across tempo changes'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('song.bpm',{value:120});
      await C.exec('spl.open',{name:'effects/ping-pong'});
      C.exec('spl.effect',{k:0,value:100});
      for (const bpm of [120,160]) {
        if (bpm!==120) C.exec('song.bpm',{value:bpm});
        assert(await H.until(()=>A.effectDraft()?.wet));
        const d=A.effectDraft(), step=Math.round(4*d.samplesPerBeat);
        assert.strictEqual(d.wet[0].length,Math.round(9*60*32000/bpm));
        assert.strictEqual(d.values[0],100);
        const level=(c,i)=>d.wet[c].slice(i*step,i*step+1024).reduce((s,x)=>s+x*x,0);
        assert(level(0,1)>level(1,1)*10 && level(1,2)>level(0,2)*10);
        lints('Ping-Pong '+bpm);
      }
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Tremolo follows tempo edits across preview blocks'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('song.bpm',{value:120});
      await C.exec('spl.open',{name:'effects/tremolo'});
      C.exec('spl.effect',{k:1,value:100}); H.wait(200); H.frames(2);
      // The test buzz crosses zero at sample 16000. Measure just after it.
      const gain=i=>A.effectDraft().wet[0][i+1]/A.effectDraft().dry[i+1];
      assert(gain(8000)<0.001 && gain(16000)>0.999);
      C.exec('song.bpm',{value:60}); H.wait(200); H.frames(2);
      assert.strictEqual(A.effectDraft().samplesPerBeat,32000);
      assert.strictEqual(A.effectDraft().dry.length,128000);
      assert(gain(16000)<0.001 && gain(32000)>0.999);
      Doc.undo(); H.wait(200); H.frames(2);
      assert(gain(8000)<0.001 && gain(16000)>0.999);
      assert.strictEqual(A.effectDraft().dry.length,64000);
      lints('Tremolo preview');
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); H.frames(1); }
  };
  T['design: Key swell simulates a release and velocity without installing test data'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      const before=json(M.song), draft=()=>A.effectDraft();
      await C.exec('spl.open',{name:'effects/key-swell'}); H.wait(200); H.frames(2);
      lints('Key swell');
      const first=draft();
      assert(first?.wet && first.hold===50 && first.velocity===100 && !H.hit('sp.effect.note'));
      const level=(d,i)=>d.wet[0][i]/d.dry[i];
      assert(level(first,24000)>0.75 && level(first,44000)<0.01);
      H.hit('sp.effect.hold').set(100); H.wait(200); H.frames(2);
      assert(level(draft(),44000)>0.75);
      H.hit('sp.effect.velocity').set(25); H.wait(200); H.frames(2);
      assert.strictEqual(draft().hold,100);
      assert(Math.abs(level(draft(),44000)-25/127)<0.001);
      H.hit('sp.effect.hold').set(0); H.wait(200); H.frames(2);
      assert(draft().wet[0].every(v=>v===0));
      assert.strictEqual(json(M.song),before);
      H.clickId('sp.effect.apply'); H.frames(2);
      assert.strictEqual(M.song.micro[0].spl,first.read.prog.spl);
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['design: Second string previews a track note without changing the insert or song'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      const before=json(M.song), history=Doc.history.length, draft=()=>A.effectDraft();
      await C.exec('spl.open',{name:'effects/string'}); H.wait(200); H.frames(2);
      lints('Second string preview');
      const first=draft();
      assert(first?.wet && first.note===-1 && first.values[3]===100);
      H.hit('sp.effect.note').set(69); H.wait(200); H.frames(2);
      assert.strictEqual(draft().note,69);
      assert.notDeepStrictEqual(draft().wet,first.wet);
      H.clickId('sp.effect.3'); H.wait(200); H.frames(2);
      assert.strictEqual(draft().note,69);
      assert.deepStrictEqual(draft().wet,first.wet);
      H.clickId('sp.effect'); H.wait(200); H.frames(2);
      assert.strictEqual(draft().note,-1);
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,history);
      C.exec('spl.effect',{note:81}); H.wait(200); H.frames(2);
      H.clickId('sp.effect.apply'); H.frames(2);
      assert.strictEqual(U.page,'mix');
      assert.strictEqual(M.song.micro[0].spl,first.read.prog.spl);
      assert.strictEqual(M.song.micro[0].defaults[3],100);
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['design: Duck previews a separate hit across render blocks and installs without the test signal'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      const before=json(M.song), history=Doc.history.length, draft=()=>A.effectDraft();
      await C.exec('spl.open',{name:'effects/duck'}); H.wait(150); H.frames(2);
      lints('Duck preview');
      const first=draft();
      assert(first?.wet && first.side);
      assert.strictEqual(first.side.findIndex(v=>v!==0),16000);
      assert.deepStrictEqual(first.dry.slice(0,16000),first.wet[0].slice(0,16000));
      assert(Math.abs(first.wet[0][16384])<0.3);
      C.exec('spl.effect',{k:1,value:100}); H.wait(150);
      assert(Math.abs(draft().wet[0][24576])<Math.abs(first.wet[0][24576]));
      H.clickId('sp.effect.side'); H.wait(150); H.frames(2);
      assert.strictEqual(draft().side,null);
      assert.deepStrictEqual(draft().dry,draft().wet[0]);
      H.clickId('sp.effect.side'); H.wait(150); H.frames(2);
      assert(draft().side && draft().values[1]===100);
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,history);
      H.clickId('sp.effect.apply'); H.frames(2);
      assert.strictEqual(U.page,'mix');
      assert.strictEqual(H.hit('mx.ikey').get(),0);
      assert(!A.keySource());
      assert.strictEqual(A.inserts(M.song.tracks[1])[0].p[1],100);
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['design: effect preview installs the auditioned program and insert in one edit'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      C.exec('insert.add',{t:1,type:'FILTER'});
      await C.exec('spl.open',{name:'effects/echo'});
      const src=U.spl.src;
      await C.exec('spl.run');
      await C.exec('spl.open',{name:'effects/echo'});
      C.exec('spl.effect',{k:1,value:78});
      assert(!C.when('spl.applyEffect',{}));
      H.wait(150); lints('add effect');
      const before=json(M.song), h=Doc.history.length, i=M.song.micro.length;
      assert(i>0 && A.effectDraft()?.wet);
      H.clickId('sp.effect.apply'); H.frames(2);
      assert.strictEqual(U.page,'mix');
      assert.strictEqual(Doc.history.length,h+1);
      const inserts=A.inserts(M.song.tracks[1]);
      assert.deepStrictEqual(inserts.map(x=>x.type),['FILTER','USER']);
      assert.strictEqual(U.mix.slot,1);
      assert.strictEqual(inserts[1].prog,i);
      assert.strictEqual(inserts[1].p[1],78);
      assert.strictEqual(M.song.micro[i].defaults[1],78);
      assert.notStrictEqual(M.song.micro[i].name,M.song.micro[i-1].name);
      assert.strictEqual(U.spl.src,src.replace('knob FEEDBACK = 45','knob FEEDBACK = 78'));
      assert.strictEqual(M.song.micro[i].spl,U.spl.src.trimEnd());
      assert(!A.effectDraft() && !C.when('spl.applyEffect',{}));
      const after=json(M.song);
      Doc.undo(); assert.strictEqual(json(M.song),before);
      Doc.redo(); assert.strictEqual(json(M.song),after);
      C.exec('insert.add',{t:1,type:'FILTER'});
      H.page('design'); await C.exec('spl.open',{name:'effects/echo'});
      H.wait(150); lints('full inserts');
      const full=json(M.song);
      assert.strictEqual(C.whyNot('spl.applyEffect',{}),'Track inserts full');
      C.exec('spl.applyEffect'); assert.strictEqual(json(M.song),full);
      V.selectTrack(2); assert(C.when('spl.applyEffect',{}));
      C.exec('spl.text',{value:src+'\nsong.init'});
      assert(!C.when('spl.applyEffect',{}));
      C.exec('spl.applyEffect'); assert.strictEqual(json(M.song),full);
      const micro=Array.from({length:64},(_,i)=>({...V.clone(M.song.micro[0]),name:'FX '+i}));
      Doc.load({...V.clone(M.song),micro}); V.selectTrack(2);
      await C.exec('spl.open',{name:'effects/echo'}); H.wait(150);
      assert.strictEqual(C.whyNot('spl.applyEffect',{}),'Design bank full');
      const blocked=json(M.song);
      C.exec('spl.applyEffect'); assert.strictEqual(json(M.song),blocked);
    } finally {
      Doc.load(original); Object.assign(U.mix,mix); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1);
    }
  };
  T['design: effect preview scrolls to knob sixteen and preserves the source comment'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); C.exec('design.tool',{value:6});
      const src=['effect BANK',...Array.from({length:16},(_,k)=>'  knob K'+k+' # input '+k),
        '  left = left * K15','  right = right * K0','end'].join('\n');
      C.exec('spl.text',{value:src}); C.exec('spl.effect',{}); H.frames(2);
      const d=()=>A.effectDraft(); assert(d());
      V.scriptField().goToLine(18); H.frames(2); assert(H.hit('sp.effect.15.line'));
      V.scriptField().goToLine(19); H.frames(2); assert(H.hit('sp.effect.0.line'));
      K.cancelEdit(); H.frames(1);
      for (let i=0;i<16 && !H.hit('sp.effect.15');i++) { H.clickId('sp.effect.scroll.dn'); H.frames(1); }
      lints('sixteen knobs');
      const bar=H.hit('sp.effect.15'); assert(bar);
      H.click(bar.x+bar.w*0.75,bar.y+bar.h/2); H.frames(1);
      const last=d().values[15]; assert(last>60 && H.hit('sp.effect.15'));
      C.exec('song.bpm',{value:90}); H.wait(120); assert.strictEqual(d().bpm,90);
      assert.strictEqual(d().values[15],last);
      await C.exec('spl.run'); assert.strictEqual(U.spl.src,src.replace('K15 #','K15 = '+last+' #'));
      C.exec('spl.effect',{}); const pending=d();
      C.exec('spl.text',{value:src}); H.wait(100); assert(!d() && !pending.wet);
    } finally { Doc.load(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['design: Script prints a private voice, hears the drawbars and keeps the settings on Use'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, play=L.playBuffer;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('track.select',{t:1}); U.op=0;
      const before=json(M.song), h=Doc.history.length;
      await C.exec('spl.open',{name:'voices/organ'});
      const d=()=>A.voiceDraft(), bars=()=>V.tableLo.harmonics(A.voiceCycle(d()));
      const loud=()=>bars().flatMap((v,i)=>v>0.05?[i+1]:[]);
      assert(d(),U.spl.err); H.frames(2); lints('private organ');
      assert.deepStrictEqual(d().program.graph,window.S88Micro.VOICES.ORGAN.graph);
      assert.deepStrictEqual(V.voiceSettings(d()).map(o=>o.k),[1,3,2,0]);
      assert.deepStrictEqual(loud(),[1,2,3]);
      const first=d().frames;
      H.clickId('sp.voice.0'); H.frames(1);
      assert.strictEqual(d().frames,first);
      assert.deepStrictEqual(loud(),[1,2,3,4,6,8]);
      await C.exec('spl.voice',{k:1,value:0});
      assert.notStrictEqual(d().frames,first);
      assert.deepStrictEqual(loud(),[2,3,4,6,8]);
      let sound;
      L.playBuffer=([buf],hz)=>{assert.strictEqual(hz,32000); sound=buf; return true;};
      H.clickId('sp.voice.hear');
      assert.strictEqual(sound.length,32000); assert(Math.abs(sound[0])+Math.abs(sound.at(-1))===0);
      const cycle=A.voiceCycle(d());
      assert(cycle.every((v,i)=>Math.abs(v*0.3-sound[i+256])<1e-6));
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,h);
      await C.exec('spl.voice',{}); assert.deepStrictEqual(loud(),[1,2,3]);
      await C.exec('spl.voice',{k:0,value:75}); await C.exec('spl.voice',{k:2,value:28});
      const wave=d().frames;
      await C.exec('spl.run',{});
      const p=A.splBuilt(); assert(p,U.spl.err);
      assert.deepStrictEqual(p.defaults,[75,100,28,100]);
      assert.strictEqual(Doc.history.length,h+1); assert(!d());
      const rebuilt=await A.buildVoice(A.designText(p));
      assert(rebuilt.program,rebuilt.result.error); assert.deepStrictEqual(rebuilt.program.defaults,p.defaults);
      assert.deepStrictEqual(A.designVoiceFrames(rebuilt.program),wave);
      C.exec('design.use'); assert.strictEqual(A.patch().ops[0].pos,95);
      assert.strictEqual(M.song.tables.at(-1).frames.length,16);
      Doc.undo(); Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { L.playBuffer=play; Doc.load(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['design: voice preview prints on the chosen operator in one undo and avoids ROM names'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, table={...U.table}, op=U.op;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); V.selectTrack(1);
      await C.exec('spl.open',{name:'voices/organ'});
      C.exec('spl.text',{value:U.spl.src.replace('value="ORGAN"','value="'+D.romTables()[0].name+'"')});
      await C.exec('spl.voice',{});
      await C.exec('spl.voice',{k:0,value:75}); await C.exec('spl.voice',{k:1,value:68});
      const d=A.voiceDraft(), frames=d.frames.map(D.frameToB64);
      C.exec('track.mode',{v:3});
      assert.strictEqual(A.voiceDraft(),d);
      assert.strictEqual(C.whyNot('spl.applyVoice',{}),'Choose a synth track');
      const blocked=json(M.song);
      C.exec('spl.applyVoice'); assert.strictEqual(json(M.song),blocked);
      C.exec('track.mode',{v:1});
      assert.strictEqual(d.program.name,D.romTables()[0].name);
      U.op=0; H.frames(2); lints('select a destination');
      H.clickId('sp.voice.op1'); H.frames(1); assert.strictEqual(U.op,1);
      const before=json(M.song), h=Doc.history.length, originalA=json(A.patch().ops[0]);
      U.table.aim=true;
      H.clickId('sp.voice.apply'); H.frames(2);
      assert.strictEqual(U.page,'table'); assert(!U.table.aim);
      assert.strictEqual(Doc.history.length,h+1);
      const printed=M.song.tables.at(-1), b=A.patch().ops[1];
      assert.strictEqual(json(A.patch().ops[0]),originalA);
      assert.strictEqual(b.type,'TABLE'); assert.strictEqual(b.table,printed.name);
      assert(!D.romTables().some(t=>t.name===printed.name));
      assert.strictEqual(b.pos,95);
      assert.strictEqual(D.tableSets(M.song)[U.table.set].user,printed);
      assert.strictEqual(U.table.frame,11); assert.strictEqual(U.table.view,1);
      assert.deepStrictEqual(printed.frames,frames);
      assert.strictEqual(M.song.micro[printed.design].defaults[1],68);
      assert(!H.hit('tb.wp.leg0') && !H.hit('tb.sp.leg0'));
      assert(!A.voiceDraft() && !C.when('spl.applyVoice',{}));
      const after=json(M.song);
      Doc.undo(); assert.strictEqual(json(M.song),before);
      Doc.redo(); assert.strictEqual(json(M.song),after);
      H.page('design'); V.selectTrack(0); U.pad=2; U.op=0;
      await C.exec('spl.open',{name:'voices/sine'});
      const drums=json(M.song);
      C.exec('spl.applyVoice');
      assert.strictEqual(M.song.tracks[0].kit[2].ops[0].table,M.song.tables.at(-1).name);
      Doc.undo(); assert.strictEqual(json(M.song),drums);
      const tables=Array.from({length:64},(_,i)=>({name:'SET '+i,frames:[frames[0]]}));
      Doc.load({...V.clone(M.song),tables}); V.selectTrack(1); H.page('design');
      await C.exec('spl.open',{name:'voices/sine'});
      assert.strictEqual(C.whyNot('spl.applyVoice',{}),'Wavetable bank full');
      const full=json(M.song); C.exec('spl.applyVoice'); assert.strictEqual(json(M.song),full);
    } finally {
      Doc.load(original); Object.assign(U.spl,saved); Object.assign(U.design,design); Object.assign(U.table,table); U.op=op; H.frames(1);
    }
  };
  T['design: voice preview refuses unrelated commands and expires with its source'] = async () => {
    const saved={...U.spl}, design={...U.design}, before=json(M.song), h=Doc.history.length;
    try {
      const {src}=await A.splOpen('voices/pulse');
      const state=json(U.design);
      for (const extra of ['song.init','design.use','design.new','design.add type="BAD"','design.param id="w" name="bad" value=1','design.wire from="w" to="out" in=12 out=0','design.formula id="w" value="A"']) {
        const r=await A.buildVoice(src+'\n'+extra);
        assert(!r.result.ok && !r.program,extra);
      }
      const pending=C.exec('spl.voice',{});
      C.exec('spl.text',{value:src+'\n# next'});
      await pending; assert(!A.voiceDraft());
      await C.exec('spl.voice',{}); assert(A.voiceDraft());
      C.exec('spl.text',{value:src}); assert(!A.voiceDraft());
      assert.strictEqual(json(M.song),before); assert.strictEqual(json(U.design),state); assert.strictEqual(Doc.history.length,h);
    } finally { Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['design: factory voices match editable SPL and the organ survives a source edit'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro;
    try {
      await C.exec('song.init', {}, { confirmed: true });
      H.page('design');
      for (const name of A.splFiles.voices) {
        const o = await A.splOpen('voices/' + name);
        assert(o.ok); const result = await A.splRun(o.src); assert(result.ok, result.error);
        const voice = M.song.micro[U.design.prog];
        assert.deepStrictEqual(voice.graph, MC.VOICES[voice.name].graph, name + ' matches the menu');
        assert(MC.verify(voice.wave).ok);
      }
      const index = M.song.micro.findIndex(p => p.name === 'ORGAN');
      C.exec('design.prog', { value: index });
      const original = M.song.micro[index], text = A.designText(original);
      const edited = await A.designFromText(text.replace('label="Upper"', 'label="Overtones"'));
      assert(edited.ok, edited.error); const voice = M.song.micro[index];
      assert.strictEqual(voice.graph.controls[0].label, 'Overtones');
      assert.deepStrictEqual(voice.wave, original.wave);
      assert.strictEqual(voice.cost, original.cost);
      assert.strictEqual(MC.VOICES.ORGAN.graph.controls[0].label, 'Upper');
      H.frames(2); lints('edited organ');
    } finally { Doc.load(start); H.frames(2); }
  };
  T['design: SPL controls on the small screen keep the same labels, scales and bindings'] = async () => {
    const start = V.clone(M.song), oldOp = U.op, scr = U.lo.scr;
    const show = (page, v) => {
      C.exec('lo.tab', { tab: page === 'mix' ? 'mix' : 'more' });
      if (page !== 'mix') C.exec('lo.card', { card: page });
      C.exec('lo.view', { page, v }); H.frames(2);
    };
    const find = (list, cmd, label, matches) => {
      V.lo.scrollBy(list, -3000);
      for (let i = 0; i < 50; i++) {
        H.frames(2);
        const hit = K.hits.find(h => h.cmd === cmd && matches(h.args || {}) && h.w > 0 && h.h >= 16);
        if (hit && H.texts.some(t => t.s === label)) return hit;
        V.lo.scrollBy(list, 20);
      }
      assert.fail('No ' + label + ' in ' + list + ' for ' + cmd);
    };
    try {
      await C.exec('song.init', {}, { confirmed: true });
      for (const path of ['racks/east', 'effects/echo', 'pictures/rings']) {
        const o = await A.splOpen(path), r = await A.splRun(o.src); assert(r.ok, r.error);
        if (path === 'effects/echo') C.exec('design.use');
      }
      V.selectTrack(1); U.op = 0; U.lo.scr = {};
      C.exec('view.lores', { on: 1 }); H.frames(2);
      show('sound', 'op');
      const pos = find('lo.op', 'op.value', 'Brightness', a => a.key === 'pos');
      assert.strictEqual(pos.fmt(127), '100%');
      const pulse = find('lo.op', 'op.rackKnob', 'Pulse', a => a.n === 1);
      assert.strictEqual(pulse.fmt(100), '96%');
      H.click(pulse.x + pulse.w * 0.75, pulse.y + pulse.h / 2); H.frames(2);
      assert(Math.abs(A.liveDesignOf(0).defaults[1] - 75) < 2);
      show('mix', 'inserts');
      // (Delay, Repeats and Tone are the echo's SETTING cube, by its `cube` line: its axes say them in the same units)
      const fc = V.fxCube({ t: 1, slot: 0 }); assert(fc, 'the echo\'s cube on the small screen');
      const [time] = A.fxAxes(M.song, A.inserts(M.song.tracks[1])[0], V.insertBadge(A.inserts(M.song.tracks[1])[0]).face);
      assert.strictEqual(time.fmt(20), '4/16');
      // by touch: EXPAND, a tap on DELAY (a STEP axis: its divisions to pick), a tap on the one wanted
      for (let i = 0; i < 12 && !H.hit('lo.mx.ic.t0'); ++i) { V.lo.scrollBy('lo.mx.in', 30); H.frames(1); } /* (the echo's face is its picture, EXPAND beside it) */
      C.exec('cube.focus', { id: 'lo.mx.ic' }); H.frames(2); const f0 = H.hit('lo.mx.ic.fx.f0'); assert(f0 && f0.picks, 'DELAY by touch: its divisions');
      H.click(...H.center(f0)); H.frames(2); const want = K.menu ? K.menu.opts.indexOf(time.fmt(50)) : -1; assert(want >= 0, 'the list has ' + time.fmt(50));
      H.click(...H.center(K.hits.find(h => h.menuItem === want))); H.frames(2);
      assert.strictEqual(time.fmt(A.inserts(M.song.tracks[1])[0].p[0]), time.fmt(50), 'tapped: its division'); H.clickId('lo.mx.ic.fx.back'); H.frames(1);
      const rep = find('lo.mx.in', 'insert.param', 'Echo', a => a.k === 3); assert(rep, 'the rest under it');
      show('vid', 'chan');
      const density = find('lo.vd.chan', 'vid.knob', 'Density', a => a.j === 0);
      assert.strictEqual(density.fmt(255), '100%');
      H.click(density.x + density.w * 0.5, density.y + density.h / 2); H.frames(2);
      assert(Math.abs(A.vid.knobs(M.song, 0)[0] - 128) < 2);
      C.exec('design.control', { k: 0, scale: 'switch', label: 'Rings', group: 'Pattern' });
      H.frames(2);
      const toggle = K.hits.find(h => h.cmd === 'vid.knob' && h.args.j === 0 && h.kind === 'button');
      assert(toggle, 'Rings becomes a button');
      H.clickId(toggle.id); H.frames(2);
      assert.strictEqual(A.vid.knobs(M.song, 0)[0], 0);
      // Channel source and effect read the same register. Keep the source label and both uses in the tip.
      C.exec('design.open', { value: A.DESIGN_PIC_OWN.findIndex(o => o.name === 'MIRROR') });
      C.exec('design.add', { type: 'SETTING', id: 'height', x: 20, y: 300 });
      C.exec('design.wire', { from: 'height', out: 0, to: 'rd', in: 1 });
      C.exec('design.control', { k: 0, label: 'Height' }); C.exec('design.use'); H.frames(2);
      const shared = A.vid.knobList(M.song, 0)[0];
      assert.strictEqual(shared.label, 'Rings'); assert(shared.tip.includes('Height in MIRROR'), shared.tip);
      const knobs = Array.from({ length: 16 }, (_, k) => '  knob K' + k + ' = 50').join('\n');
      const many = await A.splRun('effect MANY\n' + knobs + '\n  group "Output controls"\n  control K15 "Output amplitude" linear 0 100 "%"\n  left = left * K15\nend\ndesign.use');
      assert(many.ok, many.error); show('mix', 'inserts');
      const last = find('lo.mx.in', 'insert.param', 'Output amplitude', a => a.k === 15);
      assert.strictEqual(last.fmt(75), '75%');
      const tail = find('lo.mx.in', 'insert.param', 'K14', a => a.k === 14);
      H.click(tail.x + tail.w * 0.25, tail.y + tail.h / 2); H.frames(2);
      assert(Math.abs(A.inserts(M.song.tracks[1]).at(-1).p[14] - 25) < 2);
    } finally {
      C.exec('lo.card', { card: '' }); C.exec('view.lores', { on: 0 }); U.lo.scr = scr; U.op = oldOp; Doc.load(start); H.frames(2);
    }
  };
  T['design: SPL draft previews grouped controls without executing the score'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      H.page('design');
      const o = await A.splOpen('racks/east');
      const r = await A.splRun(o.src); assert(r.ok, r.error);
      C.exec('design.view', { value: 2 }); U.design.sel = ''; H.frames(2);
      const i = U.design.prog, src = A.designText(M.song.micro[i]);
      const before = json(M.song), steps = Doc.history.length;
      const swapped = src.replace(/(design\.control k=0.*)\n(design\.control k=1.*)/, '$2\n$1')
        .replace('label="Pulse"', 'label="Width"').replace('group="Filter"', 'group="Oscillator"');
      const preview = value => { C.exec('design.textDraft', { value }); H.frames(2); };
      preview(swapped + '\nsong.bpm value=47');
      assert(!H.hit('dz.voice.pos') && H.texts.some(t => t.s === 'Width'), 'draft is read-only');
      lints('grouped preview');
      preview(swapped.replace('low=50', 'low=120'));
      assert(H.texts.some(t => t.s.includes('Check the knob')), 'bad range is visible');
      preview(swapped + '\nrepeat 4');
      assert(H.texts.some(t => t.s.includes('highlighted')), 'incomplete draft');
      assert.strictEqual(json(M.song), before); assert.strictEqual(Doc.history.length, steps);
      C.exec('design.textRevert'); H.frames(2);
      assert(H.hit('dz.voice.pos').y < H.hit('dz.voice.rk1').y);
      preview(swapped); await C.exec('design.text', {}); H.frames(2);
      assert(!U.design.terr, U.design.terr);
      assert(H.hit('dz.voice.pos').y > H.hit('dz.voice.rk1').y);
      assert.strictEqual(json(M.song.micro[i].wave), json(JSON.parse(before).micro[i].wave));
      assert(A.designText(M.song.micro[i]).indexOf('k=1 label=') < A.designText(M.song.micro[i]).indexOf('k=0 label='));
      H.page('sound'); H.frames(2); lints('reordered Sound');
      assert(H.hit('op0.pos').y > H.hit('op0.rk1').y);
      Doc.undo(); H.frames(2); assert(H.hit('op0.pos').y < H.hit('op0.rk1').y);
    } finally { U.design.view = 0; U.design.text = null; K.edit = null; Doc.load(start); H.frames(1); }
  };
  T['design: revise a live SPL effect with all 64 slots occupied, no scratch slot or partial edits'] = async () => {
    const start = V.clone(M.song), old = {...U.spl};
    try {
      await C.exec('song.init', {}, {confirmed:true});
      const {src} = await A.splOpen('effects/tremolo');
      const r = await A.splRun(src); assert(r.ok, r.error);
      const seed = M.song.micro[0];
      const bank = Array.from({length:64}, (_,i) => ({...V.clone(seed),name:'PULSE '+i}));
      Doc.load({...V.clone(M.song),micro:bank}); V.selectTrack(1);
      C.exec('design.prog',{value:63}); C.exec('design.use');
      C.exec('insert.param',{t:1,slot:0,k:1,value:81});
      const before = json(M.song), h = Doc.history.length;
      const revised = src.replace('knob DEPTH = 65','knob DEPTH = 38').replace('"Pulse"', '"Speed"');
      for (const bad of [revised+'\nsong.bpm value=91', revised+'\n'+src, revised.replace('knob RATE','knob DEPTH')]) {
        const failed = await A.designFromText(bad);
        assert(!failed.ok && failed.error);
        assert.strictEqual(json(M.song),before);
        assert.strictEqual(Doc.history.length,h);
      }
      const full = await A.designFromText(revised,true);
      assert(!full.ok && full.error.includes('full'));
      assert.strictEqual(json(M.song),before);
      const done = await A.designFromText(revised); assert(done.ok,done.error);
      assert.strictEqual(Doc.history.length,h+1);
      assert.strictEqual(M.song.micro.length,64);
      const p = M.song.micro[63];
      assert.strictEqual(p.name,'PULSE 63'); assert.strictEqual(p.defaults[1],38);
      assert.strictEqual(V.effectFace(p).controls[0].label,'Speed');
      const it = A.inserts(M.song.tracks[1])[0];
      assert.strictEqual(it.prog,63); assert.strictEqual(it.p[1],81);
      assert.deepStrictEqual(S.validate(M.song),[]);
      Doc.undo(); assert.strictEqual(json(M.song),before);
      Doc.redo(); assert.strictEqual(M.song.micro[63].defaults[1],38);
    } finally { Object.assign(U.spl,old); Doc.load(start); }
  };

  T['design: deleting an effect keeps every track, pad and group pointed at its own program'] = async () => {
    const start = V.clone(M.song), old = {...U.spl};
    try {
      await C.exec('song.init', {}, {confirmed:true});
      const src = (await A.splOpen('effects/tremolo')).src;
      const name = 'ABCDEFGHIJKLMNOPQRSTUVWX';
      const long = src.replace('effect TREMOLO', 'effect ' + name);
      for (const text of [long, long, src]) {
        const r = await A.splRun(text); assert(r.ok, r.error);
      }
      assert.deepStrictEqual(M.song.micro.map(p => p.name), [name,name.slice(0,22)+' 2','TREMOLO']);
      C.exec('group.add');
      const owners = [{t:1},{t:0,pad:0},{t:0,pad:1},{g:0},{g:0}];
      const addresses = [2,1,2,1,2];
      owners.forEach((a, k) => {
        C.exec('design.prog',{value:addresses[k]});
        C.exec('insert.add',{...a,type:'USER'});
      });
      C.exec('insert.param',{g:0,slot:1,k:1,value:83});
      C.exec('insert.bypass',{t:0,pad:1,slot:0});
      const slots = () => owners.map((a,k) => A.insList(M.song,a)[k===4 ? 1 : 0]);
      assert.deepStrictEqual(slots().map(x=>x.prog),addresses);
      const before = V.clone(slots()), h = Doc.history.length;
      C.exec('design.prog',{value:1}); await C.exec('design.remove',{}, {confirmed:true});
      assert.strictEqual(Doc.history.length,h+1);
      assert.deepStrictEqual(slots(),before.map(x=>({...x,prog:x.prog===1?-1:1})));
      assert.strictEqual(M.song.micro[slots()[2].prog].name,'TREMOLO');
      assert.deepStrictEqual(S.validate(M.song),[]);
      Doc.undo(); assert.deepStrictEqual(slots(),before);
      assert.strictEqual(M.song.micro.length,3);
      Doc.redo(); assert.deepStrictEqual(slots().map(x=>x.prog),[1,-1,1,-1,1]);
    } finally { Object.assign(U.spl, old); Doc.load(start); }
  };

  T['design: the Mix pencil follows each copy of a shared effect on a track, pad or group'] = async () => {
    const start=V.clone(M.song), old=V.clone(U.mix.sel || null);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const o=await A.splOpen('effects/tremolo'), result=await A.splRun(o.src);
      assert(result.ok,result.error);
      const t=M.song.tracks.findIndex(tr=>tr.mode===3);
      V.selectTrack(t);
      C.exec('design.use'); C.exec('design.use');
      C.exec('group.add');
      const owners=[{t,slot:0},{t,slot:1},{t,pad:2,slot:0},{g:0,slot:0}];
      for (const {slot,...a} of owners.slice(2)) C.exec('insert.add',{...a,type:'USER'});
      const copy=i=>A.insList(M.song,owners[i])[owners[i].slot];
      const values=()=>owners.map((a,i)=>copy(i).p[0]);
      owners.forEach((a,i)=>C.exec('insert.param',{...a,k:0,value:10+i*20}));
      assert.deepStrictEqual(values(),[10,30,50,70]);
      for (const i of [1,2,3]) {
        H.page('mix'); C.exec('mix.slot',owners[i]); H.frames(2);
        H.clickId('mx.iedit'); H.frames(2); lints('copy '+i);
        const original=A.designText(M.song.micro[0]), edited=original.replace('"Pulse"','"Speed"');
        const before=json(M.song), n=Doc.history.length;
        if (i===1) {
          const pending=A.designFromText(edited,true);
          C.exec('mix.slot',owners[0]);
          assert(!(await pending).ok);
          assert.strictEqual(json(M.song),before);
          C.exec('mix.slot',owners[i]); H.frames(1);
        }
        C.exec('design.textDraft',{value:edited}); H.frames(2);
        H.clickId('dz.only');
        assert(await H.until(()=>M.song.micro.length===2));
        assert.strictEqual(Doc.history.length,n+1);
        assert.strictEqual(A.designText(M.song.micro[1]),edited);
        assert.strictEqual(A.designText(M.song.micro[0]),original);
        assert.deepStrictEqual(owners.map((a,j)=>copy(j).prog),owners.map((a,j)=>+(i===j)));
        assert.deepStrictEqual(values(),[10,30,50,70]);
        const after=json(M.song);
        Doc.undo(); assert.strictEqual(json(M.song),before);
        Doc.redo(); assert.strictEqual(json(M.song),after);
        assert.strictEqual(U.design.prog,1);
        Doc.undo(); H.frames(2); assert.strictEqual(U.design.prog,0);
        assert.strictEqual(H.hit('dz.target').get(),i);
        assert.strictEqual(H.hit('dz.live.0').get(),values()[i]);
        assert.strictEqual(!!H.hit('dz.preview.0'),i===1);
        assert.strictEqual(!!H.hit('dz.route.2'),i!==1);
        H.clickId('dz.live.on'); H.frames(1);
        assert.deepStrictEqual(owners.map((a,j)=>copy(j).on===0),owners.map((a,j)=>j===i));
        Doc.undo(); H.frames(1);
        H.hit('dz.live.0').set(91); H.frames(1);
        const expected=[10,30,50,70]; expected[i]=91;
        assert.deepStrictEqual(values(),expected);
        Doc.undo(); H.frames(1);
        assert.deepStrictEqual(values(),[10,30,50,70]);
      }
      const src=A.designText(M.song.micro[U.design.prog]);
      C.exec('design.textDraft',{value:src.replace('"Pulse"','"Rate"')}); H.frames(2);
      assert(H.texts.some(t=>t.s==='1.32x'),'draft shows the group setting');
      C.exec('design.textRevert'); H.frames(2);
      H.clickId('dz.target'); H.frames(1);
      assert.strictEqual(K.menu.opts.length,4);
      H.click(...H.center(K.hits.find(h=>h.menuItem===1))); H.frames(2);
      assert.strictEqual(H.hit('dz.live.0').get(),30);
      assert.strictEqual(U.mix.slot,1);
      assert(H.hit('dz.preview.0'));
      H.hit('dz.target').set(3); H.frames(1);
      C.exec('design.use'); H.frames(1);
      assert.strictEqual(U.mix.sel,null);
      assert.strictEqual(H.hit('dz.live.on').args.slot,2);
    } finally { U.mix.sel=old; K.menu=null; Doc.load(start); H.frames(1); }
  };
  T['design: Input B in a live SPL effect follows the selected insert and undo'] = async () => {
    const start=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      H.page('design');
      const result=await A.splRun(`effect "Listen"
  knob Gain = 50
  if hasInputB
    left = inputB * Gain
  end
end`);
      assert(result.ok,result.error);
      C.exec('design.use'); H.page('mix'); H.frames(2);
      H.clickId('mx.iedit'); H.frames(2); lints('live B');
      const picker=H.hit('mx.ikey');
      assert(picker && picker.tip.includes('choose a track'));
      picker.set(1); H.frames(2);
      assert.strictEqual(H.hit('mx.ikey').get(),1);
      H.page('mix'); H.frames(2);
      assert.strictEqual(H.hit('mx.ikey').get(),1);
      assert(A.keySource());
      Doc.undo(); H.frames(2);
      assert(!A.keySource());
    } finally { K.menu=null; Doc.load(start); H.frames(1); }
  };
  T['design: Mix keeps all sixteen SPL controls, key and program above the keyboard'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed:true });
      H.page('mix');
      for (const n of [1,5,8,9,12,13,15,16]) {
        const knobs = Array.from({length:n}, (_,k)=>'  knob K'+k+' = '+k*6).join('\n');
        const last = n-1;
        const src = 'effect "Panel '+n+'"\n'+knobs+'\n  control K'+last+' "Output amplitude" linear 0 100 "%"\n  left = left * K'+last+'\nend';
        const r = await A.splRun(src); assert(r.ok,r.error);
        if (n===1) C.exec('design.use');
        else C.exec('insert.prog',{t:U.track,slot:0,value:U.design.prog});
        H.page('mix'); H.frames(2);
        lints(n+' knobs');
        for (const id of ['mx.iprog','mx.iedit','mx.ikey','mx.imix']) assert(H.hit(id),id);
        // (three or more: the first three are the effect's SETTING cube, its point; the rest bars beside it)
        const cube = n >= 3 ? [0,1,2] : [], first = n >= 3 ? 3 : 0;
        if (n >= 3) assert.deepStrictEqual(V.fxCube({t:U.track,slot:0}).point.map(b => b.fmt(b.get())), ['0','6','12'], 'the first three the cube\'s point');
        for (let k=0;k<n;k++) if (!cube.includes(k)) assert.strictEqual(H.hit('mx.ip'+k).get(),k*6); else assert(!H.hit('mx.ip'+k), 'K'+k+' on the cube');
        assert(!H.hit('mx.ip'+n),'only controls declared by the program');
        if (n>1 && last!==first) assert(H.hit('mx.ip'+last).x < H.hit('mx.ip'+first).x);
      }
      const slot = () => A.inserts(M.song.tracks[U.track])[0];
      const before = V.clone(slot()), h = H.hit('mx.ip14');
      H.drag(...H.center(h),h.x + h.w/4,h.y+h.h/2); H.frames(1);
      assert(Math.abs(slot().p[14]-25)<2);
      assert.strictEqual(slot().p[15],90);
      Doc.undo(); H.frames(1); assert.deepStrictEqual(slot(),before);
      H.wait(500); H.dbl(...H.center(H.hit('mx.ip15')));
      assert.strictEqual(slot().p[15],90);
    } finally { Doc.load(start); H.frames(1); }
  };
  T['design: script links only open shipped files and preserve edits'] = async () => {
    const saved={...U.spl}, design={...U.design};
    try {
      H.page('design'); U.spl.src='';
      const before=json(M.song);
      await A.openScriptAddress('voices/organ',()=>false);
      assert.equal(U.spl.src,'');
      await A.openScriptAddress('voices/organ',()=>true); H.frames(2);
      assert.equal(A.scriptAddress(),'voices/organ'); assert.equal(A.testSound.voice.program.name,'ORGAN');
      await A.openScriptAddress('macros/private',()=>true);
      assert.equal(A.scriptAddress(),'voices/organ');
      await A.openScriptAddress('effects/zdf-ladder',()=>true); H.frames(2);
      assert.equal(A.testSound.draft.read.name,'ZDF LADDER');
      C.exec('spl.text',{value:'# keep this draft'});
      await A.openScriptAddress('voices/organ',()=>true);
      assert.equal(U.spl.src,'# keep this draft');
      assert.equal(json(M.song),before);
    } finally { Object.assign(U.design,design);Object.assign(U.spl,saved);H.frames(1); }
  };
  T['design: voice keys sustain the printed wave across edits without a track or operator'] = async () => {
    const start=V.clone(M.song), design={...U.design}, stream=L.streamTest, script={...U.spl};
    let read;
    try {
      L.streamTest=(fn,rate)=>{assert.equal(rate,32000);read=fn;return true;};
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      U.design.view=0;
      const open=name=>{
        C.exec('design.open',{tool:5,value:Object.keys(window.S88Micro.VOICES).indexOf(name)});
        H.frames(2);
      };
      open('SINE');
      const before=json(M.song), history=Doc.history.length;
      H.clickId('kb.loop'); H.frames(1); H.clickId('k69'); H.frames(1);
      const buffer=read(1024)[0];
      const peak=Math.max(...buffer);
      assert(peak>0.21 && peak<=0.221,'normalised test level '+peak);
      assert.equal(buffer.filter((v,i)=>i && v>=0 && buffer[i-1]<0).length,14,'440 Hz');
      assert.equal(json(M.song),before);
      assert.equal(Doc.history.length,history);
      open('ORGAN'); assert.equal(read(1024),null);
      assert(H.hit('dz.s3').y<H.hit('dz.s2').y,'SPL drawbar order');
      const tracks=json(M.song.tracks);
      H.clickId('kb.loop'); H.frames(1);
      const plain=read(1024)[0];
      H.hit('dz.s0').set(100); H.frames(2);
      assert(A.testSound.loop && A.testSound.voice.program.defaults[0]===100);
      assert(read(1024)[0].some(x=>x!==0) && plain.some(x=>x!==0));
      assert.equal(json(M.song.tracks),tracks);
      C.exec('aud.stop'); H.frames(1); assert.equal(read(1024),null);
      await C.exec('spl.open',{name:'voices/pulse'}); H.frames(2);
      H.clickId('k60'); H.frames(1);
      assert(read(1024)[0].some(x=>x!==0) && A.testSound.voice.program.name==='PULSE');
      H.page('mix'); H.frames(1); assert.equal(read(1024),null);
    } finally {A.testSound.stop();L.streamTest=stream;Doc.load(start);Object.assign(U.design,design);Object.assign(U.spl,script);H.frames(1);}
  };
  T['design: live effect edits keep the last valid chip until commit or Escape'] = async () => {
    const start=V.clone(M.song), saved={...U.design}, script={...U.spl}, stream=L.streamTest;
    let next, streams=0;
    try {
      L.streamTest=read=>{next=read;streams++;return true;};
      await C.exec('song.init',{},{confirmed:true}); H.page('design');
      const before=json(M.song), history=Doc.history.length;
      const src='effect PROBE\n  knob X = 50\n  state count = 0\n  scope wave 16 ms\n  count = count + 0.00001\n  left = count\n  right = X\nend';
      C.exec('design.tool',{value:6}); C.exec('spl.text',{value:src}); C.exec('spl.effect',{});
      C.exec('spl.effect',{k:0,value:65}); H.frames(2);
      const original=A.effectDraft();
      H.clickId('kb.loop'); H.frames(1);
      const read=()=>{assert(next(1024));return A.testSound.plot.wet;};
      const edit=value=>{K.edit.value=value; K.edit.anchor=K.edit.caret=value.length;H.frames(2);};
      const a=read();
      V.scriptField().goToLine(5); edit(src+'\n# keep counting');
      assert(read()[0][0]>a[0][1023],'comment edits preserve feedback memory');
      assert(H.hit('sp.effect.0') && !H.hit('sp.effect.apply'));
      const revised=src.replace('count = 0','count = 0.25');
      edit(revised);
      const b=read();
      assert(b[0][0]<0.04 && b[0][128]>0.25,'initial state changes blend in over four milliseconds');
      assert.equal(b[1][500],Math.fround(.65),'keep the auditioned knob');
      edit(revised.replace('left = count','left = '));
      assert(read()[0][0]>b[0][1023]); assert(!H.hit('sp.effect.0'));
      assert(H.texts.some(t=>t.s==='LAST VALID SOUND')); lints('incomplete loop');
      assert.strictEqual(A.effectDraft(),original); assert.equal(U.spl.src,src);
      K.cancelEdit(); H.frames(2);
      assert(read()[0][500]<0.01); assert.strictEqual(A.effectDraft(),original);
      V.scriptField().goToLine(5);
      edit(src.replace('left = count','left = 0.5'));
      assert.equal(read()[0][500],0.5);
      K.edit.value=src.replace('X = 50','X = 75').replace('left = count','left = 0.125');
      K.commitEdit(); H.frames(2);
      const c=read();
      assert.equal(c[0][500],0.125); assert.equal(c[1][500],0.75);
      assert.equal(A.effectDraft().src,U.spl.src); assert.equal(streams,1);
      assert.equal(json(M.song),before); assert.equal(Doc.history.length,history);
      await C.exec('spl.open',{name:'effects/tape'}); H.frames(2);
      assert(!next(1024) && !A.testSound.loop,'opening another effect stops the old loop');
      C.exec('design.open',{tool:2,value:A.DESIGN_MACHINE.findIndex(m=>m.name==='ZDF LADDER')});
      H.frames(2); H.clickId('kb.sweep'); H.frames(1);
      const design=json(M.song), p=A.designProg(M.song), text=A.designText(p);
      read(); const hz=A.testSound.sweepHz;
      C.exec('design.textDraft',{value:text.replace('let level =','let level = )')}); H.frames(2);
      read(); assert(A.testSound.sweepHz>hz && !H.hit('sp.design.0'));
      C.exec('design.textDraft',{value:text.replace('let level =','let level = 0 * ')}); H.frames(2);
      assert(read()[0].slice(128).every(v=>v===0));
      assert(A.testSound.sweep && streams===2 && H.hit('sp.design.0'));
      assert.equal(json(M.song),design); lints('recovered sweep');
    } finally {K.cancelEdit(); A.testSound.stop();L.streamTest=stream;Doc.load(start);Object.assign(U.design,saved);Object.assign(U.spl,script);H.frames(1);}
  };
  T['design: VHS shows a continuous live waveform across audio blocks'] = async () => {
    const start=V.clone(M.song), saved={...U.design}, stream=L.streamTest;
    let next;
    try {
      L.streamTest=read=>{next=read;return true;};
      await C.exec('song.init',{},{confirmed:true}); H.page('design');
      C.exec('design.open',{tool:2,value:A.DESIGN_MACHINE.findIndex(m=>m.name==='VHS')});
      H.frames(2);
      const before=json(M.song);
      H.clickId('kb.loop'); H.frames(1);
      next(1024);
      const plot=A.testSound.plot;
      assert.equal(plot.dry.length,1280);
      const tails=[plot.dry,...plot.wet].map(ch=>ch.slice(-256));
      H.hit('sp.design.1').set(95); H.frames(2);
      next(1024);
      const live=A.testSound.plot;
      [live.dry,...live.wet].forEach((ch,i)=>{
        assert.deepStrictEqual(ch.slice(0,256),tails[i]);
        assert(ch.slice(256).some(v=>v>0.1));
      });
      assert.equal(A.testSound.draft.values[1],95);
      assert.equal(json(M.song),before); lints('VHS live scope');
    } finally {A.testSound.stop();L.streamTest=stream;Doc.load(start);Object.assign(U.design,saved);H.frames(1);}
  };
  T['design: Tape brake coasts and restarts on the same loop without applying'] = async () => {
    const start=V.clone(M.song), saved={...U.design}, stream=L.streamTest;
    let next;
    try {
      L.streamTest=read=>{next=read;return true;};
      await C.exec('song.init',{},{confirmed:true}); H.page('design');
      C.exec('design.open',{tool:2,value:A.DESIGN_MACHINE.findIndex(m=>m.name==='TAPE')});
      H.frames(2);
      const before=json(M.song);
      H.clickId('kb.loop'); H.frames(1);
      const running=next, peak=()=>Math.max(...next(1024)[0].map(Math.abs));
      assert(peak()>0.01);
      H.clickId('sp.design.3'); H.frames(2);
      assert(peak()>0.01,'the reel is still moving');
      for(let i=0;i<Math.ceil(A.testSound.draft.samplesPerBeat/1024)+1;i++) peak();
      assert.equal(peak(),0);
      H.clickId('sp.design.3'); H.frames(2);
      assert(peak()>0.01 && next===running && A.testSound.loop);
      assert.equal(json(M.song),before); lints('Tape brake');
    } finally {A.testSound.stop();L.streamTest=stream;Doc.load(start);Object.assign(U.design,saved);H.frames(1);}
  };
  T['design: Stiff String keyboard and test loop bypass the selected drum track'] = async () => {
    const start=V.clone(M.song), saved={...U.design}, stream=L.streamTest;
    let next;
    try {
      L.streamTest=(read,rate)=>{assert.equal(rate,32000); next=read; return true;};
      await C.exec('song.init',{},{confirmed:true});
      H.page('design');
      C.exec('design.open',{tool:2,value:A.DESIGN_MACHINE.findIndex(m=>m.name==='STIFF STRING')});
      H.frames(2);
      const before=json(M.song), surface=A.testSound;
      const play=n=>{
        H.clickId('k'+n); H.frames(1);
        const buf=next(1024)[0];
        assert(buf.some(x=>x!==0) && buf.every(Number.isFinite));
        return buf;
      };
      assert.notDeepStrictEqual(play(48),play(72));
      assert.strictEqual(json(M.song),before);
      H.clickId('kb.loop'); H.frames(1);
      for (let i=0;i<17;i++) next(1024);
      assert(surface.loop && surface.plot.spectrum.hz>480);
      H.clickId('kb.sweep'); H.frames(1);
      assert(surface.sweep && next(1024)); assert.equal(surface.sweepHz,40);
      H.clickId('dz.test.dry'); H.frames(1); assert(surface.dry);
      const sine=next(1024)[0];
      assert(surface.sweepHz>40 && sine.every((v,i)=>!i || Math.abs(v-sine[i-1])<.01));
      const blocks=Math.ceil(2*surface.draft.samplesPerBeat*2/1024);
      for (let i=2;i<=blocks;i++) next(1024);
      assert(surface.sweepHz>9000);
      H.frames(2); lints('sweep frequency');
      for (let i=0;i<blocks;i++) next(1024);
      assert(surface.sweepHz<60);
      H.clickId('dz.test.signal'); H.frames(2); assert(surface.loop && !surface.sweep);
      H.clickId('dz.test.wet'); H.frames(1); assert(!surface.dry);
      H.hit('sp.design.2').set(70); H.frames(2);
      assert(next(1024) && surface.loop);
      H.clickId('dz.fold'); H.frames(1); assert(!H.hit('dz.code.bgw'));
      lints('folded microcode');
      H.clickId('dz.fold'); H.frames(1); assert(H.hit('dz.code.bgw'));
      H.page('mix'); H.frames(2);
      assert(!next(1024) && !surface.loop);
    } finally {A.testSound.stop();L.streamTest=stream;Doc.load(start);Object.assign(U.design,saved);H.frames(1);}
  };
  T['design: follow an effect knob through SPL, microcode and edited lines'] = async () => {
    const start=V.clone(M.song), design={...U.design}, saved={...U.spl};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('design.open',{tool:2,value:A.DESIGN_MACHINE.findIndex(m=>m.name==='ZDF LADDER')});
      H.frames(2);
      const before=json(M.song), history=Doc.history.length, p=A.designProg(M.song), src=A.designText(p);
      const follow=(id,needle)=>{
        H.clickId(id+'.line'); H.frames(2);
        const ed=K.edit, line=ed.value.slice(0,ed.caret).split('\n').length;
        assert(ed.value.split('\n')[line-1].includes(needle),needle+' on line '+line);
        return line;
      };
      const id='sp.design.2';
      const first=follow(id,'softClip(');
      assert(K.hits.some(h=>h.id.startsWith('dz.code.') && String(h.tip).startsWith('Go to SPL '+first+' ')));
      follow(id,'let level'); follow(id,'knob DRIVE'); K.cancelEdit();
      C.exec('design.textDraft',{value:'# DRIVE is mentioned in a comment\n'+src}); H.frames(2);
      assert.equal(follow(id,'softClip('),first+1);
      lints('edited line link'); K.cancelEdit();
      await C.exec('spl.open',{name:'effects/zdf-ladder'}); H.frames(2);
      assert.equal(follow('sp.effect.2','softClip('),first);
      follow('sp.effect.2','let level'); K.cancelEdit();
      assert.equal(json(M.song),before); assert.equal(Doc.history.length,history);
    } finally {K.cancelEdit(); Doc.load(start); Object.assign(U.design,design);Object.assign(U.spl,saved);H.frames(1);}
  };
  T['design: ZDF Ladder knobs audition and edit only the design draft until Apply'] = async () => {
    const song=V.clone(M.song), saved={...U.spl}, design={...U.design}, play=L.playBuffer, heard=[];
    try {
      await C.exec('song.init',{},{confirmed:true});
      H.page('design'); C.exec('design.tool',{value:2});
      C.exec('design.open',{value:A.DESIGN_MACHINE.findIndex(m=>m.name==='ZDF LADDER')});
      H.frames(2); H.wait(600);
      const p=A.designProg(M.song), src=A.designText(p), before=json(M.song), history=Doc.history.length;
      const current=()=>A.designPreview(p,U.design.text??src);
      const wet=current().wet[0];
      assert(!H.hit('dz.preview.0') && !H.hit('dz.k0') && H.hit('dz.code.bgw'));
      assert.deepStrictEqual([0,1,2,3].map(k=>H.hit('sp.design.'+k).get()),[55,40,0,100]);
      L.playBuffer=(buf,hz)=>{assert.strictEqual(hz,32000); heard.push(buf); return true;};
      H.clickId('dz.test.dry'); H.clickId('dz.test.wet');
      assert(heard.length===2 && heard[0][0].some((x,i)=>x!==heard[1][0][i]));
      H.hit('sp.design.0').set(20); H.frames(2);
      H.hit('sp.design.1').set(80); H.frames(2); H.wait(600);
      assert.strictEqual(U.design.text,src.replace('CUTOFF = 55','CUTOFF = 20').replace('RES = 40','RES = 80'));
      assert(current().wet[0].some((x,i)=>x!==wet[i]));
      assert.strictEqual(U.spl.src,saved.src);
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,history);
      lints('Ladder preview');
      H.clickId('dz.revert'); H.frames(2); H.wait(600);
      assert.equal(H.hit('sp.design.0').get(),55);
      H.clickId('dz.test.signal'); H.frames(2); assert(current().hit);
      H.hit('sp.design.0').set(33); H.frames(2);
      await C.exec('design.text',{}); H.frames(2);
      assert.equal(A.designProg(M.song).defaults[0],33);
      Doc.undo(); H.frames(2); assert.equal(A.designProg(M.song).defaults[0],55);
    } finally {L.playBuffer=play;Doc.load(song);Object.assign(U.design,design);Object.assign(U.spl,saved);H.frames(1);}
  };
  T['design: SPL effect instructions jump to saved and draft lines without applying'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed:true });
      H.page('design');
      const o = await A.splOpen('effects/echo'), result = await A.splRun(o.src);
      assert(result.ok,result.error);
      C.exec('design.view',{value:2}); H.frames(2);
      const saved = A.designText(M.song.micro[U.design.prog]), before = json(M.song), history = Doc.history.length;
      const jump = src => {
        const line = src.split('\n').findIndex(s=>s.includes('let secs'))+1;
        const row = K.hits.find(h=>String(h.tip).startsWith('Go to SPL '+line+' ') && h.tip.includes('let secs'));
        assert(row,'a step points to the delay calculation');
        H.clickId(row.id); H.frames(2);
        assert.strictEqual(K.edit.id,'dz.text');
        assert.strictEqual(K.edit.value,src);
        assert.strictEqual(src.slice(0,K.edit.caret).split('\n').length,line);
        lints('source trace');
        K.cancelEdit();
      };
      jump(saved);
      const draft = '# One more line\n'+saved.replace('15.99','14.99');
      C.exec('design.textDraft',{value:draft}); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('DRAFT MICROCODE')) && H.texts.some(t=>t.s.includes('14.99')));
      jump(draft);
      C.exec('design.textDraft',{value:draft.replace('15 / bpm','15 /')}); H.frames(2);
      assert(!K.hits.some(h=>String(h.tip).startsWith('Go to SPL ')));
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,history);
    } finally { U.design.text = null; K.edit = null; Doc.load(start); H.frames(1); }
  };
  T['design: SPL path draws the effect beside its script, and a box shows its line'] = async () => {
    const start = V.clone(M.song), was = U.design.path;
    try {
      await C.exec('song.init', {}, { confirmed:true });
      H.page('design');
      const result = await A.splRun((await A.splOpen('effects/eight-strings')).src);
      assert(result.ok,result.error);
      C.exec('design.view',{value:2}); U.design.path = false; H.frames(2);
      const src = A.designText(M.song.micro[U.design.prog]), before = json(M.song), history = Doc.history.length;
      const boxes = () => K.hits.filter(h=>/^dz\.path\.\d+$/.test(h.id)), lineOf = s => src.split('\n').findIndex(x=>x.includes(s))+1;
      assert(!boxes().length);
      H.clickId('dz.path'); H.frames(2);
      assert(U.design.path && boxes().length >= 6, 'a box for each line the sound goes through');
      assert(H.texts.some(t=>t.s==='REPEAT 8') && H.texts.some(t=>t.s==='OVERSAMPLE 4'), 'the copies and the faster block are framed');
      lints('the path of an effect');
      for (const want of ['let y = string(','left = left + (saturate(']) {
        const box = boxes().find(h=>String(h.tip).startsWith('SPL line '+lineOf(want)+' '));
        assert(box, want+' has a box');
        H.clickId(box.id); H.frames(2);
        assert.strictEqual(K.edit.id,'dz.text');
        assert.strictEqual(src.slice(0,K.edit.caret).split('\n').length,lineOf(want));
      }
      K.cancelEdit();
      // an unfinished line keeps the last drawing, with no links to lines that may have moved
      C.exec('design.textDraft',{value:src.replace('let push = fromDb(','let push = fromDb((')}); H.frames(2);
      assert(!boxes().length && H.texts.some(t=>t.s==='REPEAT 8'));
      C.exec('design.textDraft',{value:src.replace('repeat 8 as i','repeat 4 as i')}); H.frames(2);
      assert(boxes().length && H.texts.some(t=>t.s==='REPEAT 4'), 'the drawing follows the draft');
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,history);
      H.clickId('dz.path'); H.frames(2);
      assert(!boxes().length && !U.design.path);
    } finally { U.design.path = was; U.design.text = null; K.edit = null; Doc.load(start); H.frames(1); }
  };
  T['design: SPL insert order follows the draft into Mix without changing addresses'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      H.page('design');
      const o = await A.splOpen('effects/echo'), r = await A.splRun(o.src);
      assert(r.ok, r.error); C.exec('design.use'); H.frames(2);
      const p = M.song.micro[U.design.prog], src = A.designText(p);
      const swapped = src.replace(/(  control TIME.*)\n(  control FEEDBACK.*)/, '$2\n$1').replace('group "Rhythm"', 'group "Beat"');
      C.exec('design.textDraft', { value: swapped }); H.frames(2);
      assert(H.texts.some(t => t.s === 'Beat') && !H.hit('dz.live.0'));
      lints('Echo draft'); await C.exec('design.text', {}); H.frames(2);
      assert(H.hit('dz.live.1').y < H.hit('dz.live.0').y);
      H.page('mix'); H.frames(2); lints('Echo in Mix');
      // (its `cube` line: TIME, FEEDBACK and TONE its SETTING cube, each by its knob's address whatever the panel's order)
      const fc = V.fxCube({ t: U.track, slot: 0 }); assert.deepStrictEqual(fc.axes, ['DELAY', 'REPEATS', 'TONE'], 'its cube, by the cube line');
      assert.deepStrictEqual(fc.point.map(b => b.args.k), [0, 1, 2], 'each axis its knob\'s address');
      assert.strictEqual(fc.point[1].fmt(fc.point[1].get()), '9 REPEATS'); assert.strictEqual(fc.point[0].fmt(fc.point[0].get()), '4/16');
      assert(H.hit('mx.ip3') && !H.hit('mx.ip0') && !H.hit('mx.ip1'), 'MIX beside it; the cube\'s three its point');
    } finally { U.design.text = null; K.edit = null; Doc.load(start); H.frames(1); }
  };
  T['design: SPL voice and insert controls play their native ranges and keep live settings'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      H.page('design');
      const o = await A.splOpen('racks/east');
      const r = await A.splRun(o.src); assert(r.ok, r.error);
      C.exec('design.view', { value: 0 }); U.design.sel = ''; H.frames(2);
      assert(H.hit('dz.voice.pos') && H.hit('dz.voice.rk1') && !H.hit('dz.voice.rk2'));
      lints('EAST controls');
      const i = U.design.prog;
      C.exec('op.rackKnob', { k: 0, n: 1, value: 73 });
      const src = A.designText(M.song.micro[i]);
      assert(src.includes('design.setting k=1 value=73'));
      const edited = await A.designFromText(src.replace('label="Brightness"', 'label="Filter"'));
      assert(edited.ok, edited.line + ' ' + edited.error);
      assert.strictEqual(A.liveDesignOf(0).defaults[1], 73);
      assert.strictEqual(A.liveDesignOf(0).graph.controls[0].label, 'Filter');
      H.page('sound'); H.frames(2); assert(H.hit('op0.rk1')); lints('Live rack in Sound');
      H.page('design'); C.exec('design.tool', { value: 2 }); C.exec('design.new');
      C.exec('design.control', { k: 0, label: 'Cut', scale: 'switch' });
      C.exec('design.use'); U.design.sel = ''; H.frames(2); lints('Graph insert');
      const value = () => A.inserts(M.song.tracks[U.track]).at(-1).p[0];
      H.clickId('dz.live.0'); H.frames(1);
      const first = value(); H.clickId('dz.live.0'); H.frames(1);
      assert.strictEqual(Math.abs(first - value()), 100);
      const slot = U.design.prog, live = value();
      const effect = await A.designFromText(A.designText(M.song.micro[slot]).replace('label="Cut"', 'label="Gate"'));
      assert(effect.ok, effect.line + ' ' + effect.error);
      Doc.load(JSON.parse(json(M.song)));
      assert.strictEqual(M.song.micro[slot].graph.controls[0].label, 'Gate');
      assert.strictEqual(value(), live);
      assert.strictEqual(M.song.micro[i].graph.controls[0].label, 'Filter');
      assert.strictEqual(M.song.micro[i].defaults[1], 73);
    } finally { Doc.load(start); H.frames(1); }
  };
  T['design: VID opens the selected channel in Script and protects existing text'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      for (const file of ['rings','monitor-wall','wipe-chevron']) {
        const {src}=await A.splOpen('pictures/'+file);
        const r=await A.splRun(src.replaceAll('ch=0','ch=1')); assert(r.ok,r.error);
      }
      const before=json(M.song);
      C.exec('spl.text',{value:'# Work in progress'});
      C.exec('vid.view',{value:6}); C.exec('vid.sel',{ch:0}); H.page('vid');
      assert(!H.hit('vid.fxScript') && !H.hit('vid.wprogScript'));
      C.exec('vid.sel',{ch:1}); H.frames(2); lints('channel programs');
      H.clickId('vid.progScript'); H.frames(1); H.clickId('dlg.b0'); H.frames(1);
      assert.strictEqual(U.spl.src,'# Work in progress');
      for (const [key,slot] of [['prog','source'],['fx','effect'],['wprog','wipe']]) {
        H.page('vid'); assert(H.hit('vid.'+key+'E'));
        H.clickId('vid.'+key+'Script'); H.frames(1); H.clickId('dlg.b1');
        assert(await H.until(()=>A.pixelDraft()?.frame),slot);
        H.frames(2); assert(H.hit('sp.run'));
        assert.strictEqual(U.spl.name,'pictures/channel-2-'+slot);
        assert.strictEqual(A.pixelEdit().ch,1);
        assert.strictEqual(json(M.song),before);
      }
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['design: reopen installed pixel programs after reload and update even with 64 slots'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      for (const file of ['rings','monitor-wall','wipe-chevron']) {
        const r=await A.splRun((await A.splOpen('pictures/'+file)).src); assert(r.ok,r.error);
      }
      C.exec('vid.knob',{ch:0,j:0,value:27});
      const song=V.clone(M.song);
      while (song.micro.length<64) song.micro.push({...V.clone(song.micro[0]),name:'COPY '+song.micro.length});
      Doc.load(song); H.page('design');
      const items=A.splOpenItems(()=>{},'pictures').filter(o=>o.args?.name.startsWith('pictures/channel-'));
      assert.deepStrictEqual(items.map(o=>o.hint),['SOURCE','EFFECT','WIPE']);
      for (const [i,item] of items.entries()) {
        const before=json(M.song), count=Doc.history.length;
        await C.exec('spl.open',item.args); H.frames(2);
        assert(A.pixelDraft()?.frame,U.spl.err);
        assert(!H.hit('sp.pixel.channel')); lints('installed '+item.hint);
        const src=U.spl.src;
        assert.deepStrictEqual(A.pixelEdit(),{ch:0,copy:false});
        assert((await A.splRun(src)).ok);
        assert.strictEqual(Doc.history.length,count);
        if (!i) {
          assert.strictEqual(A.pixelDraft().knobs[0],27);
          await C.exec('spl.picture',{j:0,value:71});
        } else {
          const value=i===1?src.replace('BOX2','READ'):src.replace('192','176');
          assert.notStrictEqual(value,src); C.exec('spl.text',{value});
        }
        const r=await A.splRun(U.spl.src); assert(r.ok,r.error);
        assert.strictEqual(M.song.micro.length,64);
        if (!i) {
          assert.strictEqual(vid.knobs(M.song,0)[0],71);
          assert(U.spl.src.includes('j=0 value=71'));
        } else assert.notStrictEqual(json(M.song.micro[i].px),json(JSON.parse(before).micro[i].px));
        assert.strictEqual(Doc.history.length,count+1);
        assert.deepStrictEqual(S.validate(M.song),[]);
        Doc.undo(); assert.strictEqual(json(M.song),before);
      }
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['design: shared pixel updates isolate the graph, preserve other channels and reject stale edits'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
      C.exec('vid.gen',{ch:1,value:vid.GENS.indexOf('USER')}); C.exec('vid.prog',{ch:1,value:0});
      const path='pictures/channel-1-source';
      const {src}=await A.splOpen(path);
      const edit=async value=>{C.exec('spl.text',{value}); return A.splRun(value);};
      const other=json(vid.chan(M.song,1)), original=json(M.song.micro[0]);
      assert((await edit(src.replace('j=0 value=12','j=0 value=35'))).ok);
      assert.strictEqual(M.song.micro.length,1);
      const before=json(M.song), h=Doc.history.length;
      for (const bad of [src+'\nsong.init',src.replaceAll('ch=0','ch=1'),src.replace('"DIST"','"TYPO"')]) {
        assert(!(await edit(bad)).ok); assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,h);
      }
      const change=src.replace('"Density"','"Spacing"');
      C.exec('spl.text',{value:change});
      assert(A.pixelEdit().copy);
      const copy=await A.splRun(change); assert(copy.ok,copy.error);
      assert.strictEqual(vid.chan(M.song,0).prog,1);
      assert.strictEqual(vid.knobList(M.song,0)[0].label,'Spacing');
      assert.strictEqual(json(vid.chan(M.song,1)),other);
      assert.strictEqual(json(M.song.micro[0]),original);
      assert(!A.pixelEdit().copy);
      assert((await A.splRun(U.spl.src)).ok);
      assert.strictEqual(Doc.history.length,h+1);
      Doc.undo(); assert.strictEqual(json(M.song),before);
      assert(!(await A.splRun(U.spl.src)).ok);
      const full=V.clone(M.song);
      while (full.micro.length<64) full.micro.push({...V.clone(full.micro[0]),name:'COPY '+full.micro.length});
      Doc.load(full); await A.splOpen(path);
      const fullBefore=json(M.song), refused=await edit(change);
      assert(!refused.ok && refused.error.includes('shared'),refused.error);
      assert.strictEqual(json(M.song),fullBefore);
      C.exec('vid.knob',{ch:0,j:0,value:99});
      assert((await edit(src)).error.includes('changed'));
      assert.strictEqual(vid.knobs(M.song,0)[0],99);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['design: SPL pixel graphs match the factory and reject invalid wiring before installation'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, X=window.S88Pix;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      for (const [file,name,cycles] of [['rings','CYCLE',1],['diamonds','DIAMONDS',3],['surf','SURF',3],['spiral','SPIRAL',4],['marble','MARBLE',4],['plasma','PLASMA',2],['lava','LAVA',4],['tunnel','TUNNEL',4],['petals','PETALS',5],['marquee','MARQUEE',5],['brickwork','BRICKWORK',5],['munching-squares','MUNCHING SQUARES',1],['mirror','MIRROR',1],['flip','FLIP',1],['kaleidoscope','KALEIDOSCOPE',1],
        ['shoulder','SHOULDER',2],['monitor-wall','MONITOR WALL',2],['key-shadow','KEY SHADOW',2]]) {
        const {src}=await A.splOpen('pictures/'+file), before=json(M.song);
        const factory=A.DESIGN_PIC_OWN.find(o=>o.name===name);
        const expected=X.compile(factory.own.graph,name);
        const entry=V.chipPictures().find(it=>it.args.name==='pictures/'+file);
        if (expected.prog.kind==='GEN') assert.strictEqual(entry.hint,cycles+' CYC/PX');
        else assert(!entry);
        assert.strictEqual(expected.cost,cycles);
        assert.strictEqual(A.pixelPlan(src).program.kind,expected.prog.kind);
        const r=await A.splRun(src); assert(r.ok,file+' '+r.error);
        const p=M.song.micro[U.design.prog];
        assert.deepStrictEqual(X.encode(p),X.encode(expected.prog));
        assert.strictEqual(p.cost,cycles);
        if (['SPIRAL','MARBLE','PETALS','MARQUEE','BRICKWORK','LAVA'].includes(name)) {
          assert.strictEqual(V.vid.pictureLabel(M.song,V.vid.chan(M.song,1)),name);
          C.exec('vid.capture',{ch:1});
          assert.strictEqual(V.vid.of(M.song).generators.at(-1).name,name);
          Doc.undo();
        }
        if (name==='SPIRAL') {
          C.exec('design.palette',{value:5});
          const changed=M.song.micro[U.design.prog];
          assert.strictEqual(changed.pal,5);
          assert(A.designText(changed).includes('palette="SUNSET"'));
          assert.deepStrictEqual(changed.px,p.px);
          Doc.undo();
          assert.strictEqual(M.song.micro[U.design.prog].pal,2);
        }
        const text=A.designText(p);
        assert(text.includes('design.pixel name='),file);
        const edited=await A.designFromText(text);
        assert(edited.ok,edited.error);
        assert.deepStrictEqual(X.encode(M.song.micro[U.design.prog]),X.encode(p),file+' retains palette and instructions');
        Doc.undo(); Doc.undo(); assert.strictEqual(json(M.song),before);
      }
      const {src}=await A.splOpen('pictures/munching-squares'), before=json(M.song);
      const named=src.replace('palette="RAINBOW"','palette="ice"');
      assert.strictEqual(A.pixelPlan(named).program.pal,2);
      assert.strictEqual(A.pixelPlan(named.replace('"ice"','2')).program.pal,2);
      assert(!A.pixelPlan(named.replace('"ice"','"FOG"')));
      const changed=src.replace('"XOR"','"OR"');
      assert.notDeepStrictEqual(A.pixelPlan(changed).program.px,A.pixelPlan(src).program.px);
      assert(!A.pixelPlan(src.replace('"XOR"','str("XOR")')));
      const bad=src.replace('"XOR"','"TYPO"');
      assert(!A.pixelPlan(bad)); assert(!(await A.splRun(bad)).ok);
      assert.strictEqual(json(M.song),before);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: wipe sliders edit only the draft, reset and survive a channel update'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      const before=json(M.song);
      await C.exec('spl.open',{name:A.wipePath(200),preview:true,ch:0});
      const src=U.spl.src, first=A.pixelDraft().frame;
      const settings=()=>V.pixelSettings(A.pixelDraft()).map(o=>o.get());
      H.frames(2); assert(H.hit('sp.pixel.0') && H.hit('sp.pixel.1')); lints('Blinds');
      assert.deepStrictEqual(settings(),[8,96]);
      await C.exec('spl.picture',{playing:false});
      first.advance(1000); first.advance(1100); assert(first.position>0);
      await C.exec('spl.picture',{j:0,value:33}); assert.strictEqual(U.spl.src,src);
      await C.exec('spl.picture',{j:0,value:9});
      assert.strictEqual(U.spl.src,src.replace('{"v": 8}','{"v": 9}'));
      assert.strictEqual(A.pixelDraft().frame.position,first.position);
      assert.notDeepStrictEqual(A.pixelDraft().frame.rgba,first.rgba);
      await C.exec('spl.picture',{j:1,value:64});
      assert.deepStrictEqual(settings(),[9,64]);
      await C.exec('spl.picture',{}); assert.strictEqual(U.spl.src,src);
      await C.exec('spl.picture',{j:0,value:11});
      await C.exec('spl.picture',{ch:2});
      assert(!A.pixelDraft().playing); assert.deepStrictEqual(settings(),[11,96]);
      assert.strictEqual(json(M.song),before);
      const r=await A.splRun(U.spl.src); assert(r.ok,r.error);
      Doc.load(JSON.parse(json(M.song)));
      await C.exec('spl.open',{name:'pictures/channel-3-wipe'});
      assert.deepStrictEqual(settings(),[11,96]);
      await C.exec('spl.picture',{j:1,value:32});
      const updated=await A.splRun(U.spl.src); assert(updated.ok,updated.error);
      await C.exec('spl.picture',{}); assert.deepStrictEqual(settings(),[11,32]);
      await C.exec('spl.open',{name:'pictures/channel-3-wipe'});
      assert.deepStrictEqual(settings(),[11,32]);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: an edited family tile keeps its name, preview and fitted map on reload'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await C.exec('spl.open',{name:A.wipePath(200),preview:true,ch:0});
      const draft=A.pixelDraft(), title=vid.wipeName(200), X=window.S88Pix;
      assert(draft.frame,draft.error); assert.strictEqual(draft.program.name,title);
      const text=U.spl.src.replace(/\{"v": ?8\}/, '{"v": 9}'); // (the slats, 8 to 9; the script is laid out by hand, a space after the colon)
      assert.notStrictEqual(text,U.spl.src);
      C.exec('spl.text',{value:text}); await C.exec('spl.picture',{});
      const changed=A.pixelDraft();
      assert(changed.frame,changed.error);
      assert.notDeepStrictEqual(changed.frame.rgba,draft.frame.rgba);
      const r=await A.splRun(text); assert(r.ok,r.error);
      const code=X.encode(changed.program);
      Doc.load(JSON.parse(json(M.song)));
      await C.exec('spl.open',{name:'pictures/channel-1-wipe'});
      assert.deepStrictEqual(X.encode(A.pixelDraft().program),code);
      assert.strictEqual(A.pixelDraft().program.name,title);
      assert.deepStrictEqual(A.pixelDraft().frame.rgba,changed.frame.rgba);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: ROM wipe scripts match the chip icons in saved cue order'] = async () => {
    const saved={...U.spl}, vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load();
      const X=window.S88Pix;
      // a wipe is data: its family's variants, checked as they expand
      const w=(type,values)=>({title:'T',about:'A',name:'T',nodes:[['turn',type,0,0,{v:0}]],variants:{turn:values}});
      assert.throws(()=>X.wipeScripts(w('NUMBER',[0,1,1])),/distinct/);
      assert.throws(()=>X.wipeScripts(w('NUMBER',[1,2,3])),/starting/);
      assert.throws(()=>X.wipeScripts(w('X',[0,1])),/NUMBER/);
      assert.strictEqual(X.wipeScripts(w('NUMBER',[0,1,2])).length,3,'a family, a script each');
      assert.deepStrictEqual(window.S88Vse.wipeIcon(35,80,50),window.S88Vse.wipeIcon(35,64,40));
      assert.strictEqual(A.splFiles.wipes.length,63);
      assert.strictEqual(Object.keys(A.splWipes).length,372);
      assert.strictEqual(A.wipePath(372),'');
      assert.strictEqual(A.splFind('wipes/151-linear'),'');
      for (const id of Object.keys(A.splWipes).map(Number)) {
        const file=A.wipePath(id), {src}=await A.splOpen(file);
        assert(!src.includes('@variants'));
        const plan=A.pixelPlan(src);
        assert.strictEqual(plan?.program.kind,'WIPE',file);
        const icon=window.S88Vse.wipeIcon(id,16,10);
        for (let y=0;y<10;y++) for (let x=0;x<16;x++) {
          const v=window.S88Pix.run(plan.program,{},20*x+10,20*y+10);
          assert.strictEqual(icon[16*y+x],Math.max(0,Math.min(255,v)),file);
        }
      }
    } finally { Object.assign(U.spl,saved); }
  };
  T['design: SPL wipes preview privately, install on the selected channel and reopen as editable graphs'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid, X=window.S88Pix;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load();
      for (const [file,name] of [['ribbons','RIBBONS'],['chevron','CHEVRON'],['cascade','CASCADE']]) {
        await C.exec('song.init',{}, {confirmed:true}); H.page('design');
        if (file!=='ribbons') Doc.dispatch(vid.ops(M.song,0,'gen','BARS'));
        const {src}=await A.splOpen('pictures/wipe-'+file), plan=A.pixelPlan(src);
        assert.strictEqual(plan?.program.kind,'WIPE',file);
        assert(!A.pixelPlan(src.replace('"X"','"TIME"')));
        const before=json(M.song);
        vid.restart(); vid.step(1); const live=vid.checksum();
        await C.exec('spl.picture',{}); H.frames(2);
        const d=A.pixelDraft(); assert(d.frame,d.error); lints(file+' wipe');
        assert.strictEqual(d.frame.testCard,file==='ribbons');
        const initial=d.frame.rgba.slice();
        d.frame.advance(0);
        const moving=d.frame.advance(100);
        assert(moving.some((v,i)=>v!==initial[i]),file);
        await C.exec('spl.picture',{ch:1});
        assert.strictEqual(A.pixelDraft().ch,1);
        assert.strictEqual(vid.checksum(),live); assert.strictEqual(json(M.song),before);
        const result=await A.splRun(U.spl.src); assert(result.ok,result.error);
        assert.strictEqual(vid.get(M.song,1,'wprog'),U.design.prog);
        const installed=M.song.micro[U.design.prog], code=X.encode(installed);
        assert.strictEqual(installed.kind,'WIPE');
        const text=A.designText(installed);
        assert(text.includes('wipe=true'));
        const edit=await A.designFromText(text); assert(edit.ok,edit.error);
        assert.deepStrictEqual(X.encode(M.song.micro[U.design.prog]),code);
        Doc.undo(); Doc.undo(); assert.strictEqual(json(M.song),before);
        C.exec('design.tool',{value:4});
        C.exec('design.open',{value:A.designWipeFamilies().length+Object.keys(X.WIPE_OWN).indexOf(name)});
        assert.deepStrictEqual(X.encode(M.song.micro[U.design.prog]),code);
      }
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: broadcast effects preserve the picture inside the inset, tiles and key'] = async () => {
    const X=window.S88Pix;
    const run=async file=>{
      const p=A.pixelPlan((await A.splOpen('pictures/'+file)).src).program;
      assert.strictEqual(p.kind,'FX');
      return (x,y,src)=>X.run(p,{src},x,y);
    };
    const inset=await run('shoulder'), wall=await run('monitor-wall'), shadow=await run('key-shadow');
    const shot=(x,y)=>1+(x+3*y)%255;
    const four=(x,y)=>shot(x,y) | shot(x+1,y)<<8 | shot(x,y+1)<<16 | shot(x+1,y+1)<<24;
    for (const x of [0,135,136,159,160,295,296,319]) for (const y of [0,19,20,99,100,119,120,199]) {
      const inside=x>=136 && x<296 && y>=20 && y<120;
      assert.strictEqual(inset(x,y,shot),inside ? four(2*(x-136),2*(y-20)) : 0);
      assert.strictEqual(wall(x,y,shot),four(2*x%320,2*y%200));
    }
    const title=(x,y)=>x<10 && y<10 ? 241 : 0;
    assert.strictEqual(shadow(7,8,title),241);
    assert.strictEqual(shadow(12,12,title),1);
    assert.strictEqual(shadow(13,12,title),0);
    assert.strictEqual(shadow(10,0,title),0);
  };
  T['design: pixel effects preview a channel privately and bypass on the same frame'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load();
      for (const source of ['PLASMA','USER','CLIP','WORDS','MOTION']) {
        await C.exec('song.init',{}, {confirmed:true}); H.page('design');
        C.exec('vid.solo',{ch:0});
        if (source==='MOTION') {
          C.exec('motion.scene',{value:0});
          const r=await A.splRun((await A.splOpen('pictures/pulse')).src); assert(r.ok,r.error);
          assert(vid.liveScene(M.song,vid.chan(M.song,0).clip));
        } else if (source==='USER') {
          const r=await A.splRun((await A.splOpen('pictures/munching-squares')).src); assert(r.ok,r.error);
        } else {
          if (source==='CLIP') Doc.dispatch(vid.clipOps(M.song,0,vid.testCard()));
          Doc.dispatch(vid.ops(M.song,0,'gen',source));
          if (source==='WORDS') Doc.dispatch(vid.ops(M.song,0,'text','RISE'));
        }
        const {src}=await A.splOpen('pictures/mirror');
        vid.restart(); vid.step(1);
        const live=vid.checksum(), before=json(M.song), count=Doc.history.length;
        await C.exec('spl.picture',{}); H.frames(2);
        const d=A.pixelDraft(); assert(d.frame,d.error); lints(source+' mirror');
        const first=d.frame;
        await C.exec('spl.picture',{playing:false});
        H.clickId('sp.pixel.before'); H.frames(1); assert(d.bypass);
        assert(d.frame.rgba.some((v,i)=>v!==first.rgba[i]),source+' changes');
        H.clickId('sp.pixel.after'); H.frames(1);
        assert.strictEqual(d.frame.rgba.findIndex((v,i)=>v!==first.rgba[i]),-1);
        if (source==='PLASMA') {
          d.frame.advance(0); const moving=d.frame.advance(100).slice();
          assert(moving.some((v,i)=>v!==first.rgba[i]));
          await C.exec('spl.picture',{bypass:true}); await C.exec('spl.picture',{bypass:false});
          assert.strictEqual(d.frame.rgba.findIndex((v,i)=>v!==moving[i]),-1,'same moving frame');
        }
        assert.strictEqual(vid.checksum(),live); assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,count);
        const r=await A.splRun(src); assert(r.ok,r.error);
        vid.restart(); vid.step(1);
        assert.strictEqual(vid.rgba().findIndex((v,i)=>v!==first.rgba[i]),-1,source+' matches on air');
        assert.strictEqual(vid.meter().cost,first.cost,source+' cost');
        Doc.undo(); assert.strictEqual(json(M.song),before);
      }
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: Sundown previews the declared groups, ranges and switch before Run and after reload'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      const before=json(M.song), history=Doc.history.length;
      await C.exec('spl.open',{name:'pictures/sundown',preview:true});
      const draft=()=>A.pixelDraft(), rows=()=>V.pixelSettings(draft());
      H.frames(2); lints('Sundown');
      assert.deepStrictEqual(rows().map(o=>[o.j,o.heading,o.label]),[[1,'Sun','Radius'],[2,'Water','Reflection'],[0,'','Swell']]);
      assert(H.hit('sp.pixel.1').y<H.hit('sp.pixel.2').y && H.hit('sp.pixel.2').y<H.hit('sp.pixel.0').y);
      assert.strictEqual(H.hit('sp.pixel.2').args.value,0);
      for (let v=0;v<256;v++) assert.strictEqual(V.faceValue(rows()[0].control,v,255),(36+(v>>2))+'px');
      const first=draft().frame;
      first.advance(-1); first.advance(0); const lit=first.advance(100).slice();
      await C.exec('spl.picture',{playing:false});
      H.clickId('sp.pixel.2'); assert(await H.until(()=>!draft().busy));
      assert.strictEqual(draft().knobs[2],0); assert.strictEqual(draft().frame.position,first.position);
      assert.notDeepStrictEqual(draft().frame.rgba,lit);
      H.clickId('sp.pixel.2'); assert(await H.until(()=>!draft().busy));
      assert.deepStrictEqual(draft().frame.rgba,lit);
      H.clickId('sp.pixel.1'); assert(await H.until(()=>!draft().busy));
      const radius=draft().knobs[1]; assert.notStrictEqual(radius,112);
      assert.strictEqual(json(M.song),before); assert.strictEqual(history,Doc.history.length);
      const r=await A.splRun(U.spl.src); assert(r.ok,r.error);
      assert.deepStrictEqual(vid.knobs(M.song,0).slice(0,3),[132,radius,255]);
      assert.strictEqual(Doc.history.length,history+1);
      Doc.undo(); assert.strictEqual(json(M.song),before); Doc.redo();
      Doc.load(JSON.parse(json(M.song)));
      await C.exec('spl.open',{name:'pictures/channel-1-source'}); H.frames(2);
      assert.deepStrictEqual(rows().map(o=>[o.heading,o.control.scale,o.get()]),[['Sun','steps',radius],['Water','switch',255],['','linear',132]]);
      H.clickId('sp.pixel.2'); assert(await H.until(()=>!draft().busy));
      assert((await A.splRun(U.spl.src)).ok);
      assert.strictEqual(vid.knobs(M.song,0)[2],0);
      Doc.undo(); assert.strictEqual(vid.knobs(M.song,0)[2],255);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: the last of eight grouped pixel controls scrolls into reach and stays there'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('design.tool',{value:6});
      const nodes=[], controls=[], inputs=[];
      for(let j=0;j<8;j++) {
        nodes.push(['k'+j,'SETTING',20,j*80,{k:j}]);
        if(j) nodes.push(['s'+j,'ADD',150,j*80,{a:j===1?'k0':'s'+(j-1),b:'k'+j}]);
        controls.push('design.control k='+j+' label="Level" group="Bank '+j+'" unit="%"');
        inputs.push('vid.knob ch=0 j='+j+' value=32');
      }
      nodes.push(['out','OUT',340,560,{v:'s7'}]);
      C.exec('spl.text',{value:['design.tool value=1','design.pixel name="BANK" nodes='+JSON.stringify(nodes),...controls,'vid.sel ch=0','design.use',...inputs].join('\n')});
      await C.exec('spl.picture',{}); H.frames(2); lints('Bank top');
      assert(H.hit('sp.pixel.0') && !H.hit('sp.pixel.7'));
      for(let i=0;i<16 && !H.hit('sp.pixel.7');i++) {H.clickId('sp.pixel.scroll.dn'); H.frames(1);}
      H.clickId('sp.pixel.7'); assert(await H.until(()=>!A.pixelDraft().busy));
      assert.notStrictEqual(A.pixelDraft().knobs[7],32);
      assert(H.hit('sp.pixel.7') && H.hit('sp.pixel.frame')); lints('Bank bottom');
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: Four waves and Monitor wall draw every frame on two channels'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      H.page('design');
      for (const file of ['rings','monitor-wall']) {
        const result=await A.splRun((await A.splOpen('pictures/'+file)).src);
        assert(result.ok,result.error);
      }
      const before=json(M.song), h=Doc.history.length;
      const {src}=await A.splOpen('pictures/plasma');
      await C.exec('spl.picture',{}); H.frames(2); lints('Four waves');
      assert(H.hit('sp.pixel.channel') && H.hit('sp.pixel.1'));
      assert.strictEqual(A.pixelDraft().ch,1);
      const original=A.pixelDraft().frame.rgba.slice();
      await C.exec('spl.picture',{j:0,value:64});
      assert(A.pixelDraft().frame.rgba.some((v,i)=>v!==original[i]));
      await C.exec('spl.picture',{});
      assert.strictEqual(json(M.song),before);
      const r=await A.splRun(src); assert(r.ok,r.error);
      vid.restart(); vid.step(1);
      const meter=vid.meter(); assert.strictEqual(meter.next,480000);
      assert.strictEqual(meter.budget,512000); assert.strictEqual(meter.rate,30);
      assert.strictEqual(Doc.history.length,h+1);
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: factory sources keep SPL controls and apply starts only on first Use'] = async () => {
    const start=V.clone(M.song), tool=U.design.tool, vid=A.vid, sel=vid.ui().sel, saved={...U.spl};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const plan=A.pixelPlan((await A.splOpen('pictures/tunnel')).src);
      H.page('design'); C.exec('design.tool',{value:1}); vid.ui().sel=1;
      C.exec('design.open',{value:A.DESIGN_PIC_OWN.findIndex(o=>o.name==='TUNNEL')});
      const p=M.song.micro[U.design.prog];
      assert.deepStrictEqual(p.graph.controls,plan.program.graph.controls);
      assert.strictEqual(p.graph.controls[2].scale,'switch');
      H.frames(2); assert(C.when('design.use',{}),JSON.stringify([p.error,U.design.tool,C.whyNot('design.use',{}),A.designProg(M.song)?.name])); C.exec('design.use'); assert.deepStrictEqual(vid.knobs(M.song,1).slice(0,3),[0,20,0]);
      C.exec('vid.knob',{ch:1,j:1,value:37}); C.exec('design.use');
      assert.strictEqual(vid.knobs(M.song,1)[1],37);
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; vid.ui().sel=sel; H.frames(1); }
  };
  T['design: preview a title, place it twice and edit its words without changing its cuts'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool, ui={...vid.ui()}, cart=vid.cartIn();
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      vid.setCart(true); C.exec('vid.solo',{ch:0});
      const before=json(M.song), {src}=await A.splOpen('pictures/title-card');
      assert(!A.pixelPlan(src.replace('WIDE','BROKEN')) && !A.pixelPlan(src+'\nsong.init'));
      C.exec('spl.text',{value:'# font="BLOCK" speed=15\n'+src});
      await C.exec('spl.picture',{}); H.frames(2);
      assert(H.hit('sp.title')); lints('Title');
      const text='EVENING/EDITION';
      await C.exec('spl.picture',{words:'"NEWS" speed=17'});
      await C.exec('spl.picture',{j:8,value:120});
      assert.strictEqual(A.pixelDraft().title,'"NEWS" speed=17');
      await C.exec('spl.picture',{words:text});
      await C.exec('spl.picture',{j:9,value:4});
      await C.exec('spl.picture',{j:10,value:2});
      assert(U.spl.src.startsWith('# font="BLOCK" speed=15'));
      const frame=A.pixelDraft().frame;
      assert.strictEqual(json(M.song),before);
      await C.exec('spl.run');
      const sc=vid.of(M.song).generators[0];
      assert.deepStrictEqual([sc.name,sc.text,sc.font,sc.look,sc.speed],['EVENING EDITION',text,'NEWS','NEON',120]);
      assert.strictEqual(vid.cues(M.song).length,0);
      vid.setCart(false); assert(vid.cartMissing(M.song).includes('NEWS')); vid.setCart(true);
      H.frames(2); assert(H.hit('sp.video')); lints('Title saved');
      const savedTitle=json(M.song);
      H.clickId('sp.video'); H.frames(2);
      assert.strictEqual(vid.loopPreview().scene.generator,0);
      assert.strictEqual(json(M.song),savedTitle);
      C.exec('vid.place',{generator:0,ch:0,bar:0}); C.exec('vid.place',{generator:0,ch:0,bar:2});
      C.exec('vid.scrub',{step:0}); vid.restart(); vid.step(1);
      assert(frame.rgba.some((v,i)=>i%4!==3 && v));
      assert.strictEqual(vid.rgba().findIndex((v,i)=>frame.rgba[i]!==v),-1,'solo title matches preview');
      C.exec('vid.join',{k:1,value:2,beats:2});
      const prior=V.clone(M.song.video);
      H.page('design'); await C.exec('spl.open',{name:'scenes/1'});
      assert.strictEqual(A.backdropEdit().links.length,2);
      await C.exec('spl.picture',{words:'LATE/EDITION'});
      await C.exec('spl.run');
      assert.deepStrictEqual(vid.cues(M.song),prior.cues);
      assert.deepStrictEqual(vid.of(M.song).channels,prior.channels);
      for (const pos of [0,32]) assert.strictEqual(vid.pictureAt(M.song,0,pos).text,'LATE/EDITION');
      await C.exec('spl.video',{}); H.frames(2);
      assert.strictEqual(U.page,'vid'); assert.strictEqual(vid.ui().cue,1);
      assert(!vid.loopPreview()); assert(H.hit('vid.tl.edit'));
      Doc.undo(); assert.deepStrictEqual(M.song.video,prior); assert(!C.can('spl.video',{}));
      H.page('design'); await C.exec('spl.open',{name:'scenes/1'});
      await C.exec('spl.picture',{words:'MORNING/EDITION'}); H.frames(2);
      H.clickId('sp.pixel.copy'); H.frames(2); lints('Copied title');
      assert.deepStrictEqual(vid.of(M.song).generators[1],{...prior.generators[0],name:'EVENING EDITION 2',text:'MORNING/EDITION'});
      Doc.undo(); assert.deepStrictEqual(M.song.video,prior);
    } finally {
      vid.setCart(cart); C.exec('spl.text',{value:''}); V.setSong(start); Object.assign(U.spl,saved); U.design.tool=tool; U.vid=ui; H.frames(1);
    }
  };
  T['design: update a saved backdrop across linked clips, isolate one and reject stale edits'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('vid.view',{value:11}); C.exec('vid.seed',{ch:1,value:731});
      C.exec('vid.capture',{ch:1,name:'TIDE "A"'});
      C.exec('vid.place',{ch:1,bar:2,generator:0});
      C.exec('vid.join',{k:1,value:2,beats:2}); C.exec('vid.cueWipe',{k:1,value:5});
      C.exec('vid.mangle',{k:1,mirror:1}); H.frames(2);
      const initial=V.clone(M.song.video), count=Doc.history.length;
      C.exec('spl.text',{value:''}); H.clickId('vid.tl.edit');
      assert(await H.until(()=>A.pixelDraft()?.frame)); H.frames(2);
      assert.strictEqual(A.backdropEdit().links.length,2);
      assert.strictEqual(A.pixelDraft().seed,731); assert.strictEqual(A.pixelDraft().program.name,'TIDE "A"');
      assert(H.texts.some(t=>t.s.includes('2 LINKED CLIPS'))); lints('Edit shared scene');
      await C.exec('spl.picture',{j:8,value:87});
      assert.deepStrictEqual(M.song.video,initial);
      assert.deepStrictEqual(A.backdropClip(),{ch:1,bar:2}); H.frames(2);
      H.clickId('sp.pixel.only'); H.frames(2);
      assert.strictEqual(Doc.history.length,count+1);
      assert.strictEqual(A.backdropEdit().index,1);
      assert.deepStrictEqual(vid.cues(M.song),[initial.cues[0],{...initial.cues[1],generator:1}]);
      assert.deepStrictEqual(vid.of(M.song).generators[0],initial.generators[0]);
      assert.strictEqual(vid.of(M.song).generators[1].speed,87);
      assert(!H.hit('sp.pixel.only'));
      V.undo(); assert.deepStrictEqual(M.song.video,initial);
      await C.exec('spl.open',{name:'scenes/1'}); H.frames(1);
      assert(!H.hit('sp.pixel.only') && !C.can('spl.savePicture',{only:true}));
      await C.exec('spl.picture',{j:8,value:87});
      await C.exec('spl.run'); H.frames(1);
      assert.strictEqual(Doc.history.length,count+1);
      assert.strictEqual(vid.of(M.song).generators.length,1);
      assert.deepStrictEqual(vid.cues(M.song),initial.cues);
      assert.deepStrictEqual(vid.of(M.song).channels,initial.channels);
      for(const step of [0,32]) assert.strictEqual(vid.pictureAt(M.song,1,step).speed,87);
      await C.exec('spl.picture',{j:0,value:2}); await C.exec('spl.picture',{});
      assert.strictEqual(A.pixelDraft().knobs[8],87);
      V.undo(); assert.deepStrictEqual(M.song.video,initial);
      assert(!(await A.splRun(U.spl.src)).ok,'undo invalidated this editor target');
      await C.exec('spl.open',{name:'scenes/1',layer:1,bar:2,clip:true});
      C.exec('vid.independent',{k:1});
      const stale=json(M.song);
      assert(!C.can('spl.savePicture',{only:true}));
      await C.exec('spl.picture',{});
      C.exec('spl.savePicture',{only:true});
      assert(U.spl.err.includes('changed'));
      assert.strictEqual(json(M.song),stale);
      assert(!(await A.splRun(U.spl.src)).ok,'the set of linked clips changed');
      await C.exec('spl.open',{name:'scenes/2'});
      assert.strictEqual(A.backdropEdit().links.length,1);
      await C.exec('spl.picture',{j:8,value:138}); await C.exec('spl.run');
      assert.deepStrictEqual(vid.of(M.song).generators[0],initial.generators[0]);
      assert.strictEqual(vid.of(M.song).generators[1].speed,138);
      assert.deepStrictEqual(vid.cues(M.song)[1],{...initial.cues[1],generator:1});
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('TIDE')));
      await C.exec('spl.open',{name:'scenes/2'});
      assert.strictEqual(A.pixelDraft().knobs[8],138);
      assert.strictEqual(A.pixelDraft().seed,731);
      const final=json(M.song);
      C.exec('spl.text',{value:U.spl.src+'\nsong.init'});
      assert(!(await A.splRun(U.spl.src)).ok);
      assert.strictEqual(json(M.song),final);
    } finally {
      C.exec('spl.text',{value:''}); V.setSong(start); Object.assign(U.spl,saved); U.design.tool=tool; U.vid=ui; H.frames(1);
    }
  };
  T['design: backdrop SPL previews every chip picture and writes edits into the source'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      const startWithoutGenerators=M.song, before=json(M.song), count=Doc.history.length;
      for (const p of A.splBackdrops) {
        await C.exec('spl.open',{name:'backdrops/'+p.file}); H.frames(2);
        const draft=A.pixelDraft();
        if (p.preset!=null) assert.deepStrictEqual(vid.PRESETS[p.gen][p.preset],[p.name,p.knobs,p.speed]);
        assert(draft?.frame,draft?.error || p.name); assert.strictEqual(draft.backdrop,p.gen);
        assert(!H.hit('sp.pixel.channel')); assert(H.hit('sp.pixel.8')); lints(p.name);
        const r=await A.splRun(U.spl.src);
        assert(r.ok,r.error);
        assert.deepStrictEqual(vid.of(M.song).generators[0],vid.backdrop(startWithoutGenerators,p.name));
        assert.strictEqual(vid.cues(M.song).length,0);
        V.undo(); H.frames(1); assert.strictEqual(json(M.song),before);
      }
      const src='# speed=7 knobs=[6]\nvid.backdrop name="speed=5" gen="GLOBE" knobs=[220, # 101\n 150, 200, 180, 5] speed=30';
      for(const bad of [src+' extra=1',src+' \nsong.init',src.replace('220','256'),src.replace('GLOBE','CLIP'),src.replace('30','1.5')])
        assert(!A.pixelPlan(bad),bad);
      C.exec('spl.text',{value:src}); await C.exec('spl.picture',{});
      await C.exec('spl.picture',{playing:false});
      const frame=A.pixelDraft().frame.rgba.slice();
      await C.exec('spl.picture',{j:1,value:101});
      await C.exec('spl.picture',{j:8,value:88});
      assert.strictEqual(U.spl.src,src.replace('150','101').replace('speed=30','speed=88'));
      assert(!A.pixelDraft().playing && A.pixelDraft().frame.rgba.some((v,i)=>v!==frame[i]));
      await C.exec('spl.picture',{}); assert.strictEqual(U.spl.src,src);
      assert.strictEqual(json(M.song),before); assert.strictEqual(Doc.history.length,count);
    } finally { V.setSong(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: Save Copy keeps linked clips intact and edits the new scene'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('vid.seed',{ch:1,value:731}); C.exec('vid.speed',{ch:1,value:123});
      await C.exec('spl.open',{name:'pictures/spiral',preview:true});
      await C.exec('spl.picture',{playing:false}); await C.exec('spl.picture',{j:2,value:157});
      C.exec('spl.savePicture',{});
      C.exec('vid.place',{ch:1,bar:0,generator:0}); C.exec('vid.place',{ch:1,bar:2,generator:0});
      const prior=V.clone(M.song);
      await C.exec('spl.open',{name:'scenes/1',layer:1,bar:2});
      await C.exec('spl.picture',{j:1,value:0}); H.frames(2);
      assert(!H.hit('sp.pixel.only'),'a placement preview cannot change a clip');
      await C.exec('spl.open',{name:'scenes/1',layer:1,bar:2,clip:true});
      await C.exec('spl.picture',{j:1,value:0}); H.frames(2);
      H.clickId('sp.pixel.only'); H.frames(2);
      assert.deepStrictEqual(vid.cues(M.song)[1],{...prior.video.cues[1],generator:1});
      assert.deepStrictEqual(M.song.micro,prior.micro);
      assert.strictEqual(vid.of(M.song).generators[1].k[1],0);
      Doc.undo(); assert.deepStrictEqual(M.song,prior);
      await C.exec('spl.open',{name:'scenes/1',layer:1,bar:2});
      await C.exec('spl.picture',{j:1,value:0}); H.frames(2);
      H.clickId('sp.pixel.copy'); H.frames(2); lints('Copied picture');
      const scenes=()=>vid.of(M.song).generators;
      assert.strictEqual(A.backdropEdit().index,1);
      assert.strictEqual(A.backdropEdit().links.length,0);
      assert.deepStrictEqual(scenes()[1],{...scenes()[0],name:'SPIRAL 2',k:scenes()[0].k.map((v,i)=>i===1?0:v)});
      assert.deepStrictEqual(M.song.micro,prior.micro);
      assert.strictEqual(A.pixelPlan(U.spl.src).knobs[1],0);
      await C.exec('spl.picture',{j:2,value:41}); await C.exec('spl.run');
      assert.strictEqual(scenes()[1].k[2],41);
      C.exec('spl.text',{value:U.spl.src.replace('palette="ICE"','palette="SUNSET"')});
      await C.exec('spl.picture',{}); C.exec('spl.savePicture',{copy:true});
      assert.strictEqual(scenes()[2].prog,1);
      assert.deepStrictEqual(M.song.micro.map(p=>p.graph.pal),[2,5]);
      assert.deepStrictEqual(scenes()[0],prior.video.generators[0]);
      assert.deepStrictEqual(vid.cues(M.song),prior.video.cues);
      await C.exec('spl.video',{});
      assert.strictEqual(vid.loopPreview().scene.generator,2);
      assert.strictEqual(vid.loopPreview().scene.target.bar,2);
      Doc.undo(); Doc.undo(); Doc.undo(); assert.deepStrictEqual(M.song,prior);
    } finally { V.setSong(start); Object.assign(U.spl,saved); U.design.tool=tool; U.vid=ui; H.frames(1); }
  };
  T['design: edit a saved SPL picture independently of its layer and other takes'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('vid.seed',{ch:1,value:731}); C.exec('vid.speed',{ch:1,value:123});
      await C.exec('spl.open',{name:'pictures/spiral',preview:true});
      await C.exec('spl.picture',{playing:false}); await C.exec('spl.picture',{j:2,value:157});
      const original=A.pixelDraft().frame;
      original.advance(0); const sample=original.advance(90).slice();
      C.exec('spl.savePicture',{}); C.exec('spl.savePicture',{});
      C.exec('vid.seed',{ch:1,value:99}); C.exec('vid.speed',{ch:1,value:7});
      H.page('vid'); C.exec('vid.view',{value:11});
      C.exec('vid.place',{ch:1,bar:0,generator:1}); C.exec('vid.place',{ch:1,bar:2,generator:1});
      C.exec('vid.join',{k:1,value:2,beats:2}); C.exec('vid.mangle',{k:1,mirror:1});
      const before=V.clone(M.song); C.exec('spl.text',{value:''}); H.frames(2);
      H.clickId('vid.tl.edit');
      assert(await H.until(()=>A.pixelDraft()?.frame));
      await C.exec('spl.picture',{playing:false}); H.frames(2);
      assert(!H.hit('sp.pixel.channel') && !H.hit('sp.pixel.save') && !C.can('spl.savePicture',{}));
      assert(H.texts.some(t=>t.s.includes('2 LINKED CLIPS'))); lints('Edit Spiral');
      const frame=A.pixelDraft().frame;
      frame.advance(0);
      assert.strictEqual(frame.advance(90).findIndex((b,i)=>b!==sample[i]),-1,'seed and speed belong to the take');
      await C.exec('spl.picture',{j:1,value:0}); await C.exec('spl.run');
      assert.strictEqual(M.song.micro.length,1);
      assert.deepStrictEqual(vid.of(M.song).generators.map(sc=>sc.k[1]),[255,0]);
      assert.strictEqual(A.pixelPlan(U.spl.src).knobs[1],0);
      const prior=V.clone(M.song);
      C.exec('spl.text',{value:U.spl.src.replace('palette="ICE"','palette="SUNSET"')});
      await C.exec('spl.picture',{}); await C.exec('spl.run');
      assert.deepStrictEqual(M.song.micro.map(p=>p.graph.pal),[2,5]);
      assert.deepStrictEqual(vid.of(M.song).generators.map(sc=>sc.prog),[0,1]);
      assert.deepStrictEqual(vid.cues(M.song),before.video.cues);
      assert.deepStrictEqual(vid.of(M.song).channels,before.video.channels);
      for (const step of [0,32]) assert.strictEqual(vid.pictureAt(M.song,1,step).prog,1);
      Doc.undo(); assert.deepStrictEqual(M.song,prior);
      assert(!(await A.splRun(U.spl.src)).ok);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('SPIRAL')));
      await C.exec('spl.open',{name:'scenes/2'});
      assert.strictEqual(A.pixelDraft().knobs[1],0);
      C.exec('vid.independent',{k:1});
      assert(!(await A.splRun(U.spl.src)).ok,'reopen when the links change');
    } finally {
      C.exec('spl.text',{value:''}); V.setSong(start); Object.assign(U.spl,saved); U.design.tool=tool; U.vid=ui; H.frames(1);
    }
  };
  T['design: save picture takes from Preview without replacing layers or cuts'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      H.page('design'); C.exec('vid.solo',{ch:1});
      const before=json(M.song), layers=json(vid.of(M.song).channels), cuts=json(vid.cues(M.song));
      await A.splOpen('pictures/spiral');
      assert(!C.can('spl.savePicture',{}));
      await C.exec('spl.picture',{}); H.frames(2); lints('Save picture');
      const count=Doc.history.length;
      H.clickId('sp.pixel.save');
      assert.strictEqual(Doc.history.length,count+1); assert(C.can('spl.video',{}));
      await C.exec('spl.picture',{j:1,value:0}); H.frames(1); assert(!A.hasSavedVideo()); assert(!H.hit('sp.video'));
      const frame=A.pixelDraft().frame;
      C.exec('spl.savePicture',{});
      assert.strictEqual(json(vid.of(M.song).channels),layers);
      assert.strictEqual(json(vid.cues(M.song)),cuts);
      const scenes=vid.of(M.song).generators;
      assert.deepStrictEqual(scenes.map(sc=>[sc.name,sc.prog,sc.k[1]]),[['SPIRAL',0,255],['SPIRAL 2',0,0]]);
      assert.strictEqual(M.song.micro.length,1);
      const full=JSON.parse(json(M.song));
      while (full.micro.length<64) full.micro.push({...full.micro[0],name:'COPY '+full.micro.length});
      C.exec('vid.place',{ch:1,bar:0,generator:1});
      H.page('vid'); C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.scrub',{step:0}); vid.step(1);
      assert.strictEqual(vid.rgba().findIndex((b,i)=>frame.rgba[i]!==b),-1,'placed scene matches the preview');
      Doc.undo(); Doc.undo(); assert.strictEqual(vid.of(M.song).generators.length,1);
      Doc.undo(); assert.strictEqual(json(M.song),before);
      Doc.load(full); H.page('design');
      await C.exec('spl.open',{name:'pictures/spiral',preview:true});
      C.exec('spl.savePicture',{});
      assert.strictEqual(vid.of(M.song).generators[2]?.prog,0,'reuse the graph after reload with every slot occupied');
      const unchanged=json(M.song);
      await C.exec('spl.open',{name:'pictures/marble',preview:true});
      C.exec('spl.savePicture',{});
      assert.strictEqual(json(M.song),unchanged,'a new graph needs a free slot');
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: pixel preview matches the solo VSE frame and cost without touching the live chip'] = async () => {
    const start=V.clone(M.song), vid=A.vid, saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      H.page('design'); C.exec('vid.solo',{ch:0});
      const {src}=await A.splOpen('pictures/rings');
      assert(!A.pixelPlan(src+'\nsong.init') && !A.pixelPlan(src+'\nvid.knob ch=0 j=1 value=12') && !A.pixelPlan(src.replace('k=0 start=12','k=1 start=12')));
      assert(A.pixelPlan(src)); H.frames(2); assert(H.hit('sp.picture'));
      vid.step(1);
      const live=vid.checksum(), song=json(M.song), count=Doc.history.length;
      await C.exec('spl.picture',{}); H.frames(2);
      const first=A.pixelDraft();
      assert(first.frame,first.error); assert(H.hit('sp.pixel.0')); lints('Rings');
      assert.strictEqual(first.knobs[0],12);
      H.clickId('sp.pixel.play'); assert(!first.playing);
      H.clickId('sp.pixel.frame'); assert(first.playing);
      first.frame.advance(-1); first.frame.advance(0);
      assert(first.frame.advance(80).some((b,i)=>first.frame.rgba[i]!==b));
      await C.exec('spl.picture',{playing:false});
      await C.exec('spl.picture',{j:0,value:79});
      const d=A.pixelDraft(), f=d.frame;
      assert(!d.playing && f.rgba.some((b,i)=>first.frame.rgba[i]!==b));
      assert.strictEqual(vid.checksum(),live); assert.strictEqual(json(M.song),song);
      assert.strictEqual(Doc.history.length,count);
      const r=await A.splRun(src); assert(r.ok,r.error);
      assert.strictEqual(vid.knobs(M.song,0)[0],79);
      assert.strictEqual(f.position,first.frame.position);
      vid.restart(); vid.step(f.position+1);
      const px=vid.rgba(), meter=vid.meter();
      assert.deepStrictEqual([f.cost,f.budget,f.rgba.length],[meter.cost,meter.budget,px.length]);
      assert.strictEqual(px.findIndex((b,i)=>f.rgba[i]!==b),-1,'every channel byte matches');
      assert.strictEqual(Doc.history.length,count+1);
      Doc.undo(); assert(json(M.song)===song,'one undo restores the original channel and design slots');
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['design: SPL controls survive source edits and song reload on a video channel'] = async () => {
    const start = V.clone(M.song), vid = A.vid;
    try {
      await C.exec('song.init', {}, { confirmed: true });
      vid.ui().sel = 0; H.page('design');
      const o = await A.splOpen('pictures/rings');
      assert(o.ok);
      const run = await A.splRun(o.src); assert(run.ok, run.line + ' ' + run.error);
      const i = U.design.prog, desc = () => vid.knobList(M.song, 0)[0];
      assert.strictEqual(desc().label, 'Density');
      const src = A.designText(M.song.micro[i]);
      assert(src.includes('design.control k=0 label="Density"'));
      assert(!C.when('design.control', { k: 0, scale: 'exp', label: 'Bad', low: 0 }));
      C.exec('design.view', { value: 2 });
      C.exec('design.textDraft', { value: src.replace('"Density"', '"Spacing" group="Pattern"') }); H.frames(2);
      assert(H.texts.some(t => t.s === 'Spacing') && H.texts.some(t => t.s === 'Pattern'));
      assert.strictEqual(desc().label, 'Density'); lints('video draft');
      C.exec('design.textRevert'); C.exec('design.view', { value: 0 });
      const changed = await A.designFromText(src.replace('"Density"', '"Spacing"'));
      assert(changed.ok, changed.line + ' ' + changed.error);
      assert.strictEqual(desc().label, 'Spacing');
      Doc.undo(); assert.strictEqual(desc().label, 'Density'); Doc.redo();
      C.exec('vid.knob', { ch: 0, j: 0, value: 179 });
      Doc.load(JSON.parse(json(M.song)));
      assert.strictEqual(desc().label, 'Spacing');
      assert.strictEqual(vid.knobs(M.song, 0)[0], 179);
      C.exec('design.tool', { value: 1 }); C.exec('design.prog', { value: i });
      C.exec('design.control', { k: 0, scale: 'switch', label: 'Bands' });
      H.frames(2); lints('Rings switch');
      H.clickId('dz.pixel.0'); H.frames(1); assert.strictEqual(vid.knobs(M.song, 0)[0], 0);
      H.clickId('dz.pixel.0'); H.frames(1); assert.strictEqual(vid.knobs(M.song, 0)[0], 255);
    } finally { Doc.load(start); H.frames(1); }
  };
  // VIDEO EFFECT and WIPE DESIGN (43.20): the machine's own opened as designs of yours, each compiling to the VSE-88's
  // pixel microcode within its price; USE puts each on VID's channel, the chip draws it, a cue takes ITS OWN wipe.
  T['design: VIDEO EFFECT and WIPE DESIGN open the machine\'s own, compile to pixel microcode, and run on a VID channel'] = async () => {
    const start = V.clone(M.song), vid = A.vid, PX = window.S88Pix;
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 1 }); H.frames(2); lints('VIDEO EFFECT DESIGN with no designs');
      const own = A.DESIGN_PIC_OWN;
      assert(own.length >= 5, 'the machine\'s sources and effects to open: ' + own.length);
      own.forEach((o, i) => {
        C.exec('design.open', { value: i }); const p = M.song.micro[U.design.prog];
        assert(p && p.name === o.name && !p.error && p.px && p.px.length > 0 && p.px.length <= 64, o.name + ' compiles: ' + (p && p.error));
        { const v = PX.verify(p); assert(v.ok && v.cost === p.cost, o.name + ': the chip would take it at its price: ' + JSON.stringify(v)); }
        H.frames(1); lints(o.name + ' open');
      });
      // a source on channel 1: USER, drawing it; an effect over it (MIRROR: the picture the same both sides of the middle)
      vid.ui().sel = 0; const cyc = M.song.micro.findIndex(p => p.name === 'MUNCHING SQUARES');
      C.exec('design.prog', { value: cyc }); assert(C.when('design.use', {}), 'USE: ' + C.whyNot('design.use', {})); C.exec('design.use');
      assert.deepStrictEqual([vid.get(M.song, 0, 'gen'), vid.get(M.song, 0, 'prog')], ['USER', cyc], 'USE: channel 1 a USER source drawing MUNCHING SQUARES');
      const cycle = M.song.micro.findIndex(p => p.name === 'CYCLE');
      C.exec('design.prog', { value: cycle }); C.exec('design.use'); H.frames(2);
      assert(H.hit('dz.pixel.0') && !H.hit('dz.pixel.1'), 'only the rings setting is used');
      C.exec('vid.knob', { ch: 0, j: 0, value: 37 }); H.frames(2);
      assert.strictEqual(vid.knobs(M.song, 0)[0], 37);
      lints('channel controls on Design');
      C.exec('design.prog', { value: cyc }); C.exec('design.use');
      const sym = () => { const px = vid.rgba(); if (!px) return -1; const h = 200, w = px.length / 4 / h; let same = 0, n = 0;
        for (let y = 0; y < h; y += 7) for (let x = 0; x < w / 2; x += 3) { const a = (y * w + x) * 4, b = (y * w + w - 1 - x) * 4; ++n; if (px[a] === px[b] && px[a + 1] === px[b + 1] && px[a + 2] === px[b + 2]) ++same; }
        return same / n; };
      vid.step(2); const before = sym();
      const mir = M.song.micro.findIndex(p => p.name === 'MIRROR'); C.exec('design.prog', { value: mir }); C.exec('design.use');
      assert.strictEqual(vid.get(M.song, 0, 'fx'), mir, 'USE: MIRROR over channel 1');
      vid.step(2); const after = sym();
      assert(before < 0 || (before < 0.9 && after > 0.97), 'the chip draws the source, then the effect over it: ' + [before, after]);
      // WIPE DESIGN: a ROM family opened as a design, made the channel's own, and a cue takes it
      C.exec('design.tool', { value: 4 }); H.frames(2); lints('WIPE DESIGN');
      const fams = A.designWipeFamilies(); C.exec('design.open', { value: fams.length - 1 });
      const w = M.song.micro[U.design.prog]; assert(w.kind === 'WIPE' && !w.error && w.px.length > 0, 'a wipe family compiles: ' + w.error);
      C.exec('design.use'); assert.strictEqual(vid.get(M.song, 0, 'wprog'), U.design.prog, 'USE: channel 1\'s own wipe');
      assert.strictEqual(vid.wipeName(-2), 'ITS OWN', 'a cue\'s wipe reads ITS OWN');
      H.frames(1); lints('a wipe design open');
      // DELETE renumbers the channel's designs
      C.exec('design.prog', { value: 0 }); await C.exec('design.remove', {}, { confirmed: true });
      assert.deepStrictEqual([vid.get(M.song, 0, 'prog'), vid.get(M.song, 0, 'fx')], [cyc - 1, mir - 1], 'the designs after it renumbered on the channel');
    } finally { K.menu = null; Doc.load(start); H.frames(1); }
  };
  // MANGLER DESIGN (section 49): the machine's own mangles opened as designs of yours, each compiling to the note
  // microcode; NEW makes one that changes notes or one that makes them; USE puts it on the pattern as a USER mangle,
  // and the engine plays what it says (EUCLID's hits on the pattern's render); DELETE renumbers the mangles.
  T['design: MANGLER DESIGN opens the machine\'s own mangles, compiles to note microcode, and plays as a USER mangle'] = async () => {
    const start = V.clone(M.song), NT = window.S88Note;
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 3 }); H.frames(2); lints('MANGLER DESIGN with no designs');
      assert(!C.when('design.add', { type: 'MAKE' }), 'MAKE is no node to add: it is the end of a mangle that makes notes');
      C.exec('design.new', { factory: 0 }); C.exec('design.new', { factory: 1 });
      assert.deepStrictEqual(M.song.micro.map(p => [p.tool, p.kind, !p.error]), [['MANGLER', 'REW', true], ['MANGLER', 'GEN', true]], 'NEW: one that changes notes, one that makes them');
      H.frames(1); lints('a new mangle open');
      A.DESIGN_MANGLE_OWN.forEach((k, i) => {
        C.exec('design.open', { value: i }); const p = M.song.micro[U.design.prog];
        assert(p && p.name === k && !p.error && p.nm.length > 0 && p.nm.length <= NT.MAX && NT.verify(p).ok, k + ' compiles: ' + (p && p.error));
        assert.deepStrictEqual(p.defaults, (NT.OWN[k] || NT.PORTS[k]).defaults, k + ': its settings where the machine\'s start');
        H.frames(1); lints(k + ' open');
      });
      // EUCLID on the pattern in front, 3 in 8 on pad 36
      const eu = M.song.micro.findIndex(p => p.name === 'EUCLID'); C.exec('design.prog', { value: eu });
      const t = U.track, pat = M.song.tracks[t].patterns[U.pattern != null ? U.pattern : 0] || M.song.tracks[t].patterns[0], n0 = (pat.mangles || []).length;
      assert(C.when('design.use', {}), 'USE: ' + C.whyNot('design.use', {})); C.exec('design.use');
      const pats = M.song.tracks[t].patterns, m = pats.map(q => (q.mangles || [])).find(l => l.some(x => x.type === 'USER' && x.prog === eu));
      assert(m && m.length === n0 + 1, 'USE: a USER mangle on the pattern, playing EUCLID');
      const x = m.find(q => q.type === 'USER'); assert.deepStrictEqual([x.p.k1, x.p.k2, x.p.k3, x.p.k4], [3, 8, 0, 36], 'its settings EUCLID\'s own');
      assert(!D.manglesFor(0).some(d => d.type === 'USER') && !D.manglesFor(3).some(d => d.type === 'USER'), 'USER is not in ADD A MANGLE: it comes from DESIGN');
      // DELETE the first design: the mangle's design renumbered
      C.exec('design.prog', { value: 0 }); await C.exec('design.remove', {}, { confirmed: true });
      const m2 = M.song.tracks[t].patterns.map(q => (q.mangles || [])).find(l => l.some(q => q.type === 'USER'));
      assert(m2 && m2.find(q => q.type === 'USER').prog === eu - 1, 'DELETE renumbers the USER mangle\'s design');
      assert.deepStrictEqual(S.validate(M.song), [], 'the song valid with a USER mangle');
    } finally { K.menu = null; Doc.load(start); H.frames(1); }
  };
  // VOICE DESIGN (section 49): a patch run over a cycle and printed into a wavetable set a TABLE operator plays. The
  // machine's own waves open as designs; USE prints one into a set marked with its design and plays it on the operator;
  // an edit (a setting, a node) prints it again; DELETE leaves the set, a drawn one now.
  T['design: VOICE DESIGN prints a patch into a wavetable set and plays it on the operator'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro;
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 5 }); H.frames(2); lints('VOICE DESIGN with no designs');
      assert(!C.when('design.add', { type: 'NATIVE' }), 'a voice calls no machine block');
      C.exec('design.new', {});
      assert.deepStrictEqual(M.song.micro.map(p => [p.tool, !p.error, !!p.wave, p.code.length]), [['VOICE', true, true, 0]], 'NEW: a voice, its program kept to print, no insert\'s program');
      H.frames(1); lints('a new voice open');
      Object.keys(MC.VOICES).forEach((k, i) => {
        C.exec('design.open', { value: i }); const p = M.song.micro[U.design.prog];
        assert(p && p.name === k && !p.error && p.wave && MC.verify(p.wave).ok, k + ' compiles: ' + (p && p.error));
        H.frames(1); lints(k + ' open');
      });
      // PULSE: sixteen frames along SHAPE, on operator A of the track's sound
      const pu = M.song.micro.findIndex(p => p.name === 'PULSE'); C.exec('design.prog', { value: pu });
      const t = M.song.tracks.findIndex(tr => tr.mode === 0 || tr.mode === 1); C.exec('track.select', { t }); U.op = 0;
      const n0 = (M.song.tables || []).length;
      assert(C.when('design.use', {}), 'USE: ' + C.whyNot('design.use', {})); C.exec('design.use');
      const tabs = M.song.tables, k = tabs.findIndex(x => x.design === pu), set = tabs[k];
      assert(tabs.length === n0 + 1 && set && set.name === 'PULSE' && set.frames.length === 16, 'USE: a set of 16 frames, PULSE, marked with its design: ' + JSON.stringify(tabs.map(x => [x.name, x.design, x.frames.length])) + ' ' + pu);
      const op = A.patch().ops[0];
      assert(op.type === 'TABLE' && op.table === 'PULSE', 'operator A a TABLE playing it');
      H.frames(2); assert(H.hit('dz.voice.live') && H.hit('dz.preview.0'));
      H.clickId('dz.voice.live'); H.frames(2);
      assert(H.hit('dz.voice.pos') && !H.hit('dz.voice.rk3'), 'PULSE exposes shape and hides unused knobs');
      lints('live voice faceplate'); H.clickId('dz.voice.live'); H.frames(1);
      const f0 = D.b64ToFrame(set.frames[0]), f15 = D.b64ToFrame(set.frames[15]), up = (/** @type {Float32Array} */ f) => f.filter(v => v > 0).length;
      assert(Math.abs(up(f0) - 128) < 6 && up(f15) > 230, 'its first frame a square, its last narrow: ' + up(f0) + ', ' + up(f15) + ' of 256 high');
      // USE again: the same set printed again, none added
      C.exec('design.use'); assert(M.song.tables.length === n0 + 1, 'USE again prints the same set');
      // an edit prints it again: the SHAPE knob's range turned round, the first frame now the narrow one
      const w = M.song.micro[pu].graph.nodes.find(n => n.id === 'w');
      C.exec('design.param', { id: w.id, name: 'lo', value: 0.06 }); C.exec('design.param', { id: w.id, name: 'hi', value: 0.5 });
      assert(up(D.b64ToFrame(M.song.tables[k].frames[0])) > 230, 'an edit prints the set again');
      // ORGAN's settings: its 16' down to nothing, printed again without its fundamental
      const or = M.song.micro.findIndex(p => p.name === 'ORGAN'); C.exec('design.prog', { value: or }); C.exec('design.use');
      const ko = M.song.tables.findIndex(x => x.design === or), h1 = (/** @type {Float32Array} */ f) => Math.hypot(f.reduce((a, v, i) => a + v * Math.cos(2 * Math.PI * i / 256), 0), f.reduce((a, v, i) => a + v * Math.sin(2 * Math.PI * i / 256), 0)) / 128;
      const before = h1(D.b64ToFrame(M.song.tables[ko].frames[0]));
      C.exec('design.setting', { k: 1, value: 0 });
      assert(before > 0.2 && h1(D.b64ToFrame(M.song.tables[ko].frames[0])) < 0.03, 'ORGAN\'s 16\' at 0: its fundamental gone from the set (' + before.toFixed(2) + ' before)');
      H.frames(1); lints('ORGAN printed');
      // LIVE (spec 52): operator A plays the ORGAN's design itself, per voice; on SOUND beside the set, both pages' lints
      U.op = 0; assert(C.when('op.live', { k: 0 }), 'LIVE offered for a set printed from a design: ' + C.whyNot('op.live', { k: 0 }));
      assert(M.song.micro[or].gain > 0, 'the design keeps its print\'s gain, for LIVE: ' + M.song.micro[or].gain);
      C.exec('op.live', { k: 0 }); assert.strictEqual(A.patch().ops[0].live, 1, 'LIVE on');
      assert.deepStrictEqual(S.validate(M.song), [], 'the song valid with a LIVE operator');
      H.page('sound'); H.frames(2); assert(H.hit('op0.live'), 'LIVE on SOUND, beside the set'); lints('SOUND with a LIVE operator');
      C.exec('op.live', { k: 0 }); assert.strictEqual(A.patch().ops[0].live, 0, 'LIVE off: the print');
      C.exec('op.table', { k: 0, value: 0 }); assert(!C.when('op.live', { k: 0 }), 'no LIVE for a ROM set');
      H.page('design'); H.frames(1);
      // DELETE the first design: the sets kept, their designs renumbered
      C.exec('design.prog', { value: 0 }); await C.exec('design.remove', {}, { confirmed: true });
      assert.deepStrictEqual([M.song.tables[k].design, M.song.tables[ko].design], [pu - 1, or - 1], 'DELETE renumbers the sets\' designs');
      C.exec('design.prog', { value: pu - 1 }); await C.exec('design.remove', {}, { confirmed: true });
      assert(M.song.tables[k].design === -1 && M.song.tables[k].frames.length === 16, 'its own design deleted: the set kept, drawn now');
      assert.deepStrictEqual(S.validate(M.song), [], 'the song valid with printed sets');
    } finally { K.menu = null; Doc.load(start); H.frames(1); }
  };
  // the right-hand pane on a mangle (ACID): the knobs, the design as SPL and its microcode each whole, scrolled where
  // longer than the panel (nothing cut), EDIT to edit it as SPL
  T['design: a mangle\'s pane shows its SPL and microcode whole, scrolled; EDIT opens it as SPL'] = async () => {
    const start = V.clone(M.song);
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = ''; U.design.view = 0;
      H.page('design'); C.exec('design.tool', { value: 3 }); C.exec('design.open', { value: A.DESIGN_MANGLE_OWN.indexOf('ACID') }); H.frames(2); lints('ACID open');
      const p = M.song.micro[U.design.prog], lines = window.S88Mangle.text(p.graph, p.name, p.about, p.defaults);
      const sb = K.bars.find(b => b.id === 'dz.spl.sb'), shown = H.hit('dz.spl.bgw');
      assert(shown && (sb ? sb.total : Math.floor(shown.h / 10)) >= lines.length, 'every line of the SPL there, scrolled: ' + (sb && sb.total) + ' rows for ' + lines.length + ' lines');
      assert(!H.hit('dz.code.bgw'), 'the microcode: under MORE');
      window.S88State.U.more.design = 1; H.frames(1); lints('ACID, MORE open');
      assert(H.hit('dz.code.bgw') && H.hit('dz.k0'), 'MORE: the knobs\' names and the microcode, its own scroll');
      delete window.S88State.U.more.design; H.frames(1);
      assert(!H.texts.some(t => t.s.includes('…')), 'nothing cut with an ellipsis');
      H.clickId('dz.edit'); H.frames(1); assert.strictEqual(U.design.view, 2, 'EDIT: the SPL view'); assert(H.hit('dz.text') && H.hit('dz.apply'), 'the text and APPLY'); lints('ACID as SPL');
    } finally { U.design.view = 0; K.edit = null; Doc.load(start); H.frames(1); }
  };
  // any design as SPL (the SPL view over the patch): the text typed, APPLY makes the design from it in its place (its
  // name kept, one undo step); a mistake leaves the design as it was, its line marked; a node's setting typed as a number
  T['design: a design edited as SPL, applied in its place; a mistake marked on its line; a setting typed'] = async () => {
    const start = V.clone(M.song);
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = ''; U.design.view = 0;
      H.page('design'); C.exec('design.tool', { value: 3 }); C.exec('design.open', { value: A.DESIGN_MANGLE_OWN.indexOf('ACID') }); H.frames(1);
      C.exec('design.view', { value: 2 }); H.frames(1);
      const src = A.designText(M.song.micro[0]); assert(/knob DENSITY = 60/.test(src), 'ACID written as its block: ' + src);
      const n0 = Doc.history.length;
      await C.exec('design.text', { value: src.replace('knob DENSITY = 60', 'knob DENSITY = 80') }); H.frames(1);
      assert.deepStrictEqual([M.song.micro.length, M.song.micro[0].name, M.song.micro[0].defaults[0], U.design.prog, U.design.view, U.design.terr], [1, 'ACID', 80, 0, 2, ''], 'APPLY: the design made again in its place');
      assert.strictEqual(Doc.history.length, n0 + 1, 'one undo step'); Doc.undo(); assert.strictEqual(M.song.micro[0].defaults[0], 60, 'undone'); Doc.redo();
      const before = JSON.stringify(M.song.micro);
      await C.exec('design.text', { value: src.replace('  knob RANGE = 12', '  note = nope') }); H.frames(1);
      assert(U.design.terr && U.design.tline > 0 && JSON.stringify(M.song.micro) === before, 'a mistake: nothing changed, its line kept: ' + U.design.tline + ' ' + U.design.terr);
      // a music effect, the same way: the commands that make it
      C.exec('design.tool', { value: 2 }); C.exec('design.new', { factory: 0 }); C.exec('design.view', { value: 2 }); H.frames(1); lints('TAPE DELAY as SPL');
      const k = U.design.prog, r = await A.designFromText(A.designText(M.song.micro[k]));
      assert(r.ok && M.song.micro.length === 2 && M.song.micro[k].name === 'TAPE DELAY' && !M.song.micro[k].error, 'TAPE DELAY made again from its text: ' + r.error);
      // a setting typed: the value a field, Enter keeps it
      C.exec('design.view', { value: 0 }); C.exec('design.select', { id: 'dl' }); H.frames(1);
      H.clickId('dz.q0.t'); assert(K.edit && K.edit.id === 'dz.q0.t', 'the value opens to type'); lints('a setting being typed');
      H.key('Backspace'); H.type('0.5'); H.key('Enter');
      assert.strictEqual(M.song.micro[k].graph.nodes.find(n => n.id === 'dl').p.secs, 0.5, 'typed: 0.5 s');
      const patch=A.designText(M.song.micro[k]);
      assert(patch.includes('design.dsp') && patch.includes('"secs":0.5'));
      const error=await A.designFromText(patch.replace('"secs":0.5','"secs":-1'));
      assert(!error.ok && error.line===patch.split('\n').findIndex(line=>line.includes('"secs":0.5'))+1);
      assert.strictEqual(A.designText(M.song.micro[k]),patch,'invalid patch leaves the board intact');
      const changed=await A.designFromText(patch.replace('"secs":0.5','"secs":0.75'));
      assert(changed.ok && M.song.micro[k].graph.nodes.find(n=>n.id==='dl').p.secs===0.75);
      Doc.undo();
      assert.strictEqual(A.designText(M.song.micro[k]),patch);
    } finally { U.design.view = 0; U.design.text = null; U.design.terr = ''; K.edit = null; Doc.load(start); H.frames(1); }
  };
  return T;
};
