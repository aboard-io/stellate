// The song's pages under HIG rule 13 (cubes and paths): ARRANGE's FORM (the song a path through its scenes, each a
// place read from what it plays), the DJ's BLEND (the mixer as a cube: crossfade, bass and highs from A to B) and
// CHORDS's sequence as a path of the song's PATHS library (WANDER, KEEP, a library path laid on the harmony cube).
// Each cube draws with the lints holding, and its point or path moves in one undo step.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const steps = () => Doc.history.length;

  T['arrange: FORM, the song a path through fixed scenes: it draws, lints clean, says its axes in parts, notes and pitch; a click on a scene adds a section, a place dragged to another scene plays it, along the RIBBON it goes earlier; a double-click takes one out; one undo each'] = async () => {
    const start = V.clone(M.song);
    try {
      U.cubeView = {}; U.cubeSel = {}; C.exec('section.select', { k: 0 }); H.page('arrange'); C.exec('arrange.view', { v: 2 }); H.frames(2);
      assert(H.hit('song.form.wire.wire') && H.hit('song.form.slices.xy') && H.hit('song.form.ribbon.ro0'), 'FORM: the cube, WIRE, SLICES and the RIBBON');
      assert(!H.hit('song.grid') && !H.hit('song.tx'), 'no track grid or transitions lane under FORM');
      lints('ARRANGE, FORM');
      const f = A.formOf(M.song), key = q => q.join();
      assert.strictEqual(f.places.length, M.song.sections.length, 'a place a section');
      assert(f.at.every(q => q.every(v => v >= 0 && v <= 127)), 'every scene a place in the cube');
      assert.strictEqual(new Set(f.at.map(key)).size, f.at.length, 'every scene its own place (scenes that play alike set apart)');
      H.frames(1); assert(H.texts.some(t => /PARTS PLAYING \d+ NOTES A BAR \d+ PITCH ([A-G]|NONE)/.test(t.s)), 'the strip says the axes in the song\'s units: ' + H.texts.filter(t => /PARTS/.test(t.s)).map(t => t.s).join(' | '));
      assert.strictEqual(f.fmt[0](127), String(f.parts), 'PARTS PLAYING in parts: all of them at the top');
      // the places are fixed: a drag on empty space edits nothing
      const pad = H.hit('song.form.slices.xy'); let n = steps(), was = JSON.stringify(M.song.sections);
      H.drag(pad.x + 10, pad.y + pad.h - 10, pad.x + pad.w - 10, pad.y + 10); H.frames(12);
      assert.strictEqual(JSON.stringify(M.song.sections), was, 'a drag on empty space: nothing'); assert.strictEqual(steps(), n, 'no undo step');
      // a section of another scene than the busiest: its place dragged onto that scene's plays it, one undo
      const busy = f.at.reduce((b, q, i) => q[0] + q[1] > f.at[b][0] + f.at[b][1] ? i : b, 0), k = M.song.sections.findIndex(x => x.scene !== M.song.scenes[busy].id);
      assert(k >= 0, 'a section of another scene');
      C.exec('section.select', { k }); H.frames(2);
      const pt = H.hit('song.form.slices.xy.p' + k), mk = H.hit('song.form.slices.xy.k' + busy); assert(pt && mk, 'section ' + (k + 1) + ' a place, the busiest scene a mark, on the X-Y face');
      n = steps(); H.drag(...H.center(pt), ...H.center(mk)); H.frames(12);
      assert.strictEqual(M.song.sections[k].scene, M.song.scenes[busy].id, 'the section plays that scene now');
      assert.strictEqual(steps(), n + 1, 'the drag: one undo step');
      V.undo(); assert.strictEqual(M.song.sections[k].scene, start.sections[k].scene, 'undone');
      // a click on a scene's mark (one not in the song yet: a scene that is has its places over its mark, and a click
      // there adds it again after that place): a section of it after the chosen one, once a double-click's time has passed
      if (!M.song.scenes.some(sc => !M.song.sections.some(x => x.scene === sc.id))) { C.exec('scene.capture'); H.frames(2); }
      const free = M.song.scenes.findIndex(sc => !M.song.sections.some(x => x.scene === sc.id)); assert(free >= 0, 'a scene not in the song');
      H.frames(2); const len = M.song.sections.length; n = steps();
      H.click(...H.center(H.hit('song.form.slices.xy.k' + free))); H.frames(12);
      assert.strictEqual(M.song.sections.length, len + 1, 'a click on a scene: a section more'); assert.strictEqual(M.song.sections[k + 1].scene, M.song.scenes[free].id, 'of that scene, after the chosen');
      assert.strictEqual(steps(), n + 1, 'one undo step');
      // along the RIBBON: the new section dragged to the start plays first
      H.frames(2); const ro = H.hit('song.form.ribbon.ro' + (k + 1)), r0 = H.hit('song.form.ribbon.ro0'); n = steps();
      H.drag(...H.center(ro), r0.x - 2, r0.y + r0.h / 2); H.frames(2);
      assert.strictEqual(M.song.sections[0].scene, M.song.scenes[free].id, 'the RIBBON: dragged to the start, it plays first'); assert.strictEqual(steps(), n + 1, 'one undo step');
      // a double-click on a place: its section out
      H.frames(2); const p0 = H.hit('song.form.slices.xy.p0'); n = steps(); H.dbl(...H.center(p0)); H.frames(12);
      assert.strictEqual(M.song.sections.length, len, 'a double-click: the section out'); assert.strictEqual(steps(), n + 1, 'one undo step');
      // the point walks the form by the song's time: at the second section's start it stands on the second place
      const fr = A.formOf(M.song), at1 = K.cube.songAt('test.form', { places: fr.places, loop: -1, rel: -1 }, { ms: fr.places[1].time });
      assert.deepStrictEqual(at1.map(Math.round), [fr.places[1].x, fr.places[1].y, fr.places[1].z], 'the form walked by the song\'s time');
      lints('ARRANGE, FORM, edited');
      // the strip speaks for the three views; the other views of the page are as they were
      assert(!H.hit('song.form.wire.view') && !H.hit('song.form.slices.view'), 'one strip a page: no strip of the views\' own');
      C.exec('arrange.view', { v: 0 }); H.frames(1); assert(H.hit('song.grid') && !H.hit('song.form.wire.wire'), 'ARRANGE again: the grid');
    } finally { V.setSong(start); U.arrange.view = 0; H.frames(1); }
  };

  T['perform: the map of scenes under the rows: a tap on a scene goes there; TAKE records the scenes gone to and, stopped, they are the song\'s form, one undo step'] = async () => {
    const start = V.clone(M.song), take = A.formTakeNow();
    try {
      U.cubeView = {}; U.cubeSel = {}; C.exec('section.select', { k: 0 }); H.page('perform'); H.frames(2);
      assert(H.hit('pf.map.slices.xy') && H.hit('pf.map.rec'), 'PERFORM: the map (SLICES) and REC on its strip');
      lints('PERFORM, the map');
      const f = A.formOf(M.song), mk = i => H.hit('pf.map.slices.xy.k' + i);
      // a scene not in the song yet (one in it has the song's places over its mark): a tap goes there, after a double-click's wait
      const said = []; const keep = window.S88Host.say; window.S88Host.say = t => said.push(t);
      try {
        // (scenes whose marks a tap finds: on a small map, scenes that play alike crowd and the last drawn is found)
        const pick = M.song.scenes.map((_, i) => i).filter(i => { const h = mk(i); return h && (K.find(...H.center(h)) || {}).id === h.id; }).slice(0, 3);
        assert.strictEqual(pick.length, 3, 'three scenes to tap');
        H.clickId('pf.map.rec'); assert(take.on, 'TAKE: recording'); H.frames(2);
        for (const i of pick) { assert(mk(i), 'scene ' + i + ' a mark on the map'); H.click(...H.center(mk(i))); H.frames(12); }
        assert.deepStrictEqual(take.list.map(q => q.i), pick, 'the take: the scenes gone to, in order');
        assert(pick.every(i => said.includes('Scene ' + M.song.scenes[i].name)), 'each tap went to its scene: ' + said.join(', '));
      } finally { window.S88Host.say = keep; }
      H.frames(2); lints('PERFORM, a take on the map');
      const n = steps(); H.clickId('pf.map.rec'); H.frames(1);
      assert(!take.on, 'STOP: the take ends'); assert.strictEqual(steps(), n + 1, 'one undo step');
      assert.deepStrictEqual(M.song.sections.map(x => x.scene), take.list.map(q => M.song.scenes[q.i].id), 'the song\'s sections are the take');
      V.undo(); assert.deepStrictEqual(M.song.sections.map(x => x.scene), start.sections.map(x => x.scene), 'undone');
      void f;
    } finally { take.on = false; take.list = []; V.setSong(start); U.arrange.view = 0; H.frames(1); }
  };

  T['mix: THE STAGE, every track a point: it draws, lints clean; a drag moves a track\'s pan and level in one undo step, a press chooses another; a track PLACE puts is PLACE\'s point; a gesture is its automation'] = async () => {
    const start = V.clone(M.song), t0 = U.track;
    try {
      U.cubeView = { 'mx.stage': { v: 'slices' } }; U.cubeSel = {}; V.selectTrack(0); H.page('mix'); C.exec('mix.view', { v: 1 }); H.frames(2);
      assert(H.hit('mx.stage.xy') && H.hit('mx.slev0') && H.hit('mx.span1'), 'the stage, and the faders under it');
      assert(!H.hit('mx.scrollbg'), 'no strips under THE STAGE');
      lints('MIX, THE STAGE');
      // another track's point: a press chooses it, a drag moves its pan and level, one undo step
      const q = H.hit('mx.stage.xy.q1'), pad = H.hit('mx.stage.xy'); assert(q, 'BASS a point of its own');
      const pan0 = M.song.tracks[1].pan, lev0 = M.song.tracks[1].level; let n = steps();
      H.drag(...H.center(q), pad.x + pad.w * 0.85, pad.y + pad.h * 0.15); H.frames(2);
      assert.strictEqual(U.track, 1, 'the press chose BASS');
      assert(M.song.tracks[1].pan > 40 && M.song.tracks[1].level > lev0, 'right and nearer: pan ' + M.song.tracks[1].pan + ', level ' + M.song.tracks[1].level);
      assert.strictEqual(steps(), n + 1, 'the drag: one undo step');
      V.undo(); assert.strictEqual(M.song.tracks[1].pan, pan0, 'undone');
      // a track chosen elsewhere (its fader's name, the track list) after a press: the stage follows it, its point the chosen
      V.selectTrack(4); H.frames(2); assert.strictEqual(K.cube.state('mx.stage').psel, 4, 'the stage follows the track chosen');
      { const lv0 = M.song.tracks[4].level, b0 = M.song.tracks[1].level; H.drag(...H.center(pad), pad.x + pad.w * 0.5, pad.y + pad.h * 0.1); H.frames(2);
        assert(M.song.tracks[4].level !== lv0 && M.song.tracks[1].level === b0, 'its point moves the track chosen'); V.undo(); }
      V.selectTrack(1); H.frames(2);
      // another track where the chosen is (the same pan, level and send): the chosen point is on top, a press there its own
      { const a = M.song.tracks[1], b = M.song.tracks[2], keep = [b.pan, b.level, (b.sends || []).slice()]; b.pan = a.pan; b.level = a.level; b.sends = (a.sends || []).slice(); H.frames(2);
        const pt = H.hit('mx.stage.xy.pt'); assert(pt, 'the chosen point a handle'); assert.strictEqual(K.find(pt.x + pt.w / 2, pt.y + pt.h / 2).id, 'mx.stage.xy.pt', 'the chosen point on top of another there');
        [b.pan, b.level, b.sends] = keep; H.frames(1); }
      // a track PLACE puts: LEFT-RIGHT is its azimuth, NEAR-FAR its distance, the same point PLACE moves
      C.exec('place.render', { value: 'PHONES' }); H.frames(2);
      n = steps(); H.drag(...H.center(pad), pad.x + 8, pad.y + 8); H.frames(2); // (SLICES: the chosen point goes where its pad is pressed)
      const pl = A.placeOf(M.song.tracks[1]); assert(pl.az < -60 && pl.dist < 1, 'placed: left and near on PLACE too: ' + pl.az + '°, ' + pl.dist + ' m');
      assert.strictEqual(steps(), n + 1, 'one undo step');
      lints('MIX, THE STAGE, a placed track');
      // its automation: a gesture as lanes, its path on the stage
      V.undo(); V.undo(); H.frames(1); n = steps();
      C.exec('mix.path', { places: [{ x: 0, y: 64, z: 0, t: 0 }, { x: 127, y: 100, z: 64, t: 800 }] }); H.frames(2);
      const pat = M.song.tracks[1].patterns[M.song.tracks[1].cur || 0];
      assert(['PAN', 'LEVEL', 'SEND A'].every(d => pat.lanes.some(l => l.dst === d)), 'PAN, LEVEL and SEND A lanes'); assert.strictEqual(steps(), n + 1, 'one undo step');
      const mv = A.stagePath(M.song, 1); assert(mv && mv.places.length > 2 && mv.places[0].x < 10, 'the automation is its path on the stage');
      lints('MIX, THE STAGE, a path');
      C.exec('mix.view', { v: 0 }); H.frames(1); assert(H.hit('mx.scrollbg') && !H.hit('mx.stage.xy'), 'STRIPS again');
    } finally { V.setSong(start); U.mix.view = 0; V.selectTrack(t0); H.frames(1); }
  };

  T['place: every placed track a point of its own on PLACE\'s stage: a press chooses it, a drag moves its place, one undo step; the same point as MIX\'s STAGE'] = async () => {
    const start = V.clone(M.song), t0 = U.track;
    try {
      // (two places apart: where two points are one, the chosen is on top, a press there its own)
      [1, 0].forEach(t => { V.selectTrack(t); C.exec('place.render', { value: 'PHONES' }); if (t) C.exec('place.value', { key: 'az', value: 60 }); }); U.cubeView = { 'pl.cube': { v: 'slices' } }; U.cubeSel = {}; H.page('place'); H.frames(2);
      const q = H.hit('pl.cube.xy.q1'), pad = H.hit('pl.cube.xy'); assert(q && pad, 'the other placed track a point (a handle) on the stage');
      lints('PLACE, two tracks as points');
      const az0 = A.placeOf(M.song.tracks[1]).az, n = steps();
      H.drag(...H.center(q), pad.x + pad.w * 0.75, q.y + q.h / 2); H.frames(2);
      assert.strictEqual(U.track, 1, 'the press chose it'); assert.notStrictEqual(A.placeOf(M.song.tracks[1]).az, az0, 'its azimuth moved'); assert.strictEqual(steps(), n + 1, 'one undo step');
      V.selectTrack(0); H.frames(2); assert.strictEqual(K.cube.state('pl.cube').psel, 0, 'a track chosen elsewhere after a press: the stage follows it'); V.selectTrack(1); H.frames(1);
      // the same point on MIX's STAGE: LEFT-RIGHT its azimuth in front
      C.exec('place.value', { key: 'az', value: -45 }); H.page('mix'); C.exec('mix.view', { v: 1 }); H.frames(2);
      assert.strictEqual(A.stageOwn(M.song.tracks[1])[0], A.stageFront.x(-45), 'MIX\'s stage reads PLACE\'s azimuth');
    } finally { V.setSong(start); U.mix.view = 0; V.selectTrack(t0); H.frames(1); }
  };

  T['dj: THE BLEND, the mixer as a cube: it draws, lints clean; the point moves the crossfade, and hands the bass and the highs from A to B; MORE shows the bars'] = async () => {
    const dj = A.dj, keep = [0, 1].map(k => Object.assign({}, dj.deck(k).eq)), xf0 = dj.xf();
    try {
      U.cubeView = { 'dj.blend': { v: 'slices' } }; delete U.more['dj.mixer']; H.page('dj'); H.frames(2);
      assert(H.hit('dj.blend.xy') && !H.hit('dj.eq0low') && !H.hit('dj.xf'), 'the cube is the face; the bars are folded');
      lints('DJ, THE BLEND');
      C.exec('dj.xfade', { value: 0 }); [0, 1].forEach(k => ['low', 'hi'].forEach(b => C.exec('dj.eq', { deck: k, band: b, value: 0 }))); H.frames(2);
      const pad = H.hit('dj.blend.xy'), n = steps();
      // across to B, and up: B's bass alone
      H.drag(...H.center(pad), pad.x + pad.w - 4, pad.y + 4); H.up(pad.x + pad.w - 4, pad.y + 4);
      assert(dj.xf() > 90, 'the crossfade over to B: ' + dj.xf());
      assert(dj.deck(0).eq.low <= dj.EQ_MIN + 1 && dj.deck(1).eq.low === 0, 'B\'s bass alone: A ' + dj.deck(0).eq.low + ', B ' + dj.deck(1).eq.low);
      assert.strictEqual(steps(), n, 'the decks are not the song: no undo step');
      // the third axis: the highs, on the X-Z face, to A's
      const xz = H.hit('dj.blend.xz'); H.drag(...H.center(xz), xz.x + 4, xz.y + xz.h - 4); H.up(xz.x + 4, xz.y + xz.h - 4);
      assert(dj.deck(1).eq.hi <= dj.EQ_MIN + 1 && dj.deck(0).eq.hi === 0, 'A\'s highs alone: A ' + dj.deck(0).eq.hi + ', B ' + dj.deck(1).eq.hi);
      // MORE: each deck's EQ and fader and the crossfader, as bars
      H.clickId('more.dj.mixer'); H.frames(1);
      assert(H.hit('dj.eq0low') && H.hit('dj.eq1hi') && H.hit('dj.fader1') && H.hit('dj.xf') && H.hit('dj.blend.xy'), 'MORE: the bars under the cube');
      lints('DJ, THE BLEND with its bars');
    } finally { delete U.more['dj.mixer']; [0, 1].forEach(k => Object.keys(keep[k]).forEach(b => C.exec('dj.eq', { deck: k, band: b, value: keep[k][b] }))); C.exec('dj.xfade', { value: xf0 }); H.frames(1); }
  };

  T['dj: THE BLEND\'s move is a path: WANDER makes a blend over to B and walks it, PLAY MOVE again; REC and a drag of the point is a move; lints hold'] = async () => {
    const dj = A.dj, keep = [0, 1].map(k => Object.assign({}, dj.deck(k).eq)), xf0 = dj.xf();
    try {
      U.cubeView = { 'dj.blend': { v: 'slices' } }; U.cubeRec = {}; delete U.more['dj.mixer']; H.page('dj');
      C.exec('dj.xfade', { value: 0 }); [0, 1].forEach(k => ['low', 'hi'].forEach(b => C.exec('dj.eq', { deck: k, band: b, value: 0 }))); H.frames(2);
      assert(H.hit('dj.blend.wander') && H.hit('dj.blend.rec'), 'WANDER and REC on THE BLEND\'s strip');
      H.clickId('dj.blend.wander'); H.frames(2);
      const mv = dj.blend(); assert(mv.path && mv.path.places.length >= 3 && mv.path.places[mv.path.places.length - 1].x === 127, 'WANDER: a move over to B');
      assert(H.hit('dj.blend.go'), 'PLAY MOVE in the mixer\'s title'); lints('DJ, THE BLEND with a move');
      for (let i = 0; i < 400 && dj.blend().at; ++i) H.frames(1);
      assert(!dj.blend().at, 'the move walked through, and stopped'); assert(dj.xf() > 95 && dj.deck(0).eq.low <= dj.EQ_MIN + 1, 'over to B, its bass alone: ' + dj.xf() + ', A low ' + dj.deck(0).eq.low);
      C.exec('dj.xfade', { value: 0 }); H.clickId('dj.blend.go'); H.frames(1); assert(dj.blend().at, 'PLAY MOVE: walking again');
      H.clickId('dj.blend.go'); assert(!dj.blend().at, 'and stopped');
      // REC, then a drag of the point: the gesture is the move
      C.exec('dj.xfade', { value: 0 }); H.frames(1); H.clickId('dj.blend.rec'); H.frames(1);
      const pad = H.hit('dj.blend.xy'); H.drag(pad.x + 6, pad.y + pad.h - 6, pad.x + pad.w / 2, pad.y + pad.h / 2, 8); H.frames(1);
      const p2 = dj.blend().path; assert(p2 && p2.places.length >= 2 && p2.places[0].x < 20, 'REC: the drag is the move, from where it began');
      lints('DJ, THE BLEND, a recorded move');
    } finally { delete U.more['dj.mixer']; U.cubeRec = {}; [0, 1].forEach(k => Object.keys(keep[k]).forEach(b => C.exec('dj.eq', { deck: k, band: b, value: keep[k][b] }))); C.exec('dj.xfade', { value: xf0 }); H.frames(1); }
  };

  T['notes: the rhythm cube says HITS n OF m; its path is the row bar by bar: WANDER sweeps the density over the bars, REC lays a drag over them; one undo each, lints hold'] = async () => {
    const start = V.clone(M.song);
    try {
      const dt = M.song.tracks.findIndex(x => x.mode === 3); V.selectTrack(dt); U.pad = 0; U.cubeView = { 'pat.rc': { v: 'slices' } }; U.cubeRec = {}; H.page('notes'); U.roll.rhythm = false; C.exec('rhythm.show', {}); H.frames(2);
      const n = A.rhythmRow(C.ctx()).n; H.frames(1);
      assert(H.texts.some(t => new RegExp('^HITS \\d+ OF ' + n).test(t.s)), 'the strip in hits of the row: ' + H.texts.filter(t => /HITS/.test(t.s)).map(t => t.s).join(' | '));
      assert(H.hit('pat.rc.wander') && H.hit('pat.rc.rec'), 'WANDER and REC on the rhythm cube\'s strip');
      // WANDER: a density sweep, a place a bar (a pad shorter than two bars made four bars long for it)
      let h = steps(); H.clickId('pat.rc.wander'); H.frames(2);
      const rp = A.rhythmPath(C.ctx()); assert(rp && rp.bars >= 2, 'a path, a place a bar'); assert.strictEqual(steps(), h + 1, 'one undo step');
      const ds = rp.places.map(p => p.x); assert(ds.every((v, i) => !i || (ds[0] < ds[ds.length - 1] ? v >= ds[i - 1] : v <= ds[i - 1])) && ds[0] !== ds[ds.length - 1], 'swept one way: ' + ds.join(', '));
      lints('NOTES, the rhythm cube and its path');
      V.undo(); H.frames(2);
      // REC, then a drag of the point (SLICES: the pad pressed): the gesture laid over the bars
      H.clickId('pat.rc.rec'); H.frames(1); const pad = H.hit('pat.rc.xy'); h = steps();
      H.drag(pad.x + 4, pad.y + pad.h / 2, pad.x + pad.w - 4, pad.y + pad.h / 2, 10); H.frames(2);
      const rq = A.rhythmPath(C.ctx()); assert(rq && rq.places[0].x < rq.places[rq.places.length - 1].x, 'REC: few hits to many, bar by bar');
      assert.strictEqual(steps(), h + 1, 'the drag and its path: one undo step');
      lints('NOTES, a recorded rhythm path');
    } finally { V.setSong(start); U.cubeRec = {}; U.roll.rhythm = false; H.frames(1); }
  };

  T['chords: the sequence as a path: WANDER walks four chords from home, KEEP puts it in the library, a path of the library dropped on the harmony cube is the sequence; one undo each'] = async () => {
    const start = V.clone(M.song);
    try {
      delete M.song.paths; Doc.sync(); Doc.seal(); U.chords.p = 0; U.chords.sel = -1; C.exec('chords.view', { v: 0 }); H.page('chords'); H.frames(2);
      assert(H.hit('ch.cube.wander') && H.hit('ch.cube.keep') && H.hit('ch.paths.new'), 'the cube\'s strip: WANDER and KEEP; the PATHS panel');
      lints('CHORDS, the cube and the PATHS panel');
      const H3 = window.S88Chords, moves = ch => H3.pathOf(ch, M.song).map(e => e.at.join());
      let n = steps(); H.clickId('ch.cube.wander');
      const pr = () => M.song.progs[0], w1 = moves(pr().chords);
      assert.strictEqual(pr().chords.length, 4, 'WANDER: four chords'); assert.strictEqual(steps(), n + 1, 'one undo step');
      const path = H3.pathOf(pr().chords, M.song);
      for (let i = 1; i < path.length; ++i) assert(H3.MOVES.some(mv => H3.move(path[i - 1], mv).at.join() === path[i].at.join()), 'chord ' + (i + 1) + ' one move from the last');
      H.clickId('ch.cube.wander'); assert.notDeepStrictEqual(moves(pr().chords), w1, 'again: another walk');
      // KEEP: in the library, a chord a place
      n = steps(); H.clickId('ch.cube.keep'); H.frames(1);
      assert.strictEqual((M.song.paths || []).length, 1, 'KEEP: a path in the library'); assert.strictEqual(M.song.paths[0].places.length, 4, 'a place a chord'); assert.strictEqual(steps(), n + 1, 'one undo step');
      // another sequence, then the path dropped on the cube: the kept chords again
      const kept = moves(pr().chords); C.exec('prog.wander', { p: 0, seed: 77 }); H.frames(2);
      const chip = H.hit('ch.paths.p0'), cell = H.hit('ch.cube.c0'); assert(chip && cell, 'the chip and the cube');
      n = steps(); H.drag(...H.center(chip), ...H.center(cell));
      assert.deepStrictEqual(moves(pr().chords), kept, 'the path laid on the harmony cube: the kept sequence'); assert.strictEqual(steps(), n + 1, 'one undo step');
      lints('CHORDS, a path laid');
    } finally { V.setSong(start); U.chords.sel = -1; H.frames(1); }
  };

  return T;
};
