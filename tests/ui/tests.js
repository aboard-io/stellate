// The tests, by name. Each gets the booted harness H.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, D, L, P } = H, C = window.S88C;
  const VIEWS = () => V.pages.concat([{ key: 'perform' }]); // every page, and ARRANGE's PERFORM view
  const T = {};
  const json = () => M.songJSON ? M.songJSON() : JSON.stringify(M.song);
  const closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; };
  const keys = t => { V.selectTrack(t); };
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  // states every page is drawn in for the lint: each kind of track, each operator kind
  const STATES = [
    () => keys(trackOfMode(3)),
    () => keys(trackOfMode(0)),
    () => { keys(trackOfMode(1)); U.roll.view = 1; },
    () => { keys(trackOfMode(1)); U.roll.view = 0; },
  ];

  T['boots with the demo song'] = async () => {
    assert(M.song && M.song.tracks.length >= 1, 'a song');
    assert.strictEqual(V.pages.length, 22, 'twenty-two pages (DJ the decks, reached from STUDIOS; DESIGN the design tools; STUDIOS the rooms; PERFORM is a view of ARRANGE; DRIVER, AUDIO, MEMORY, KEY ZONES, LOOPER, PLACE and HELP have no tab; VOICE is an operator of SOUND; VID is the VSE-88), got ' + V.pages.map(p => p.key)); assert(!V.page('perform') || V.page('perform').key === 'arrange', '#perform opens ARRANGE');
    assert.strictEqual(M.song.v, 4, 'migrated to version 4');
  };
  T['every page draws, in every kind of track'] = async () => {
    for (const st of STATES) { st(); for (const p of VIEWS()) { H.page(p.key); assert(K.hits.length > 20, p.key + ' has controls'); } }
    assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
  };

  // ------------------------------------------------------------------ the sweep: every control, clicked
  T['click every control on every page'] = async () => {
    const saved = json(); let clicked = 0;
    for (const st of STATES.slice(0, 2)) for (const p of VIEWS()) {
      st(); H.page(p.key);
      const ids = K.hits.filter(h => (h.click || h.down) && h.layer === 0 && !/^page\./.test(h.id) && !/^kb\.|^k\d/.test(h.id)).map(h => h.id);
      for (const id of ids) {
        H.page(p.key); const h = H.hit(id); if (!h || h.disabled) continue; // (a ghost opens nothing)
        const [x, y] = H.center(h); H.click(x, y); clicked++;
        closeAll(); if (U.page !== p.key) V.go(p.key);
        if (V.channel && V.channel.on()) V.channel.stop(); // (VID's SIGN ON: the cable channel would run on through the rest)
        if (M.song.tracks.length < 2) V.setSong(saved);
      }
      await H.tick(1);
    }
    V.setSong(saved); U.perform.slide = 0; H.frames(2); // (PERFORM's scroll bar was clicked through too: its bars back at the start)
    assert(clicked > 600, 'clicked ' + clicked);
    assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
  };

  // ------------------------------------------------------------------ menus: every pop-up selects
  T['every pop-up menu opens and selects an item'] = async () => {
    let tried = 0; const noGet = /** @type {string[]} */ ([]);
    for (const st of STATES) for (const p of VIEWS()) {
      st(); H.page(p.key);
      const picks = K.hits.filter(h => h.kind === 'pick' && h.layer === 0 && h.nopts > 1).map(h => h.id);
      for (const id of picks) {
        H.page(p.key); const h = H.hit(id); if (!h || h.disabled) continue; // (a ghost opens nothing)
        if (typeof h.get !== 'function') { noGet.push(p.key + ' ' + id); continue; }
        const before = h.get();
        H.click(...H.center(h));
        assert(K.menu && K.menu.id === id, 'menu opens: ' + p.key + ' ' + id);
        H.frames(1);
        const items = K.hits.filter(x => x.menuItem != null && x.menuItem !== K.menu.cur); // (a place in the menu: its headings count)
        const it = items.find(x => !(K.menu.opts[x.menuItem] || {}).disabled && !(K.menu.opts[x.menuItem] || {}).sep);
        if (!it) { closeAll(); continue; }
        H.click(...H.center(it));
        assert(!K.menu, 'menu closes after a choice: ' + id);
        H.frames(1);
        const now = (H.hit(id) || h).get();
        assert.notStrictEqual(now, before, `choosing an item changes the value: ${p.key} ${id} (${before} -> ${now})`);
        tried++;
      }
    }
    assert(tried > 60, 'menus tried ' + tried);
    assert.deepStrictEqual(noGet, [], 'every pick says what it shows (its get)');
  };
  T['a menu selects on release too (press, drag, release)'] = async () => {
    H.page('notes'); keys(trackOfMode(0));
    H.page('notes');
    const h = H.hit('pat.div'), before = h.get();
    H.down(...H.center(h)); H.frames(1);
    const it = K.hits.find(x => x.menuItem != null && x.menuItem !== before);
    H.move(...H.center(it)); H.frames(1); H.up(...H.center(it)); H.frames(1);
    assert.notStrictEqual(H.hit('pat.div').get(), before, 'value changed on release');
    assert(!K.menu, 'menu closed');
  };

  // ------------------------------------------------------------------ renames
  T['rename a pattern, the song, a track, a scene, a sound'] = async () => {
    H.page('notes');
    H.clickId('pat.name'); assert(K.edit, 'editing'); H.key('End'); // (the click put the caret where it clicked)
    H.key('Backspace'); H.key('Backspace'); H.type('zq'); H.key('Enter');
    assert(/ZQ$/.test(V.pattern().name), 'pattern renamed: ' + V.pattern().name);
    H.clickId('t.name'); H.key('End'); for (let i = 0; i < 30; ++i) H.key('Backspace'); H.type('Night Bus'); H.key('Enter');
    assert.strictEqual(M.song.name, 'NIGHT BUS');
    const h = H.hit('trk.1'); H.dbl(...H.center(h)); assert(K.dialog, 'rename dialog');
    for (let i = 0; i < 12; ++i) H.key('Backspace'); H.type('WOBBLE'); H.key('Enter');
    assert.strictEqual(M.song.tracks[1].name, 'WOBBLE');
    U.arrange.scroll = 0; H.page('perform'); const sc = H.hit('song.scenes'), sx = sc.x + 4; H.dbl(sx, sc.y + sc.h / 2); assert(K.dialog, 'scene rename dialog (a double-click on its section)');
    for (let i = 0; i < 12; ++i) H.key('Backspace'); H.type('DROP'); H.key('Enter');
    const k0 = M.song.scenes.findIndex(x => x.name === 'DROP'); assert(k0 >= 0, 'renamed: ' + M.song.scenes.map(x => x.name)); assert.strictEqual(M.song.sections.length && M.song.scenes[k0].id, M.song.sections[0].scene, 'the first section\'s scene');
    H.page('sound'); H.clickId('snd.name'); H.key('End'); for (let i = 0; i < 20; ++i) H.key('Backspace'); H.type('GLASS'); H.key('Enter');
    assert.strictEqual(V.patch().name, 'GLASS');
    assert(!JSON.stringify(H.calls).includes('prompt'), 'no window.prompt');
  };
  // Paul: "Sometimes out of nowhere on the demo the river song just starts playing." A click on a rename dialog off its
  // field ended the typing but left the dialog open; the name typed next went to the machine: its space was PLAY OR
  // STOP, its letters played notes.
  T['a dialog keeps every key: a name typed after a click on the dialog never starts the song or plays a note'] = async () => {
    closeAll(); if (V.playing()) { M.stop(); await H.tick(2); } U.transport = window.S88Transport.initial(); H.page('notes'); H.frames(1);
    const h = H.hit('trk.1'); H.dbl(...H.center(h)); assert(K.dialog && K.edit, 'rename dialog, typing');
    const [x, y] = H.center(H.hit('dlg.input')); H.click(x, y - 20); // the dialog's text, not its field
    assert(K.dialog && !K.edit, 'the click ended the typing, the dialog is open');
    const n0 = H.calls.length;
    for (let i = 0; i < 12; ++i) H.key('Backspace');
    H.type('MY SONG'); await H.tick(3); H.frames(1);
    const sent = H.calls.slice(n0).map(c => c[0]);
    assert(!sent.includes('play'), 'the space bar started the song behind the dialog: ' + sent.join(' '));
    assert(!sent.some(c => /note/i.test(c)), 'the letters played notes behind the dialog: ' + sent.join(' '));
    assert.strictEqual(V.chart().state, 'STOPPED');
    H.key('Enter');
    assert.strictEqual(M.song.tracks[1].name, 'MY SONG', 'the keys went into the name');
    H.dbl(...H.center(H.hit('trk.1'))); H.click(x, y - 20); H.key(' '); H.key('Escape'); H.key('Escape'); await H.tick(2);
    assert(!K.dialog && V.chart().state === 'STOPPED', 'a confirmation or a cancelled rename: still stopped');
  };

  // ------------------------------------------------------------------ the piano roll (every edit is ops: read the pattern again after one)
  T['piano roll: click a note to remove it, drag to draw, drag a note to move it'] = async () => {
    keys(trackOfMode(0)); U.roll.fold = 3; U.roll.tool = 0; U.roll.zx = 0; U.roll.zy = 0; H.page('notes');
    const p = V.pattern(); const n0 = p.notes.length; assert(n0 > 0, 'notes to click');
    const grid = H.hit('roll.grid');
    const rows = [...new Set(p.notes.map(n => n.n))].sort((a, b) => b - a), rh = grid.h / rows.length, sw = grid.w / p.len;
    const nt = p.notes[0], r = rows.indexOf(nt.n);
    H.click(grid.x + (nt.s + 0.3) * sw, grid.y + (r + 0.5) * rh);
    assert.strictEqual(V.pattern().notes.length, n0 - 1, 'a click removed the note');
    U.roll.fold = 0; U.roll.chord = 0; C.exec('pattern.new'); H.page('notes');
    const g2 = H.hit('roll.grid'), sw2 = g2.w / V.pattern().len, free = 2;
    const before = V.pattern().notes.length;
    H.drag(g2.x + (free + 0.5) * sw2, g2.y + g2.h / 2, g2.x + (free + 3.5) * sw2, g2.y + g2.h / 2);
    assert.strictEqual(V.pattern().notes.length, before + 1, 'drew one note');
    const made = V.pattern().notes[V.pattern().notes.length - 1]; assert.strictEqual(made.l, 4, 'four steps long, got ' + made.l);
    V.undo(); assert.strictEqual(V.pattern().notes.length, before, 'one undo takes the whole drag back'); V.redo();
    H.drag(g2.x + (free + 0.5) * sw2, g2.y + g2.h / 2, g2.x + (free + 2.5) * sw2, g2.y + g2.h / 2);
    assert.strictEqual(V.pattern().notes.length, before + 1, 'still there'); assert.strictEqual(V.pattern().notes[before].s, free + 2, 'moved two steps');
  };
  T['piano roll: hover previews the pitches that a single drag writes and Undo removes'] = async () => {
    const saved=V.clone(M.song), roll={...U.roll}, track=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true}); keys(trackOfMode(0)); H.page('notes');
      Object.assign(U.roll,{scroll:48,fold:0,zx:0,zy:0});
      C.exec('roll.chord',{value:2}); H.frames(2);
      const grid=H.hit('roll.grid'), [x,y]=H.center(grid), before=json();
      H.move(x,y); H.frames(2);
      const hint=H.hit('roll.grid').tip;
      assert.strictEqual(hint.split('  ').length,4,hint);
      assert.strictEqual(json(),before);
      H.drag(x,y,x+2*grid.w/V.pattern().len,y);
      const made=V.pattern().notes;
      assert.strictEqual(made.map(n=>M.noteName(n.n)).join('  '),hint);
      assert(made.every(n=>n.l===3));
      V.undo(); assert.strictEqual(json(),before);
      const parts=window.S88App.notesParts;
      assert.deepStrictEqual(parts.drawPitches(127,false),[127]);
      assert.deepStrictEqual(parts.drawPitches(60,true),[60]);
      assert(parts.rowsOf({notes:[{n:119}]},1).includes(119));
    } finally { V.setSong(saved); keys(track); Object.assign(U.roll,roll); }
  };
  T['piano roll: a missing triad suggests playable roots and leaves the pattern alone'] = async () => {
    const saved=V.clone(M.song), roll={...U.roll}, track=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true}); keys(trackOfMode(0)); H.page('notes');
      Object.assign(U.roll,{scroll:48,fold:0,zx:0,zy:0});
      C.exec('song.key',{value:0}); C.exec('song.scale',{value:'PENTA MAJOR'});
      C.exec('roll.chord',{value:1}); H.frames(2);
      assert.strictEqual(C.bind('roll.chord').opts[1].hint,'C A');
      const grid=H.hit('roll.grid'), before=json();
      const key=K.hits.find(h=>h.id.startsWith('roll.key') && h.tip.startsWith('Play D4'));
      const x=grid.x+8, y=key.y+key.h/2;
      H.move(x,y); H.frames(2);
      assert.strictEqual(H.hit('roll.grid').tip,'Try a root on C A');
      H.click(x,y); H.frames(2);
      assert.strictEqual(json(),before);
    } finally { V.setSong(saved); keys(track); Object.assign(U.roll,roll); }
  };
  T['piano roll folds: NONE, SCALE, CHORD, ACTIVE'] = async () => {
    keys(trackOfMode(0)); if (!V.pattern().notes.length) C.exec('note.add', { notes: [{ s: 0, n: 62, l: 2 }] });
    const counts = [];
    for (let f = 0; f < 4; ++f) { U.roll.fold = f; H.page('notes'); counts.push(K.hits.filter(h => /^roll\.key/.test(h.id)).length); }
    const distinct = new Set(V.pattern().notes.map(n => n.n)).size;
    assert.strictEqual(counts[3], Math.min(distinct, counts[3]), 'ACTIVE shows the rows with notes: ' + counts);
    assert(counts[1] < 73 && counts[1] > 0, 'SCALE folds: ' + counts);
    assert(counts[2] > 0 && counts[2] <= counts[1] + 12, 'CHORD folds: ' + counts);
    U.roll.fold = 0; H.page('notes'); H.clickId('pat.fold'); H.frames(1);
    H.click(...H.center(K.hits.find(h => h.menuItem === 3))); assert.strictEqual(U.roll.fold, 3);
    U.roll.fold = 0;
  };
  T['drum grid: hit and velocity past the kit end, a shorter row and undo'] = async () => {
    const saved=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      keys(trackOfMode(3)); U.roll.tool=0; U.roll.zx=0; H.page('notes');
      C.exec('drum.length',{pad:2,value:19}); H.frames(1);
      assert.strictEqual(H.hit('dg.length2').get(),19);
      const grid=H.hit('dg.grid'), x=grid.x+18.5*grid.w/19;
      H.click(x,grid.y+2.5*grid.h/8);
      assert.deepStrictEqual(V.pattern().notes.map(n=>[n.s,n.n]),[[18,2]]);
      C.exec('lane.set',{j:-1,s:18,v:74});
      assert.strictEqual(V.pattern().notes[0].v,74);
      C.exec('drum.length',{pad:2,value:8}); H.frames(1);
      assert(!C.exec('drum.hit',{pad:2,s:12}));
      V.undo(); H.frames(1);
      assert.strictEqual(H.hit('dg.length2').get(),19);
      assert.strictEqual(V.pattern().notes[0].v,74);
      const {t,p}=C.ctx(), before=V.pattern();
      const load=pattern=>window.S88Doc.dispatch(window.S88Edits.replacePattern(M.song,t,p,pattern));
      load({len:16,notes:[]});
      assert(!V.pattern().padSteps);
      load(before);
      assert.strictEqual(V.pattern().padSteps[2],19);
      C.exec('drum.length',{pad:2,value:256}); H.frames(1);
      assert.strictEqual(H.hit('dg.length2').get(),256);
      assert(!C.exec('drum.length',{pad:2,value:257}));
    } finally { window.S88App.setSong(saved); H.frames(1); }
  };
  T['drum grid: hits, accents; STEPS: gate, slide, accent'] = async () => {
    keys(trackOfMode(3)); U.roll.tool = 0; H.page('notes'); const p = V.pattern();
    const g = H.hit('dg.grid'), sw = g.w / p.len, rh = g.h / 8;
    const step = Array.from({ length: p.len }, (_, s) => s).find(s => !p.notes.some(n => n.n === 7 && n.s === s));
    const n0 = p.notes.length;
    H.click(g.x + (step + 0.5) * sw, g.y + 7.5 * rh); assert.strictEqual(V.pattern().notes.length, n0 + 1, 'a hit');
    H.click(g.x + (step + 0.5) * sw, g.y + 7.5 * rh, { shiftKey: true }); assert.strictEqual(V.pattern().notes.find(n => n.n === 7 && n.s === step).a, 1, 'shift-click accents');
    H.click(g.x + (step + 0.5) * sw, g.y + 7.5 * rh); assert.strictEqual(V.pattern().notes.length, n0, 'a click removes the hit');
    keys(trackOfMode(1)); U.roll.view = 1; H.page('notes');
    const q = V.pattern(), sl = H.hit('st.slide'), s2 = sl.w / q.len;
    const at = q.notes[0].s;
    H.click(sl.x + (at + 0.5) * s2, sl.y + sl.h / 2); assert.strictEqual(V.pattern().notes.find(n => n.s === at).g, q.notes[0].g ? 0 : 1, 'slide toggled');
    const ac = H.hit('st.accent'); H.click(ac.x + (at + 0.5) * s2, ac.y + ac.h / 2); assert.strictEqual(V.pattern().notes.find(n => n.s === at).a, q.notes[0].a ? 0 : 1, 'accent toggled');
    const gt = H.hit('st.gate'); const len0 = V.pattern().notes.length; H.click(gt.x + (at + 0.5) * s2, gt.y + gt.h / 2); assert.strictEqual(V.pattern().notes.length, len0 - 1, 'gate off rests the step');
    const pitch = H.hit('st.notes'), x = pitch.x + s2 / 2;
    for (const [offset,note] of [[9,84],[pitch.h-9,24]]) {
      H.wait(500); H.down(x,pitch.y+offset,{shiftKey:true}); H.up(x,pitch.y+offset);
      assert.strictEqual(V.pattern().notes.find(n=>n.s===0).n,note,'octave guide and pitch agree');
    }
    U.roll.view = 0;
  };

  // ------------------------------------------------------------------ pad mute and solo (a DRUMS track's pads)
  T['pads: mute and solo a pad live on NOTES and PERFORM, drop one in a section on ARRANGE; each one undo, sent to the engine'] = async () => {
    const t = trackOfMode(3); keys(t); closeAll(); const tr = () => M.song.tracks[t], sent = () => { if (M.flush) M.flush(); const c = H.calls.filter(x => x[0] === 'setSong').pop(); return c ? JSON.parse(c[1]) : null; };
    const pm0 = tr().padMute | 0, ps0 = tr().padSolo | 0;
    // NOTES: each pad's row has MUTE and SOLO; a muted pad is silent now (V.padOff), the others play
    H.page('notes'); assert(H.hit('dg.m0') && H.hit('dg.s7'), 'MUTE and SOLO on each pad row');
    // a pad pressed plays the note a keyboard plays it with (36 + pad, as the engine maps a screen's and MIDI's notes)
    for (let k = 0; k < 8; ++k) { const n0 = H.calls.length; C.exec('drum.pad', { pad: k, tap: true }); const on = H.calls.slice(n0).find(c => c[0] === 'liveNoteOn'); assert(on && on[2] === 36 + k, 'pad ' + (k + 1) + ' sends ' + (36 + k) + ', got ' + (on && on[2])); }
    H.clickId('dg.m0'); assert.strictEqual(tr().padMute, pm0 ^ 1, 'MUTE on the KICK row'); assert(V.padOff(tr(), 0) && !V.padOff(tr(), 1), 'the kick is silent, the snare plays');
    await H.tick(1); assert.strictEqual(sent().tracks[t].padMute, pm0 ^ 1, 'the engine has it');
    V.undo(); assert.strictEqual(tr().padMute | 0, pm0, 'one undo');
    H.clickId('dg.s1'); assert.strictEqual(tr().padSolo, ps0 ^ 2, 'SOLO on the SNARE row'); assert(!V.padOff(tr(), 1) && V.padOff(tr(), 0) && V.padOff(tr(), 7), 'only the snare plays');
    H.frames(1); assert(H.hit('dg.m3'), 'the rows still drawn'); V.undo(); assert.strictEqual(tr().padSolo | 0, ps0, 'one undo');
    assert(!C.when('pad.mute', { t: trackOfMode(0), pad: 0 }), 'no pads on a POLY track');
    // a lane: PAD 1 MUTE on a drum track, not on a pitched one
    assert(V.laneDsts(C.ctx()).includes('PAD 1 MUTE'), 'a lane can mute a pad'); assert.strictEqual(V.laneDstLabel('PAD 1 MUTE'), 'PAD 1 MUTE · ' + V.padName(tr(), 0), 'named by its pad');
    keys(trackOfMode(0)); assert(!V.laneDsts(C.ctx()).some(d => /^PAD \d MUTE$/.test(d)), 'not on a POLY track'); keys(t);
    assert(!M.MOD_GROUPS.some(g => g.id === 'PADS'), 'no route moves a pad\'s mute');
    // PERFORM: the pads beside the track's name; a click lists them, the list stays open to set several
    H.page('perform'); H.frames(1); H.clickId('pf.pads' + t); assert(K.menu && K.menu.id === 'pf.padmenu', 'the pads\' list');
    const it = K.hits.find(h => h.layer === 1 && h.menuItem === 2); H.click(...H.center(it)); H.frames(1);
    assert.strictEqual(tr().padMute, pm0 ^ 4, 'a pad muted from PERFORM'); assert(K.menu && K.menu.id === 'pf.padmenu', 'the list stays open');
    const so = K.hits.find(h => h.layer === 1 && h.menuItem === 8 + 5); H.click(...H.center(so)); H.frames(1); assert.strictEqual(tr().padSolo, ps0 ^ 32, 'a pad soloed from PERFORM');
    closeAll(); V.undo(); V.undo(); assert.strictEqual(tr().padMute | 0, pm0); assert.strictEqual(tr().padSolo | 0, ps0);
    C.exec('perform.expand', { t }); H.frames(1); assert(H.hit('pf.pm' + t + '.3') && H.hit('pf.ps' + t + '.3'), 'the row opened: every pad, MUTE and SOLO');
    H.clickId('pf.pm' + t + '.3'); assert.strictEqual(tr().padMute, pm0 ^ 8); V.undo(); C.exec('perform.expand', { t });
    // ARRANGE: a click on the drum track's cell in a section lists its patterns, then its pads; a pad dropped from the scene
    U.arrange.scroll = 0; U.arrange.follow = 0; H.page('arrange'); H.frames(1);
    const k = 0, sc = () => window.S88Edits.sceneOf(M.song, k), drop0 = window.S88Edits.scenePads(sc(), t), g = H.hit('song.grid'), rowH = H.hit('song.trk' + t);
    H.click(g.x + 6, rowH.y + rowH.h / 2); assert(K.menu && K.menu.id === 'song.cellmenu', 'the cell\'s menu');
    const pads = K.hits.filter(h => h.layer === 1 && h.cmd === 'cell.pad'); assert.strictEqual(pads.length, 8, 'its eight pads in the menu');
    H.click(...H.center(pads[0])); H.frames(1);
    assert.strictEqual(window.S88Edits.scenePads(sc(), t), drop0 ^ 1, 'the kick dropped in the section\'s scene'); assert(K.menu && K.menu.id === 'song.cellmenu', 'the menu stays open');
    await H.tick(1); assert.strictEqual((sent().scenes.find(q => q.id === sc().id).padMute || [])[t] | 0, drop0 ^ 1, 'the engine has the scene\'s mask');
    closeAll(); V.undo(); assert.strictEqual(window.S88Edits.scenePads(sc(), t), drop0, 'one undo');
    // ADD SCENE keeps the pads muted live
    C.exec('pad.mute', { t, pad: 6 }); const n = M.song.scenes.length; C.exec('scene.capture'); assert.strictEqual(M.song.scenes[n].padMute[t], window.S88Edits.livePads(tr()), 'a captured scene drops the pads muted live');
    V.undo(); V.undo(); assert.strictEqual(tr().padMute | 0, pm0); U.arrange.follow = 1;
  };

  // ------------------------------------------------------------------ the song as a PNG
  T['song PNG: export then import gives the same song, byte for byte'] = async () => {
    const before = json();
    const png = await L.songPNG();
    assert(png[0] === 137 && png[1] === 80, 'a PNG');
    const chunks = P.chunks(png).map(c => c.type);
    assert(chunks.includes('stLa'), 'carries stLa: ' + chunks);
    assert(chunks.includes('tEXt') || chunks.includes('iTXt'), 'readable metadata: ' + chunks);
    const r = await P.importSong(png); assert.strictEqual(r.json, before, 'the JSON inside');
    await V.exportSong(); assert(H.saved.exported && H.saved.exported.mime === 'image/png', 'exported a PNG');
    C.exec('file.rename', { value: 'CHANGED' }); C.exec('song.bpm', { value: 77 });
    H.saved.importNext = { name: 'x.png', base64: H.saved.exported.base64 };
    await V.importSong(); await H.tick(2);
    assert.strictEqual(json(), before, 'imported song is byte-equal');
    assert(png.length < 60000, 'tight: ' + png.length + ' bytes');
  };
  // ------------------------------------------------------------------ section 32: the disk box and the floppy agree; mangle sets
  T['disk box: the empty song first, then yours, then the demos; each disk the colours its exported floppy has'] = async () => {
    const P = window.S88PNG, G = window.S88G;
    await V.saveSong('MINE'); V.go('files'); U.files.tab = 1; U.files.songs = null; H.frames(2); await H.tick(3); H.frames(2);
    const items = V.files.diskItems(); assert.strictEqual(items[0].kind, 'new', 'EMPTY SONG is the first disk'); assert.strictEqual(items[0].name, 'EMPTY SONG');
    const firstDemo = items.findIndex(d => d.kind === 'demo'), lastMine = items.map(d => d.kind).lastIndexOf('saved');
    assert(lastMine > 0 && firstDemo > lastMine, 'your songs before the demos');
    assert(!items.some(d => d.kind === 'demo' && /^init/.test(d.file || '')), 'the INIT template is the empty disk');
    assert(H.hit('fl.disk0'), 'the empty song is a disk'); assert(!K.hits.some(h => /^fl\.(save|saveas|export|import|tab\.0)$/.test(h.id)), 'no file buttons, no NEW SONG tab');
    const hex = h => '#' + h.split('').map(c => c + c).join('');
    for (let k = 0; k < P.SHELLS.length; ++k) { assert.strictEqual(G.C['dk' + k], hex(P.SHELLS[k][1]), 'shell ' + k); assert.strictEqual(G.C['dk' + k + 'e'], hex(P.SHELLS[k][2]), 'edge ' + k); }
    const look = P.diskLook({ genre: 'BOSSA', family: 'BOSSA', bpm: 132 }); assert.strictEqual(P.SHELLS[look.shell][0], 'WORLD'); assert.strictEqual(look.band, 9, '132 BPM: amber');
    assert.strictEqual(P.SHELLS[P.diskLook({ genre: 'ACID HOUSE', bpm: 150 }).shell][0], 'ELECTRONIC'); assert.strictEqual(P.diskLook({ bpm: 70 }).shell, 0, 'no genre: black');
    const song = JSON.parse(json()); song.band = { genre: 'BOSSA' }; song.bpm = 132; const r = P.picture(song, M);
    assert.strictEqual(r.pal[1], P.SHELLS[look.shell][1], 'the floppy PNG: the same plastic'); assert.strictEqual(r.px[150 * 360 + 60], look.band, 'and the same band on its label');
  };
  T['mangle sets: the star lists every set by the track it is for, SAVE MANGLE SET keeps the chain, and it loads onto another pattern'] = async () => {
    H.page('notes'); const t = M.song.tracks.findIndex(q => q.mode === 0); V.selectTrack(t); H.frames(1);
    const items = V.mangleSetItems({}), names = items.filter(i => i.cmd === 'preset.load').map(i => i.args.name);
    const rom = V.presetPicker({ for: 'mangles', all: true }).items.filter(i => i.src === 'ROM').map(i => i.name);
    assert.deepStrictEqual(rom.filter(n => !names.includes(n)), [], 'every factory set is listed');
    assert(items.some(i => i.sep && i.label === 'FOR POLY TRACKS'), 'grouped'); assert(items.some(i => i.disabled && /^FOR /.test(i.hint)), 'one this track cannot run, greyed with its kind');
    assert.strictEqual(items[items.length - 1].cmd, 'mangle.saveSet', 'SAVE at the end');
    C.exec('mangle.add', { type: 'ARP' }); C.exec('mangle.add', { type: 'HUMANIZE' }); const chain = V.clone(V.pattern().mangles);
    await C.exec('mangle.saveSet', { value: 'MY SET' }, { confirmed: true }); await H.tick(2);
    assert(V.mangleSetItems({}).some(i => i.args && i.args.name === 'MY SET'), 'yours, in the menu');
    C.exec('pattern.new'); H.frames(1); assert.strictEqual(V.pattern().mangles.length, 0, 'a new pattern, no mangles');
    C.exec('preset.load', { for: 'mangles', name: 'MY SET' }); assert.deepStrictEqual(V.pattern().mangles.map(m => m.type), chain.map(m => m.type), 'loaded onto it');
    V.undo(); V.undo(); V.undo(); V.undo();
  };
  T['plugin: the editor receives song text and SPL source byte for byte'] = async () => {
    const previous = H.replyOverride;
    const text = JSON.stringify({ name: 'Étude № 2 🎵', spl: 'say "A’s answer"\n'.repeat(5000), onset: 4/3 });
    try {
      H.replyOverride = cmd => cmd === 'getSong' ? text : undefined;
      assert.strictEqual(await M.call('getSong'), text);
    } finally { H.replyOverride = previous; }
  };
  T['disk errors leave the song, name and undo history intact'] = async () => {
    const call = M.call, before = json(), history = window.S88Doc.history.slice(), name = 'DISK FULL';
    const say = window.S88Host.say, messages = [];
    try {
      window.S88Host.say = message => messages.push(message);
      for (const failure of [false, undefined, { error: 'write failed' }, Object.assign(new Error(), { name: 'QuotaExceededError' })]) {
        M.call = async (cmd, ...args) => {
          if (cmd !== 'saveSong') return call(cmd, ...args);
          if (failure instanceof Error) throw failure;
          return failure;
        };
        assert.strictEqual(await V.saveSong(name), null);
        assert.strictEqual(json(), before);
        assert.deepStrictEqual(window.S88Doc.history, history);
        assert(!L.local.loadSong(name), 'no invisible second copy');
      }
      assert(messages.some(m => m.includes('Storage full')));
      let writes = 0;
      for (const failure of [false, new Error('read failed')]) {
        M.call = async cmd => {
          if (cmd === 'saveSong') ++writes;
          if (cmd !== 'loadSong') return;
          if (failure instanceof Error) throw failure;
          return failure;
        };
        await C.exec('file.saveAs', { value: name, checkName: true });
      }
      assert.strictEqual(writes, 0);
      assert(!messages.some(m => /^Saved /.test(m)));
    } finally { M.call = call; window.S88Host.say = say; }
  };
  T['save to the disk box and open it again'] = async () => {
    const before = json();
    await V.saveSong('BOXED'); assert(H.saved.songs.has('BOXED'), 'saved');
    C.exec('song.bpm', { value: 199 });
    V.go('files'); U.files.tab = 1; U.files.songs = null; H.frames(2); await H.tick(3); H.frames(2);
    const disk = K.hits.find(h => /^fl\.disk\d/.test(h.id) && h.tip.includes('BOXED')); assert(disk, 'the disk is in the box');
    H.click(...H.center(disk)); assert(K.dialog, 'asks first');
    H.clickId('dlg.b1'); assert(await H.until(() => M.song.bpm === JSON.parse(before).bpm), 'it opened'); H.frames(1);
    const o = JSON.parse(json()), b = JSON.parse(before); assert.strictEqual(o.bpm, b.bpm); assert.strictEqual(o.name, 'BOXED');
  };

  // ------------------------------------------------------------------ files dropped on the window (ui/os/shell/drop.js)
  // a browser's drop: a DragEvent whose dataTransfer carries File objects (name, arrayBuffer())
  const file = (name, bytes) => ({ name, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  const dragEv = files => ({ preventDefault() { this.prevented = true; }, relatedTarget: null, dataTransfer: { types: ['Files'], items: files.map(() => ({ kind: 'file' })), files, dropEffect: 'none' } });
  const drop = async files => { const e = dragEv(files); H.winH.dragover(e); await H.winH.drop(e); await H.tick(3); H.frames(1); return e; };
  const undos = () => window.S88Doc.history[window.S88Doc.history.length - 1]; // the last undo step (the history is capped: its length stops counting)
  const opened = () => (undos() || {}).label === 'OPEN';
  const notSong = async () => P.encode(P.picture({ name: 'A PHOTO', tracks: [], clips: [] }, M), null, { Title: 'A PHOTO' }); // a PNG, no song inside
  T['drop: a floppy PNG made by the export opens its song, one undo step, the status line names it'] = async () => {
    const before = json(), png = await L.songPNG(), name = M.song.name;
    C.exec('file.rename', { value: 'CHANGED' }); C.exec('song.bpm', { value: 77 }); const changed = json(), h0 = undos();
    const e = await drop([file(name + '.png', png)]);
    assert(e.prevented, 'the browser is told not to open the file itself');
    assert.strictEqual(json(), before, 'the song from the floppy, byte for byte');
    assert.strictEqual(K.toast.text, 'Opened ' + name, 'the status line: ' + K.toast.text);
    assert(undos() !== h0 && opened(), 'one undo step, OPEN');
    V.undo(); assert.strictEqual(json(), changed, 'undo brings back the song it replaced'); V.redo(); assert.strictEqual(json(), before, 'and redo the dropped one');
  };
  T['drop: a PNG with no song, a JSON song, a WAV, several files at once, a file it cannot use'] = async () => {
    const before = json(), h0 = undos();
    // a picture that is not a floppy: said plainly, nothing changed
    await drop([file('photo.png', await notSong())]);
    assert.strictEqual(K.toast.text, 'This picture holds no song'); assert.strictEqual(json(), before); assert.strictEqual(undos(), h0, 'no undo step');
    // a song's .json (a demo of ui/songs): opens, one undo step
    const fs = require('fs'), path = require('path'), text = fs.readFileSync(path.join(__dirname, '../../ui/songs/river.json'));
    C.exec('song.bpm', { value: 91 }); const h1 = undos();
    await drop([file('river.json', new Uint8Array(text))]);
    assert(/^Opened /.test(K.toast.text), 'opened: ' + K.toast.text); assert.strictEqual(M.song.bpm, JSON.parse(text).bpm, 'its tempo'); assert(undos() !== h1 && opened(), 'one undo step, OPEN');
    V.undo(); assert.strictEqual(M.song.bpm, 91, 'undone');
    // a JSON that is not a song
    await drop([file('preset.json', new TextEncoder().encode('{"name":"PAD","ops":[]}'))]); assert.strictEqual(K.toast.text, 'That file holds no song'); assert.strictEqual(M.song.bpm, 91);
    // several: the first song opens (the JSON, after a PNG with none), the others counted
    const png = await L.songPNG(); C.exec('song.bpm', { value: 92 });
    await drop([file('photo.png', await notSong()), file('river.json', new Uint8Array(text)), file('again.png', png), file('kick.wav', P.wav(new Int16Array(64), 44100))]);
    assert.strictEqual(K.toast.text, 'Opened ' + M.song.name + '. 3 other files ignored'); assert.strictEqual(M.song.bpm, JSON.parse(text).bpm, 'the JSON, the first song of them');
    assert(!H.calls.some(c => c[0] === 'importSample' && c[2] === 'kick.wav'), 'a sample dropped with a song is not imported');
    V.undo(); assert.strictEqual(M.song.bpm, 92);
    // a WAV: to the sample importer, the SAMPLE page shown
    const n0 = H.calls.filter(c => c[0] === 'importSample').length; H.replyOverride = cmd => cmd === 'importSample' ? 0 : undefined;
    try { await drop([file('kick.wav', P.wav(new Int16Array(256), 44100))]); } finally { H.replyOverride = null; }
    assert.strictEqual(H.calls.filter(c => c[0] === 'importSample').length, n0 + 1, 'sent to the importer'); assert.strictEqual(K.toast.text, 'Imported kick.wav'); assert.strictEqual(U.page, 'sample');
    // something else
    await drop([file('notes.txt', new TextEncoder().encode('hello'))]); assert.strictEqual(K.toast.text, "Can't open notes.txt: not a song or a sample");
    assert.strictEqual(M.song.bpm, 92, 'none of those changed the song');
    // IMPORT… takes a song's .json too, the same way
    H.saved.importNext = { name: 'river.json', base64: P.toB64(new Uint8Array(text)) }; await V.importSong(); await H.tick(2);
    assert.strictEqual(M.song.bpm, JSON.parse(text).bpm, 'IMPORT… opened the JSON'); V.undo(); H.saved.importNext = null;
    V.setSong(before); H.page('arrange');
  };
  // ------------------------------------------------------------------ an instrument from files (ui/os/core/instrument.js, section 42)
  // a tiny SoundFont: one preset, one instrument, two samples (a soft and a loud layer at middle C, the loud one looped)
  const tinySF2 = () => {
    const parts = [], u8 = a => new Uint8Array(a), le = (n, w) => { const b = new Uint8Array(w); for (let i = 0; i < w; ++i) b[i] = (n >>> (8 * i)) & 255; return b; };
    const str = (t, n) => { const b = new Uint8Array(n); for (let i = 0; i < Math.min(t.length, n); ++i) b[i] = t.charCodeAt(i); return b; };
    const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
    const chunk = (id, d) => cat(str(id, 4), le(d.length, 4), d, d.length & 1 ? u8([0]) : u8([]));
    const list = (id, ...cs) => { const d = cat(str(id, 4), ...cs); return chunk('LIST', d); };
    const N = 3200, smp = new Int16Array(2 * N + 92);
    for (let i = 0; i < N; ++i) { smp[i] = Math.round(8000 * Math.sin(2 * Math.PI * 261.63 * i / 32000)); smp[N + 46 + i] = Math.round(30000 * Math.sin(2 * Math.PI * 261.63 * i / 32000)); }
    const gen = (op, v) => cat(le(op, 2), le(v & 0xffff, 2)), rng = (op, lo, hi) => cat(le(op, 2), u8([lo, hi]));
    const shdr = (name, a, b, ls, lsE) => cat(str(name, 20), le(a, 4), le(b, 4), le(ls, 4), le(lsE, 4), le(32000, 4), u8([60, 0]), le(0, 2), le(1, 2));
    const pdta = list('pdta',
      chunk('phdr', cat(str('TINY KEYS', 20), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(0, 4), le(0, 4), str('EOP', 20), le(0, 2), le(0, 2), le(1, 2), le(0, 4), le(0, 4), le(0, 4))),
      chunk('pbag', cat(le(0, 2), le(0, 2), le(1, 2), le(0, 2))), chunk('pmod', new Uint8Array(10)), chunk('pgen', cat(gen(41, 0), gen(0, 0))),
      chunk('inst', cat(str('TINY', 20), le(0, 2), str('EOI', 20), le(2, 2))),
      chunk('ibag', cat(le(0, 2), le(0, 2), le(3, 2), le(0, 2), le(7, 2), le(0, 2))), chunk('imod', new Uint8Array(10)),
      chunk('igen', cat(rng(43, 0, 127), rng(44, 0, 63), gen(53, 0), rng(43, 0, 127), rng(44, 64, 127), gen(54, 1), gen(53, 1), gen(0, 0))),
      chunk('shdr', cat(shdr('SOFT C', 0, N, 100, N - 100), shdr('LOUD C', N + 46, 2 * N + 46, N + 46 + 1000, 2 * N + 46 - 200), shdr('EOS', 0, 0, 0, 0))));
    const sdta = list('sdta', chunk('smpl', new Uint8Array(smp.buffer)));
    const body = cat(str('sfbk', 4), list('INFO', chunk('ifil', cat(le(2, 2), le(1, 2)))), sdta, pdta);
    return cat(str('RIFF', 4), le(body.length, 4), body);
  };
  T['instrument: notes and dynamics in names; WAVs named by note, an SFZ, a SoundFont, made zones and layers; kept in the song'] = async () => {
    const Inst = window.S88Inst, tone = (amp, n = 3200) => { const x = new Int16Array(n); for (let i = 0; i < n; ++i) x[i] = Math.round(amp * Math.sin(i / 8)); return P.wav(x, 32000); };
    // names
    const names = { 'Piano_C4_v1.wav': [60, 1], 'piano-c#4-ff.wav': [61, 7], 'Db2 mp.wav': [37, 4], 'Horn A3 vel3.wav': [57, 3], 'KICK 36.wav': [36, null], 'A-1.wav': [9, null], 'bass.wav': [null, null] };
    for (const [n, [note, v]] of Object.entries(names)) { assert.strictEqual(Inst.noteIn(n), note, n + ': its note'); assert.strictEqual(Inst.velIn(n), v, n + ': its dynamic'); }
    // a WAV read here: its level and its loop (an smpl chunk)
    const w = Inst.readWav(tone(16384)); assert(w && w.rate === 32000 && Math.abs(Math.max(...w.data) - 0.5) < 0.01, 'a WAV read: its rate and level');
    // WAVs named by note: two notes by two dynamics -> two zones, two layers, the levels as recorded
    const files = [['Keys_C3_p.wav', 4000], ['Keys_C3_f.wav', 16000], ['Keys_C5_p.wav', 4000], ['Keys_C5_f.wav', 16000]].map(([n, a]) => file(n, tone(a)));
    const plan = Inst.fromNamed(await Promise.all(files.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))));
    assert.strictEqual(plan.name, 'KEYS', 'named for what the files share');
    const z = plan.parts.map(p => [p.root, p.lo, p.hi, p.vel]).sort((a, b) => a[0] - b[0] || a[3] - b[3]);
    assert.deepStrictEqual(z, [[48, 0, 60, 1], [48, 0, 60, 2], [72, 61, 127, 1], [72, 61, 127, 2]], 'zones split halfway, the dynamics as layers');
    assert(Math.abs(plan.parts.find(p => p.vel === 1).peak - 0.95 / 4) < 0.01, 'a soft layer keeps its level against the loud one');
    // dropped: each imported and made its zone, the SAMPLE page shown, the status line says so
    let next = 900; H.replyOverride = cmd => cmd === 'importSample' ? next++ : undefined;
    const c0 = H.calls.length;
    try { await drop(files); } finally { H.replyOverride = null; }
    const zs = H.calls.slice(c0).filter(c => c[0] === 'sampleZone');
    assert.strictEqual(zs.length, 4, 'four zones made'); assert(zs.every(c => c[2].group === 'KEYS'), 'one instrument');
    assert.strictEqual(K.toast.text, 'Imported KEYS: 2 zones, 2 layers'); assert.strictEqual(U.page, 'sample');
    // the SAMPLE page's IMPORT takes several files the same way (importFiles); a platform with one file only, one
    const asB64 = async f => ({ name: f.name, base64: P.toB64(new Uint8Array(await f.arrayBuffer())) }), picked = await Promise.all(files.map(asB64));
    const c2 = H.calls.length; next = 920; H.replyOverride = (cmd) => cmd === 'importFiles' ? picked : cmd === 'importSample' ? next++ : undefined;
    try { C.exec('sample.import', {}); await H.tick(6); } finally { H.replyOverride = null; }
    assert.strictEqual(H.calls.slice(c2).filter(c => c[0] === 'sampleZone').length, 4, 'IMPORT: an instrument from four files');
    assert.strictEqual(K.toast.text, 'Imported KEYS: 2 zones, 2 layers');
    const c3 = H.calls.length; H.saved.importNext = picked[0]; H.replyOverride = cmd => cmd === 'importFiles' ? null : cmd === 'importSample' ? 930 : undefined;
    try { C.exec('sample.import', {}); await H.tick(6); } finally { H.replyOverride = null; H.saved.importNext = null; }
    assert(H.calls.slice(c3).some(c => c[0] === 'importFile'), 'no importFiles here: one file'); assert.strictEqual(K.toast.text, 'Imported Keys_C3_p.wav');
    // an SFZ: its regions, its samples among the files dropped with it
    const sfz = '// two regions\n<control> default_path=samples/\n<group> lovel=0 hivel=90\n<region> sample=low.wav lokey=c2 hikey=b3 pitch_keycenter=c3\n<region> sample=high.wav lokey=c4 hikey=127 pitch_keycenter=60 tune=-12 loop_mode=loop_continuous loop_start=100 loop_end=3099\n';
    const sp = Inst.fromSFZ(sfz, [{ name: 'samples/low.wav', bytes: tone(8000) }, { name: 'high.wav', bytes: tone(8000) }], 'MY SFZ');
    assert.strictEqual(sp.parts.length, 2, 'both regions, their samples found by name');
    const hi = sp.parts.find(p => p.root === 60), lo = sp.parts.find(p => p.root === 48);
    assert.deepStrictEqual([lo.lo, lo.hi, hi.lo, hi.hi, hi.tune], [36, 59, 60, 127, 12], 'the keys, the key centre, the tuning');
    assert.deepStrictEqual(hi.loop, [100, 3100], 'the loop'); assert.strictEqual(lo.loop, null);
    // a SoundFont: its first preset, its samples, their velocity ranges as layers, the loop
    const sf = Inst.fromSF2(tinySF2(), 'TINY');
    assert.strictEqual(sf.parts.length, 2, 'two samples');
    const soft = sf.parts.find(p => p.name === 'SOFT C'), loud = sf.parts.find(p => p.name === 'LOUD C');
    assert.deepStrictEqual([soft.root, soft.lo, soft.hi, soft.vel, loud.vel], [60, 0, 127, 1, 2], 'one zone, two layers');
    assert.strictEqual(soft.loop, null); assert.deepStrictEqual(loud.loop, [1000, 3000], 'the loud one loops');
    assert(soft.peak < loud.peak * 0.4, 'their levels as recorded');
    // kept in the song: a zone's group, keys, layer, tuning and loop ride in the saved song, and come back
    const keep = M.samples.length;
    M.samples.push({ name: 'KEYS C3', group: 'KEYS', user: true, data: new Float32Array([0, 0.25, -0.25, 0]), rate: 32000, root: 48, lo: 0, hi: 60, vel: 1, rr: 1, tune: 0, loop: -1, loopEnd: -1 });
    try {
      const png = await L.songPNG(), r = await P.importSong(png), o = JSON.parse(r.json);
      const us = o.userSamples.find(x => x.name === 'KEYS C3');
      assert.deepStrictEqual(us.zone, { group: 'KEYS', root: 48, lo: 0, hi: 60, vel: 1, rr: 1, tune: 0, loop: null }, 'the zone saved');
      const c1 = H.calls.length; H.replyOverride = cmd => cmd === 'importSample' ? 950 : undefined;
      try { await L.songFromPNG(png); } finally { H.replyOverride = null; }
      const back = H.calls.slice(c1).find(c => c[0] === 'sampleZone');
      assert(back && back[1] === 950 && back[2].group === 'KEYS' && back[2].hi === 60 && Math.abs(back[2].peak - 0.25) < 0.01, 'and made again on opening, at its level');
    } finally { M.samples.length = keep; }
    H.page('arrange');
  };
  T['drop: DROP TO LOAD while files are held over the window, in HI-RES and LO-RES; gone when they leave or drop'] = async () => {
    H.page('arrange');
    const e = dragEv([file('a.png', new Uint8Array(0)), file('b.png', new Uint8Array(0))]);
    H.winH.dragenter(e); H.frames(1);
    assert(H.texts.some(t => t.s === 'DROP TO LOAD'), 'the highlight, drawn by the kit'); assert(H.texts.some(t => /FIRST SONG OF 2 FILES/.test(t.s)), 'how many files are held');
    H.winH.dragleave(e); H.frames(1); assert(!H.texts.some(t => t.s === 'DROP TO LOAD'), 'gone when they leave the window');
    // a drag of something else (text from another page) is left to the browser
    const txt = { preventDefault() { this.prevented = true; }, dataTransfer: { types: ['text/plain'], items: [], files: [] } }; H.winH.dragover(txt); H.frames(1);
    assert(!txt.prevented && !H.texts.some(t => t.s === 'DROP TO LOAD'), 'not files: no highlight');
    // the native window only says where the files are: it goes out by itself when they stop
    V.dragOver(1); H.frames(1); assert(H.texts.some(t => t.s === 'DROP TO LOAD')); H.frames(20); assert(!H.texts.some(t => t.s === 'DROP TO LOAD'), 'out by itself');
    // LO-RES (a phone has no drop; a desktop in LO-RES does): the same, at 320 x 200
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      H.winH.dragover(e); H.frames(1); assert(H.texts.some(t => t.s === 'DROP TO LOAD'), 'LO-RES draws it too');
      const png = await L.songPNG(), name = M.song.name; C.exec('song.bpm', { value: 66 });
      await drop([file('x.png', png)]); assert.strictEqual(K.toast.text, 'Opened ' + name); assert(!H.texts.some(t => t.s === 'DROP TO LOAD'), 'gone once dropped'); V.undo();
      assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
  };
  T['the floppy label: the address https://stellate.app, a long name elided'] = async () => {
    const r = P.picture({ name: 'THE RIVER THAT RUNS BACKWARDS AT NIGHT', bpm: 104, tracks: [{}], clips: [] }, M, { date: '2026-12-06' });
    assert.strictEqual(P.URL, 'https://stellate.app');
    // the label's ink (7) on the label's foot: the address's row, centred, inside the label
    const lx = 44, ly = 148, lw = 272, lh = r.h - ly - 6, row = ly + lh - 14, ink = [];
    for (let y = row; y < row + 7; ++y) for (let x = 0; x < r.w; ++x) if (r.px[y * r.w + x] === 7) ink.push(x);
    assert(ink.length > 60, 'the address is lettered: ' + ink.length + ' pixels');
    assert(Math.min(...ink) > lx + 60 && Math.max(...ink) < lx + lw - 60, 'centred on the label: ' + Math.min(...ink) + '..' + Math.max(...ink));
    // the name stops before the maker's stripes (at lx + lw - 82)
    let right = 0; for (let y = ly + 12; y < ly + 42; ++y) for (let x = lx; x < lx + lw - 84; ++x) if (r.px[y * r.w + x] === 7) right = Math.max(right, x);
    assert(right > lx + 100 && right < lx + lw - 86, 'the long name fits: ends at ' + right);
  };

  // ------------------------------------------------------------------ mangles: a pattern's (song version 3), on NOTES
  T['mangles: add from a menu for the mode, edit, reorder, bypass; a ghost of what they make'] = async () => {
    const t = trackOfMode(3); keys(t); H.page('notes');
    C.exec('pattern.new'); H.page('notes');
    window.S88State.U.more['notes.tools'] = 1; H.frames(1); // (with no mangles yet, ADD is under MORE)
    H.clickId('mg.add'); H.frames(1);
    const labels = K.menu.opts.map(o => o.label);
    assert(labels.includes('EUCLID') && !labels.includes('ARP') && !labels.includes('ACID'), 'drum mangles only: ' + labels);
    H.click(...H.center(K.hits.find(h => h.menuItem === labels.indexOf('EUCLID')))); assert.strictEqual(V.pattern().mangles[0].type, 'EUCLID');
    assert(!M.song.tracks[t].mangles, 'the pattern has them, not the track');
    H.frames(1); const hits0 = V.pattern().mangles[0].p.hits; const f = H.hit('mg.p.hits'); K.wheel(...H.center(f), 0, -1); H.frames(1);
    assert.strictEqual(V.pattern().mangles[0].p.hits, hits0 + 1, 'edited');
    H.clickId('mg.add'); H.frames(1); H.click(...H.center(K.hits.find(h => h.menuItem === K.menu.opts.findIndex(o => o.label === 'VELOCITY'))));
    assert.strictEqual(V.pattern().mangles.length, 2);
    H.clickId('mg.l'); assert.strictEqual(V.pattern().mangles[0].type, 'VELOCITY', 'reordered');
    H.clickId('mg.on'); assert.strictEqual(V.pattern().mangles[0].on, 0, 'bypassed'); H.clickId('mg.on');
    H.frames(3); await H.tick(2); H.frames(1);
    assert(K.hits.some(h => h.id === 'dg.grid'), 'the grid'); // the ghost notes are drawn from the render
    keys(trackOfMode(1)); H.page('notes'); H.clickId('mg.add'); H.frames(1);
    assert(K.menu.opts.some(o => o.label === 'ACID') && K.menu.opts.some(o => o.label === 'SLIDE'), 'mono mangles'); closeAll(); delete window.S88State.U.more['notes.tools'];
    assert(!V.pages.some(p => p.key === 'mangle'), 'no MANGLE page'); assert(!window.S88C.get('mangle.bake'), 'no BAKE');
  };

  // ------------------------------------------------------------------ perform
  T['perform: gestures ramp in the engine with the chosen smoothing'] = async () => {
    U.perform.record = 0; U.perform.play = 0; H.page('perform'); U.perform.hold = 0; H.clickId('pf.smooth.' + D.SMOOTH.indexOf('1 BAR')); assert.strictEqual(M.song.perform.smooth, '1 BAR');
    const n0 = H.calls.filter(c => c[0] === 'ramp').length;
    const c = H.hit('pf.CUTOFF.1'); H.drag(c.x + 2, c.y + c.h / 2, c.x + c.w - 4, c.y + c.h / 2); await H.tick(2);
    const ramps = H.calls.filter(c2 => c2[0] === 'ramp').slice(n0);
    assert(ramps.length >= 1, 'a ramp');
    const last = ramps[ramps.length - 1];
    assert.strictEqual(last[1], D.param(1, 'CUTOFF'), 'the cutoff of track 2'); assert.strictEqual(last[3], '1 BAR', 'smoothed over a bar'); assert(last[2] > 100, 'towards the top');
    // TRANSITION (it was REMIX): a pad a mode, LATCH runs its length up to the scene's end (quant END), HOLD while held, at once
    C.exec('remix.hold', { v: 1 }); C.exec('remix.len', { value: 3 }); H.page('perform');
    const st = H.hit('pf.rx0'); const n1 = H.calls.length; H.down(...H.center(st)); await H.tick(2); H.up(...H.center(st)); await H.tick(2);
    const rx = H.calls.slice(n1).filter(c2 => c2[0] === 'remix' || c2[0] === 'remixStop');
    assert(rx.length >= 2 && rx[0][1] === 'STUTTER' && rx[0][2].length === '2 BARS' && rx[0][2].quant === '1/16', 'held: the engine asked to run it at once, two bars (by name: a number is an index), then to stop: ' + JSON.stringify(rx));
    for (let k = 0; k < 16; ++k) assert(H.hit('pf.rx' + k), 'a pad a mode'); C.exec('remix.hold', { v: 0 });
    // CHOPPER and SPLICER (14.7): their options go to the engine with the pad
    C.exec('remix.slice', { value: 4 }); C.exec('remix.amount', { value: 80 }); C.exec('remix.edit', { value: 1 }); H.page('perform');
    const n2 = H.calls.length; H.clickId('pf.rx14'); H.clickId('pf.rx15'); await H.tick(2);
    const rx2 = H.calls.slice(n2).filter(c2 => c2[0] === 'remix');
    assert(rx2.length === 2 && rx2[0][1] === 'CHOPPER' && rx2[0][2].slice === '1/32' && rx2[0][2].amount === 80 && rx2[1][1] === 'SPLICER' && rx2[1][2].edit === 'SWAP 2+4',
      'CHOPPER with its slice and amount, SPLICER with its edit: ' + JSON.stringify(rx2));
    assert(rx2.every(c2 => c2[2].quant === 'END'), 'LATCH: a transition, up to the scene\'s end');
    // armed: the panel says when it starts (the engine's status), then how much is left
    const rxSt = (/** @type {object} */ o) => { H.statusPatch = { remix: Object.assign({ state: 'IDLE', mode: null, target: -1, progress: 0, transition: true, startIn: 0, left: 0 }, o) }; };
    try {
      rxSt({ state: 'ARMED', startIn: 24, left: 40 }); U.perform.remix.mode = 'REVERSE'; U.perform.remix.t0 = K.now(); U.perform.remix.seen = 0; H.page('perform');
      assert(H.texts.some(x => x.s === 'IN 2 BARS'), 'armed: IN 2 BARS beside TRANSITION');
      assert.deepStrictEqual([...K.lint.keys()].filter(k => k.startsWith('pf.rx')), [], 'TRANSITION and when it starts fit their line');
      { const t = H.texts.find(x => x.s === 'TRANSITION'), i = H.texts.find(x => x.s === 'IN 2 BARS'); assert(t && i && t.x + window.S88G.tw('TRANSITION', 'head') + 4 <= i.x, 'side by side, apart'); }
      rxSt({ state: 'RUNNING', progress: 0.5, left: 6 }); H.page('perform');
      assert(H.texts.some(x => x.s === '2 BEATS LEFT'), 'running: what is left');
      rxSt({ state: 'IDLE' }); H.page('perform');
      assert.strictEqual(U.perform.remix.mode, null, 'done: the pad lets go');
    } finally { H.statusPatch = undefined; U.perform.remix.mode = null; }
    assert(H.hit('pf.rxsl') && H.hit('pf.rxed') && H.hit('pf.rxamt'), 'SLICE, EDIT and CHOP on the panel');
    C.exec('remix.slice', { value: 0 }); C.exec('remix.amount', { value: 50 }); C.exec('remix.edit', { value: 0 });
  };
  T['perform: RECORD writes the gesture into the pattern as a lane, with its play mode'] = async () => {
    H.page('perform'); H.clickId('pf.smooth.' + D.SMOOTH.indexOf('1 BAR')); // (smoothed over a bar, as the test before set it: with STEP the drag, all in one frame, writes a ramp under 100)
    C.exec('perform.record'); C.exec('perform.play', { v: 2 }); assert.strictEqual(U.perform.record, 1);
    const t = 1, pat = () => M.song.tracks[t].patterns[M.song.tracks[t].cur];
    const lanes0 = JSON.stringify(pat().lanes);
    const c = H.hit('pf.CUTOFF.' + t); H.drag(c.x + 2, c.y + c.h / 2, c.x + c.w - 4, c.y + c.h / 2); await H.tick(1);
    const lane = pat().lanes.find(l => l.dst === 'CUTOFF'); assert(lane, 'a CUTOFF lane: ' + JSON.stringify(pat().lanes.map(l => l.dst)));
    assert.strictEqual(lane.play, 'PINGPONG'); assert(lane.vals.some(v => v > 100), 'the motion, written');
    V.undo(); assert.strictEqual(JSON.stringify(pat().lanes), lanes0, 'one undo puts the lanes back');
    C.exec('perform.record'); C.exec('perform.play', { v: 0 });
  };
  T['scenes: 64 at most; at the limit nothing makes one (UNLINK, a section of its own, + SCENE, ADD A SECTION, a pad alone), each says why'] = async () => {
    const E = window.S88Edits, Doc = window.S88Doc, before = JSON.stringify(M.song);
    try {
      // a song of a section and its ghost, then scenes up to the limit
      while (!M.song.sections.length || !E.isGhost(M.song, M.song.sections.length - 1)) { if (!M.song.sections.length) C.exec('section.add'); C.exec('section.ghost', { k: M.song.sections.length - 1 }); }
      while (M.song.scenes.length < 64) assert(C.exec('scene.capture') !== false, 'a scene, ' + M.song.scenes.length);
      const k = M.song.sections.length - 1, d = M.song.tracks.findIndex(t => t.mode === 3), n0 = Doc.history.length;
      const tries = [['section.unlink', { k }], ['cell.set', { k, t: 0, p: -1, alone: true }], ['cell.newNotes', { k, t: 0, alone: true }], ['scene.capture', {}], ['section.add', {}]].concat(d >= 0 ? [['cell.pad', { k, t: d, pad: 0, alone: true }]] : []);
      for (const [id, a] of tries) {
        assert(!C.when(id, a), id + ' is not offered at 64');
        K.toast.text = ''; assert.strictEqual(C.exec(id, a), false, id + ' does not run'); assert(/64 scenes/.test(K.toast.text), id + ' says why: ' + K.toast.text);
      }
      assert.strictEqual(M.song.scenes.length, 64); assert.strictEqual(Doc.history.length, n0, 'nothing done');
      assert.deepStrictEqual(Doc.errors, [], 'the kernel refused nothing'); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
      // the same in the section's own scene: a cell set for the scene and its ghosts still works
      assert(C.when('cell.set', { k, t: 0, p: -1 }), 'not alone: no new scene, still offered');
      assert.strictEqual(E.unlinkSection(M.song, k).length, 0, 'the edit itself makes none past it');
    } finally { V.setSong(before); H.frames(1); }
  };
  T['scenes: on PERFORM a click on a section launches its scene once (the music keeps playing); every scene from the SCENES menu'] = async () => {
    H.wait(500); U.arrange.follow = 0; U.arrange.scroll = 0; const c0 = H.calls.length; H.page('perform'); C.exec('transport.loop'); await H.tick(3); H.frames(2); // (follow off: the view stays where the test clicks)
    assert(M.transport.playing, 'playing');
    const row = H.hit('song.scenes'), bw = 16 * [8, 16, 32][U.arrange.zoom] / 16; let bar = 0;
    for (let k = 0; k < Math.min(M.song.sections.length, 3); ++k) {
      const x = row.x + (bar + 0.5) * [8, 16, 32][U.arrange.zoom]; bar += M.song.sections[k].bars * (M.song.sections[k].repeat || 1); if (x > row.x + row.w - 4) break;
      const want = M.song.scenes.findIndex(q => q.id === M.song.sections[k].scene);
      H.wait(500); const n = H.calls.length; H.click(x, row.y + row.h / 2); await H.tick(2); H.frames(1); // (apart: not a double-click)
      assert(M.transport.playing, 'still playing after section ' + k);
      assert.deepStrictEqual(H.calls.slice(n).filter(c => c[0] === 'launchScene').map(c => c[1]), [want], 'launched once: scene ' + want);
    }
    void bw;
    assert(!H.calls.slice(c0).some(c => c[0] === 'stop'), 'never stopped');
    // scenes not in the song (RIVER's old INTRO, VERSE, OUTRO) launch from the SCENES menu; + SCENE keeps what plays
    const placed = new Set(M.song.sections.map(x => x.scene)), lone = M.song.scenes.findIndex(q => !placed.has(q.id));
    H.clickId('song.scmenu'); assert(K.menu, 'the SCENES menu'); const items = K.hits.filter(h => h.menuItem != null); assert.strictEqual(items.length, M.song.scenes.length, 'every scene in it');
    if (lone >= 0) { const n = H.calls.length; H.click(...H.center(items[lone])); await H.tick(2); assert.deepStrictEqual(H.calls.slice(n).filter(c => c[0] === 'launchScene').map(c => c[1]), [lone], 'a scene not in the song, launched'); }
    K.menu = null; const ns = M.song.sections.length; C.exec('section.append', { i: Math.max(0, lone) }); assert.strictEqual(M.song.sections.length, ns + 1, 'added to the song'); V.undo();
    const n = M.song.scenes.length; H.clickId('song.scadd'); assert.strictEqual(M.song.scenes.length, n + 1, '+ SCENE adds a scene');
    // right-click a section: its menu
    H.page('perform'); const r2 = H.hit('song.scenes'); H.down(r2.x + 4, r2.y + 10, { button: 2 }); H.up(r2.x + 4, r2.y + 10, { button: 2 }); H.frames(1); assert(K.menu && K.menu.id === 'song.secmenu', 'a section\'s menu'); K.menu = null;
    assert(!H.hit('pf.scene0'), 'no scene tiles any more');
    C.exec('transport.stop'); await H.tick(2); U.arrange.follow = 1;
  };

  // ------------------------------------------------------------------ tracks: 1 to 16
  T['tracks: add, duplicate, reorder, remove, undo; sixteen at most'] = async () => {
    const start = json();
    while (M.song.tracks.length > 6) V.removeTrack(M.song.tracks.length - 1); // (room for two)
    const n = M.song.tracks.length;
    H.page('arrange'); H.clickId('trk.add'); H.frames(1);
    H.click(...H.center(K.hits.find(h => h.menuItem === 2))); // DRUMS
    assert.strictEqual(M.song.tracks.length, n + 1); assert.strictEqual(M.song.tracks[n].mode, 3);
    assert(!H.hit('trk.dup') && H.hit('hdr.more'), 'copy a track: under MORE'); H.clickId('hdr.more'); H.frames(1);
    const dup = K.hits.find(h => h.menuItem !== undefined && /COPY|DUP/i.test(String(h.label || h.tip || ''))); if (dup) H.click(...H.center(dup)); else { K.menu = null; C.exec('track.dup'); }
    H.frames(1); assert.strictEqual(M.song.tracks.length, n + 2);
    for (const p of V.pages) H.page(p.key);
    while (M.song.tracks.length < M.MAX_TRACKS) V.addTrack({ name: 'T' + M.song.tracks.length, mode: 0 });
    V.addTrack({ name: 'ONE MORE', mode: 0 }); assert.strictEqual(M.song.tracks.length, 16, 'no seventeenth track');
    assert(!C.when('track.dup') && !C.when('menu.addTrack'), 'ADD and DUPLICATE say no at sixteen');
    for (const p of V.pages) H.page(p.key);
    assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
    assert(H.hit('trk.add') && /16/.test(H.hit('trk.add').tip), 'sixteen is the most: ' + (H.hit('trk.add') || {}).tip);
    const name0 = M.song.tracks[0].name; const h0 = H.hit('trk.0'), h2 = H.hit('trk.2');
    H.drag(...H.center(h0), h2.x + 4, h2.y + h2.h / 2); assert.strictEqual(M.song.tracks[2].name, name0, 'dragged to third');
    const cnt = M.song.tracks.length; V.selectTrack(3); H.frames(1); H.clickId('trk.del'); assert.strictEqual(M.song.tracks.length, cnt - 1, 'removed');
    V.undo(); assert.strictEqual(M.song.tracks.length, cnt, 'undo brings it back');
    while (M.song.tracks.length > n) V.removeTrack(M.song.tracks.length - 1);
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the scenes followed the tracks');
    V.setSong(start); H.frames(1);
  };

  // ------------------------------------------------------------------ faces (docs/HIG.md 12)
  T['faces: the VOICE panel is its SPL face: a cube, rows of bars, MORE; a face of yours moves a setting out; a drop of an LFO routes it'] = async () => {
    const A = window.S88App, U = window.S88State.U;
    await A.facesReady; const src = await A.faceSource('voice'); assert(A.faceScript(src), 'the factory face reads as one');
    keys(trackOfMode(0)); H.page('sound'); H.frames(1);
    assert(H.hit('v.cube.wire') || H.hit('v.cube.xy'), 'cutoff, resonance and the envelope: one cube');
    assert(!H.hit('v.fenv') && H.hit('v.drive') && H.hit('v.glide') && H.hit('v.keytrack') && H.hit('v.width') && H.hit('v.accent'), 'drive, key, glide, accent, wide in the rows (ENV is the cube\'s)');
    // no radar: each of the amounts it held a bar across its row, the rows' columns shared (their left edges line up)
    const bars = ['v.drive', 'v.keytrack', 'v.glide', 'v.accent', 'v.width'].map(id => H.hit(id));
    assert(bars.every(q => q.w >= 3 * q.h), 'no radar: each amount a bar across its row: ' + JSON.stringify(bars.map(q => [q.w, q.h])));
    const lefts = new Set(['v.filter', 'v.fshape', 'v.drive', 'v.keytrack', 'v.glide', 'v.glideMode', 'v.accent', 'v.width', 'v.panMode', 'v.level'].map(id => H.hit(id)).filter(Boolean).map(q => Math.round(q.x)));
    assert(lefts.size <= 4, 'the rows share their four columns: ' + [...lefts]);
    assert(H.hit('v.filter') && H.hit('v.level') && !H.hit('v.bits'), 'the rows; BITS is folded');
    // DRIVE is the command's own bar: dragged across it sets the value, one undo
    const before = JSON.stringify(M.song), h = H.hit('v.drive'), d0 = V.patch().drive | 0, n0 = window.S88Doc.history.length;
    assert(h.dest && h.cmd === 'patch.value', 'bound: a destination, a command');
    H.drag(h.x + 2, h.y + h.h / 2, h.x + h.w * 0.8, h.y + h.h / 2, 8); H.frames(1);
    assert((V.patch().drive | 0) > d0, 'dragged across, DRIVE rises');
    assert.strictEqual(window.S88Doc.history.length, n0 + 1, 'one undo step for the drag');
    V.undo(); H.frames(1); assert.strictEqual(V.patch().drive | 0, d0, 'one undo puts it back');
    // a face of yours written with a radar: still read, its settings drawn as bars
    await A.faceRun(src.replace('cube: [setting("cut"), setting("res"), setting("fenv")],', 'cube: [setting("cut"), setting("res"), setting("fenv")],\n  radar: [setting("bits"), setting("slop"), setting("age")],')); H.frames(1);
    { const own = ['v.bits', 'v.slop', 'v.age'].map(id => H.hit(id));
      assert(own.every(q => q && q.w >= 3 * q.h) && new Set(own.map(q => q.y)).size === 1 && own[0].y < H.hit('v.filter').y, 'a radar of yours: its settings bars in a row over the rows, no shape: ' + JSON.stringify(own.map(q => q && [q.x, q.y, q.w, q.h]))); }
    await A.faceReset('voice'); H.frames(1);
    // MORE: what is set once a song
    C.exec('view.more', { id: 'voice' }); H.frames(1);
    assert(H.hit('v.bits') && H.hit('v.track.dac') && H.hit('v.track.tuning') && !H.hit('v.filter'), 'under MORE: the converter and the tuning');
    C.exec('view.more', { id: 'voice' }); H.frames(1); assert(!U.more.voice && !H.hit('v.bits'), 'folded again');
    // a face of yours: BITS brought out to the rows
    const mine = src.replace('[setting("width"), setting("panMode"), setting("level"), drums(setting("choke"))]', '[setting("width"), setting("panMode"), setting("level"), setting("bits")]');
    assert(mine !== src, 'the line to change is there');
    await A.faceRun(mine); H.frames(1); assert(H.hit('v.bits'), 'BITS on the panel');
    await assert.rejects(A.readFace(src.replace('setting("filter")', 'command("no.such")')), /commands that exist/, 'a face of commands that do not exist is refused');
    await A.faceReset('voice'); H.frames(1); assert(!H.hit('v.bits'), 'the factory face again');
    // an LFO dragged onto a control routes it, and the page stays
    M.song = JSON.parse(before); window.S88Doc.load(M.song); H.frames(1);
    C.exec('cube.view', { id: 'v.cube', v: 'wire' }); H.frames(1); // (WIRE, its default: anywhere on the cube takes the drop, not only its point)
    const chip = H.hit('v.src3'), cut = H.hit('v.cube.wire'), n = (V.patch().mod || []).filter(m => m.amt && m.dst !== 'OFF').length;
    K.pointerDown(chip.x + 4, chip.y + 4, { button: 0 }); K.pointerMove(cut.x + 8, cut.y + 4, {}); K.pointerMove(cut.x + 10, cut.y + 5, {}); K.pointerUp(cut.x + 10, cut.y + 5); H.frames(1);
    const mod = (V.patch().mod || []).filter(m => m.amt && m.dst !== 'OFF');
    assert.strictEqual(mod.length, n + 1, 'one more route'); assert(mod.some(m => m.src === 3 && m.dst === 'CUTOFF'), 'LFO 2 moves CUTOFF');
    assert.strictEqual(U.page, 'sound', 'still on SOUND'); V.undo();
  };
  // ------------------------------------------------------------------ the sound page
  T['sound: ten operator kinds, twelve algorithms, glide up front'] = async () => {
    keys(trackOfMode(0)); H.page('sound');
    // (docs/CUBE.md) OSC is the one oscillator, a TABLE on a generated set; TABLE and PD are shapes of it, not kinds; NOISE is one
    for (let i = 0; i < D.OPTYPES.length; ++i) { const ty = D.OPTYPES[i]; H.clickId('op1.kind');
      if (ty === 'TABLE' || ty === 'PD') { assert(!H.hit('op1.type' + i), ty + ' is a shape of OSC, not a kind'); H.clickId('op1.kind'); continue; }
      assert(H.hit('op1.type' + i), 'the kinds pop over'); H.clickId('op1.type' + i); assert.strictEqual(V.patch().ops[1].type, ty === 'OSC' ? 'TABLE' : ty); assert(!V.pop, 'closed after a choice');
      if (ty === 'OSC') assert.strictEqual(V.patch().ops[1].table, 'BASICS', 'the oscillator stands on BASICS'); }
    H.clickId('op1.kind'); assert(H.hit('op1.noisekind'), 'NOISE among the kinds'); H.clickId('op1.noisekind'); assert(V.patch().ops[1].type === 'TABLE' && V.patch().ops[1].table === 'NOISE' && V.patch().ops[1].pos === 0, 'NOISE: the meta cube, noise on the left and a sine on the right'); H.frames(2); assert(H.hit('op1.cube.wire') && !H.hit('op1.pos'), 'the cube is MIX (toward the wave), COLOUR (the noise\'s) and WAVE (the far end): no bars for them');
    C.exec('op.shape', { k: 1, table: 'PD', x: 2 }); H.frames(2); assert(V.patch().ops[1].type === 'TABLE' && V.patch().ops[1].table === 'PD' && H.hit('op1.cube.wire'), 'a PD shape: the oscillator, its DCW the cube\'s Y');
    assert(H.hit('v.glide') && H.hit('v.glideMode.0') && H.hit('v.accent'), 'glide, glide mode, accent');
    H.clickId('snd.init'); assert.strictEqual(V.patch().name, 'INIT');
  };
  T['sound: the twelve algorithms across the row, the current one lit; a click chooses (one undo); its name and what it does beside'] = async () => {
    for (const t of [trackOfMode(0), trackOfMode(3)]) {
      keys(t); H.page('sound');
      for (let a = 0; a < 12; ++a) assert(H.hit('snd.alg' + a), 'algorithm ' + (a + 1) + ' on the row');
      const was = V.patch().algo;
      for (let a = 0; a < 12; ++a) { H.wait(500); H.clickId('snd.alg' + a); assert.strictEqual(V.patch().algo, a); assert(H.texts.some(x => x.s === (a + 1) + ' · ' + D.ALGOS[a].name), 'its name said'); }
      V.undo(); assert.strictEqual(V.patch().algo, 10, 'one click, one undo');
      C.exec('sound.algo', { value: was });
    }
  };
  T['sound: an operator card shows everything at once (no MORE): the main control, the level, the rest, a short envelope'] = async () => {
    keys(trackOfMode(0)); H.page('sound'); const op = V.patch().ops[0]; op.type = 'OSC'; delete window.S88State.U.more.ops; H.page('sound');
    // (docs/HIG.md 4, 9) folded: the wave, the level, the pitch, and the envelope as a picture dragged; what is set once a sound under one MORE for all four cards
    assert(H.hit('op0.wave') && H.hit('op0.level') && H.hit('op0.fine') && H.hit('op0.env.g') && H.hit('more.ops') && !H.hit('op0.env.a') && !H.hit('op0.pan') && !H.hit('op0.uni'), 'folded: the picture, no numbers');
    const folded = H.hit('op0.env.g').h; assert(folded >= 60, 'the envelope takes the room');
    window.S88State.U.more.ops = 1; H.frames(1);
    assert(H.hit('op0.wave') && H.hit('op0.level') && H.hit('op0.env.a') && H.hit('op0.pan') && H.hit('op0.uni') && H.hit('op0.fine'), 'all of it, together');
    assert(!H.hit('op0.more'), 'no MORE');
    const g = H.hit('op0.env.g'); assert(g && g.h <= 40 && g.h <= folded / 2, 'the envelope short: what is left once the rest is drawn, half what it has folded or less: ' + (g && g.h) + ' of ' + folded);
    for (const ty of D.OPTYPES.filter(x => x !== 'OFF' && x !== 'MANGLE')) { op.type = ty; H.page('sound'); assert(H.hit('op0.level') && H.hit('op0.pan'), ty + ': level and the rest'); }
    op.type = 'OSC'; H.page('sound');
  };
  T['sound: an operator\'s envelope is dragged by its corners (A, D and S, R), through the fields\' command, one undo a drag'] = async () => {
    keys(trackOfMode(0)); const op = V.patch().ops[0]; op.type = 'OSC'; op.env = { a: 100, d: 400, s: 50, r: 300 }; H.page('sound'); H.frames(1);
    const g = H.hit('op0.env.g'), env = () => V.patch().ops[0].env, tot = 100 + 400 + 300 + 300, sx = v => Math.round(g.x + 2 + v / tot * (g.w - 5));
    const top = g.y + 3, bot = g.y + g.h - 3, sy = s => Math.round(bot - (bot - top) * s / 100), perPx = tot / (g.w - 5);
    assert.strictEqual(g.cmd, 'env.value', 'the graph runs the A/D/S/R fields\' command');
    const n0 = C.ran.length;
    H.drag(sx(500), sy(50), sx(500) + 8, sy(50) - 4); // the decay's corner: right and up
    assert.strictEqual(env().d, 400 + Math.round(8 * perPx), 'the decay follows the pointer, a whole pixel at a time: ' + env().d);
    assert(env().s > 50 && env().a === 100 && env().r === 300, 'up raises the sustain, nothing else moves: ' + JSON.stringify(env()));
    assert(C.ran.slice(n0).every(r => r.id === 'env.value'), 'every change through env.value');
    V.undo(); assert.deepStrictEqual(env(), { a: 100, d: 400, s: 50, r: 300 }, 'one undo takes the whole drag back');
    H.frames(1); H.drag(sx(100), top, sx(100) + 6, top + 6); // the peak: across only
    assert.strictEqual(env().a, 100 + Math.round(6 * perPx), 'the attack: ' + env().a); assert.strictEqual(env().s, 50, 'the peak has no sustain');
    H.frames(1); H.drag(sx(tot), bot, sx(tot) - 20, bot); assert(env().r < 300 && env().r >= 1, 'the release, shorter: ' + env().r);
    H.frames(1); H.drag(sx(tot) - 2, bot, g.x - 200, bot); assert.strictEqual(env().r, 1, 'kept in its range');
    V.undo(); V.undo(); V.undo(); assert.deepStrictEqual(env(), { a: 100, d: 400, s: 50, r: 300 }, 'three drags, three undos');
  };
  T['sound: on a drum track PRESET is kits only, and a kit loads all eight pads'] = async () => {
    const t = trackOfMode(3); keys(t); H.page('sound'); await H.tick(3);
    H.clickId('snd.preset'); H.frames(1);
    const labels = K.menu.opts.filter(o => !o.sep).map(o => o.label), kits = (L.presets.kits || []).map(k => k.name), pats = (L.presets.patches || []).map(p => p.name);
    assert(labels.length > 2 && labels.every(l => kits.includes(l) || l === 'Init kit'), 'kits only: ' + labels.slice(0, 8));
    assert(!labels.some(l => pats.includes(l) && !kits.includes(l)), 'no patches');
    const i = labels.indexOf('Club kit') >= 0 ? labels.indexOf('Club kit') : 1, kit = L.presets.kits.find(k => k.name === labels[i]), mi = K.menu.opts.findIndex(o => !o.sep && o.label === labels[i]);
    const before = json(); H.click(...H.center(K.hits.find(h => h.menuItem === mi))); H.frames(1);
    assert.deepStrictEqual(M.song.tracks[t].kit.map(p => p.name), kit.kit.slice(0, 8).map(p => p.name), 'all eight pads');
    assert.notStrictEqual(json(), before, 'the song changed'); assert(V.canUndo(), 'and it committed (undo has it)');
    H.clickId('snd.padsnd'); H.frames(1);
    const padNames = new Set([].concat(...L.presets.kits.filter(k => k.kit).map(k => k.kit.map(p => p.name)), L.presets.patches.filter(p => p.cat === 'Drums').map(p => p.name)));
    assert(K.menu.opts.filter(o => !o.sep).every(o => padNames.has(o.label)), 'a pad picks drum sounds only: ' + K.menu.opts.filter(o => !o.sep && !padNames.has(o.label)).map(o => o.label).slice(0, 9)); closeAll();
    keys(trackOfMode(0)); H.page('sound'); H.clickId('snd.preset'); H.frames(1);
    assert(!K.menu.opts.some(o => kits.includes(o.label) && o.label !== 'INIT'), 'POLY and MONO get patches, not kits');
    if (K.menu.opts.some(o => o.sep && o.label === 'CATEGORIES')) assert.strictEqual(K.menu.opts.filter(o => !o.sep && o.label === 'INIT').length, 1, 'by category: INIT once, its first line (no INIT category under it): ' + K.menu.opts.map(o => o.label).join('|'));
    closeAll();
    V.setSong(before); H.frames(1);
  };
  T['table: draw a frame (a copy of ROM)'] = async () => {
    keys(trackOfMode(0)); U.op = 0; V.patch().ops[0].type = 'TABLE'; V.patch().ops[0].table = 'SAW'; V.patch().ops[0].morph = D.newMorph();
    U.table.set = 0; U.table.view = 0; H.page('table');
    const n = M.song.tables.length, d = H.hit('tb.draw');
    H.drag(d.x + 10, d.y + 10, d.x + d.w - 10, d.y + d.h - 10);
    assert.strictEqual(M.song.tables.length, n + 1, 'a user set'); assert(V.patch().ops[0].table.startsWith('USER'), 'the operator plays the copy');
    for (const id of ['tb.tool.0', 'tb.shape', 'tb.opNORM', 'tb.opINV', 'tb.opREV', 'tb.harm', 'tb.hclr', 'tb.hsaw']) assert(H.hit(id), 'every tool is there: ' + id);
  };
  // docs/HIG.md 11: a command that needs something first makes it with a default, in its own undo step
  T['fewer steps: a TABLE operator, a cube, a DRAWN LFO, a driver and a group are made by the command that needs them, one undo step; FLAT MIX does not ask'] = async () => {
    closeAll(); const O = window.S88Ops, t = trackOfMode(0); keys(t); U.op = 1; U.pop = null;
    const P = ['tracks', t, 'patch'], opNow = () => V.patch().ops[1], kept = JSON.stringify(V.patch()), set0 = U.table.set;
    try {
      Object.assign(opNow(), { type: 'OSC' }); delete opNow().table; delete opNow().morph; V.patch().lfo[0].shape = 0; delete V.patch().drv;
      U.table.set = window.S88D.tableSets(M.song).findIndex(x => x.name === 'SAW'); const name = 'SAW';
      const once = (id, args, check, what) => { const before = JSON.stringify(M.song); assert(C.when(id, args), what + ': it can run'); C.exec(id, args); assert.notStrictEqual(JSON.stringify(M.song), before, what + ': done'); check();
        V.undo(); assert.strictEqual(JSON.stringify(M.song), before, what + ': one undo step'); };
      once('table.place', { x: 40 }, () => { assert.strictEqual(opNow().type, 'TABLE'); assert.strictEqual(opNow().table, name); assert.strictEqual(opNow().pos, 40); assert(opNow().morph, 'a morph of its own'); }, 'MOVE THE OPERATOR HERE on an OSC operator');
      once('table.playFrom', { f: 1 }, () => { assert.strictEqual(opNow().type, 'TABLE'); assert.strictEqual(opNow().table, name); }, 'PLAY FROM HERE');
      once('table.aimAt', { f: 2 }, () => { const m = opNow().morph; assert.strictEqual(opNow().type, 'TABLE'); assert(m.on && m.stages[m.stages.length - 1].to === 2, 'a leg to the frame'); }, 'MORPH TO A FRAME');
      once('morph.on', {}, () => { assert.strictEqual(opNow().type, 'TABLE'); assert(opNow().morph.on && opNow().morph.mode === 'AUTO'); }, 'AUTOMORPH ON');
      once('morph.aimPoint', { x: 64, y: 32, z: 127 }, () => { const cube = M.song.tables[M.song.tables.length - 1], st = opNow().morph.stages; assert.deepStrictEqual(cube.dims, [2, 2, 2], 'a cube made of the set');
        assert.strictEqual(opNow().table, cube.name, 'the operator plays it'); assert.deepStrictEqual([st[st.length - 1].x, st[st.length - 1].y, st[st.length - 1].z], [64, 32, 127]); }, 'MORPH TO A POINT on a row of frames');
      U.table.set = window.S88D.tableSets(M.song).findIndex(x => x.name === 'SAW');
      once('lfo.step', { k: 0, i: 2, value: 50 }, () => { assert.strictEqual(V.patch().lfo[0].shape, 11, 'DRAWN'); assert.strictEqual(V.patch().lfo[0].steps[2], 50); }, 'A DRAWN STEP on a sine LFO');
      once('lfo.steps', { k: 0, n: 32 }, () => { assert.strictEqual(V.patch().lfo[0].shape, 11); assert.strictEqual(V.patch().lfo[0].steps.length, 32); }, '32 STEPS');
      once('drv.row.add', { tab: 0, c: 0 }, () => assert.strictEqual(V.patch().drv.arp.rows.length, 1, 'a driver, and the row in it'), 'ADD A ROW with no driver');
      once('drv.value', { key: 'speed', value: 150 }, () => assert.strictEqual(V.patch().drv.speed, 150), 'a driver setting with no driver');
      const n = (M.song.groups || []).length;
      if (n < (M.MAX_GROUPS || 2)) once('track.out', { t, value: n + 1 }, () => { assert.strictEqual(M.song.groups.length, n + 1, 'a group made'); assert.strictEqual(M.song.tracks[t].out, n + 1, 'the track goes to it'); }, 'OUTPUT to A NEW GROUP');
      once('mix.flat', {}, () => { assert(!K.dialog, 'no question'); assert(M.song.tracks.every(tr => tr.level === 80)); }, 'FLAT MIX');
    } finally { O.get(M.song, P.slice(0, 2))[P[2]] = JSON.parse(kept); U.table.set = set0; U.op = 0; }
  };
  T['table: the automorph tool adds legs by clicking frames'] = async () => {
    keys(trackOfMode(0)); U.op = 0; const op0 = V.patch().ops[0]; op0.type = 'TABLE'; op0.table = 'SAW'; op0.pos = 0; op0.morph = D.newMorph(); const opNow = () => V.patch().ops[0];
    U.table.set = 0; U.table.view = 1; H.page('table');
    assert(!H.hit('tb.aim') && H.hit('tb.paths.new'), 'one set of path tools beside the set: the song\'s PATHS, no AUTOMORPH panel of its own (docs/HIG.md 13)');
    C.exec('table.aim'); assert(U.table.aim, 'aiming (the command, typed or LO-RES\'s AIM)'); H.frames(1);
    assert.strictEqual(H.hit('tb.f3').cursor, 'bullseye', 'the pointer is a bullseye over a frame');
    H.clickId('tb.f3'); H.clickId('tb.wf5'); H.clickId('tb.f7');
    assert.deepStrictEqual(opNow().morph.stages.map(s => s.to), [3, 5, 7], 'three legs, from the strip and the waterfall'); assert.strictEqual(opNow().morph.on, 1); assert.strictEqual(opNow().morph.from, 0, 'from where it was');
    H.clickId('tb.f7'); assert.deepStrictEqual(opNow().morph.stages.map(s => s.to), [3, 5], 'a click on the last point takes it back');
    const leg = H.hit('tb.sp.leg0'); assert(leg, 'the time of a leg, on the path'); const t0 = opNow().morph.stages[0].time;
    H.drag(leg.x + 4, leg.y + 5, leg.x + 60, leg.y + 5); assert(opNow().morph.stages[0].time > t0, 'drag a leg longer: ' + t0 + ' -> ' + opNow().morph.stages[0].time);
    H.key('Escape'); assert(!U.table.aim, 'Escape ends the tool');
    C.exec('morph.loop', { value: 2 }); assert.strictEqual(opNow().morph.loop, 2, 'BACK AND FORTH, a command (LO-RES MORPH draws it)'); V.undo(); assert.strictEqual(opNow().morph.loop | 0, 0); closeAll();
    // a frame's own menu: MORPH TO HERE
    H.page('table'); const f2 = H.hit('tb.f2'); H.frames(1); H.down(...H.center(f2), { button: 2 }); H.up(...H.center(f2)); H.frames(1);
    assert(K.menu && K.menu.opts.some(o => o.label === 'MORPH TO HERE'), 'right-click a frame: its menu');
    H.click(...H.center(K.hits.find(h => h.menuItem === K.menu.opts.findIndex(o => o.label === 'MORPH TO HERE'))));
    assert.strictEqual(opNow().morph.stages[opNow().morph.stages.length - 1].to, 2, 'MORPH TO HERE adds the leg');
  };
  T['sound: MORPH as an envelope (14.8): the TABLE card turns to MORPH, the axes named, an ADSR on TIME'] = async () => {
    keys(trackOfMode(0)); U.op = 0; const op0 = V.patch().ops[0]; op0.type = 'TABLE'; op0.table = 'GRAND CUBE'; op0.morph = D.newMorph(); const opNow = () => V.patch().ops[0];
    U.tableFace[0] = 0; H.page('sound');
    assert(H.hit('op0.ratio') && H.hit('op0.morph') && !H.hit('op0.pos'), 'TONE: the tone, and the MORPH pick');
    C.exec('op.morphMode', { k: 0, value: 1 }); H.page('sound');
    const m = opNow().morph; assert.strictEqual(m.on, 1); assert.strictEqual(m.mode, 'ENV');
    assert(m.env && m.env.d > 0 && m.depth === 100 && m.axis === 'Z', 'an envelope, its depth, on TIME (the cube\'s Z): ' + JSON.stringify(m));
    assert.strictEqual(U.tableFace[0], 1, 'the card turns to MORPH');
    for (const id of ['op0.pos', 'op0.posY', 'op0.posZ', 'op0.mdepth', 'op0.maxis', 'op0.menv.a', 'op0.menv.s']) assert(H.hit(id), 'MORPH: ' + id);
    for (const n of ['REGISTER', 'VELOCITY', 'TIME']) assert(H.texts.some(t => t.s.startsWith(n.slice(0, 5))), 'the axes by name: ' + n);
    assert(H.texts.some(t => t.s === 'MORPH'), 'what drives TIME written beside it');
    C.exec('env.value', { k: 0, where: 'morph', key: 's', value: 45 }); assert.strictEqual(opNow().morph.env.s, 45, 'the morph envelope\'s sustain');
    C.exec('op.morphDepth', { k: 0, value: -60 }); C.exec('op.morphAxis', { k: 0, value: 0 });
    assert.strictEqual(opNow().morph.depth, -60); assert.strictEqual(opNow().morph.axis, 'X');
    V.undo(); assert.strictEqual(opNow().morph.axis, 'Z', 'undo, a step at a time');
    // AUTOMORPH stays: the second mode, its legs kept apart from the envelope
    C.exec('op.morphMode', { k: 0, value: 2 }); assert.strictEqual(opNow().morph.mode, 'AUTO'); assert(opNow().morph.on);
    C.exec('op.morphMode', { k: 0, value: 0 }); assert(!opNow().morph.on, 'OFF');
    H.clickId('op0.face0'); assert.strictEqual(U.tableFace[0], 0, 'back to TONE');
    // LO-RES lists both, one under the other
    C.exec('op.morphMode', { k: 0, value: 1 }); C.exec('view.lores', { on: 1 }); H.frames(2);
    try { U.op = 0; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2); let seen = false; for (let n = 0; n < 60 && !seen; ++n) { seen = H.texts.some(t => /MORPH ENVELOPE/.test(t.s)); if (!seen) { V.lo.scrollBy('lo.op', 10); H.frames(1); } } assert(seen, 'LO-RES: the morph envelope rows, below its own envelope');; }
    finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
    assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
  };
  T['table: the cube turns by dragging, a NEW CUBE has dims, the eight corners are weighed'] = async () => {
    keys(trackOfMode(0)); U.op = 0; const op0 = V.patch().ops[0]; op0.type = 'TABLE'; op0.table = 'SAW'; const opNow = () => V.patch().ops[0]; U.table.set = 0; U.table.view = 2; H.page('table');
    const n = M.song.tables.length; U.table.view = 3; H.page('table'); H.clickId('tb.ncube');
    const cubeSet = M.song.tables[n]; assert(cubeSet && cubeSet.dims.join() === '2,2,2' && cubeSet.frames.length === 8, 'a 2x2x2 cube');
    assert.strictEqual(opNow().table, cubeSet.name, 'the operator plays it'); H.page('table'); assert.strictEqual(U.table.view, 3, 'a NEW CUBE opens on GRID (38)'); U.table.view = 2; H.page('table');
    for (const id of ['tb.pos', 'tb.posY', 'tb.posZ']) assert(!H.hit(id), 'the cube is the point: no bars for X Y Z beside it: ' + id);
    // the four views, each once, under one strip: WANDER once, no view button to turn one into another
    assert(H.hit('tb.k.wire.wire'), 'the cube in WIRE'); for (const v of ['frames', 'slices', 'ribbon']) assert.strictEqual(K.cube.state('tb.k.' + v).view, v, 'and seen as ' + v);
    assert.deepStrictEqual(K.hits.filter(h => /\.wander$/.test(h.id)).map(h => h.id), ['tb.k.wander'], 'WANDER once');
    assert(!K.hits.some(h => /^tb\.k\.\w+\.view$/.test(h.id)), 'no view buttons: each picture is its view');
    // the eight corners weighed: at the middle of a 2x2x2 cube each is an eighth of the sound, its share written in FRAMES
    const oo = opNow(); oo.pos = 64; oo.posY = 64; oo.posZ = 64; oo.morph = { on: 0, from: 0, stages: [], loop: 0 }; H.statusPatch = { cubePos: Array.from({ length: 8 }, () => [[63.5, 63.5, 63.5], null, null, null]) }; H.frames(8);
    const fr = K.hits.filter(h => /^tb\.k\.frames\.c\d+$/.test(h.id));
    assert.strictEqual(fr.length, 8, 'eight corners in FRAMES');
    const box = { x: Math.min(...fr.map(h => h.x)), y: Math.min(...fr.map(h => h.y)), x1: Math.max(...fr.map(h => h.x + h.w)), y1: Math.max(...fr.map(h => h.y + h.h)) };
    const ws = H.texts.filter(t => /^\d+%$/.test(t.s) && t.x >= box.x && t.x <= box.x1 && t.y >= box.y && t.y <= box.y1);
    assert(ws.length === 8 && ws.every(t => t.s === '12%' || t.s === '13%'), 'eight weights at the centre, an eighth each: ' + ws.map(t => t.s));
    // and off the middle, the near corner takes most: at X 127 Y 0 Z 0 one corner alone, the whole sound
    H.statusPatch = { cubePos: Array.from({ length: 8 }, () => [[127, 0, 0], null, null, null]) }; H.frames(12);
    const one = H.texts.filter(t => /^\d+%$/.test(t.s) && t.x >= box.x && t.x <= box.x1 && t.y >= box.y && t.y <= box.y1).map(t => t.s);
    assert.deepStrictEqual(one, ['100%'], 'on a corner, that corner alone: ' + one);
    // what is read at the point is the engine's: the strip's readout follows it
    const wr = H.hit('tb.k.wire.wire'), said = () => (H.texts.find(t => t.y < wr.y && t.y > wr.y - 18 && t.x >= wr.x - 2 && t.x < wr.x + 60 && /\d+ .*\d+ .*\d+/.test(t.s)) || {}).s;
    const p1 = said(); H.statusPatch = { cubePos: Array.from({ length: 8 }, () => [[20, 90, 40], null, null, null]) }; H.frames(12); const p2 = said();
    assert(p1 && p2 && p1 !== p2 && / 20 .* 90 .* 40$/.test(p2), 'the live point read: ' + p1 + ' then ' + p2); H.statusPatch = null; H.frames(1);
    // WIRE turns by a drag of its empty space; a double-click squares it on
    const wv = () => Object.assign({ yaw: -0.6, pitch: 0.42 }, U.cubeView['tb.k.wire'] || {}), r0 = wv(), c = H.hit('tb.k.wire.wire');
    H.drag(c.x + 8, c.y + 8, c.x + 88, c.y + 38);
    assert(wv().yaw !== r0.yaw && wv().pitch !== r0.pitch, 'it turned: ' + JSON.stringify(wv()));
    H.dbl(c.x + 8, c.y + 8); assert(Math.abs(wv().yaw - -0.6) < 1e-9 && Math.abs(wv().pitch - 0.42) < 1e-9, 'and square on again: ' + JSON.stringify(wv()));
    // the cube edits the automorph's legs (no PATH chosen); a click in the X-Y slice is a leg to a point, Z where the operator is
    C.exec('table.aim'); C.exec('morph.aimPoint', { x: 10, y: 10, z: opNow().posZ | 0 }); C.exec('table.aim'); H.frames(1); const xy = H.hit('tb.k.slices.xy'); assert(xy && xy.cursor === 'cross', 'the automorph edited, the slice adds a place');
    const legs0 = opNow().morph.stages.length; H.click(xy.x + xy.w * 0.3, xy.y + xy.h * 0.4); const st = opNow().morph.stages[opNow().morph.stages.length - 1];
    assert.strictEqual(opNow().morph.stages.length, legs0 + 1, 'a leg'); assert(st && st.x != null && st.to == null && st.z === opNow().posZ && st.x > 0 && st.x < 127 && st.y > 0 && st.y < 127, 'to a point in the cube: ' + JSON.stringify(st));
    const k = opNow().morph.stages.length - 1; H.frames(1); assert(!H.hit('tb.sp' + k + 'y'), 'no numbers beside the cube: the path is its places');
    C.exec('morph.point', { k, axis: 1, value: 100 }); assert.strictEqual(opNow().morph.stages[k].y, 100); V.undo(); assert.strictEqual(opNow().morph.stages[k].y, st.y);
    // the automorph is a path like any other: KEEP on the strip puts it in the song's PATHS, the operator walking it, one undo step
    assert(H.texts.some(t => t.s === 'AUTOMORPH'), 'the strip names the path edited'); const lib0 = (M.song.paths || []).length, h0 = window.S88Doc.history.length;
    H.clickId('tb.k.keep'); H.frames(1); assert.strictEqual((M.song.paths || []).length, lib0 + 1, 'kept in the library'); assert(!opNow().morph.on && opNow().drive > 0, 'the automorph off, the operator walks the path');
    assert.strictEqual(window.S88Doc.history.length, h0 + 1, 'one undo step'); assert(H.hit('tb.paths.p' + lib0), 'in PATHS beside the cube'); V.undo(); assert(opNow().morph.on, 'undo: the automorph again');
    V.undo(); V.undo(); assert(!M.song.tables[n] || M.song.tables.length <= n + 1, 'the cube is an undo step'); V.redo(); V.redo();
  };
  T['COMPOSE: NEW SONG from a genre at the seed plays from the top and stays; ANOTHER the next seed; UNDO; OPEN IN ARRANGE'] = async () => {
    H.page('band'); assert(K.hits.some(h => /^bd\.list\.\d/.test(h.id)), 'the list');
    assert(!K.hits.some(h => /^bd\.(lanes|th\d|jadd|jgo|mlj|tl\d)/.test(h.id)), 'no drum lanes, no themes, no journey');
    H.clickId('bd.dice'); assert(U.band.genre, 'a genre');
    V.setSong(require('fs').readFileSync(require('path').join(__dirname, '../../ui/songs/river.json'), 'utf8')); V.resetHistory(); const river = json(), sounds = M.song.tracks.map(t => JSON.stringify([t.patterns.map(p => p.notes), t.mode === 3 ? t.kit : t.patch]));
    C.exec('band.pick', { name: 'DUB' }); U.band.seed = 7; H.calls.length = 0;
    H.page('band'); H.clickId('bd.new'); assert(!K.dialog, 'no question: it makes it'); await H.tick(8); H.frames(1);
    assert(M.song.band && M.song.band.genre === 'DUB' && M.song.band.seed === 7, 'made: ' + JSON.stringify(M.song.band && [M.song.band.genre, M.song.band.seed]));
    assert(H.calls.some(c => c[0] === 'smartMix' && c[1] && c[1].song), 'it ends with SMART MIX on the song made');
    const play = H.calls.findIndex(c => c[0] === 'play'), loc = H.calls.findIndex(c => c[0] === 'locate'), sent = H.calls.findIndex(c => c[0] === 'setSong' && c[1] !== '(dropped)' && JSON.parse(c[1]).band && JSON.parse(c[1]).band.seed === 7);
    assert(play >= 0 && V.chart().state === 'PLAYING', 'it plays');
    assert(loc >= 0 && loc < play && H.calls[loc][1] && H.calls[loc][1].bar === 0, 'from the top');
    assert(sent >= 0 && sent < play, 'the engine has the song before it plays');
    assert.strictEqual(U.page, 'band', 'COMPOSE stays (to audition seeds)'); assert(/^New DUB song, seed 7/.test(U.band.said), U.band.said);
    H.frames(1); assert(H.texts.some(t => /^New DUB song, seed 7/.test(t.s)), 'the line says what was made');
    assert(!M.song.tracks.some(t => sounds.includes(JSON.stringify([t.patterns.map(p => p.notes), t.mode === 3 ? t.kit : t.patch]))), 'nothing of RIVER is left'); assert(M.song.tracks.length <= 8, 'the band, not RIVER\'s eleven');
    const seven = json();
    H.clickId('bd.another'); await H.tick(8); H.frames(1);
    assert.strictEqual(U.band.seed, 8, 'ANOTHER: the next seed'); assert(M.song.band.seed === 8 && json() !== seven, 'its song');
    assert(V.chart().state === 'PLAYING', 'playing still');
    assert(!H.hit('bd.undo'), 'no UNDO of its own on the page (the chrome has the machine\'s); band.undo stays a command');
    C.exec('band.undo'); H.frames(1); assert.strictEqual(json(), seven, 'UNDO: seed 7\'s song back');
    C.exec('band.undo'); H.frames(1); assert.strictEqual(json(), river, 'UNDO again: RIVER back exactly');
    assert(!C.when('band.undo', {}), 'nothing more to undo here');
    H.clickId('bd.arrange'); assert.strictEqual(U.page, 'arrange', 'OPEN IN ARRANGE'); C.exec('transport.stop');
  };
  T['COMPOSE: queued seeds keep their own numbers and compare corresponding bars'] = async () => {
    H.page('band'); C.exec('band.pick', { name: 'HOUSE' });
    U.band.seed = 7;
    await C.exec('band.newSong', { genre: 'HOUSE' });
    const a = C.exec('band.another'), b = C.exec('band.another');
    await Promise.all([a, b]); H.frames(1);
    assert.strictEqual(M.song.band.seed, 9);
    assert.match(U.band.said, /Seed 9 vs 8 .*bars changed.*lead shape/);
    C.exec('band.undo'); assert.strictEqual(M.song.band.seed, 8); assert.strictEqual(U.band.seed, 8);
    C.exec('band.undo'); assert.strictEqual(M.song.band.seed, 7); assert.strictEqual(U.band.seed, 7);
    C.exec('band.undo'); C.exec('transport.stop');
  };
  T['COMPOSE: compare the printed hands and change the grand hammer wash'] = async () => {
    H.page('band'); C.exec('band.pick', { name: 'CHARACTER' }); H.frames(2);
    H.clickId('bd.reference0'); H.frames(2); assert.strictEqual(U.band.genre, 'WILD RIDER');
    H.clickId('bd.hand1'); await H.tick(8); H.frames(1);
    assert.strictEqual(M.song.band.study.staff, 1, U.band.said);
    assert(!M.song.tracks[0].patterns[0].notes.some(n => n.s === 0));
    H.clickId('bd.hand0'); await H.tick(8); H.frames(1);
    assert.strictEqual(M.song.band.study.staff, 0);
    assert(M.song.tracks[0].patterns[0].notes.some(n => n.s === 0));
    H.page('sound'); H.frames(2); assert(H.hit('v.hammerNoise'));
    C.exec('patch.value', { key: 'hammerNoise', value: 19 }); H.frames(1);
    assert.strictEqual(M.song.tracks[0].patch.hammerNoise, 19);
    V.undo(); C.exec('transport.stop'); H.page('band'); C.exec('band.undo'); C.exec('band.undo');
  };
  T['COMPOSE: repertoire searches, loads and repeats the same editable score'] = async () => {
    H.page('band'); C.exec('band.search', { value: 'tchaikovsky' }); U.band.seed = 1; H.frames(2);
    assert.strictEqual(U.band.genre, 'MAZURKA');
    assert(H.hit('bd.new') && !H.hit('bd.mem0') && !H.hit('bd.mix'));
    assert(!C.when('band.mixIn', { genre: 'MAZURKA' }));
    H.clickId('bd.new'); await H.tick(8); H.frames(1);
    assert.strictEqual(M.song.band?.study?.title, 'Mazurka in D minor', U.band.said);
    assert.strictEqual(M.song.tracks.length, 1);
    assert.strictEqual(M.song.tracks[0].patch.board, 32);
    assert.strictEqual(M.song.tracks[0].patch.sympathy, 38);
    assert.deepStrictEqual(M.song.sections.map(s => s.bars), [6, 6, 9, 9, 9]);
    const first = json();
    await C.exec('band.another'); assert.strictEqual(M.song.band.seed, 2);
    C.exec('band.undo'); assert.strictEqual(json(), first);
    C.exec('band.undo'); C.exec('transport.stop'); C.exec('band.search', { value: '' });
  };
  T['COMPOSE: Waltz dice score can keep either part, switch back to the band and undo'] = async () => {
    H.page('band'); C.exec('band.search', { value: 'mozart' }); U.band.seed = 7; H.frames(2);
    assert.strictEqual(U.band.genre, 'WALTZ');
    assert(H.hit('bd.diceGame')); H.clickId('bd.diceGame'); H.frames(2);
    assert(!H.hit('bd.mem0') && H.hit('bd.keep0'));
    assert(!C.when('band.hold', { part: 0 }));
    H.clickId('bd.new'); await H.tick(8); H.frames(1);
    assert(M.song.band?.score, U.band.said);
    assert.deepStrictEqual(M.song.band.score.seeds, [7, 7]);
    assert.deepStrictEqual(M.song.tracks.map(t => t.patch.name), ['Layered grand, sampled', 'Layered grand, sampled']);
    assert.deepStrictEqual(M.song.sections.map(s => s.bars), [3, 3, 3]);
    const first = json();
    H.clickId('bd.keep0'); H.frames(1); await C.exec('band.another');
    assert.deepStrictEqual(M.song.band.score.seeds, [7, 8]);
    H.frames(1); H.clickId('bd.keep1'); H.frames(1); await C.exec('band.another');
    assert.deepStrictEqual(M.song.band.score.seeds, [9, 8]);
    C.exec('band.undo'); assert.deepStrictEqual(U.band.hold, { part: 0, seed: 7 });
    C.exec('band.undo'); assert.strictEqual(json(), first);
    C.exec('band.dice'); H.frames(1); assert(H.hit('bd.mem0')); assert(!U.band.hold);
    C.exec('band.undo'); C.exec('transport.stop'); C.exec('band.search', { value: '' });
  };
  T['COMPOSE: MIX IN while playing swaps at the next bar (replaceSong, no stop), stays, stacks a step each; UNDO the same way; stopped, it plays'] = async () => {
    V.setSong(require('fs').readFileSync(require('path').join(__dirname, '../../ui/songs/river.json'), 'utf8')); V.resetHistory(); const river = json();
    H.page('band'); C.exec('band.pick', { name: 'DUB' }); H.frames(1); H.clickId('bd.amt1'); assert.strictEqual(U.band.amount, 50);
    C.exec('transport.play'); await H.tick(2); H.frames(1); H.calls.length = 0;
    H.clickId('bd.mix'); await H.until(() => window.S88Doc.history.length === 1); await H.tick(4); H.frames(1);
    assert(!H.calls.some(c => c[0] === 'stop'), 'it does not stop'); assert(V.chart().state === 'PLAYING', 'playing');
    const rs = H.calls.filter(c => c[0] === 'replaceSong'); assert(rs.length && !H.calls.some(c => c[0] === 'setSong'), 'the engine gets it as replaceSong (at the next bar): ' + H.calls.map(c => c[0]).join(','));
    assert.strictEqual(JSON.parse(rs[rs.length - 1][1]).band.moreLike.to, 'DUB', 'the song moved toward DUB');
    assert.strictEqual(U.page, 'band', 'COMPOSE stays'); assert(/^Pushed 50% toward DUB: /.test(U.band.said) && !/[{[]/.test(U.band.said), U.band.said);
    const one = json();
    H.clickId('bd.amt3'); H.clickId('bd.mix'); await H.until(() => window.S88Doc.history.length === 2); await H.tick(4); H.frames(1);
    assert.deepStrictEqual(window.S88Doc.history.map(h => h.label), ['MIX IN DUB 50%', 'MIX IN DUB 100%'], 'they stack, a step each');
    H.calls.length = 0; C.exec('band.undo'); await H.tick(4); H.frames(1);
    assert.strictEqual(json(), one, 'UNDO: the first MIX IN\'s song'); assert(H.calls.some(c => c[0] === 'replaceSong') && !H.calls.some(c => c[0] === 'stop' || c[0] === 'setSong'), 'UNDO swaps at the bar too: ' + H.calls.map(c => c[0]).join(','));
    V.undo(); await H.tick(4); assert.strictEqual(json(), river, 'and RIVER');
    C.exec('transport.stop'); await H.tick(2); H.calls.length = 0;
    H.clickId('bd.mix'); await H.until(() => window.S88Doc.history.length === 1); await H.tick(4);
    assert(H.calls.some(c => c[0] === 'play') && V.chart().state === 'PLAYING', 'stopped: MIX IN plays it'); C.exec('transport.stop'); V.undo();
  };
  T['the start-up logotype colour-cycles: the 88 and the badge step through the track colours'] = () => {
    const BS = window.S88BootScreen, seen = new Set();
    for (let t = 0; t < 8 * 110; t += 110) seen.add(BS.cyclePhase(t));
    assert.strictEqual(seen.size, 8, 'eight phases in a cycle');
  };
  T['COMPOSE: the search shows only the genres that match (name, place, family or mode), and says when none does'] = () => {
    H.page('band'); U.band.sort = 'NAME'; C.exec('band.search', { value: '' }); H.frames(1);
    const all = K.hits.filter(h => /^bd\.list\.\d+$/.test(h.id)).length;
    C.exec('band.search', { value: 'dub' }); H.frames(1);
    const shown = V.band.shownOf(V.band.genres());
    for (const [value, genre] of [['concert grand', 'PIANO SONATA'], ['hijaz', 'TAQSIM'], ['carnatic', 'VARNAM'], ['harmonic min', 'TANGO'], ['string quartet', 'STRING QT'], ['7/8', 'BULGARIAN'], ['drone', 'KHYAL'], ['meantone', 'PAVANE']]) {
      C.exec('band.search', { value });
      assert(V.band.shownOf(V.band.genres()).some(r => r.name === genre), value + ' finds ' + genre);
    }
    C.exec('band.search', { value: 'dub' });
    assert(shown.length > 0 && shown.length < V.band.genres().length, 'some genres, not all: ' + shown.length);
    assert(shown.every(g => [g.name, g.place, g.family, g.mode].some(v => v != null && String(v).toUpperCase().includes('DUB'))), 'each has DUB in it');
    assert(H.texts.some(x => new RegExp('^' + shown.length + ' OF ').test(x.s)), 'the count says N OF M');
    const rows = K.hits.filter(h => /^bd\.list\.\d+$/.test(h.id)).length;
    assert(rows <= shown.length && rows < all, 'the list holds only them: ' + rows + ' of ' + all + ' rows');
    C.exec('band.search', { value: 'zzqx' }); H.frames(1);
    assert(H.texts.some(x => /NO GENRE HAS "ZZQX"/.test(x.s)), 'none: it says so');
    C.exec('band.search', { value: '' }); H.frames(1);
  };
  T['COMPOSE: a double-click on a genre makes its song, goes to ARRANGE and plays from the top: one undo step'] = async () => {
    V.setSong(require('fs').readFileSync(require('path').join(__dirname, '../../ui/songs/river.json'), 'utf8')); V.resetHistory(); const river = json();
    H.page('band'); C.exec('band.search', { value: 'TECHNO' }); H.frames(2); U.band.seed = 3; H.calls.length = 0;
    const row = K.hits.find(h => /^bd\.list\.\d+$/.test(h.id) && /^TECHNO[,:]/.test(typeof h.tip === 'function' ? h.tip() : h.tip || '')); assert(row, 'the TECHNO row');
    H.dbl(...H.center(row)); await H.tick(8); H.frames(1);
    assert.strictEqual(M.song.band.genre, 'TECHNO'); assert.strictEqual(U.page, 'arrange', 'ARRANGE');
    assert(V.chart().state === 'PLAYING' && H.calls.some(c => c[0] === 'locate' && c[1] && c[1].bar === 0), 'playing from the top');
    assert.strictEqual(window.S88Doc.history.length, 1, 'one step'); V.undo(); assert.strictEqual(json(), river, 'one undo brings RIVER back'); C.exec('transport.stop');
  };
  T['pages without the track list: MIX, CHORDS and COMPOSE run full width; the strips are the tracks; ARRANGE\'s rows fill its height at 1, 4 and 8 tracks'] = async () => {
    const before = json(), lintNow = () => [...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have);
    for (const pg of ['mix', 'chords', 'band', 'arrange']) { K.lint.clear(); H.page(pg); assert(!K.hits.some(h => /^trk\.\d+$/.test(h.id)), pg + ': no track list'); assert.deepStrictEqual(V.pageRect().x, 6, pg + ': the full width'); assert.deepStrictEqual(lintNow(), [], pg + ': the lints'); }
    for (const pg of ['notes', 'sound']) { H.page(pg); assert(K.hits.some(h => /^trk\.\d+$/.test(h.id)), pg + ': the track list stays'); }
    U.mix.scroll = 0; U.mix.pads = {}; // (the strips from the first: an earlier test may have scrolled them or opened a kit's pads)
    H.page('mix'); const s0 = H.hit('mx.sel0'), s1 = H.hit('mx.sel1'); assert(s1.x - s0.x >= 72, 'a strip an eighth of the width the master strip leaves: ' + (s1.x - s0.x)); assert(H.hit('mx.mhead').x > H.hit('mx.sel7').x, 'the master at the right end of the strips');
    H.clickId('mx.sel1'); assert.strictEqual(U.track, 1, 'a strip\'s name selects its track'); for (const id of ['mx.m1', 'mx.s1']) assert(H.hit(id), id);
    const r = V.pageRect(), foot = r.y + r.h;
    for (const n of [8, 4, 1]) {
      while (M.song.tracks.length > n) V.removeTrack(M.song.tracks.length - 1);
      while (M.song.tracks.length < n) V.addTrack({ name: 'T' + M.song.tracks.length, mode: 0 });
      for (const view of [0, 1]) {
        U.arrange.view = view; V.go('arrange'); K.lint.clear(); H.frames(2); assert.deepStrictEqual(lintNow(), [], n + ' tracks, view ' + view + ': the lints');
        const rows = K.hits.filter(h => (view ? /^pf\.tn\d+$/ : /^song\.trk\d+$/).test(h.id)), last = rows[rows.length - 1], hh = rows.map(h => h.h);
        assert.strictEqual(rows.length, n, n + ' rows');
        const bar = view && H.hit('pf.sb.lt') ? K.SB() + 2 : 0; // (PERFORM's ALL: its scroll bar under the rows)
        const guide = !view && H.texts.some(x => /\d+ SECTIONS?   \d+ BARS?|plays in section|This track rests/.test(x.s)) ? 42 : 0; // (ARRANGE's strip under the rows: the song's length, the pattern in focus)
        const map = view ? K.hits.filter(h => /^pf\.map\./.test(h.id)).map(h => h.y) : [], end = map.length ? Math.min(...map) - 8 : foot; // (PERFORM: the scenes' map, a cube, under the rows; its caption over it)
        if (Math.max(...hh) + 1 < 96) assert(end - (last.y + last.h) <= 6 + (map.length ? 0 : bar + guide), n + ' tracks, view ' + view + ': no gap under the rows (' + (end - last.y - last.h) + ')');
        assert(Math.max(...hh) <= 96, 'a row at most 96: ' + hh); if (n === 8) assert(Math.min(...hh) > (map.length ? 32 : 40), 'eight rows taller than the 40 they were (with the map under them, 32): ' + hh); assert(Math.max(...hh) - Math.min(...hh) <= 1, 'the rows alike: ' + hh);
      }
    }
    U.arrange.view = 0; V.setSong(before); V.resetHistory();
  };
  T['band: after a BUILD the CHORDS library leads with the genre\'s sequences (its changes, its style\'s idioms) in the song\'s key and scale; the header shows the scale'] = async () => {
    const seed0 = U.band.seed; U.band.seed = 3; U.band.themes = null; const before = json();
    for (const [genre, scale, want] of [['BLUES', 'BLUES', 'TWELVE'], ['METAL', 'PHRYGIAN', 'i bVI bVII'], ['FLAMENCO', 'PHRYGIAN', 'ANDALUSIAN'], ['JAZZ', 'MAJOR', 'II-V-I'], ['GAMELAN', 'PELOG', 'DRONE']]) {
      await V.bandBuild(genre); H.frames(1);
      assert.strictEqual(M.song.band.genre, genre); assert.strictEqual(M.song.scale, scale, genre + ': the scale');
      assert(H.texts.some(t => t.s === scale), genre + ': the header shows ' + scale);
      H.page('chords'); H.frames(1);
      const lib = V.chordLib(M.song), gen = lib.findIndex(x => x.head === 'GENERAL');
      assert.strictEqual(lib[0].head, genre, genre + ': the library leads with it: ' + JSON.stringify(lib[0]));
      assert(gen > 1 && lib.slice(gen + 1).length === window.S88Chords.LIBRARY.length, genre + ': then GENERAL, then the general library');
      assert(lib.slice(1, gen).some(x => x.name.startsWith(want) || x.name === want), genre + ': ' + want + ' among ' + lib.slice(1, gen).map(x => x.name).join(', '));
      H.clickId('ch.sets'); assert(K.menu.opts.findIndex(o => o.sep && o.label === genre) === 1, genre + ': SETS leads with it, after KEEP'); K.menu = null;
      const n = M.song.progs.length, i = lib.findIndex(x => x.name === lib[1].name);
      C.exec('prog.library', { lib: i }); assert.strictEqual(M.song.progs.length, n + 1, genre + ': a sequence from it');
      assert.deepStrictEqual(M.song.progs[n].chords.map(c => c.deg + c.q), lib[i].chords.map(c => c.deg + c.q)); V.undo();
      C.exec('prog.library', { lib: 0 }); assert.strictEqual(M.song.progs.length, n, 'a caption is not a sequence');
    }
    while (window.S88Doc.canUndo() && json() !== before) V.undo(); U.band.seed = seed0;
  };
  T['band: MORE LIKE again and again keeps the song within the 64 scenes it holds, every section with its scene'] = async () => {
    const B = M.band; let song = JSON.parse(JSON.stringify(M.song));
    assert(song.sections.length >= 2, 'a song of sections');
    for (let i = 0; i < 12; ++i) {
      song = B.moreLike(song, { genre: ['DUB', 'HOUSE', 'TECHNO'][i % 3], amount: 60, seed: i + 1 });
      assert(song.scenes.length <= 64, 'run ' + i + ': ' + song.scenes.length + ' scenes');
      assert(song.sections.every(x => song.scenes.some(sc => sc.id === x.scene)), 'run ' + i + ': every section has its scene');
      assert(song.curScene == null || (song.curScene >= 0 && song.curScene < song.scenes.length), 'curScene in range');
      assert.deepStrictEqual(window.S88Schema.validate(song), [], 'valid');
    }
  };
  T['band: a chant\'s long lyric builds (ORGANUM, seed 8735: 429 characters; the schema took 400 and BUILD did nothing)'] = async () => {
    const seed0 = U.band.seed; U.band.seed = 8735; U.band.themes = null; const before = json();
    await V.bandBuild('ORGANUM'); H.frames(1);
    assert(M.song.band && M.song.band.genre === 'ORGANUM', 'built: ' + JSON.stringify(M.song.band) + ' ' + K.toast.text);
    // (the lyric is put onto the notes, a word an onset: spec 21.x)
    const wordsOn = t => t.patterns.reduce((a, q) => a + q.notes.filter(n => n.w).length, 0);
    assert(M.song.tracks.some(t => wordsOn(t) > 60), 'the long lyric is on the notes: ' + M.song.tracks.map(wordsOn));
    // and every page that shows the words shows them within its box, the singer's track selected (SOUND's VOICE card, expanded)
    const sung = M.song.tracks.findIndex(t => wordsOn(t) > 60); keys(sung);
    const vk = (V.patch().ops || []).findIndex(o => o && o.type === 'VOICE'); U.voiceWide = vk; U.voiceWideT = U.track; // (the singer's VOICE operator, expanded in SOUND)
    for (const pg of ['sound', 'notes', 'arrange', 'mix']) { K.lint.clear(); H.page(pg); H.frames(2); assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '"'), [], pg + ': nothing overflows'); }
    { const c = C.ctx(); C.exec('words.set', { idxs: c.pat.notes.map((_, i) => i), syl: ['supercalifragilisticexpi', 'x'.repeat(24), 'supercalifragilisticexpi'].map(w => ({ w })) }); } H.page('sound'); K.lint.clear(); H.frames(2);
    assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '"'), [], 'SOUND, the VOICE operator expanded: long words fit too'); U.voiceWide = -1;
    V.undo(); V.undo(); assert.strictEqual(json(), before); U.band.seed = seed0;
  };

  // ------------------------------------------------------------------ the lint: no text overflows, every control has a tooltip
  T['layout lint: no text overflows anywhere, every control has a tooltip'] = async () => {
    K.lint.clear(); K.tipless.clear();
    for (const st of STATES) for (const p of VIEWS()) {
      st(); H.page(p.key);
      if (p.key === 'files') for (let t = 0; t < 4; ++t) { U.files.tab = t; H.frames(1); }
      if (p.key === 'band') { U.band.said = 'Pushed 100% toward DRUM+BASS: tempo 104 to 174, into MINOR, a new drums part, bass, keys and lead sounds, the echo and reverb.'; H.frames(1); U.band.said = ''; }
    }
    // the pop-overs and the backs of the cards too
    keys(trackOfMode(0)); H.page('sound'); for (const pop of ['kind0', 'kind1']) { V.pop = pop; H.frames(1); } V.pop = null;
    for (const ty of D.OPTYPES) { V.patch().ops[2].type = ty; H.frames(1); }
    { // section 31: an OSC on every wave (FIXED and not), an FM operator FIXED; MOD with a DRAWN, a GLIDE S&H and routes in their units
      const s31 = json(), o2 = V.patch().ops[2]; o2.type = 'OSC';
      for (const w of D.WAVE_VALS) for (const fx of [0, 1]) { o2.wave = w; o2.fixed = fx; H.frames(1); }
      o2.type = 'FM'; o2.fixed = 1; H.frames(1); o2.fixed = 0; H.frames(1);
      const p = V.patch(); p.lfo[0].shape = 11; p.lfo[0].steps = Array(32).fill(50); p.lfo[1].shape = 12; p.lfo[1].glide = 40; p.lfo[2].shape = 7; p.lfo[3].div = 20;
      p.mod[0] = M.route({ src: 2, dst: 'PITCH', amt: 50 }); p.mod[1] = M.route({ src: 3, dst: 'CUTOFF', amt: -100, via: 7 }); p.mod[2] = M.route({ src: 5, dst: 'OP A LEVEL', amt: 100 }); p.mod[3] = M.route({ src: 5, dst: 'OP B LEVEL', amt: -45 });
      H.page('mod'); H.frames(1);
      V.setSong(s31); H.page('sound'); H.frames(1);
    }
    const saved = json(), op0 = V.patch().ops[0]; U.op = 0; op0.type = 'TABLE'; op0.table = D.tableSets(M.song)[0].name; U.table.set = 0;
    op0.morph = { on: 1, from: 0, stages: [{ to: 2, time: 400, sync: 0 }, { to: 5, time: 800, sync: 5 }], loop: 2 };
    for (const v of [0, 1, 2]) { U.table.view = v; H.page('table'); U.table.aim = true; H.frames(1); U.table.aim = false; }
    V.setSong(saved); H.frames(1);
    // menus too
    H.page('sound'); H.clickId('snd.preset'); H.frames(1); closeAll();
    H.page('notes'); window.S88State.U.more['notes.tools'] = 1; H.frames(1); H.clickId('pat.groove'); H.frames(1); closeAll(); delete window.S88State.U.more['notes.tools']; // (GROOVES is under MORE)
    const over = [...K.lint.values()].slice(0, 80).map(l => `${l.id} "${l.text}" needs ${l.need} has ${l.have}`);
    assert.strictEqual(K.lint.size, 0, 'text overflows:\n' + over.join('\n'));
    assert.strictEqual(K.tipless.size, 0, 'controls without a tooltip: ' + [...K.tipless].slice(0, 12).join(', '));
  };
  // ------------------------------------------------------------------ the pixel rule: everything is drawn in logical pixels, through gfx
  T['pixel lint: no raw canvas strokes outside gfx.js, nothing thinner than a logical pixel'] = async () => {
    const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../../ui/os');
    const files = H.osFiles().filter(f => !f.endsWith('gfx.js'));
    const RAW = /(?<!\.\.)\.(stroke|strokeRect|strokeText|lineTo|moveTo|arc|arcTo|ellipse|bezierCurveTo|quadraticCurveTo|fillRect|drawImage|getContext|createPattern)\(|lineWidth\s*=/;
    const bad = [];
    for (const f of files) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (RAW.test(l)) bad.push(path.basename(f) + ':' + (i + 1) + ' ' + l.trim().slice(0, 90)); });
    assert.deepStrictEqual(bad, [], 'raw canvas drawing outside gfx.js:\n' + bad.join('\n'));
    // and at run time: every page, every state, the context touched only by gfx; every line at least a logical pixel
    const G = H.G, real = G.g, used = [];
    G.g = new Proxy(real, { get(t, k) { if (typeof k === 'string' && /^(stroke|lineTo|moveTo|arc|fillRect|drawImage|fill|rect|beginPath)$/.test(k)) used.push(k); return t[k]; } });
    const thin = []; const line0 = G.line, poly0 = G.poly, ring0 = G.ring;
    G.line = (a, b, c2, d2, col, wd = 1) => { if (wd < 1) thin.push('line ' + wd); return line0(a, b, c2, d2, col, wd); };
    G.poly = (pts, col, wd = 1, ...r) => { if (col && wd < 1) thin.push('poly ' + wd); return poly0(pts, col, wd, ...r); };
    G.ring = (a, b, r2, col, wd = 1, ...r) => { if (wd < 1) thin.push('ring ' + wd); return ring0(a, b, r2, col, wd, ...r); };
    try { for (const st of STATES) for (const p of VIEWS()) { st(); H.page(p.key); } U.table.view = 2; H.page('table'); U.table.view = 1; H.page('table'); }
    finally { G.g = real; G.line = line0; G.poly = poly0; G.ring = ring0; }
    assert.deepStrictEqual(used.filter(k => k !== 'restore'), [], 'drawing on the context from outside gfx: ' + used.slice(0, 10));
    assert.deepStrictEqual(thin, [], 'lines thinner than a logical pixel: ' + thin.slice(0, 10));
  };
  // ------------------------------------------------------------------ no panel covers another's controls
  T['layout lint: no panel is drawn over a control'] = async () => {
    const panel0 = K.panel, panels = [];
    K.panel = (x, y, w, h, title, o) => { panels.push({ x, y, w, h, title, at: K.hits.length, page: U.page }); return panel0(x, y, w, h, title, o); };
    const over = [];
    const check = () => { for (const p of panels) for (let i = 0; i < p.at; ++i) { const c = K.hits[i]; if (!c || c.layer || /^(pop\.|menu\.|page\.|trk\.|t\.|tr\.|k\d|kb\.)/.test(c.id) || (!c.click && !c.down)) continue; const ix = Math.min(c.x + c.w, p.x + p.w) - Math.max(c.x, p.x), iy = Math.min(c.y + c.h, p.y + p.h) - Math.max(c.y, p.y); if (ix > 1 && iy > 1) over.push(p.page + ': ' + c.id + ' under the panel ' + p.title); } panels.length = 0; };
    try { for (const st of STATES) for (const p of VIEWS()) { st(); for (const v of p.key === 'table' ? [0, 1, 2] : [0]) { U.table.view = v; panels.length = 0; H.page(p.key); H.frames(1); check(); } } }
    finally { K.panel = panel0; }
    assert.deepStrictEqual([...new Set(over)], [], 'controls covered by a panel:\n' + [...new Set(over)].slice(0, 20).join('\n'));
  };
  // ------------------------------------------------------------------ the integration: names, the library, the tables, the lanes
  T['samples are named: SOUND, SAMPLE and assigning use the instrument name'] = async () => {
    const t = trackOfMode(3); keys(t); U.pad = 0; H.page('sound');
    const op = V.patch().ops.find(o => o.type === 'SAMPLE'), k = V.patch().ops.indexOf(op);
    assert(op, 'a sample operator on pad 1');
    const label = D.sampleLabel(op); assert(label && label !== 'NONE', 'resolves: ' + JSON.stringify(op.sample));
    assert(H.texts.some(x => x.s === label), 'SOUND shows ' + label);
    H.page('sample');
    assert(!H.texts.some(x => / · \?$/.test(x.s)), 'ON THIS TRACK names every sample');
    const g = D.sampleGroups().find(x => x.cat === 'PIANO') || D.sampleGroups()[0];
    V.useSample(g); assert.strictEqual(V.patch().ops[0].sample, g.group, 'assigning writes the name');
    assert.strictEqual(typeof V.patch().ops[0].sample, 'string');
    void k;
  };
  T['the library: categories from the data, one row an instrument, search'] = async () => {
    H.page('sample');
    const cats = D.sampleCats(), groups = D.sampleGroups();
    for (const c of ['DRUM', 'PIANO', 'GUITAR', 'BASS', 'STRINGS', 'BRASS', 'WIND', 'VOX', 'SYNTH']) assert(cats.includes(c), 'category ' + c + ' in ' + cats);
    assert(groups.length > 100 && groups.length < M.samples.length, groups.length + ' instruments of ' + M.samples.length + ' zones');
    U.sample.cat = 'PIANO'; U.sample.q = ''; H.frames(2);
    const rows = K.hits.filter(h => /^sm\.list\.\d+$/.test(h.id)).length;
    assert.strictEqual(rows, Math.min(groups.filter(g => g.cat === 'PIANO').length, rows), 'a row an instrument');
    assert(H.texts.some(t => /ZONE/.test(t.s)), 'rows show zones');
    H.clickId('sm.q'); H.type('flute'); H.key('Enter'); H.frames(1);
    const hits = K.hits.filter(h => /^sm\.list\.\d+$/.test(h.id));
    assert(hits.length >= 1 && hits.every(h => /FLUTE/.test(h.tip)), 'search finds flutes: ' + hits.map(h => h.tip.split(':')[0]));
    U.sample.q = '';
  };
  T['no pop-up shows [object Object]: inserts, effects, every table from model.js'] = async () => {
    keys(0); if (!V.inserts(V.tr()).length) C.exec('insert.add', { t: 0, type: 'FILTER' }); U.mix.slot = 0; H.page('mix');
    H.clickId('mx.itype'); H.frames(1);
    assert(K.menu.opts.every(o => typeof (o.label || o) === 'string' && !/\[object/.test(o.label || o)), 'insert types: ' + K.menu.opts.map(o => o.label));
    assert(K.menu.opts.some(o => o.label === 'TRANCE GATE'));
    H.click(...H.center(K.hits.find(h => h.menuItem === K.menu.opts.findIndex(o => o.label === 'TRANCE GATE')))); H.frames(1);
    assert.strictEqual(V.inserts(V.tr())[0].type, 'TRANCE GATE');
    assert(!H.texts.some(x => /\[object/.test(x.s)), 'nothing on screen says [object');
    for (const p of VIEWS()) { H.page(p.key); assert(!H.texts.some(x => /\[object/.test(x.s)), p.key + ' says [object'); }
  };
  // SMART MIX (the engine's smartMix, src/stellate88/SmartMix.h): its ops are applied as one step, and one undo takes them off
  T['SMART MIX: its ops are one undo step'] = async () => {
    const Doc = window.S88Doc, before = JSON.stringify(M.song);
    const r = await M.smartMix({});
    assert(r && Array.isArray(r.ops) && r.ops.length === 3, 'smartMix answers ops');
    Doc.dispatch(r.ops, { label: 'SMART MIX' });
    assert.strictEqual(M.song.tracks[0].level, 42);
    assert.strictEqual(M.song.tracks[1].level, 57);
    assert.strictEqual(M.song.mix.gain, 3.5);
    V.undo();
    assert.strictEqual(JSON.stringify(M.song), before, 'one undo restores the song');
  };

  // the DSP-88's chain (docs/STELLATE88.md 3.1): A B C, the reverb in C; the order only by hand; the feeds, the revision, WIDTH
  T['MIX: the effects chain: A B C with the reverb in C, a type kept in place, a drag reorders (one undo), FEED, REV D, WIDTH'] = async () => {
    const saved = json(), set = (fx, o) => { V.setSong(Object.assign(JSON.parse(saved), { fx, fxOrder: o.order, fxPin: o.pin || 0 })); H.frames(1); };
    const slot = (type, feed) => ({ type, p: [50, 50, 50, 50], ret: 60, sync: 0, div: 0, feed: feed || 0 });
    // a new song (both of them): the echo in A, the hall in C, the chain A B C
    for (const s of [window.S88App.INIT.song(), M.initSong()]) {
      assert.deepStrictEqual(M.fxOrderOf(s), [0, 1, 2], 'a new song plays A B C'); assert(!s.fxPin, 'nothing set by hand');
      assert(/ECHO|PING-PONG/.test(s.fx[0].type) && s.fx[2].type === 'HALL', 'the echo in A, the hall in C: ' + s.fx.map(f => f.type).join(' '));
    }
    // a type set: the slot alone, the order as it was
    set([slot('OFF'), slot('ECHO'), slot('OFF')], { order: [0, 1, 2] });
    C.exec('fx.type', { k: 0, value: D.FX_TYPES.indexOf('HALL') });
    assert.strictEqual(M.song.fx[0].type, 'HALL'); assert.deepStrictEqual(M.fxOrderOf(M.song), [0, 1, 2], 'a reverb in A stays first: nothing re-orders the chain');
    V.undo(); assert.strictEqual(M.song.fx[0].type, 'OFF', 'one undo');
    C.exec('fx.type', { k: 2, value: D.FX_TYPES.indexOf('PLATE') }); C.exec('fx.type', { k: 1, value: D.FX_TYPES.indexOf('FLANGER') });
    assert.deepStrictEqual(M.fxOrderOf(M.song), [0, 1, 2], 'types changed: still A B C');
    // REVERB LAST, by hand: sorts them, lit after
    C.exec('fx.type', { k: 0, value: D.FX_TYPES.indexOf('HALL') });
    assert(!C.get('fx.reverbLast').on(C.ctx()), 'a reverb in A, others after it: not lit');
    C.exec('fx.reverbLast'); assert.deepStrictEqual(M.song.fxOrder, [1, 0, 2], 'the reverbs last'); assert.strictEqual(M.song.fxPin, 1, 'set by hand'); assert(C.get('fx.reverbLast').on(C.ctx()), 'lit');
    // Reverb Last respects the order we chose within each family.
    set([slot('HALL'),slot('ECHO',40),slot('ENSEMBLE',25)],{order:[2,0,1]});
    C.exec('fx.reverbLast'); assert.deepStrictEqual(M.song.fxOrder,[2,1,0]);
    assert(C.buttonOpts('fx.reverbLast',{}).on);
    assert.strictEqual(M.fxNext(M.song,2),1);
    C.exec('fx.reverbLast'); V.undo(); assert.deepStrictEqual(M.song.fxOrder,[2,0,1]);
    set([slot('HALL'),slot('ECHO'),slot('PLATE')],{order:[2,0,1]});
    C.exec('fx.reverbLast'); assert.deepStrictEqual(M.song.fxOrder,[1,2,0]);
    set([slot('DRIVE'),slot('ECHO'),slot('OFF')],{order:[2,1,0]});
    C.exec('fx.reverbLast'); assert.deepStrictEqual(M.song.fxOrder,[2,1,0]);
    // reorder by dragging a panel's title (and by its arrows): pinned, one undo
    set([slot('HALL'), slot('ECHO', 40), slot('SHIMMER')], { order: [1, 0, 2] });
    H.page('mix');
    assert(H.hit('fx.drag1') && H.hit('fx.drag0'), 'the panels have handles');
    const a = H.center(H.hit('fx.drag1')), b = H.center(H.hit('fx.drag2'));
    const prior=V.clone(M.song), history=window.S88Doc.history.length;
    H.down(...a); H.move(b[0],b[1]+4); H.frames(2);
    assert.deepStrictEqual(M.song,prior);
    assert.strictEqual(window.S88Doc.history.length,history);
    assert(H.hit('fx.drag1').y>H.hit('fx.drag2').y);
    assert(H.texts.some(t=>t.s.includes('FEED C INTO B ECHO')));
    assert(H.texts.some(t=>t.s==='FEED 40% IDLE'));
    H.up(b[0],b[1]+4); H.frames(1);
    assert.strictEqual(window.S88Doc.history.length,history+1);
    assert.deepStrictEqual(M.song.fxOrder, [0, 2, 1], 'ECHO dragged to the end'); assert.strictEqual(M.song.fxPin, 1, 'pinned');
    V.undo(); assert.deepStrictEqual(M.song.fxOrder, [1, 0, 2], 'one undo'); assert(!M.song.fxPin, 'unpinned again'); H.frames(1);
    H.clickId('fx.dn0'); assert.deepStrictEqual(M.song.fxOrder, [1, 2, 0], 'down a place'); V.undo(); H.frames(1);
    // the panels in the chain's order, top to bottom
    assert(H.hit('fx.drag1').y < H.hit('fx.drag0').y && H.hit('fx.drag0').y < H.hit('fx.drag2').y, 'drawn in the chain\'s order');
    // FEED: into the next on; none for the last
    assert(H.hit('fx.feed1') && H.hit('fx.feed0'), 'a feed on the first two'); assert(!H.hit('fx.feed2'), 'none on the last');
    assert.strictEqual(C.exec('fx.feed', { k: 2, value: 50 }), false, 'the last feeds nothing: refused');
    C.exec('fx.feed', { k: 0, value: 30 }); assert.strictEqual(M.song.fx[0].feed, 30);
    M.song.fx[2].type = 'OFF'; assert.strictEqual(M.fxNext(M.song, 0), -1, 'the next on: none when it is OFF'); V.undo();
    // the DSP-88's revision and the strip's width
    const rev = (M.song.machine || {}).dsp || 'B'; C.exec('machine.dsp'); assert.strictEqual(M.song.machine.dsp, rev === 'D' ? 'B' : 'D'); V.undo(); assert.strictEqual((M.song.machine || {}).dsp || 'B', rev, 'one undo');
    H.frames(1); assert(H.hit('mx.w0'), 'a WIDTH bar on the strip');
    C.exec('track.width', { t: 0, value: 160 }); assert.strictEqual(M.song.tracks[0].width, 160); C.exec('track.width', { t: 0, value: 400 }); assert.strictEqual(M.song.tracks[0].width, 200, 'kept in range');
    assert(V.destFor('fx.feed', { k: 1 }).id === 'FEED B' && V.destFor('track.width', { t: 0 }).id === 'TRACK WIDTH', 'both modulatable');
    V.setSong(saved); H.frames(1);
  };

  T['no window.prompt, alert or confirm anywhere'] = async () => {
    const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../../ui/os');
    const files = H.osFiles();
    for (const f of files) { const s = fs.readFileSync(f, 'utf8'); assert(!/window\.(prompt|alert|confirm)\(|[^.\w]prompt\(|[^.\w]alert\(|[^.\w]confirm\(/.test(s), 'blocking dialog in ' + f); }
  };
  // the music driver (spec 24): the tracker table editor, edited by clicks and drags, every edit one undo step; the row
  // playing lit from the engine's status; LO-RES one table at a time
  // ------------------------------------------------------------------ section 31
  T['section 31: FIXED and RATIO both ways; the waves by family; ADDITIVE drawn; a route in cents; DRAWN drawn; old syncs read as divisions'] = async () => {
    const O = window.S88Ops, saved = json();
    try {
      closeAll(); const t = trackOfMode(0); keys(t); H.page('sound'); U.op = 0;
      const P = ['tracks', t, 'patch'], op = () => O.get(M.song, P.concat('ops', 0));
      // FM: RATIO, then FIXED (HZ shows, RATIO goes), then back
      C.exec('op.kind', { k: 0, type: 'FM' }); H.frames(1);
      assert(H.hit('op0.ratio') && !H.hit('op0.hz'), 'an FM operator shows its RATIO');
      H.clickId('op0.fixed'); H.frames(1); assert.strictEqual(op().fixed, 1, 'FIXED');
      assert(H.hit('op0.hz') && !H.hit('op0.ratio'), 'FIXED: HZ, and no RATIO on top');
      H.clickId('op0.fixed'); H.frames(1); assert.strictEqual(op().fixed, 0, 'and back to a ratio');
      assert(H.hit('op0.ratio') && !H.hit('op0.hz'), 'RATIO again');
      // OSC: the waves, by family, from the menu; ADDITIVE's partials drawn
      // (a wave of the library: the four plain ones are the cube's, docs/CUBE.md, and have no menu of waves)
      Object.assign(op(), { type: 'OSC', wave: M.W.LIB0 }); H.frames(1);
      H.clickId('op0.wave'); H.frames(1); assert(K.menu, 'the wave menu opens');
      const items = K.menu.opts.filter(it => it.cmd === 'op.value'); assert.strictEqual(items.length, D.WAVE_VALS.length, 'every wave in the menu');
      assert(K.menu.opts.some(it => it.sep && it.label === 'NOISE'), 'grouped by family');
      closeAll(); C.exec('op.value', { k: 0, key: 'wave', value: M.W.ADDITIVE }); H.frames(1); assert.strictEqual(op().wave, 28, 'ADDITIVE');
      const pb = H.hit('op0.parts'); assert(pb, 'its partials to draw');
      H.drag(pb.x + 3, pb.y + pb.h - 3, pb.x + pb.w * 0.4, pb.y + 2, 6); H.frames(1);
      assert(op().partials.slice(1, 6).some(v => v > 50), 'a drag draws the partials: ' + op().partials);
      // a pitch route in cents
      M.song.tracks[t].patch.mod[0] = M.route({ src: 2, dst: 'PITCH', amt: 1 }); H.page('mod'); H.frames(1);
      assert.strictEqual(V.routeAmountText(V.patch().mod[0]), '+24ct', "the blues' 1% reads 24 cents");
      assert(Math.abs(M.routeUnit('PITCH').unshow(10) - 10 / 24) < 1e-12, '10 cents is an amount of 10/24');
      assert.strictEqual(M.routeUnit('CUTOFF').unit, 'st'); assert.strictEqual(M.routeUnit('OP A LEVEL').unit, 'dB'); assert.strictEqual(M.routeUnit('PAN').unit, '%');
      // DRAWN: draw on its picture
      C.exec('lfo.shape', { k: 0, value: 11 }); H.frames(1);
      const db = H.hit('md.lfo0.draw'); assert(db, 'DRAWN shows its steps to draw');
      H.drag(db.x + 3, db.y + 2, db.x + db.w - 3, db.y + db.h - 3, 8); H.frames(1);
      const st = V.patch().lfo[0].steps; assert.strictEqual(st.length, 16, 'sixteen steps'); assert(st[0] > 50 && st[15] < -50, 'drawn from high to low: ' + st);
      C.exec('lfo.steps', { k: 0, n: 32 }); assert.strictEqual(V.patch().lfo[0].steps.length, 32, 'thirty-two');
      // an older song: its LFO sync is the same division
      const L = M.lfo({ shape: 1, sync: 3 }); assert.strictEqual(L.div, 14, '1 BAR'); assert(!('sync' in L), 'sync dropped');
      assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => M._internal.LFO_DIV_BEATS[M.lfoDivOfSync(i)]), M._internal.SYNC_BEATS.slice(1), 'every old sync the same length');
    } finally { closeAll(); V.setSong(saved); H.page('notes'); H.frames(1); }
  };
  T['DRIVER: the table editor adds rows, loops and ends, drags values, toggles flags; undo; the playing row; LO-RES'] = async () => {
   try { await (async () => {
    closeAll(); const Doc = window.S88Doc, O = window.S88Ops;
    const t = trackOfMode(1); keys(t); const path = ['tracks', t, 'patch', 'drv'];
    if (O.get(M.song, path)) C.exec('drv.remove');
    H.page('sound'); H.clickId('snd.driver'); assert.strictEqual(U.page, 'driver', 'SOUND opens the DRIVER page');
    assert(H.hit('drv.add'), 'no driver yet: ADD A DRIVER'); H.clickId('drv.add'); H.frames(1);
    assert(O.get(M.song, path), 'the patch has a driver');
    // ARP: three rows and a LOOP, by the toolbar
    for (let i = 0; i < 3; ++i) H.clickId('drv.t0.add');
    H.clickId('drv.t0.loop');
    let rows = O.get(M.song, path.concat('arp', 'rows'));
    assert.deepStrictEqual(rows.map(r => r.c), [0, 0, 0, 1], 'three rows then a LOOP');
    // drag the second row's value up: semitones over the note
    H.clickId('drv.t0.r1.pick'); H.frames(1);
    const f = H.hit('drv.t0.r1.v'); const [x, y] = H.center(f); H.drag(x, y, x, y - 40, 8);
    rows = O.get(M.song, path.concat('arp', 'rows')); assert(rows[1].v > 0, 'dragged up: ' + rows[1].v);
    const v1 = rows[1].v; V.undo(); assert.strictEqual(O.get(M.song, path.concat('arp', 'rows'))[1].v, 0, 'one undo takes the drag back'); V.redo(); assert.strictEqual(O.get(M.song, path.concat('arp', 'rows'))[1].v, v1);
    // the mode: a note of its own (the value moves to a note near the middle)
    H.frames(1); C.exec('drv.row.value', { tab: 0, i: 1, key: 'm', value: 1 }); rows = O.get(M.song, path.concat('arp', 'rows'));
    assert.strictEqual(rows[1].m, 1); assert.strictEqual(rows[1].v, 60 + v1, 'relative to a note');
    // WAVE: a row and its SYNC flag; the picker writes the wave's number (PULSE&TRI is 11)
    H.clickId('drv.t1.add'); H.clickId('drv.t1.r0.f1');
    assert.strictEqual(O.get(M.song, path.concat('wave', 'rows', 0, 'f')), 1, 'SYNC on');
    C.exec('drv.row.value', { tab: 1, i: 0, key: 'v', value: 11 }); H.frames(1);
    assert.strictEqual(H.hit('drv.t1.r0.w').get(), 1 + D.WAVE_VALS.indexOf(11), 'PULSE&TRI where the picker has it (after KEEP; the waves by family, section 31)');
    // the chip tricks and the settings are values with ranges
    C.exec('op.trick', { k: 1, key: 'sync', value: 1 }); assert.strictEqual(M.song.tracks[t].patch.ops[1].sync, 1);
    C.exec('drv.value', { key: 'vib.delay', value: 999 }); assert.strictEqual(O.get(M.song, path.concat('vib', 'delay')), 999, 'the song keeps its own range');
    // the row playing: lit from the engine (status drvRow)
    M.drvRow[t] = [2, 0, -1, -1, -1]; H.frames(1); assert(H.hit('drv.t0.r2.pick'), 'row 2 drawn'); M.drvRow[t] = null;
    // undo all the way back: no driver
    while (O.get(M.song, path)) V.undo();
    assert(!O.get(M.song, path), 'undo removes the driver again');
    V.redo(); H.frames(1);
    // LO-RES: DRIVER is a card of MORE; one table at a time, its rows a tap each, the row picked edited below
    U.lo.on = 1; H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'driver' }); H.frames(2);
    assert.strictEqual(U.lo.card, 'driver', 'LO-RES shows the driver');
    const hitBy = (cmd, f) => K.hits.find(h => h.cmd === cmd && (!f || f(h)));
    assert(hitBy('lo.drv.tab'), 'the tables as tabs'); C.exec('lo.drv.tab', { tab: 0 }); H.frames(1);
    V.lo.scrollBy('lo.drv.t', 40); H.frames(1);
    const n0 = O.get(M.song, path.concat('arp', 'rows')).length, add = K.hits.find(h => h.cmd === 'drv.row.add' && h.w > 0 && !h.small);
    H.click(...H.center(add)); H.frames(1); assert.strictEqual(O.get(M.song, path.concat('arp', 'rows')).length, n0 + 1, 'ROW adds a row by a tap');
    C.exec('lo.drv.tab', { tab: 3 }); H.frames(1); assert.strictEqual(U.drv.lo, 3, 'FILTER');
    C.exec('lo.view', { page: 'driver', v: 'setup' }); H.frames(2); assert(hitBy('drv.value'), 'SETUP: the settings');
    assert(!K.lint.size, 'LO-RES lints: ' + [...K.lint.values()].map(l => l.id + ' ' + l.text).slice(0, 3).join(', '));
    C.exec('lo.view', { page: 'driver', v: 'tables' });
    U.lo.on = 0; while (O.get(M.song, path)) V.undo(); H.page('notes'); H.frames(1);
   })(); } finally { U.lo.on = 0; K.menu = null; U.lo.sheet = null; H.page('notes'); H.frames(1); }
  };
  // (the walk: nine ARP rows made the picture's stretches too short for their numbers, "00" past its stretch)
  T['DRIVER: the ARP picture numbers a row only where the number fits, at any number of rows'] = async () => {
    const O = window.S88Ops, t = trackOfMode(1); keys(t); const path = ['tracks', t, 'patch', 'drv'], saved = JSON.stringify(M.song);
    try {
      if (O.get(M.song, path)) C.exec('drv.remove');
      H.page('sound'); H.clickId('snd.driver'); H.clickId('drv.add');
      for (let n = 1; n <= 16; ++n) { C.exec('drv.row.add', { tab: 0, c: 0 }); K.lint.clear(); H.page('driver'); H.frames(1);
        assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '"'), [], n + ' rows: nothing overflows'); }
    } finally { while (JSON.stringify(M.song) !== saved && window.S88Doc.canUndo()) V.undo(); H.page('notes'); H.frames(1); }
  };
  // the effects pack (spec 37): the new inserts and sends listed, the VOCODER's KEY, a list setting picked, a send's program
  // as an insert, a send slot's parameter as a destination
  T['MIX: the effects pack (37): inserts and sends listed, VOCODER KEY, ROTARY SPEED, HALL as an insert, FX B P3'] = async () => {
    const saved = json();
    try {
      closeAll(); keys(0); H.page('mix');
      const PACK = ['HARMONIZER', 'VOCODER', 'SPRING', 'ROTARY', 'WAH', 'TREMOLO', 'EXCITER', 'FORMANT', 'DE-ESSER', 'RING MOD', 'SPACE', 'TAPE', 'RESONATOR', 'LO-FI'];
      const SENDS = ['HALL', 'PLATE', 'ROOM', 'GATED', 'SHIMMER', 'REVERSE', 'ECHO', 'PING-PONG', 'TAPE ECHO', 'ENSEMBLE', 'FLANGER', 'PHASER'];
      // the lists: the insert picker has the pack and the sends' programs, the send slot's the pack's five
      while (V.inserts(V.tr()).length) C.exec('insert.remove', { t: 0, slot: 0 });
      C.exec('insert.add', { t: 0, type: 'FILTER' }); U.mix.slot = 0; H.frames(1);
      H.clickId('mx.itype'); H.frames(1);
      const labels = K.menu.opts.map(o => o.label || o);
      for (const n of PACK.concat(SENDS)) assert(labels.includes(n), 'the insert list has ' + n);
      closeAll();
      for (const n of ['SPRING', 'HARMONIZER', 'ROTARY', 'SPACE', 'RESONATOR']) assert(D.FX_TYPES.includes(n), 'the send list has ' + n);
      // VOCODER: a KEY pick (the desk's, section 35); another track is its key, its own track and the pads not offered, NONE
      // clears it, no KEY HP (the engine high-passes only a COMPRESSOR's or NOISE GATE's key)
      C.exec('insert.type', { t: 0, slot: 0, value: D.INSERTS.indexOf('VOCODER') }); H.frames(1);
      assert.strictEqual(V.inserts(V.tr())[0].type, 'VOCODER');
      const kp = H.hit('mx.ikey'); assert(kp && kp.kind === 'pick', 'a KEY pick'); assert(!H.hit('mx.ikhp'), 'no KEY HP');
      assert.strictEqual(kp.get(), 0, 'NONE at first');
      const ch = V.keyChoices(M.song, { t: 0, slot: 0 });
      assert.strictEqual(ch[0].label, 'NONE'); assert(!ch.some(q => q.key === 0), 'its own track not offered'); assert(!ch.some(q => q.keyPad >= 0), 'no pads');
      C.exec('insert.key', { t: 0, slot: 0, value: ch.findIndex(q => q.key === 1) }); assert.strictEqual(V.inserts(V.tr())[0].key, 1, 'track 2 is the key');
      C.exec('insert.key', { t: 0, slot: 0, value: 0 }); assert(!(V.inserts(V.tr())[0].key >= 0), 'NONE: no key');
      V.undo(); assert.strictEqual(V.inserts(V.tr())[0].key, 1, 'one undo');
      // HALL as an insert: the send's settings, a MIX of 30
      C.exec('insert.add', { t: 0, type: 'HALL' }); H.frames(1);
      const hall = V.inserts(V.tr())[1];
      assert.strictEqual(hall.type, 'HALL'); assert.strictEqual(hall.mix, 30, 'HALL starts at MIX 30');
      assert.deepStrictEqual(D.insertDef('HALL').params.map(q => q.label), ['SIZE', 'PRE-DELAY', 'DAMPING', 'WIDTH'], 'the send\'s settings');
      U.mix.slot = 1; H.frames(1); assert(H.hit('mx.fx.xy') && H.hit('mx.ip3') && H.hit('mx.imix'), 'its settings drawn: SIZE, PRE-DELAY and DAMPING its cube, WIDTH and MIX beside it');
      // ROTARY on send B: SPEED is a pick (BRAKE, SLOW, FAST); picking FAST by its menu
      C.exec('fx.type', { k: 1, value: D.FX_TYPES.indexOf('ROTARY') }); H.frames(1);
      assert.deepStrictEqual(M.song.fx[1].p, [1, 20, 60, 50], 'ROTARY\'s settings start at its own');
      const sp = H.hit('fx.p1.0'); assert(sp && sp.kind === 'pick', 'SPEED is a pick');
      H.click(...H.center(sp)); H.frames(1);
      assert(K.menu && K.menu.id === 'fx.p1.0', 'the menu opens');
      assert.deepStrictEqual(K.menu.opts.map(o => o.label || o), ['BRAKE', 'SLOW', 'FAST']);
      H.click(...H.center(K.hits.find(h => h.menuItem === 2))); H.frames(1);
      assert.strictEqual(M.song.fx[1].p[0], 2, 'FAST');
      // FX B P3: a destination, named by the effect in the slot
      const d = V.destFor('fx.param', { k: 1, j: 2 });
      assert(d && d.id === 'FX B P3', 'FX B P3 is modulatable');
      assert.strictEqual(M.destOf('FX B P3').group, 'EFFECTS');
      assert.strictEqual(V.destLabel('FX B P3'), 'EFFECT B · ROTARY · SPREAD');
      assert.strictEqual(V.destLabel('FX B P3', null, true), 'FX B · ROTARY · SPREAD');
      assert(!H.texts.some(x => /\[object/.test(x.s)), 'nothing says [object');
      assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
    } finally { closeAll(); V.setSong(saved); H.page('notes'); H.frames(1); }
  };
  // DRIVER tied to the operators (spec 38): each table says what it drives (WAVE and PULSE a set of operators, ghosted
  // where they cannot drive one, ALL); each is drawn as what it does, with the row playing and the tick on both; STARTS
  // sets the tables on the operators they can drive; AUDITION holds a note; SOUND marks the operators DRIVEN
  T['DRIVER (38): targets and their ghosts, the pictures, the tick, STARTS, AUDITION, DRIVEN on SOUND; undo'] = async () => {
   try { await (async () => {
    closeAll(); const O = window.S88Ops, t = trackOfMode(1); keys(t); const P = ['tracks', t, 'patch'], path = P.concat('drv'), before = JSON.stringify(M.song.tracks[t].patch);
    // operator A an OSC, B a SAMPLE, C a PD, D off: WAVE drives OSC and PD, PULSE only OSC
    const ops = M.song.tracks[t].patch.ops; ops[0].type = 'OSC'; ops[0].wave = 3; ops[1].type = 'SAMPLE'; ops[2].type = 'PD'; ops[3].type = 'OFF';
    H.page('driver'); if (O.get(M.song, path)) C.exec('drv.remove');
    // STARTS: PWM SWEEP sets the WAVE and PULSE tables, on the operators each can drive
    C.exec('drv.preset', { name: 'PWM SWEEP' }); H.frames(1);
    assert.strictEqual(O.get(M.song, path.concat('pulse', 'ops')), 1, 'PULSE on A alone (the OSC)'); assert.strictEqual(O.get(M.song, path.concat('wave', 'ops')), 5, 'WAVE on A and C (the OSC and the PD)');
    assert(H.hit('drv.presets') && /STARTS/.test(H.texts.map(x => x.s).join(' ')), 'the STARTS menu');
    // the targets: a button an operator, B (a SAMPLE) a ghost with its reason; ALL; ARP and FILTER say what they drive
    const b = H.hit('drv.t1.op1'), a = H.hit('drv.t1.op0'); assert(a && b, 'WAVE\'s operators');
    assert(!C.when('drv.ops', { tab: 1, k: 1 }) && /SAMPLE/.test(C.whyNot('drv.ops', { tab: 1, k: 1 })), 'B, a SAMPLE, cannot be driven: ' + C.whyNot('drv.ops', { tab: 1, k: 1 }));
    assert(!C.when('drv.ops', { tab: 2, k: 2 }), 'PULSE cannot drive the PD'); assert(C.when('drv.ops', { tab: 1, k: 2 }), 'WAVE can drive the PD');
    H.clickId('drv.t1.op2'); assert.strictEqual(O.get(M.song, path.concat('wave', 'ops')), 1, 'C off by a click'); V.undo(); assert.strictEqual(O.get(M.song, path.concat('wave', 'ops')), 5, 'one undo');
    H.clickId('drv.t1.op0'); H.clickId('drv.t1.all'); assert.strictEqual(O.get(M.song, path.concat('wave', 'ops')), 5, 'ALL: every operator it can drive');
    // ARP and FILTER say what they drive, where they have rows; a table with none is its name and one ADD A ROW
    for (const [k, key, re] of [[0, 'arp', /TO THE NOTE/], [3, 'filter', /TO THE FILTER/]]) { const has = ((O.get(M.song, path.concat(key)) || {}).rows || []).length > 0;
      assert.strictEqual(H.texts.some(x => re.test(x.s)), has, key + ': what it drives, when it has rows'); assert(H.hit('drv.t' + k + '.add') && !!H.hit('drv.t' + k + '.del') === has, key + ': ' + (has ? 'its tools' : 'one ADD A ROW')); }
    // the pictures: PULSE over its ticks, a click on a stretch picks its row; WAVE a cell a row
    const pic = H.hit('drv.t2.p.pic'); assert(pic, 'PULSE drawn'); H.click(pic.x + pic.w * 0.2, pic.y + pic.h / 2); assert.strictEqual(U.drv.row[2], 1, 'the way up is row 1'); H.click(pic.x + pic.w * 0.6, pic.y + pic.h / 2); assert.strictEqual(U.drv.row[2], 2, 'the way down row 2');
    assert(H.hit('drv.t1.p.c0') && H.hit('drv.t1.p.c1'), 'WAVE drawn as its rows\' waves');
    // the simulation agrees with the engine's rules: PULSE sets 512, then adds 32 a tick for 48 ticks, loops to row 1
    const S = V.drv.sim(O.get(M.song, path), M.song.tracks[t].patch, 200);
    assert.strictEqual(S.ticks[0].pw, 512); assert.strictEqual(S.ticks[1].pw, 544); assert.strictEqual(S.ticks[48].pw, 512 + 48 * 32);
    assert.deepStrictEqual(S.loops[2][0], { tick: 97, from: 3, to: 1 }, 'the LOOP at tick 97, back to row 1'); assert.strictEqual(S.end[1], 1, 'WAVE ends after its row');
    // the row playing and the tick, from the status: [arp, wave, pulse, filter, pad, ticks, wave, width]
    const live = [-1, -2, 1, -1, 0, 30, 3, 1472]; H.statusPatch = { drvRow: M.song.tracks.map((_, i) => i === t ? live : null) }; H.frames(2);
    const cur = H.hit('drv.t2.p.pic'); assert(cur, 'still drawn');
    // SOUND: A and C are DRIVEN (A by WAVE and PULSE), B is not; a click opens DRIVER
    H.page('sound'); H.frames(1); assert(H.hit('op.drv0') && H.hit('op.drv2') && !H.hit('op.drv1'), 'DRIVEN on A and C, not on B');
    assert(/WAVE and PULSE/.test(H.hit('op.drv0').tip), 'its tip names the tables: ' + H.hit('op.drv0').tip);
    assert(H.hit('op0.drvwave'), 'A\'s wave as the driver sets it now'); H.statusPatch = null; H.frames(2);
    H.clickId('op.drv0'); assert.strictEqual(U.page, 'driver', 'DRIVEN opens DRIVER');
    // AUDITION: down holds a note, up lets it go
    const n0 = H.calls.length, au = H.hit('drv.hear'); H.down(...H.center(au)); assert(U.drv.held, 'held'); H.up(...H.center(au)); assert(!U.drv.held, 'let go');
    const sent = H.calls.slice(n0).map(c => c[0]); assert(sent.includes('noteOn') && sent.indexOf('noteOff') > sent.indexOf('noteOn'), 'a note on, then off: ' + sent.join(' '));
    assert(!K.lint.size, 'lints: ' + [...K.lint.values()].map(l => l.id + ' ' + l.text).slice(0, 3).join(', '));
   })(); } finally { H.statusPatch = null; closeAll(); window.S88Doc.dispatch([window.S88Ops.set(['tracks', trackOfMode(1), 'patch', 'drv'], undefined)], { label: 'BACK' }); H.page('notes'); H.frames(1); }
  };
  // the cube made legible (spec 38): the axes named by what grows along them (by hand, or from the spectra), GRID: the
  // frames flat, a click puts the operator there, aiming adds a point at the layer's Z; the layer; LO-RES's GRID by touch
  T['TABLE (38): axes named, GRID places the operator and aims, a layer at a time; undo; LO-RES GRID'] = async () => {
   try { await (async () => {
    closeAll(); keys(trackOfMode(0)); U.op = 0; const op0 = V.patch().ops[0]; op0.type = 'TABLE'; op0.table = 'SAW'; op0.pos = 0; op0.posY = 0; op0.posZ = 0; op0.morph = D.newMorph(); op0.morph.on = 0;
    const opNow = () => V.patch().ops[0], all = D.tableSets(M.song), at = n => all.findIndex(x => x.name === n);
    assert.deepStrictEqual(V.tableAxes(all[at('VOWEL CUBE')]), ['VOWEL', 'DARKER', 'HEAD VOICE'], 'a factory cube carries its names');
    assert.deepStrictEqual(V.tableAxes(all[at('SAW')]), ['HARMONICS', null, null], 'a row named from its spectra: sine to saw gains harmonics');
    U.table.set = at('DIGITAL CUBE'); U.table.view = 3; H.page('table'); H.clickId('tb.use'); H.frames(1);
    assert.strictEqual(opNow().table, 'DIGITAL CUBE');
    assert(H.texts.some(x => /HARMONICS/.test(x.s)) && H.texts.some(x => /GRIT/.test(x.s)) && H.texts.some(x => /SPREAD/.test(x.s)), 'the axes by name');
    // a click in the grid puts the operator there, one undo step
    const g = H.hit('tb.g.hit'); assert(g, 'the grid'); H.click(g.x + g.w - 4, g.y + 4);
    assert.strictEqual(opNow().pos, 127, 'X: the far column'); assert.strictEqual(opNow().posY, 127, 'Y: the top row');
    V.undo(); assert.strictEqual(opNow().pos, 0); assert.strictEqual(opNow().posY, 0, 'one undo puts it back');
    // Z: the layer it plays, a bar named by its axis
    assert(H.hit('tb.g.z'), 'Z, a bar'); C.exec('op.value', { k: 0, key: 'posZ', value: 127 }); H.frames(1);
    // AIM: clicks add points at the layer's Z
    C.exec('table.aim'); H.frames(1); assert.strictEqual(H.hit('tb.g.hit').cursor, 'bullseye');
    H.click(g.x + 4, g.y + g.h - 4); H.click(g.x + g.w - 4, g.y + g.h - 4);
    const st = opNow().morph.stages; assert.strictEqual(st.length, 2, 'two points'); assert.deepStrictEqual([st[0].x, st[0].y, st[0].z], [0, 0, 127], 'the near corner, on the top layer'); assert.strictEqual(st[1].x, 127);
    assert(opNow().morph.on, 'the automorph on'); H.key('Escape'); assert(!U.table.aim);
    // not playing the set: GRID shows a layer, picked
    U.table.set = at('VOWEL CUBE'); H.page('table'); H.frames(1); assert(H.hit('tb.g.zs.1'), 'the layers'); H.clickId('tb.g.zs.1'); assert.strictEqual(U.table.layer, 1);
    assert(C.when('table.place', { x: 1, y: 1 }), 'it does not play this set: MOVE THE OPERATOR HERE would make it play it (HIG 11); a click here only picks'); H.clickId('tb.g.hit'); assert(U.table.frame >= 0, 'a click picks a frame');
    // the cube view names its axes too
    U.table.view = 2; H.page('table'); assert(H.texts.some(x => x.s === 'VOWEL') && H.texts.some(x => x.s === 'HEAD VOICE'), 'the cube\'s axes by name');
    assert(!K.lint.size, 'lints: ' + [...K.lint.values()].map(l => l.id + ' ' + l.text).slice(0, 3).join(', '));
    // LO-RES: GRID by touch
    U.table.set = at('DIGITAL CUBE'); U.lo.on = 1; H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'table' }); C.exec('lo.view', { page: 'table', v: 'grid' }); H.frames(2);
    const lg = H.hit('lo.tb.g.hit'); assert(lg, 'LO-RES GRID'); const tch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    H.down(lg.x + lg.w - 3, lg.y + 3, tch); H.up(lg.x + lg.w - 3, lg.y + 3, tch); H.frames(1); assert.strictEqual(opNow().pos, 127, 'a tap moves the operator');
    assert(!K.lint.size, 'LO-RES lints: ' + [...K.lint.values()].map(l => l.id + ' ' + l.text).slice(0, 3).join(', '));
   })(); } finally { U.lo.on = 0; U.table.aim = false; U.table.view = 1; closeAll(); H.page('notes'); H.frames(1); }
  };
  T['a pinch on HI-RES zooms the screen and presses nothing; spread back, it fits again'] = async () => {
    closeAll(); H.page('notes'); H.frames(1);
    const Z = V.zoom, cv = { W: window.S88G.W, H: window.S88G.H }, j0 = json();
    const ev = (n, id, x, y, prim) => H.handlers[n](H.ev(x, y, { pointerType: 'touch', pointerId: id, isPrimary: prim }));
    const cx = cv.W / 2, cy = cv.H / 2;
    ev('pointerdown', 41, cx - 30, cy, true); ev('pointerdown', 42, cx + 30, cy, false);
    for (let k = 1; k <= 8; ++k) { ev('pointermove', 41, cx - 30 - 12 * k, cy, true); ev('pointermove', 42, cx + 30 + 12 * k, cy, false); }
    assert(Z.s > 2.5 && Z.lock, 'zoomed in by the fingers (' + Z.s + ')');
    ev('pointerup', 41, cx - 130, cy, true); ev('pointerup', 42, cx + 130, cy, false); H.frames(1);
    assert(Z.s > 2.5 && !Z.lock && !K.drag, 'it stays zoomed; the fingers let go');
    assert.strictEqual(json(), j0, 'the pinch pressed nothing');
    ev('pointerdown', 43, cx - 150, cy, true); ev('pointerdown', 44, cx + 150, cy, false);
    for (let k = 1; k <= 14; ++k) { ev('pointermove', 43, cx - 150 + 10 * k, cy, true); ev('pointermove', 44, cx + 150 - 10 * k, cy, false); }
    ev('pointerup', 43, cx, cy, true); ev('pointerup', 44, cx, cy, false); H.frames(1);
    assert.strictEqual(Z.s, 1, 'pinched past fitting: it fits, never smaller');
    assert.strictEqual(json(), j0, 'still nothing pressed');
  };
  // speed (Paul: "more and more things slow down playback"): the engine reads a whole song on the audio thread, so a
  // song playing must never be sent again for nothing. Every page, HI-RES, while the song plays on through its
  // patterns (the engine's own cur, copied into the screen's song): nothing goes but what the page asks to see.
  T['playing, every page shown: the song is never sent again, and no values, while nothing was edited'] = async () => {
    closeAll(); H.page('arrange'); if (!V.playing()) { M.play(); await H.tick(2); }
    H.statusCur = M.song.tracks.slice(0, 8).map(t => ((t.patterns || []).length > 1 ? 1 : t.cur));
    H.frames(4); await H.tick(4); H.frames(2); if (M.flush) M.flush(); await H.tick(2);
    const n0 = H.calls.length;
    // (and a commit on each, as a page that keeps a view's state may make: with nothing edited, it sends nothing)
    let k = 0;
    for (const p of V.pages) { // (the song moving on to its next patterns between pages, as it does while it plays)
      ++k; H.statusCur = M.song.tracks.slice(0, 8).map(t => k % Math.max(1, (t.patterns || []).length));
      H.page(p.key); H.frames(3); M.commit(); await H.tick(2); H.frames(1); }
    H.page('arrange'); if (M.flush) M.flush(); await H.tick(3);
    const sent = H.calls.slice(n0).map(c => c[0]).filter(c => c === 'setSong' || c === 'setValues' || c === 'smartMix');
    H.statusCur = null; M.stop(); await H.tick(2);
    assert(!sent.length, 'sent while only looking: ' + sent.join(' '));
  };
  T['THE LIBRARY (50): the factory drum patterns each once, three themes a genre in the song key and scale, loaded into the pattern, on FILES'] = async () => {
    closeAll(); const A = window.S88App, Doc = window.S88Doc, O = window.S88Ops, band = L.band(), saved = json();
    const lints = what => { K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], []], 'the lints hold on ' + what); };
    const lib = A.patternLibrary(), n = band.genres().length, by = k => lib.filter(r => r.cat === k);
    assert(by('DRUMS').length >= 300 && new Set(by('DRUMS').map(r => r.meter + ':' + r.text)).size === by('DRUMS').length, 'each drum pattern once: ' + by('DRUMS').length);
    for (const k of ['BASS', 'KEYS', 'LEAD']) assert.strictEqual(by(k).length, n, 'a ' + k + ' theme a genre');
    assert.strictEqual(new Set(lib.map(r => r.name)).size, lib.length, 'every name its own');
    assert(lib.find(r => r.name === 'HOUSE DRUMS'), 'named by the first genre that plays it');
    const d = trackOfMode(3), m = M.song.tracks.findIndex(t => t.mode !== 3 && t.mode !== 4); assert(d >= 0 && m >= 0, 'a drum track and another');
    Doc.dispatch([O.set(['key'], 0), O.set(['scale'], 'MINOR')]);
    // on the drum track the drum patterns alone; a pattern's lanes on pads 0..7, X an accent
    keys(d); const dp = A.presetPicker({ for: 'library' }); assert(dp.items.length && dp.items.every(i => i.cat === 'DRUMS'), 'drums on a drum track');
    const bpm = M.song.bpm; assert(C.exec('preset.load', { for: 'library', name: 'HOUSE DRUMS' }) !== false, 'loads');
    const hits = V.pattern().notes.filter(x => x.n === 0).map(x => x.s); assert.deepStrictEqual(hits, [0, 4, 8, 12], 'the kick on pad 0 four to the floor');
    assert.strictEqual(M.song.bpm, bpm, 'the tempo left as the song has it');
    // elsewhere the themes alone, in the song's key: HOUSE's bass on C2, then on D2 once the key is D
    keys(m); assert(A.presetPicker({ for: 'library' }).items.every(i => i.cat !== 'DRUMS'), 'no drums off a drum track');
    assert.strictEqual(C.exec('preset.load', { for: 'library', name: 'HOUSE DRUMS' }), false, 'a drum pattern refused off a drum track');
    C.exec('preset.load', { for: 'library', name: 'HOUSE BASS' });
    assert.deepStrictEqual(V.pattern().notes.map(x => [x.s, x.n, x.l]), [[2, 36, 2], [6, 36, 2], [10, 36, 2], [14, 36, 2]], 'held cells lengthen the note');
    Doc.dispatch([O.set(['key'], 2)]); C.exec('preset.load', { for: 'library', name: 'HOUSE BASS' });
    assert(V.pattern().notes.every(x => x.n === 38), 'in the new key');
    // FILES: LIBRARY among the kinds, its categories by kind, a pick's genre and cells shown, the lints holding
    H.page('files'); U.files.tab = 2; const kv = V.files.KINDS.findIndex(k => k[0] === 'library'); assert(kv >= 0, 'a kind of preset');
    C.exec('presets.kind', { v: kv }); C.exec('presets.cat', { cat: 'LEAD' }); C.exec('presets.pick', { i: 0 }); H.frames(2);
    assert(V.files.shownPresets().length === n && H.hit('fl.load'), 'the leads, one picked: ' + V.files.shownPresets().length);
    lints('THE LIBRARY');
    // by feel: swung or in 3 or a tempo, each a part of it; the picked one's feel and its member's colour, trim and tone
    C.exec('presets.cat', { cat: 'ALL' }); const FE = ['ALL'].concat(band.LIB_FEELS);
    for (const f of ['SWUNG', 'IN 3', 'FAST']) { C.exec('presets.feel', { value: FE.indexOf(f) }); const sh = V.files.shownPresets();
      assert(sh.length > 0 && sh.length < lib.length && sh.every(r => r.feel === f || r.tempo === f), f + ': ' + sh.length); }
    C.exec('presets.pick', { i: 0 }); H.frames(2); assert(H.hit('fl.feel') && H.texts.some(x => /FAST · \d+ BPM · COLOUR/.test(x.s)), 'the feel and the look shown');
    lints('THE LIBRARY by feel');
    C.exec('presets.feel', { value: 0 });
    // the search finds a pattern by any genre that plays it; HEAR IT plays it on the track's sound and edits nothing
    C.exec('presets.cat', { cat: 'ALL' }); C.exec('presets.search', { value: 'dub' }); const fs = V.files.shownPresets();
    assert(fs.length && fs.length < lib.length && fs.every(r => /DUB/.test([r.name, r.genre, r.family].concat(r.genres).join(' '))), 'found by genre: ' + fs.length);
    C.exec('presets.pick', { i: 0 }); H.frames(2); assert(H.hit('fl.hear') && H.hit('fl.q'), 'HEAR IT and the search box');
    const on = [], was = M.noteOn, before = json(); M.noteOn = (t, n, v) => on.push([t, n]);
    try { assert(C.exec('preset.hear', { for: 'library', name: 'HOUSE BASS' }) !== false, 'heard'); await H.until(() => on.length >= 4, 15000 / M.song.bpm * 16 + 50); }
    finally { M.noteOn = was; }
    assert.deepStrictEqual(on.map(x => x[1]), [38, 38, 38, 38], 'four notes on the track: ' + json(on)); assert(on.every(x => x[0] === m), 'on its track');
    assert.strictEqual(json(), before, 'the song untouched');
    // yours kept into it: a theme on this track, found among the themes, loaded back; never a factory pattern's name
    H.page('notes'); const mine = V.clone(V.pattern().notes);
    await C.exec('library.keep', { value: 'HOUSE BASS' }, { confirmed: true }); await H.tick(2);
    assert(!(L.user.library || []).some(u => u.name === 'HOUSE BASS'), 'not under a factory name');
    await C.exec('library.keep', { value: 'MY BASS 88' }, { confirmed: true }); await H.tick(2);
    const it = A.presetPicker({ for: 'library' }).items.find(i => i.name === 'MY BASS 88'); assert(it && it.src === 'USER', 'kept, among the themes');
    C.exec('pattern.clear'); assert.strictEqual(V.pattern().notes.length, 0);
    C.exec('preset.load', { for: 'library', name: 'MY BASS 88' }); assert.deepStrictEqual(V.pattern().notes.map(x => [x.s, x.n]), mine.map(x => [x.s, x.n]), 'loaded back');
    keys(d); assert(!A.presetPicker({ for: 'library' }).items.some(i => i.name === 'MY BASS 88'), 'not among the drum patterns');
    C.exec('library.open'); assert(U.page === 'files' && U.files.kind === 'library' && U.files.tab === 2, 'THE LIBRARY opened on FILES');
    await C.exec('preset.delete', { kind: 'library', name: 'MY BASS 88' }, { confirmed: true }); await H.tick(2);
    assert(!(L.user.library || []).length, 'deleted');
    U.files.kind = 'patches'; U.files.cat = 'ALL'; U.files.q = ''; U.files.sel = -1; U.files.tab = 0;
    Doc.load(JSON.parse(saved));
  };
  // the filter library (section 50): the type's pop-up lists the types under their groups' headings; a heading is not a
  // choice; a type chosen is its number; SHAPE named by the type, there only for a type with one
  T['sound: the filter picker, by group: headings, a type chosen by its row, SHAPE named by the type'] = async () => {
    const saved = json(); keys(trackOfMode(0)); H.page('sound'); H.frames(1);
    const D = window.S88D; C.exec('patch.value', { key: 'filter', value: 1 }); H.frames(1);
    assert.strictEqual(D.FILTER_LIB.length, M.FILTERS.length, 'a group, a shape and a tip for every type');
    H.clickId('v.filter'); assert(K.menu && K.menu.id === 'v.filter', 'the types\' menu');
    const heads = K.menu.opts.filter(o => o.sep).map(o => o.label);
    ['CLASSIC', 'LADDERS', 'STATE VAR', 'CHARACTER', 'VOCAL', 'COMB/RESON', 'EXPERIMENTAL'].forEach(g => assert(heads.includes(g), 'a heading ' + g + ' in ' + heads));
    assert.strictEqual(K.menu.opts.length, M.FILTERS.length + heads.length, 'every type once, and its heading');
    const want = M.FILTERS.indexOf('DIODE 24'), at = K.menu.opts.findIndex(o => o.label === 'DIODE 24'); assert(want > 0 && at >= 0, 'DIODE 24 listed');
    H.click(...H.center(K.hits.find(h => h.menuItem === at))); H.frames(1);
    assert.strictEqual(V.patch().filter, want, 'the row\'s type, not the row\'s place'); assert(!K.menu, 'closed after a choice');
    assert(H.hit('v.fshape'), 'SHAPE, for a type with one');
    V.undo(); H.frames(1); assert.strictEqual(V.patch().filter, 1, 'one undo');
    while (window.S88Doc.canUndo() && json() !== saved) V.undo(); assert.strictEqual(json(), saved, 'back to the start');
  };
  // the MULTIMODE insert (section 50): any type of the library on a whole track, its MODE the type, by group
  // PDC (section 69): the engine's latencies, as the status says them (samples), read in ms on the strips and the master
  T['mix: PDC: a late track\'s LATENCY on its strip, the output\'s on the master, the PDC switch'] = async () => {
    try {
      H.page('mix'); window.S88State.U.more['mix.master'] = 1; // (the master's LATENCY is under its fold)
      const mix0 = M.status.mix, n = M.song.tracks.length;
      H.statusPatch = { mix: Object.assign({}, mix0, { latency: 1063, pdc: { on: true, total: 1000, tracks: Array.from({ length: n }, (_, t) => t === 0 ? 1000 : 0), groups: [0, 0], rate: 48000 } }) };
      H.frames(2);
      const lt = H.hit('mx.lat0'); assert(lt && /Latency 21 MS/.test(lt.tip), 'the late strip says its latency: ' + (lt && lt.tip));
      assert(!H.hit('mx.lat1'), 'a strip with none says nothing');
      { K.overlaps.clear(); K.overlapCheck(); const ov = [...K.overlaps]; assert.strictEqual(ov.length, 0, 'nothing overlaps: ' + ov.slice(0, 3).join('; ')); }
      assert(H.texts.some(x => x.s === '21 MS'), 'its 21 MS at the INSERTS rule');
      assert(H.hit('mx.lat') && H.texts.some(x => x.s === '22 MS'), 'the master: the output\'s 1063 samples, 22 MS');
      assert(M.pdc !== false, 'PDC on to begin with'); H.clickId('mx.pdc'); assert.strictEqual(M.pdc, false, 'PDC off'); H.clickId('mx.pdc'); assert.strictEqual(M.pdc, true, 'and on');
      assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
    } finally { delete window.S88State.U.more['mix.master']; H.statusPatch = undefined; M.pdc = true; closeAll(); }
  };
  // section 69: the transport's position and the ARRANGE playhead where the song is heard, the PDC's delay behind
  T['mix: PDC: the position and the playhead as heard'] = async () => {
    try {
      H.page('arrange'); const mix0 = M.status.mix, n = M.song.tracks.length;
      const at = (/** @type {number} */ total) => { H.statusPatch = { transport: { playing: true, posSteps: 36, bar: 2, rec: false, mode: 'SONG', metro: false, bpm: 120 },
        mix: Object.assign({}, mix0, { pdc: { on: true, total, tracks: Array.from({ length: n }, () => 0), groups: [0, 0], rate: 48000 } }) }; H.frames(2); };
      at(0); assert.strictEqual(M.heardSteps(), 36, 'no delay: the transport'); assert(H.texts.some(x => x.s === '  3.2.1'), 'bar 3, beat 2');
      at(20 * M.stepSamples()); assert(Math.abs(M.heardSteps() - 16) < 1e-6, 'the delay: 20 steps behind: ' + M.heardSteps());
      assert(H.texts.some(x => x.s === '  2.1.1'), 'the LCD: bar 2, as heard');
      at(100 * M.stepSamples()); assert.strictEqual(M.heardSteps(), 0, 'not before the start');
      assert.strictEqual(V.errors.length, 0, V.errors.slice(0, 2).join('\n'));
    } finally { H.statusPatch = undefined; closeAll(); }
  };
  T['mix: a MULTIMODE insert\'s MODE: the filter types, by group'] = async () => {
    const saved = json(), t = trackOfMode(0); keys(t); while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
    C.exec('insert.add', { t, type: 'MULTIMODE' }); H.page('mix'); U.mix.slot = 0; H.frames(2);
    const opts = window.S88App.insModes('MULTIMODE'); assert.strictEqual(opts.length, M.FILTERS.length - 1, 'every type but OFF');
    assert(H.hit('mx.imode'), 'its MODE'); H.clickId('mx.imode'); assert(K.menu && K.menu.opts.some(o => o.sep), 'by group');
    const at = K.menu.opts.findIndex(o => o.label === 'COMB +'); H.click(...H.center(K.hits.find(h => h.menuItem === at))); H.frames(1);
    assert.strictEqual(V.inserts(M.song.tracks[t])[0].mode, M.FILTERS.indexOf('COMB +') - 1, 'the type, less OFF');
    assert(M.insertCost(M.song, V.inserts(M.song.tracks[t])[0]) > 0, 'priced by its type');
    while (window.S88Doc.canUndo() && json() !== saved) V.undo(); assert.strictEqual(json(), saved, 'back to the start');
  };
  // the CONVOLVER (49.6): its MODE the factory's impulses, then a sample by name; priced by the impulse's length
  T['mix: a CONVOLVER insert\'s MODE: an impulse, the factory\'s or a sample'] = async () => {
    const saved = json(), t = trackOfMode(0); keys(t); while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
    assert(window.S88D.INSERTS.includes('CONVOLVER'), 'in the insert picker');
    C.exec('insert.add', { t, type: 'CONVOLVER' }); H.page('mix'); U.mix.slot = 0; H.frames(2);
    const x = () => V.inserts(M.song.tracks[t])[0];
    assert.strictEqual(x().mix, 30, 'wet 30'); assert.strictEqual(M.insertCost(M.song, x()), M.convolverCost(0.9), 'HOLLOW ROOM, priced');
    assert(H.hit('mx.imode'), 'its MODE'); H.clickId('mx.imode');
    const at = K.menu.opts.findIndex(o => o.label === 'BOX 1X12'); H.click(...H.center(K.hits.find(h => h.menuItem === at))); H.frames(1);
    assert.strictEqual(x().mode, 3, 'BOX 1X12'); assert.strictEqual(M.insertCost(M.song, x()), 172, 'a short impulse: 172');
    const g = window.S88D.sampleGroups()[0];
    if (g) { C.exec('insert.mode', { t, slot: 0, value: M.CONV_SAMPLE }); assert.strictEqual(x().mode, M.CONV_SAMPLE); assert.strictEqual(x().ir, g.group, 'a sample by name');
      assert.strictEqual(C.get('insert.mode').get(C.ctx(), { t, slot: 0 }), M.CONV_SAMPLE, 'read back'); }
    while (window.S88Doc.canUndo() && json() !== saved) V.undo(); assert.strictEqual(json(), saved, 'back to the start');
  };
  // the vintage sample path (section 62): INTERP, CODEC, XFADE and an ERA on the SAMPLE operator; the loop finder; FIR ECHO
  T['sample: VINTAGE (section 62): ERA, INTERP, CODEC and XFADE on the operator, the loop finder, a FIR ECHO\'s TAPS'] = async () => {
    const saved = json(), t = trackOfMode(0), A = window.S88App; keys(t); U.op = 0;
    C.exec('op.kind', { k: 0, type: 'SAMPLE' }); H.page('sample'); window.S88State.U.more['sample.era'] = 1; H.frames(2); // (the vintage path is under the panel's MORE)
    for (const id of ['sm.era', 'sm.interp', 'sm.codec', 'sm.xfade', 'sm.loopFind', 'sm.loopNext', 'sm.impEra']) assert(H.hit(id), id + ' on the page');
    delete window.S88State.U.more['sample.era'];
    const op = () => M.song.tracks[t].patch.ops[0], pt = () => M.song.tracks[t].patch;
    assert.strictEqual(C.get('sample.interp').get(C.ctx(), {}), 2, 'CUBIC when the song does not say');
    C.exec('sample.era', { value: 2 }); // 16-BIT CONSOLE
    assert.deepStrictEqual([op().interp, op().codec, pt().bits, pt().rate], [3, 1, 16, 1], 'the console: GAUSS, BLOCK 4, 16 bits at 32K');
    assert.strictEqual(C.get('sample.era').get(C.ctx(), {}), 2, 'the picker shows the era the settings match');
    C.exec('sample.interp', { value: 0 }); C.exec('sample.codec', { value: 3 }); C.exec('op.value', { k: 0, key: 'xfade', value: 40 });
    assert.deepStrictEqual([op().interp, op().codec, op().xfade], [0, 3, 40], 'NONE, MU-LAW 8, a 40 ms crossfade');
    assert(/aliasing/.test(C.tipOf('sample.interp', { value: 0 })), 'each choice its tip');
    // the finder: a tone of a 100-frame period, its loop guessed off; the points it finds are upward zero crossings a whole number of periods apart
    const d = new Float32Array(20000); for (let i = 0; i < d.length; ++i) d[i] = Math.sin(2 * Math.PI * (i + 0.3) / 100) * (1 - i / 40000);
    const found = A.loopFind(d, 5030, 15077); assert(found.length > 0, 'loop points found');
    for (const q of found) { assert(d[q.start - 1] < 0 && d[q.start] >= 0 && d[q.end - 1] < 0 && d[q.end] >= 0, 'at upward zero crossings'); }
    assert.strictEqual((found[0].end - found[0].start) % 100, 0, 'the best a whole number of periods');
    assert.strictEqual(A.snapZero(d, 5030), 5000, 'a frame snapped to the nearest upward crossing');
    // FIND LOOP on the waveform's sample: a library one's loop moves for this song (62.5); your own takes the best (sampleZone)
    const si = A.sampleZoneShown(), sm = M.samples[si]; assert(sm && sm.data, 'a sample on the waveform');
    const c0 = H.calls.length; C.exec('sample.loopFind'); H.frames(1);
    assert(U.sample.loops.length > 0 && U.sample.loopsOf === si, 'its points kept for the waveform');
    if (!sm.user) { assert(!H.calls.slice(c0).some(c => c[0] === 'sampleZone'), 'the ROM keeps its own loop');
      assert.deepStrictEqual((M.song.sampleLoops || {})[sm.name], [U.sample.loops[0].start, U.sample.loops[0].end], 'the song moves it');
      assert.strictEqual(A.sampleLoopOf(sm).loop, U.sample.loops[0].start, 'and the waveform shows it moved');
      /** @type {any[] | null} */ let got = null; const z0 = M.sampleZone; M.sampleZone = (i, o) => { got = [i, o]; return Promise.resolve(true); }; // (the machine's own left alone)
      try { sm.user = true; await C.exec('sample.loopFind'); H.frames(1); } finally { sm.user = false; M.sampleZone = z0; }
      assert(got && got[0] === si && Array.isArray(got[1].loop) && got[1].loop[0] === U.sample.loops[0].start, 'your own sample takes the best'); }
    if (U.sample.loops.length > 1) { C.exec('sample.loopNext'); assert.strictEqual(U.sample.loopAt, 1, 'NEXT LOOP: the next points'); }
    // IMPORT ERA (62.5): a user sample put on takes it; a library one does not
    C.exec('sample.importEra', { value: 2 }); assert.strictEqual(M.song.importEra, 2, 'IMPORT ERA 8-BIT COMPUTER');
    assert(/8-BIT/.test(C.tipOf('sample.importEra', { value: 2 })), 'its tip');
    C.exec('sample.era', { value: 0 });
    const ug = window.S88D.sampleGroups().find(x => !x.user && M.samples[x.best]);
    if (ug) { const us = M.samples[ug.best]; U.sample.sel = ug.group; C.exec('sample.use', {}); assert.strictEqual(op().codec | 0, 0, 'a library sample goes on as it is');
      try { us.user = true; C.exec('sample.use', {}); } finally { us.user = false; }
      assert.deepStrictEqual([op().interp, op().codec, pt().bits, pt().rate], [0, 4, 8, 2], 'an imported one as the era'); }
    // FIR ECHO: its modes, its TAPS on the insert editor; a tap moved makes them OWN
    while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
    C.exec('insert.add', { t, type: 'FIR ECHO' }); H.page('mix'); U.mix.slot = 0; H.frames(2);
    assert.deepStrictEqual(A.insModes('FIR ECHO').map(m => m.label), ['CLEAR', 'DARK', 'WARM', 'THIN', 'HOLLOW', 'OWN'], 'presets by sound, then OWN');
    for (let k = 0; k < 8; ++k) assert(H.hit('mx.fir' + k), 'tap ' + (k + 1));
    C.exec('insert.mode', { t, slot: 0, value: 1 }); C.exec('insert.fir', { t, slot: 0, k: 2, value: -40 });
    const x = V.inserts(M.song.tracks[t])[0];
    assert.strictEqual(x.mode, 5, 'OWN'); assert.deepStrictEqual(x.fir, [12, 33, -40, 43, 19, -2, -13, -7], 'DARK\'s taps, one moved');
    assert(M.INS_COST['FIR ECHO'] > 0, 'priced');
    while (window.S88Doc.canUndo() && json() !== saved) V.undo(); assert.strictEqual(json(), saved, 'back to the start');
  };
  return T;
};
