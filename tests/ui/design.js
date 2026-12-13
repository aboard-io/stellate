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
    assert(!H.hit('dg.drums'), 'no genre open yet, no grid'); lints('GENRE DESIGN with nothing open');
    // the genres to open: the factory's, those the search finds
    const all = A.designGenreList(); assert(all.length >= 500 && all.every(r => !r.own), 'the factory\'s genres, none yours yet: ' + all.length);
    C.exec('design.genre.search', { value: 'house' });
    const found = A.designGenreList(); assert(found.length > 1 && found.length < all.length && found.every(r => r.name.includes('HOUSE')), 'the search narrows the list: ' + found.length);
    // one opened: a copy under a name of your own, the factory's as it was
    assert.strictEqual(C.exec('design.genre.remove', { name: 'HOUSE' }), false, 'a factory genre cannot be deleted');
    C.exec('design.genre.open', { name: 'HOUSE' }); H.frames(2);
    const g = () => U.design.g;
    assert(g() && g().name === 'HOUSE MINE' && g().parent === 'HOUSE' && !U.design.gdirty, 'HOUSE opened as HOUSE MINE: ' + json(g() && [g().name, g().parent]));
    assert(H.hit('dg.drums') && [0, 1, 2].every(t => H.hit('dg.theme' + t) && H.hit('dg.zoom' + t)) && H.hit('dg.hear') && H.hit('dg.save'), 'the drums, three themes, HEAR IT and SAVE');
    lints('GENRE DESIGN with HOUSE open');
    // the drum grid: a hit, an accent, nothing
    const lane = 'T', li = D.LANES.indexOf(lane), was = String(g().drums[lane] || '.'.repeat(16));
    assert.strictEqual(was[5], '.', 'HOUSE has no tom on step 6');
    cell('dg.drums', 5, li, 16, D.LANES.length); assert.strictEqual(g().drums[lane][5], 'x', 'a click: a hit'); assert.strictEqual(U.design.gdirty, 1, 'and the genre is changed');
    cell('dg.drums', 5, li, 16, D.LANES.length); assert.strictEqual(g().drums[lane][5], 'X', 'again: an accent');
    cell('dg.drums', 5, li, 16, D.LANES.length); assert.strictEqual(String(g().drums[lane] || '.'.repeat(16))[5], '.', 'again: nothing');
    cell('dg.drums', 15, 0, 16, D.LANES.length); assert.notStrictEqual(g().drums.K[15], '.', 'the last step of the first lane is under the mouse too');
    // a theme's grid: a row a degree, the same again a rest, the last row HOLD
    const rows = D.ROWS.length + 1, r5 = D.ROWS.indexOf('5');
    cell('dg.theme2', 3, r5, 16, rows); assert.strictEqual(g().themes[2][3], '5', 'a click on the row of 5');
    cell('dg.theme2', 3, r5, 16, rows); assert.strictEqual(g().themes[2][3], '.', 'the same again: a rest');
    cell('dg.theme2', 3, r5, 16, rows); cell('dg.theme2', 4, rows - 1, 16, rows); assert.strictEqual(g().themes[2].slice(3, 5), '5-', 'HOLD carries it on');
    C.exec('design.genre.type', { t: 0, value: '1-..5-..3-zz..1---' }); assert.strictEqual(g().themes[0], '1-..5-..3-..1---', 'a typed theme keeps only what a theme can hold');
    // the chords: eight a section at the most, each its own choice
    C.exec('design.genre.bars', { c: 0, value: 2 }); H.frames(2);
    assert.strictEqual(g().cycles[0].length, 8); assert(H.hit('dg.ch0.7') && !H.hit('dg.ch1.4'), 'eight chords for the verse, four for the chorus');
    C.exec('design.genre.cycle', { c: 0, bar: 7, value: 4 }); assert.strictEqual(g().cycles[0][7], 4);
    lints('GENRE DESIGN with eight chords');
    // 3/4: twelve steps a bar, the lanes and the themes cut to fit
    C.exec('design.genre.pick', { f: 'meter', value: 1 }); H.frames(2);
    assert.strictEqual(D.stepsOf(g()), 12); assert(g().themes.every(t => t.length === 12) && Object.values(g().drums).every(s => s.length === 12), 'twelve steps everywhere');
    cell('dg.drums', 11, 0, 12, D.LANES.length); assert.notStrictEqual(g().drums.K[11], undefined, 'the grid has twelve columns');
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
    assert(g().name === NAME && g().bpm === 131 && g().cycles[0].length === 8, 'yours opens as itself');
    // HEAR IT: a new song of it
    const r = await C.exec('design.genre.hear'); for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); }
    assert.notStrictEqual(r, false, 'HEAR IT ran'); assert.notStrictEqual(json(M.song), json(start), 'a new song');
    assert.strictEqual(M.song.bpm, 131, 'at the genre\'s tempo: ' + M.song.bpm);
    if (V.playing()) C.exec('transport.stop');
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
    const lib = A.patternLibrary(), fam = g().family, first = takes.find(i => i.args.t === 1), rec = lib.find(r => r.name === first.args.name);
    assert.strictEqual(rec.family, fam, 'the family first: ' + rec.name);
    C.exec('design.genre.take', first.args); assert.strictEqual(g().themes[0], rec.text.slice(0, 16), 'the bass theme taken');
    const lead = lib.find(r => r.name === 'WALTZ LEAD'); if (lead) { C.exec('design.genre.take', { t: 3, name: 'WALTZ LEAD' }); assert.strictEqual(g().themes[2].length, 16, 'fitted to 16 steps'); }
    C.exec('design.genre.take', { t: 0, name: 'HOUSE DRUMS' }); assert.strictEqual(g().drums.K, 'x...x...x...x...', 'the drums taken'); assert(U.design.gdirty, 'a change');
    assert.strictEqual(C.exec('design.genre.take', { t: 0, name: 'HOUSE BASS' }), false, 'a theme is not a drum pattern');
    lints('GENRE DESIGN after FROM THE LIBRARY');
    // a theme past one bar: two bars, the second a copy to change, its grid twice as long; the band plays it in turn
    const t1 = g().themes[0]; C.exec('design.genre.length', { t: 0 }); assert.strictEqual(g().themes[0], t1 + t1, 'two bars, the second a copy');
    C.exec('design.genre.note', { t: 0, step: 20, value: '5' }); assert.strictEqual(g().themes[0][20], '5', 'a note in the second bar');
    assert.strictEqual(C.exec('design.genre.note', { t: 0, step: 32, value: '5' }), false, 'not past two bars');
    H.frames(2); const hr = H.hit('dg.theme0'); assert(hr && hr.w % 32 === 0, 'its grid 32 columns: ' + (hr && hr.w));
    H.click(hr.x + hr.w * (24.5 / 32), hr.y + 4); assert.strictEqual(g().themes[0][24], '9', 'a click in the second bar, at the top row');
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
  T['design: MUSIC EFFECT DESIGN opens the machine\'s own effects: the ported in microcode, the rest as native blocks'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro, D = A.DESIGN_MACHINE, at = n => D.findIndex(m => m.name === n);
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      assert(H.hit('dz.open'), 'OPEN THE MACHINE\'S on the page'); lints('MUSIC EFFECT DESIGN with no designs');
      const OWN = ['CHAOS VOCODER', 'BAND SHUFFLE', 'ZDF FILTER', 'PLUCKED STRING', 'OTA FILTER', 'FUZZ 2X', 'FOLDER', 'ZDF LADDER', 'DIODE WDF', 'DIFFUSER', 'STIFF STRING', 'SMOOTHER', 'LINE ENHANCER', 'LOOK COMP'];
      assert.strictEqual(D.length, MC.NATIVES.length + OWN.length, 'every insert of the machine is there to open, and the factory\'s own after them: ' + D.length);
      assert.deepStrictEqual(D.slice(MC.NATIVES.length).map(m => m.name), OWN, 'the factory\'s own (49.4) last');
      const PORTS = ['TRANCE GATE', 'CHOPPER', 'FILTER', 'DRIVE', 'CRUSHER', 'AUTOPAN', 'COMPRESSOR', 'NOISE GATE', 'WAH', 'TREMOLO', 'EXCITER', 'DE-ESSER', 'RING MOD', 'LO-FI', 'ECHO'].concat(OWN);
      assert.deepStrictEqual(D.filter(m => m.ported).map(m => m.name).sort(), PORTS.slice().sort(), 'the ECHO and the simple inserts are ported to microcode, the others open as native blocks');
      assert(K.menu == null && A.designOpenOpts().filter(o => o.hint === 'MICROCODE').length === PORTS.length, 'and the menu says which: MICROCODE');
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
          const src = MC.PORTED[m.name] || MC.OWN[m.name], own = MC.verify(src);
          assert(!p.graph && p.ported === m.name && own.ok && p.cost === own.cost && json(p.code) === json(src.code) && (m.name !== 'ECHO' || p.cost === 139), m.name + ': its own program, at its price (' + p.cost + ')');
          continue;
        }
        const t = M.INSERT_TYPES.find(x => x.name === m.name), own = M.insertCost(M.song, M.insert({ type: m.name })); // (a CONVOLVER: its first impulse's length)
        assert(p.natives && p.natives[0] === m.name && p.cost >= own && p.cost <= own + 24, m.name + ': a native block at the insert\'s price (' + p.cost + ' for ' + own + ')');
        assert.deepStrictEqual(p.knobs, [0, 1, 2, 3].map(k => t.params[k] ? t.params[k].label.slice(0, 10) : 'P' + (k + 1)), m.name + '\'s knobs are its settings');
      }
      // the ECHO: a hand-written program, no patch to edit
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
      assert(!C.when('design.add', { type: 'GAIN' }), 'the TREMOLO is hand-written: no patch');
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
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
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
  // (spec 69.1) a MUSIC EFFECT declares its latency on the page: fixed, or along a knob; carried into its program as
  // late, which the engine counts as the screen's core does (PDC plans from it); the SPL written back keeps it
  T['design: a design declares its LATENCY, fixed or on a knob; its program carries late; the engine counts it'] = async () => {
    const start = V.clone(M.song), MC = window.S88Micro;
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      C.exec('design.new', { factory: A.DESIGN_FACTORY.findIndex(f => f.name === 'TREMOLO') }); H.frames(1);
      const P = () => M.song.micro[U.design.prog];
      assert(!P().error && P().late == null, 'the TREMOLO declares none');
      assert(H.hit('dz.late') && H.hit('dz.lateK') && !H.hit('dz.lateHi'), 'LATENCY: its delay and knob, fixed');
      lints('the LATENCY panel');
      C.exec('design.late', { value: 12 }); H.frames(1);
      assert(!P().error && P().late === 12 && P().graph.late === 12, 'fixed 12 ms: ' + json(P().late));
      assert.strictEqual(MC.lateSamples(P(), null, 48000), 576, 'the core: 576 samples');
      const e1 = H.eng('microVerify', [P(), [], 48000]); assert(e1 && e1.ok && e1.late === 576, 'the engine: ' + json(e1));
      C.exec('design.lateKnob', { value: 2 }); C.exec('design.lateHi', { value: 30 }); H.frames(1);
      assert.deepStrictEqual(P().late, { k: 1, lo: 12, hi: 30 }, 'on P2, 12 to 30 ms');
      assert(H.hit('dz.lateHi'), 'its top shown'); lints('the LATENCY panel on a knob');
      for (const [kn, want] of [[0, 576], [100, 1440], [50, 1008]]) {
        assert.strictEqual(MC.lateSamples(P(), [50, kn], 48000), want, 'the core at P2 ' + kn);
        const e = H.eng('microVerify', [P(), [50, kn], 48000]); assert(e && e.late === want, 'the engine at P2 ' + kn + ': ' + json(e));
      }
      assert(/design\.lateKnob value=2[\s\S]*design\.lateHi value=30[\s\S]*design\.late value=12/.test(A.designText(P())), 'its SPL keeps it');
      const h0 = Doc.history.length; C.exec('design.lateKnob', { value: 0 }); assert(P().late === 12 && Doc.history.length === h0 + 1, 'fixed again');
      C.exec('design.late', { value: 0 }); assert(P().late == null && P().graph.late == null && !P().error, 'none: not written');
      Doc.undo(); assert.strictEqual(P().late, 12, 'undone');
      C.exec('design.tool', { value: 5 }); H.frames(1); assert(!C.when('design.late', { value: 3 }), 'a voice design declares none');
    } finally { C.exec('design.tool', { value: 2 }); Doc.load(start); H.frames(1); }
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
      H.frames(1); assert(H.hit('dz.formula'), 'WRITE THE FORMULA on the page');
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
  // SCRIPT (53): SPL on DESIGN. A script runs the commands as the page does, its reads of the song, its loops; what it
  // did is one undo step; a refused command stops it at its line, saying why; the page drawn with the lints.
  // the headless scripts' spl and expect lines (src/machine/main.cpp; tests/native, tools): each reads as SPL, each
  // command it names is one SPL may run, with arguments of names the command takes (the native machine is not built here)
  // GENRE DESIGN's THEMES (section 49): a theme or a variation large on a grid, edited with the mouse; variations added
  // from the menu, worked out from the theme until edited by hand
  T['design: GENRE THEMES: a theme edited on the large grid by click and drag, a variation added and edited, the lints holding'] = async () => {
    const D = A.DESIGN_GENRE, S = A.DESIGN_GENRE && A.designGenreSeq, g = () => U.design.g, rows = D.ROWS.length + 1;
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.blank'); U.design.gz = 1; H.frames(2);
    assert(!H.texts.some(x => /CHAIR 3|THIRD CHAIR/.test(x.s)), 'no CHAIR 3: KEYS'); assert(H.texts.some(x => x.s === 'KEYS'), 'KEYS named');
    // PARTS' EDIT opens the theme on THEMES
    H.click(...H.center(H.hit('dg.zoom1'))); H.frames(2);
    assert.deepStrictEqual([U.design.gview, U.design.gt, U.design.gv], [1, 1, 0], 'the keys theme open on THEMES');
    lints('GENRE THEMES, a theme open');
    const hb = H.hit('dg.big'), cols = 16, cellXY = (c, r) => [hb.x + (c + 0.5) * hb.w / cols, hb.y + (r + 0.5) * hb.h / rows];
    assert(hb && Math.abs(hb.w / cols - Math.round(hb.w / cols)) < 1e-9, 'the grid: 16 columns: ' + (hb && hb.w));
    C.exec('design.genre.type', { t: 1, value: '................' });
    H.click(...cellXY(2, D.ROWS.indexOf('5'))); assert.strictEqual(g().themes[1][2], '5', 'a click: a note');
    H.click(...cellXY(2, D.ROWS.indexOf('5'))); assert.strictEqual(g().themes[1][2], '.', 'again: a rest');
    H.drag(...cellXY(4, D.ROWS.indexOf('3')), ...cellXY(7, D.ROWS.indexOf('3'))); assert.strictEqual(g().themes[1].slice(4, 9), '3---.', 'a drag right: the note held on');
    H.drag(...cellXY(5, 0), ...cellXY(6, 0)); assert.strictEqual(g().themes[1].slice(4, 8), '39--', 'a drag of a new note from inside a held one: it holds on');
    // zoom: wider cells, the grid scrolls past what fits
    C.exec('design.genre.length', { t: 1 }); C.exec('design.genre.zoom', { value: 1 }); C.exec('design.genre.zoom', { value: 1 }); H.frames(2);
    assert(H.hit('dg.bigsb.well') && H.hit('dg.big').w < 32 * 36, 'zoomed in, two bars: a scroll bar'); lints('GENRE THEMES zoomed');
    assert.strictEqual(C.exec('design.genre.zoom', { value: 1 }), false, 'no further');
    C.exec('design.genre.zoom', { value: -1 }); C.exec('design.genre.zoom', { value: -1 }); C.exec('design.genre.length', { t: 1 }); H.frames(2);
    // a variation from the + menu: UP 2, worked out from the theme
    H.click(...H.center(H.hit('dg.add1'))); assert(K.menu && K.menu.id === 'dg.add1', 'the kinds');
    const menu = K.menu; menu.set(menu.opts.findIndex(o => /UP/.test(o.label))); K.menu = null; H.frames(2);
    assert.deepStrictEqual([g().vars[1].length, g().vars[1][0].kind, g().vars[1][0].n, U.design.gv], [1, 'UP', 2, 1], 'UP 2 added and open');
    const theme = g().themes[1], up = S.seqText(g(), 1, 1);
    assert.strictEqual(theme.slice(4, 8) + up.slice(4, 8), '39--59--', 'two degrees up, 9 the top: ' + up);
    assert(H.hit('dg.vkind') && H.hit('dg.vn') && H.hit('dg.vw') && H.hit('dg.sq1.1'), 'its kind, amount, weight, in the list'); lints('GENRE THEMES, a variation open');
    C.exec('design.genre.var.n', { t: 1, v: 1, value: 4 }); assert.strictEqual(S.seqText(g(), 1, 1)[4], '7', 'up four');
    C.exec('design.genre.type', { t: 1, value: '1...............' }); assert.strictEqual(S.seqText(g(), 1, 1)[0], '5', 'it follows the theme');
    // a click on it: written down (EDIT), the theme untouched
    H.frames(2); const hb2 = H.hit('dg.big'); H.click(hb2.x + 8.5 * hb2.w / 16, hb2.y + (D.ROWS.indexOf('2') + 0.5) * hb2.h / rows);
    assert.deepStrictEqual([g().vars[1][0].kind, g().vars[1][0].text, g().themes[1]], ['EDIT', '5.......2.......', '1...............'], 'edited: its own text now');
    C.exec('design.genre.var.w', { t: 1, v: 1, value: 3 }); assert.strictEqual(g().vars[1][0].w, 3);
    C.exec('design.genre.var.add', { t: 2, kind: 'REV' }); C.exec('design.genre.var.add', { t: 2, kind: 'SHIFT', n: 3, w: 0 }); H.frames(2);
    assert.deepStrictEqual(g().vars[2], [{ kind: 'REV', w: 1 }, { kind: 'SHIFT', n: 3, w: 0 }]); lints('GENRE THEMES, variations under two themes');
    C.exec('design.genre.var.remove', { t: 2, v: 1 }); assert.deepStrictEqual(g().vars[2], [{ kind: 'SHIFT', n: 3, w: 0 }], 'one deleted');
    C.exec('design.genre.view', { value: 0 }); H.frames(2); lints('GENRE PARTS, with variations');
    U.design.g = null; U.design.gdirty = 0; U.design.gview = 0;
  };
  // the song's rules and the seed (section 49): a form of the genre's own, what each theme plays in it, the chance; the
  // same seed the same song; what it is (year, place, tempo range, tags, notes) kept with it, saved and loaded back
  T['design: GENRE SONG and ABOUT: a form of its own, variations by section, the seed making the same song, the metadata saved and loaded'] = async () => {
    const band = L.band(), g = () => U.design.g, NAME = 'TEST SONGMAKER';
    for (const p of (L.user.genres || []).slice()) await C.exec('design.genre.remove', { name: p.name }, { confirmed: true });
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.open', { name: 'HOUSE' }); C.exec('design.genre.view', { value: 2 }); H.frames(2);
    assert(H.hit('dg.sadd') && H.hit('dg.vary') && H.hit('dg.seed') && H.hit('dg.reseed'), 'SONG: ADD, VARY, SEED, NEW SEED'); lints('GENRE SONG, the FORM\'s');
    C.exec('design.genre.sec.fill'); assert(g().sections.length >= 6 && g().sections[0].role === 'INTRO', 'the form to change: ' + g().sections.length); H.frames(2); lints('GENRE SONG, its own form');
    C.exec('design.genre.sec.clear'); assert(!('sections' in g()));
    C.exec('design.genre.var.add', { t: 0, kind: 'UP', n: 2 }); C.exec('design.genre.var.add', { t: 2, kind: 'THIN', n: 1 });
    C.exec('design.genre.sec.add', { role: 'intro', bars: 4 }); C.exec('design.genre.sec.add', { role: 'VERSE', bars: 8, reps: 2 }); C.exec('design.genre.sec.add', { role: 'CHORUS', bars: 8 }); C.exec('design.genre.sec.add', {});
    assert.deepStrictEqual(g().sections.map(q => [q.role, q.bars, q.reps]), [['INTRO', 4, 1], ['VERSE', 8, 2], ['CHORUS', 8, 1], ['CHORUS', 0, 1]]);
    H.frames(2); assert(H.hit('dg.suse2.0'), 'what each theme plays, a choice a section');
    C.exec('design.genre.sec.use', { i: 2, t: 0, value: 2 }); C.exec('design.genre.sec.use', { i: 2, t: 2, value: 1 }); C.exec('design.genre.sec.use', { i: 0, t: 0, value: 1 });
    assert.deepStrictEqual(g().sections[2].use, [1, -1, 0, -1], 'the chorus: the bass UP 2, the keys any, the lead its theme, the drums any');
    C.exec('design.genre.sec.bars', { i: 3, value: 1 }); C.exec('design.genre.sec.keep', { i: 3, value: 2 }); C.exec('design.genre.sec.move', { i: 3, by: -1 });
    assert.deepStrictEqual([g().sections[2].bars, g().sections[2].keep, g().sections[3].role], [1, 50, 'CHORUS']);
    C.exec('design.genre.sec.remove', { i: 2 }); C.exec('design.genre.vary', { value: 100 }); C.exec('design.genre.seed', { value: 42 }); H.frames(2);
    lints('GENRE SONG, four sections');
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
    // ABOUT: year, place, tempo range, tags, notes
    C.exec('design.genre.view', { value: 5 }); H.frames(2);
    assert(['dg.year', 'dg.place', 'dg.lo', 'dg.hi', 'dg.tags', 'dg.notes'].every(id => H.hit(id)), 'ABOUT\'s fields'); lints('GENRE ABOUT');
    C.exec('design.genre.year', { value: 1987 }); C.exec('design.genre.place', { value: 'a warehouse by the river' }); C.exec('design.genre.tags', { value: 'late, four on the floor,, ' });
    C.exec('design.genre.notes', { value: 'Kick on every beat.' }); C.exec('design.genre.range', { f: 'lo', value: 118 }); C.exec('design.genre.range', { f: 'hi', value: 126 });
    assert.deepStrictEqual([g().year, g().place, g().tags, g().notes, g().bpmLo, g().bpmHi], [1987, 'A WAREHOUSE BY THE RIVER', ['LATE', 'FOUR ON THE FLOOR'], 'Kick on every beat.', 118, 126]);
    await C.exec('design.genre.save', { value: NAME }); C.exec('design.genre.blank'); C.exec('design.genre.open', { name: NAME });
    assert.deepStrictEqual([g().year, g().place, g().tags, g().notes, g().bpmLo, g().bpmHi, g().sections.length, g().vars[0][0].kind], [1987, 'A WAREHOUSE BY THE RIVER', ['LATE', 'FOUR ON THE FLOOR'], 'Kick on every beat.', 118, 126, 3, 'UP'], 'loaded back as saved');
    const t1 = await A.bandMake(NAME, 5); assert(t1.bpm >= 118 && t1.bpm <= 126, 'the tempo in its range: ' + t1.bpm);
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
    assert(H.hit('dg.dbig') && H.hit('dg.sq3.0') && H.hit('dg.add3'), 'the drums on THEMES: the grid, the list, +'); lints('GENRE THEMES, the drums');
    // the drums by click: a hit, an accent, nothing
    const hb = H.hit('dg.dbig'), at = (c, l) => [hb.x + (c + 0.5) * hb.w / 16, hb.y + (D.LANES.indexOf(l) + 0.5) * hb.h / 8];
    H.click(...at(3, 'T')); assert.strictEqual(g().drums.T[3], 'x', 'a hit'); H.click(...at(3, 'T')); assert.strictEqual(g().drums.T[3], 'X', 'an accent');
    H.click(...at(3, 'T')); assert(!g().drums.T, 'nothing: the lane gone');
    // a drum variation: a FILL, worked out from the drums, then written down by a click
    C.exec('design.genre.var.add', { t: 3, kind: 'FILL', n: 1 }); H.frames(2);
    assert.deepStrictEqual([U.design.gt, U.design.gv, g().vars[3][0].kind], [3, 1, 'FILL'], 'FILL added, open');
    const fl = band.lanesOf(S.seqText(g(), 3, 1)); assert(/x/.test(fl.S.slice(12)) && /x/.test(fl.T.slice(12)) && !/x/.test(fl.H.slice(12)), 'a roll on the last beat, the hats out: ' + JSON.stringify(fl));
    assert.strictEqual(C.exec('design.genre.var.add', { t: 3, kind: 'UP' }), false, 'the drums go up no degrees'); lints('GENRE THEMES, a drum variation');
    H.frames(2); H.click(...at(0, 'B')); assert.deepStrictEqual([g().vars[3][0].kind, band.lanesOf(g().vars[3][0].text).B[0]], ['EDIT', 'x'], 'a click on it: written down');
    // a sequence heard alone, on its member's track (the engine's notes: the drums' pads)
    const heard = []; const was = A.hearPattern; A.hearPattern = (t, p) => heard.push([t, p]);
    try { H.click(...H.center(H.hit('dg.listen'))); C.exec('design.genre.listen', { t: 0, v: 0 }); } finally { A.hearPattern = was; }
    assert(heard.length === 2 && heard[0][1].notes.every(x => x.n >= 0 && x.n < 8) && heard[1][1].notes.length > 0 && heard[1][1].notes.every(x => x.n > 20), 'the drums\' pads, then the bass\'s notes: ' + JSON.stringify(heard.map(h => h[1].notes.length)));
    // RULES: a variation each bar, the length, the sections it must have, no repeats, the energy, the key change
    C.exec('design.genre.var.add', { t: 2, kind: 'UP', n: 2 }); C.exec('design.genre.vary', { value: 50 }); C.exec('design.genre.view', { value: 3 }); H.frames(2);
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
  T['design: GENRE CODE: sections, variation and bar hooks in SPL, the preview and the song with them, a mistake shown'] = async () => {
    const band = L.band(), g = () => U.design.g, NAME = 'TEST CODEMAKER';
    for (const p of (L.user.genres || []).slice()) await C.exec('design.genre.remove', { name: p.name }, { confirmed: true });
    H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.blank'); C.exec('design.genre.view', { value: 4 }); H.frames(2);
    assert(H.hit('dg.code') && H.hit('dg.cex'), 'CODE: the editor, EXAMPLE'); lints('GENRE CODE, empty');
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
    const bad = await A.designGenreRules(); H.frames(2);
    assert(bad && bad.error && bad.line === 2 && A.designGenreCodeState().line === 2, 'line 2 said: ' + JSON.stringify(bad));
    assert(H.texts.some(x => /^LINE 2: /.test(x.s)), 'shown'); lints('GENRE CODE, a mistake');
    C.exec('design.genre.codeExample'); assert(g().code.includes('def sections(form)')); const ex = await A.designGenreRules(); assert(ex && !ex.error, 'the example runs');
    await C.exec('design.genre.remove', { name: NAME }, { confirmed: true });
    U.design.g = null; U.design.gdirty = 0; U.design.gview = 0; U.design.gsel = '';
  };

  // LO-RES's GENRES card (a card of MORE): find and open a genre, see what it is, its variations and form, a new seed heard
  T['design: LO-RES GENRES: a genre found and opened by touch, its variations and form shown, NEW SEED heard; EDIT by touch, SONG and ABOUT; the lints holding'] = async () => {
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true }, g = () => U.design.g;
    const tap = (h, what) => { assert(h, 'a target to tap: ' + (what || new Error().stack.split('\n')[2])); const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    const find = f => { let h = null; U.lo.scr['lo.gn'] = { y: 0, v: 0 }; for (let k = 0; k < 40 && !h; ++k) { H.frames(1); h = K.hits.find(q => f(q) && q.h >= 12); if (!h) U.lo.scr['lo.gn'].y += 20; } return h; };
    const lo = what => { K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], []], 'the lints hold on LO-RES GENRES, ' + what); };
    U.design.g = null; U.design.gq = '';
    try {
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'genre' }); H.frames(2);
      assert(U.lo.card === 'genre' && H.texts.some(x => x.s === 'NONE OPEN'), 'the card, nothing open'); lo('nothing open');
      C.exec('design.genre.search', { value: 'DEEP HOUSE' }); H.frames(2);
      const b = find(r => r.cmd === 'design.genre.open' && r.args && r.args.name === 'DEEP HOUSE'); assert(b, 'DEEP HOUSE found'); tap(b);
      assert(g() && g().parent === 'DEEP HOUSE', 'opened as yours');
      C.exec('design.genre.var.add', { t: 2, kind: 'UP', n: 2 }); C.exec('design.genre.vary', { value: 100 }); C.exec('design.genre.place', { value: 'a city' }); H.frames(2);
      const seen = re => { U.lo.scr['lo.gn'] = { y: 0, v: 0 }; for (let k = 0; k < 40; ++k) { H.frames(1); if (H.texts.some(x => re.test(x.s))) return true; U.lo.scr['lo.gn'].y += 20; } return false; };
      assert(seen(/^LEAD: UP 2$/) && seen(/A CITY/), 'its variations and place'); lo('a genre open');
      const ns = find(r => r.cmd === 'design.genre.reseed'); assert(ns, 'NEW SEED'); const s0 = U.design.gseed; tap(ns); for (let i = 0; i < 3; ++i) { H.frames(1); await H.tick(2); }
      assert.deepStrictEqual([U.design.gseed, M.song.band.seed, M.song.band.genre], [s0 % 9999 + 1, s0 % 9999 + 1, g().name], 'the next seed, heard');
      assert(find(r => r.cmd === 'design.genre.hear'), 'HEAR IT');
      // EDIT: a sequence picked, its grid by touch, a variation added by a tap, heard alone
      const view = (v, sc) => { C.exec('lo.view', { page: 'genre', v }); U.lo.scr[sc] = { y: 0, v: 0 }; H.frames(2); };
      const findIn = (sc, f) => { let h = null; U.lo.scr[sc] = { y: 0, v: 0 }; for (let k = 0; k < 240 && !h; ++k) { H.frames(1); h = K.hits.find(q => f(q) && q.h >= 12); if (!h) U.lo.scr[sc].y += 5; } return h; };
      view('edit', 'lo.ge'); lo('EDIT'); tap(findIn('lo.ge', r => r.cmd === 'design.genre.seq' && r.args && r.args.t === 1 && r.args.v === 0));
      assert.deepStrictEqual([U.design.gt, U.design.gv], [1, 0], 'the keys theme open');
      C.exec('design.genre.type', { t: 1, value: '................' }); U.design.grow = 2; H.frames(1);
      tap(findIn('lo.ge', r => r.cmd === 'design.genre.rows' && r.args.by === -1)); assert.strictEqual(U.design.grow, 1, 'HIGHER'); C.exec('design.genre.rows', { by: 1 }); H.frames(1);
      const grid = findIn('lo.ge', r => r.id === 'lo.ge.grid' && r.h === 8 * 13), rows = 8, RW = A.DESIGN_GENRE.ROWS.slice(2, 9), tapAt = (c, rr, n) => { const [x, y] = [grid.x + (c + 0.5) * grid.w / n, grid.y + (rr + 0.5) * grid.h / rows]; H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
      assert(grid, 'the grid, whole on the screen');
      tapAt(3, RW.indexOf('5'), 16); assert.strictEqual(g().themes[1][3], '5', 'a tap: a note');
      tapAt(3, RW.indexOf('5'), 16); assert.strictEqual(g().themes[1][3], '.', 'again: a rest');
      tap(findIn('lo.ge', r => r.cmd === 'design.genre.var.add' && r.args && r.args.kind === 'SHIFT')); assert.deepStrictEqual([g().vars[1][0].kind, U.design.gv], ['SHIFT', 1], 'SHIFT added by a tap, open');
      lo('EDIT, a variation open');
      const heard = []; const was = A.hearPattern; A.hearPattern = (t, p) => heard.push(p);
      try { tap(findIn('lo.ge', r => r.cmd === 'design.genre.listen')); } finally { A.hearPattern = was; } assert.strictEqual(heard.length, 1, 'HEAR: heard alone');
      tap(findIn('lo.ge', r => r.cmd === 'design.genre.seq' && r.args && r.args.t === 3)); assert.strictEqual(U.design.gt, 3, 'the drums');
      const dg = findIn('lo.ge', r => r.id === 'lo.ge.grid' && r.h === 8 * 13), dTap = (c, l) => { const [x, y] = [dg.x + (c + 0.5) * dg.w / 16, dg.y + (A.DESIGN_GENRE.LANES.indexOf(l) + 0.5) * dg.h / 8]; H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
      assert(dg, 'the drums\' grid, whole: ' + JSON.stringify(K.hits.filter(q => q.id === 'lo.ge.grid'))); const hadT = (g().drums.T || '')[2] || '.'; dTap(2, 'T'); assert.strictEqual(g().drums.T[2], hadT === '.' ? 'x' : hadT === 'x' ? 'X' : undefined, 'a tap on the drums'); lo('EDIT, the drums');
      // SONG: a section added by a tap, the rules; ABOUT: what it is
      view('song', 'lo.gs'); lo('SONG'); tap(findIn('lo.gs', r => r.cmd === 'design.genre.sec.add')); assert.strictEqual(g().sections.length, 1, 'a section added');
      tap(findIn('lo.gs', r => r.cmd === 'design.genre.must' && r.args && r.args.role === 'CHORUS')); assert.deepStrictEqual(g().must, ['CHORUS'], 'a must by a tap');
      tap(findIn('lo.gs', r => r.cmd === 'design.genre.norep')); assert.strictEqual(g().norep, 1, 'no repeats'); lo('SONG, a section');
      view('about', 'lo.ga'); lo('ABOUT'); assert(findIn('lo.ga', r => r.cmd === 'design.genre.year') && findIn('lo.ga', r => r.cmd === 'design.genre.notes'), 'YEAR and NOTES');
      C.exec('lo.view', { page: 'genre', v: 'genres' });
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); U.lo.card = ''; U.design.g = null; U.design.gq = ''; U.design.gdirty = 0; }
  };

  // a genre is a program (spec 54, step 6): ui/spl/genres/NAME.spl in the words of ui/spl/genres.spl, over the typed commands
  T['design: a factory GENRE is its SPL script: run, it makes the genre; the typed commands; SCRIPT opens it, and yours as it stands'] = async () => {
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..', 'ui'), band = L.band(), g = () => U.design.g;
    const same = (a, b) => { const x = Object.assign({}, a), y = Object.assign({}, b); delete x.order; delete y.order; delete x.own; delete y.own; assert.deepStrictEqual(x, y); };
    for (const name of ['HOUSE', 'WALTZ', 'MUSIC-HALL']) { // (a family, a genre in 3, a name with a hyphen)
      const file = A.designGenreFile(name); U.design.g = null;
      const r = await window.S88Spl.run(fs.readFileSync(path.join(root, 'spl', 'genres', file + '.spl'), 'utf8'), A.splHost);
      assert(r.ok, file + '.spl, line ' + r.line + ': ' + r.error); same(g(), band.stellateGenre(name));
    }
    assert.strictEqual(A.designGenreFile('MUSIC HALL'), 'music-hall'); assert.strictEqual(A.designGenreFile('R&B 2'), 'r_b-2');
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
      C.exec('spl.text', { value: 'spl 1\nlet b = 100\nrepeat 3 as i\n  b = b + i * 5\nend\nsong.bpm value=b\nsay "TEMPO " + song.bpm + ", " + len(song.tracks) + " TRACKS"\nsong.swing value=60' });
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
      C.exec('spl.example', {}); const ex = await C.exec('spl.run', {}); assert(!U.spl.err, 'the example runs: ' + U.spl.err);
      // SPL 2 in the app: a library from ui/spl through the app's host, its rhythm drawn as hits on a drum track
      const lib = await A.splRun('use "euclid"\nsay picture(8, 3, 0)\nlet t = 0\nfor tr in song.tracks as i\n  if tr.mode == 3\n    t = i\n    break\n  end\nend\ntrack.select t=t\nfor s in onsets(8, 3, 0)\n  drum.hit pad=0 s=s\nend');
      assert(lib.ok && lib.out[0] === 'X..X..X.' && lib.cmds === 4, 'a library in the app: ' + json(lib));
    } finally { Doc.load(start); C.exec('design.tool', { value: 2 }); H.frames(1); }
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
      assert(H.hit('dz.code.bgw'), 'the microcode, its own scroll');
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
    } finally { U.design.view = 0; U.design.text = null; U.design.terr = ''; K.edit = null; Doc.load(start); H.frames(1); }
  };
  return T;
};
