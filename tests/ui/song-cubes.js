// The song's pages under HIG rule 13 (cubes and paths): ARRANGE's FORM (the song a path through its scenes, each a
// place read from what it plays), the DJ's BLEND (the mixer as a cube: crossfade, bass and highs from A to B) and
// CHORDS's sequence as a path of the song's PATHS library (WANDER, KEEP, a library path laid on the harmony cube).
// Each cube draws with the lints holding, and its point or path moves in one undo step.
'use strict';
const fs = require('fs'), path = require('path');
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

  T['arrange: FORM\'s play position, one rule: STOP leaves the point where the song stopped and PLAY goes on from that section (or the one chosen since); STOP again goes back to section 1'] = async () => {
    const start = V.clone(M.song), before = H.statusPatch;
    try {
      while (M.song.sections.length < 3) C.exec('section.add', {});
      U.cubeView = {}; U.cubeSel = {}; C.exec('section.select', { k: 0 }); H.page('arrange'); C.exec('arrange.view', { v: 2 }); H.frames(2);
      const starts = []; { let b = 0; M.song.sections.forEach(x => { starts.push(b); b += x.bars * (x.repeat || 1); }); }
      const n1 = M.song.sections[1].bars * (M.song.sections[1].repeat || 1), bar = starts[1] + n1 / 2, locs = () => H.calls.filter(c => c[0] === 'locate').map(c => c[1]);
      // the song plays, half through section 2; STOP
      C.exec('transport.play'); H.statusPatch = Object.assign({}, before || {}, { transport: Object.assign({}, M.transport, { playing: true, mode: 'SONG', posSteps: bar * 16 }) }); await H.tick(2); H.frames(1);
      H.statusPatch = before; H.calls.length = 0; C.exec('transport.stop'); H.frames(1);
      assert.strictEqual(U.arrange.at, 1, 'stopped: its section chosen, the one it stopped in'); assert(Math.abs(U.arrange.stopBar - bar) < 1e-6, 'where it stopped: ' + U.arrange.stopBar);
      // the point stays where the song stopped (half along the way from section 2 to 3), no easing back to section 2's place
      const f = A.formOf(M.song), path = { places: f.places, loop: -1, rel: -1 }, want = K.cube.songAt('test.stop', path, { ms: bar * 4 * 60000 / Math.max(20, M.song.bpm || 120) });
      H.frames(12); const at = K.cube.state('song.form.wire').at; assert.deepStrictEqual(at.map(Math.round), want.map(Math.round), 'the point where the song stopped');
      const p1 = f.places[1]; if (Math.abs(want[0] - p1.x) + Math.abs(want[1] - p1.y) + Math.abs(want[2] - p1.z) > 3) assert(Math.abs(at[0] - p1.x) + Math.abs(at[1] - p1.y) + Math.abs(at[2] - p1.z) > 2, 'not back on section 2\'s place');
      lints('ARRANGE, FORM, stopped');
      // PLAY: from that section
      H.calls.length = 0; C.exec('transport.play'); assert.deepStrictEqual(locs(), [1], 'PLAY goes on from section 2'); assert(H.calls.some(c => c[0] === 'play'), 'and plays');
      // a section chosen since: PLAY from it, the point on it
      C.exec('transport.stop'); C.exec('section.select', { k: 2 }); H.frames(1); H.calls.length = 0; C.exec('transport.play'); assert.deepStrictEqual(locs(), [2], 'PLAY from the section chosen since');
      assert.strictEqual(U.arrange.stopBar, null, 'the stop place given up for the section chosen');
      // STOP, and STOP again: section 1
      C.exec('transport.stop'); H.calls.length = 0; C.exec('transport.stop'); assert.strictEqual(U.arrange.at, 0, 'STOP again: section 1'); assert.deepStrictEqual(locs(), [0], 'the song back to its start');
      H.frames(12); const p0 = A.formOf(M.song).places[0]; assert.deepStrictEqual(K.cube.state('song.form.wire').at.map(Math.round), [p0.x, p0.y, p0.z], 'the point on section 1');
      H.calls.length = 0; C.exec('transport.play'); assert.deepStrictEqual(locs(), [0], 'PLAY: from section 1');
    } finally { H.statusPatch = before; C.exec('transport.stop'); C.exec('transport.stop'); V.setSong(start); U.arrange.view = 0; H.frames(1); }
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

  T['chords: CIRCLE and TONNETZ draw the sequence in order; a click adds a triad after the chord chosen, a drag changes a chord, a double-click takes it out; one undo each'] = async () => {
    const start = V.clone(M.song), old = { ...U.chords };
    try {
      M.song.key = 0; M.song.scale = 'MAJOR'; M.song.progs[0].chords = [{ deg: 'I', q: 'MAJ', inv: 0, beats: 4 }, { deg: 'IV', q: 'MAJ', inv: 0, beats: 4 }]; Doc.sync(); Doc.seal();
      U.chords.p = 0; U.chords.sel = 1; C.exec('chords.view', { v: 3 }); H.page('chords'); H.frames(2);
      const map = () => V.chordMap.last, cell = (pc, z) => map().cells.find(q => q.pc === pc && q.z === z), chords = () => M.song.progs[0].chords, H3 = window.S88Chords;
      const said = () => chords().map(ch => { const c = M.chordPcs(ch); return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][c.root] + (c.tones.includes(3) ? 'm' : ''); }).join(' ');
      assert(H.hit('ch.map') && H.hit('ch.circle'), 'the circle is drawn'); lints('CHORDS, the circle');
      assert.strictEqual(map().cells.length, 24, 'the 24 triads, each once'); assert.strictEqual(map().pos.length, 2, 'a dot a chord');
      const top = cell(0, 0).c; assert(map().cells.every(q => q.c[1] >= top[1] - 1), 'home at the top');
      let n = steps(); H.click(cell(7, 0).c[0], cell(7, 0).c[1] - 8); H.frames(1);
      assert.strictEqual(said(), 'C F G', 'a click on G: after the chord chosen'); assert.strictEqual(steps(), n + 1, 'one undo step'); assert.strictEqual(U.chords.sel, 2, 'and it is the chord chosen');
      H.wait(450); n = steps(); const from = map().pos[2], to = cell(9, 1).c; H.drag(from[0], from[1], to[0], to[1] - 6, 6); H.frames(1);
      assert.strictEqual(said(), 'C F Am', 'its number dragged to A minor'); assert.strictEqual(steps(), n + 1, 'a drag is one undo step');
      H.wait(450); n = steps(); const dot = map().pos[2]; H.dbl(dot[0], dot[1]); H.frames(1);
      assert.strictEqual(said(), 'C F', 'a double-click takes it out'); assert.strictEqual(steps(), n + 1, 'one undo step');
      H.clickId('ch.tonnetz'); H.frames(2); assert.strictEqual(map().kind, 'tonnetz'); lints('CHORDS, the Tonnetz');
      assert(map().cells.length > 24 && map().cells.every(q => q.poly.length === 3), 'triangles, the triads more than once');
      U.chords.sel = 1; H.frames(1); const e = map().cells.filter(q => q.pc === 4 && q.z === 1).sort((a, b) => Math.hypot(a.c[0] - map().pos[1][0], a.c[1] - map().pos[1][1]) - Math.hypot(b.c[0] - map().pos[1][0], b.c[1] - map().pos[1][1]))[0];
      n = steps(); H.click(e.c[0], e.c[1] - (e.poly[2][1] < e.poly[0][1] ? -8 : 8)); H.frames(1);
      assert.strictEqual(said(), 'C F Em', 'a click on a triangle adds its triad'); assert.strictEqual(steps(), n + 1, 'one undo step');
      V.undo(); assert.strictEqual(said(), 'C F', 'undone');
    } finally { Object.assign(U.chords, old); A.setSong(start); H.frames(1); }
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

    T['the path gaps: CHORDS\' point walked with REC is the sequence; FORM WANDERs and takes a form by REC; MIX STAGE WANDERs, and its points that overlap fan out under the pointer; the filter\'s point moves with the engine; one undo each'] = async () => {
    const start = V.clone(M.song), t0 = U.track;
    try {
      // CHORDS: a point of its own on the lattice; REC, then a drag of it: the triads it passed, each held as long as it stayed
      U.chords.p = 0; U.chords.sel = -1; U.chords.walk = null; U.cubeView = {}; C.exec('chords.view', { v: 0 }); H.page('chords'); H.frames(2);
      assert(H.hit('ch.cube.rec') && H.hit('ch.cube.wander'), 'the harmony cube\'s strip: REC and WANDER'); lints('CHORDS, the point');
      // (FRAMES, its first view: the point is the frame lit; REC armed, a drag across the frames walks it)
      const cell = k => /** @type {any} */ (H.hit('ch.cube.c' + k)); assert(cell(0) && cell(5) && cell(13), 'the triads, a frame each');
      const was = M.song.progs[0].chords.map(c => c.deg + c.q).join(); let n = steps();
      H.clickId('ch.cube.rec'); assert(U.cubeRec['ch.cube'], 'REC armed');
      { const way = [0, 5, 13].map(k => H.center(cell(k))); H.frames(1); H.down(...way[0]); H.wait(1100);
        for (let w = 1; w < way.length; ++w) { const [x0, y0] = way[w - 1], [x, y] = way[w]; for (let i = 1; i <= 4; ++i) { H.move(x0 + (x - x0) * i / 4, y0 + (y - y0) * i / 4); H.frames(1); } H.wait(1100); H.frames(1); }
        H.up(...way[2]); H.frames(2); }
      const now = M.song.progs[0].chords; assert(now.length >= 2 && now.map(c => c.deg + c.q).join() !== was, 'the walk is the sequence: ' + now.map(c => c.deg + c.q).join(' '));
      assert(now.slice(0, -1).some(c => c.beats > 1), 'a triad held is held: ' + now.map(c => c.beats).join(' '));
      assert.strictEqual(steps(), n + 1, 'one undo step: ' + Doc.history.slice(n).map(e => e.label).join(', ')); assert(!U.cubeRec['ch.cube'], 'REC let go'); V.undo(); assert.strictEqual(M.song.progs[0].chords.map(c => c.deg + c.q).join(), was, 'undone');
      // FORM: WANDER a new form over the map; REC a take of the scenes clicked, the take the form
      C.exec('section.select', { k: 0 }); H.page('arrange'); C.exec('arrange.view', { v: 2 }); H.frames(2);
      assert(H.hit('song.form.wander') && H.hit('song.form.rec'), 'FORM\'s strip: WANDER and REC'); lints('ARRANGE, FORM\'s strip');
      n = steps(); H.clickId('song.form.wander'); assert.strictEqual(M.song.sections.length, 8, 'WANDER: eight sections');
      assert(M.song.sections.every((q, k) => !k || q.scene !== M.song.sections[k - 1].scene), 'none twice running'); assert.strictEqual(steps(), n + 1, 'one undo step: ' + Doc.history.slice(n).map(e => e.label).join(', ')); V.undo(); H.frames(1);
      n = steps(); H.clickId('song.form.rec'); assert(A.formTakeNow().on, 'REC: the take records');
      for (const k of [2, 0]) { const mk = K.hits.find(h => h.id === 'song.form.wire.wire.k' + k) || K.hits.find(h => new RegExp('^song\\.form\\.slices\\.\\w+\\.k' + k + '$').test(h.id)); assert(mk, 'scene ' + k + ' a place to click');
        H.click(...H.center(mk)); H.wait(600); H.frames(2); }
      assert.deepStrictEqual(A.formTakeNow().list.map(q => q.i), [2, 0], 'a click on a scene goes there: the take'); lints('ARRANGE, FORM taking');
      n = steps(); H.clickId('song.form.rec'); H.frames(1); assert.deepStrictEqual(M.song.sections.map(q => q.scene), [M.song.scenes[2].id, M.song.scenes[0].id], 'REC again: the take is the form');
      assert.strictEqual(steps(), n + 1, 'one undo step: ' + Doc.history.slice(n).map(e => e.label).join(', ')); V.undo(); H.frames(1);
      // MIX STAGE: WANDER a drift; three tracks on one place fan out under the pointer, each picked and dragged alone
      U.cubeView = { 'mx.stage': { v: 'wire' } }; U.cubeSel = {}; V.selectTrack(0); H.page('mix'); C.exec('mix.view', { v: 1 }); H.frames(2);
      assert(H.hit('mx.stage.wander'), 'the stage\'s strip: WANDER');
      n = steps(); H.clickId('mx.stage.wander'); const pat = M.song.tracks[0].patterns[M.song.tracks[0].cur || 0];
      assert(['PAN', 'LEVEL', 'SEND A'].every(d => pat.lanes.some(l => l.dst === d)), 'a drift: PAN, LEVEL and SEND A lanes'); assert.strictEqual(steps(), n + 1, 'one undo step: ' + Doc.history.slice(n).map(e => e.label).join(', ')); V.undo();
      for (const t of [1, 2, 3]) { C.exec('track.pan', { t, value: -40 }); C.exec('track.level', { t, value: 60 }); C.exec('track.send', { t, k: 0, value: 0 }); } H.frames(2);
      const q = j => K.hits.find(h => h.id === 'mx.stage.wire.q' + j), key = h => h.x + ',' + h.y;
      assert.strictEqual(new Set([1, 2, 3].map(j => key(q(j)))).size, 1, 'three tracks on one place: one spot');
      H.move(...H.center(q(1))); H.frames(2);
      assert.strictEqual(new Set([1, 2, 3].map(j => key(q(j)))).size, 3, 'under the pointer they fan out, a spot each'); assert.strictEqual(K.cube.state('mx.stage').m.fanned, 3);
      lints('MIX, the stage fanned');
      const lv = [1, 2].map(t => M.song.tracks[t].pan); n = steps(); { const [x, y] = H.center(q(3)); H.drag(x, y, x + 40, y, 6); }
      assert.strictEqual(U.track, 3, 'the fanned spot picks its track'); assert(M.song.tracks[3].pan > -40, 'and drags it right: ' + M.song.tracks[3].pan);
      assert.deepStrictEqual([1, 2].map(t => M.song.tracks[t].pan), lv, 'the others stay'); assert.strictEqual(steps(), n + 1, 'one undo step: ' + Doc.history.slice(n).map(e => e.label).join(', '));
      H.move(0, 0); H.frames(2); assert(!K.cube.state('mx.stage').m.fanned, 'away: back where they stand');
      // the filter's point while playing: the engine's filtPos, the amber ring where the filter is (its routes in it)
      const ft = M.song.tracks.findIndex(x => x.mode === 0 && (x.patch.filter == null ? 1 : x.patch.filter) > 0); V.selectTrack(ft);
      const pt0 = V.patch(), fpos = M.filtPos; M.filtPos = M.filtPos.slice();
      M.filtPos[ft] = [pt0.cut, pt0.res, pt0.fenv]; assert.strictEqual(V.filterCube(pt0).live, null, 'where the patch has it: no ring');
      M.filtPos[ft] = [Math.min(127, pt0.cut + 30), pt0.res, pt0.fenv]; const lr = V.filterCube(pt0).live; assert(lr && lr[0] > V.filterCube(pt0).point.map(b => K.cube.norm(b))[0] + 10, 'moved by its routes: the ring further along CUT: ' + JSON.stringify(lr));
      H.page('sound'); H.frames(2); lints('SOUND, the filter\'s ring'); M.filtPos = fpos;
    } finally { V.setSong(start); U.mix.view = 0; U.chords.walk = null; V.selectTrack(t0); H.frames(1); }
  };

  T['mix: an effect\'s SETTING cube (docs/CUBE.md, kernel cubes): its three settings, each axis even in its rule and said in its units; it draws on HI-RES and LO-RES with the lints holding; a drag one undo step; REC and WANDER make its automation (lanes), a library path laid on it too, and it plays as the point\'s live place; EXPAND opens and closes with the song as it was'] = async () => {
    const start = V.clone(M.song), t0 = U.track, LO = V.lo, t = 1, was = K.still; K.still = true;
    const textLint = () => { const G = window.S88G; G.texts = []; G.clips = []; H.frames(1); const x = G.texts; G.texts = null; return K.textCheck(x, K.hits); };
    try {
      // the rules, by data (M.FX_CUBE): octaves, decibels, STEP, decay, slope; the stored value back from its place
      const ax = type => A.fxAxes(M.song, { type, p: [] });
      { const [cut] = ax('FILTER'); assert.deepStrictEqual([cut.label, cut.rule, cut.fmt(0), cut.fmt(100)], ['CUTOFF', 'oct', '40 HZ', '15.5 KHZ'], 'FILTER\'s cutoff in octaves, in Hz');
        assert(Math.abs(cut.at(50) - 64) <= 1, 'octaves: halfway along is halfway up the axis (the engine reads it so)'); }
      { const [drive, tone, level] = ax('DRIVE'); assert.deepStrictEqual([drive.rule, tone.rule, level.rule], ['db', 'oct', 'db'], 'DRIVE: decibels, octaves, decibels');
        assert.strictEqual(drive.fmt(drive.of(127)), '+28 DB', 'its drive at the top: 25 times, +28 dB'); assert(Math.abs(drive.at(17) - 64) <= 1, 'decibels: 5 times (+14 dB, half of +28) is halfway up, where the gain is a sixth of its range'); }
      { const [time, fb] = ax('ECHO'); assert.strictEqual(time.rule, 'step', 'an echo\'s division is STEP');
        for (let p = 0; p <= time.n; ++p) assert.strictEqual(time.of(time.at(p)), p, 'STEP: each division its own place, never between: ' + p);
        assert.strictEqual(time.parse('1/4'), time.n - 3, 'typed as it is said: 1/4'); assert.strictEqual(time.parse('4'), null, 'a bare 4 is no place of a list whose names hold numbers (not the fifth)');
        assert.strictEqual(fb.rule, 'decay', 'feedback as decay'); assert(/REPEATS$/.test(fb.fmt(80)), 'said as the repeats it takes to die away: ' + fb.fmt(80)); }
      assert.strictEqual(ax('COMPRESSOR')[1].rule, 'slope', 'a ratio as its slope');
      assert(M.INSERT_TYPES.filter(x => x.name !== 'OFF' && x.name !== 'USER').every(x => (ax(x.name) || []).length === 3), 'every effect a cube of three');
      // an SPL effect names its own: `cube TIME step FEEDBACK decay TONE oct`
      { const src = fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'spl', 'effects', 'delay', 'echo.spl'), 'utf8'), face = window.S88Effect.from(src).face;
        assert.deepStrictEqual(face.cube, [{ k: 0, rule: 'step' }, { k: 1, rule: 'decay' }, { k: 2, rule: 'oct' }], 'the `cube` line read');
        const us = A.fxAxes(M.song, { type: 'USER', p: [] }, face); assert.deepStrictEqual(us.map(a => a.label + ' ' + a.rule), ['DELAY step', 'REPEATS decay', 'TONE oct'], 'an SPL effect\'s cube: its three, its rules'); }
      // MIX: the insert editor's face; beside the cube, the other settings are not cut short (a picked name, FIR ECHO's taps)
      V.selectTrack(t); U.cubeView = {}; U.cubeSel = {}; U.cubeFocus = null; U.mix.slot = 0; H.page('mix'); C.exec('mix.view', { v: 0 });
      for (const type of ['WAH', 'MULTIMODE', 'CONVOLVER', 'BBD', 'FIR ECHO']) { while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
        C.exec('insert.add', { t, type }); U.mix.slot = 0; H.frames(2); assert.deepStrictEqual(textLint(), [], 'MIX, ' + type + ' beside its cube: the text lint');
        // (each axis named on the face at least once: a long name over one pad never leaves another unnamed; a name gives
        // way to the point's handles, so CONVOLVER's, its point in the corners, may go unnamed)
        if (type === 'CONVOLVER' || H.hit('mx.fx.pt')) continue; /* (WAH's face is its picture: tests/ui/picture-faces.js) */ const G = window.S88G; G.texts = []; G.clips = []; H.frames(1); const said = G.texts.map(q => String(q.s)); G.texts = null; const pad = H.hit('mx.fx.xy');
        for (const name of V.fxCube({ t, slot: 0 }).axes) assert(said.includes(name), type + ': ' + name + ' named on the face (' + (pad ? 'its pads drawn' : 'no pads') + ')'); }
      // (MULTIMODE: an effect with no picture keeps its cube as its face; tests/ui/picture-faces.js has the pictures)
      while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 }); C.exec('insert.add', { t, type: 'MULTIMODE' });
      U.cubeView = {}; U.cubeSel = {}; U.cubeFocus = null; U.mix.slot = 0; H.page('mix'); C.exec('mix.view', { v: 0 }); H.frames(2);
      const pad = H.hit('mx.fx.xy'); assert(pad, 'the MULTIMODE\'s cube on MIX: SLICES, its X-Y pad');
      assert(!H.hit('mx.ip0') && !H.hit('mx.ip1') && !H.hit('mx.ip2') && H.hit('mx.ip3') && H.hit('mx.imix'), 'its three settings are the point; DRIVE and MIX stay beside it');
      lints('MIX, an effect\'s cube'); assert.deepStrictEqual(textLint(), [], 'the text lint');
      const P = () => M.song.tracks[t].inserts[0].p || [], p0 = P().slice(); let n = steps();
      H.drag(...H.center(pad), pad.x + pad.w - 6, pad.y + 6); H.frames(2);
      assert(P()[0] > (p0[0] ?? 60) && P()[1] > (p0[1] ?? 30), 'right and up: CUTOFF and RESONANCE up: ' + JSON.stringify(P()));
      assert.strictEqual(steps(), n + 1, 'the drag: one undo step'); V.undo(); assert.deepStrictEqual(P(), p0, 'undone');
      // REC's gesture: the effect's automation, lanes INSERT 1 P1..P3 one round a pattern
      const a = { t, slot: 0 }, pat = () => M.song.tracks[t].patterns[M.song.tracks[t].cur || 0]; n = steps();
      C.exec('insert.path', Object.assign({ places: [{ x: 0, y: 0, z: 0, t: 0 }, { x: 127, y: 127, z: 64, t: 800 }] }, a)); H.frames(2);
      const lane = d => pat().lanes.find(l => l.dst === d);
      assert(['INSERT 1 P1', 'INSERT 1 P2', 'INSERT 1 P3'].every(lane), 'three lanes: ' + pat().lanes.map(l => l.dst).join(', ')); assert.strictEqual(steps(), n + 1, 'one undo step');
      H.frames(1); assert(H.hit('mx.fx.rec') && H.hit('mx.fx.wander'), 'with its automation, REC and WANDER still on the face');
      { const v = lane('INSERT 1 P1').vals; assert(v[0] <= 2 && v[v.length - 1] >= 115 && v.every((q, i) => !i || q >= v[i - 1]), 'CUTOFF rises along the round: ' + v.join(' ')); }
      const axes = A.fxAxes(M.song, M.song.tracks[t].inserts[0]), mv = A.fxPath(M.song, a, axes); assert(mv && mv.places.length > 2 && mv.places[0].x <= 2, 'the automation is its path through the cube');
      lints('MIX, an effect\'s automation, its path');
      // it plays: the point is where the lanes have it (the engine reads the same lanes: INSERT 1 P1 is the setting, 0..127 its 0..100)
      C.exec('transport.play'); await H.tick(2); H.frames(1);
      { const ps = A.playStep(t), live = A.fxAt(M.song, a, axes, ps), d = V.fxCube(Object.assign({ slot: 0 }, { t })); assert(live && d && JSON.stringify(d.live) === JSON.stringify(live), 'playing, the point\'s live place is the lanes\': ' + JSON.stringify(live));
        const step = ((Math.floor(ps) % pat().len) + pat().len) % pat().len, q = lane('INSERT 1 P1').vals[step]; assert.strictEqual(live[0], axes[0].at(q * 100 / 127), 'the lane\'s value is the setting there'); }
      C.exec('transport.stop'); await H.tick(1);
      // WANDER: a drift about where it is set; a library path laid on it
      V.undo(); n = steps(); C.exec('insert.wander', Object.assign({ seed: 5 }, a)); assert(lane('INSERT 1 P1') && steps() === n + 1, 'WANDER: lanes, one undo step'); V.undo();
      C.exec('paths.save', { name: 'RISE', places: [{ x: 0, y: 64, z: 0 }, { x: 127, y: 64, z: 127, time: 1000 }] }); const li = M.song.paths.findIndex(q => q.name === 'RISE'); n = steps();
      C.exec('insert.lay', Object.assign({ i: li }, a)); assert(lane('INSERT 1 P3') && steps() === n + 1, 'a library path laid on it: its automation, one undo step');
      { const v = lane('INSERT 1 P1').vals; assert(v[0] <= 2 && v[v.length - 1] >= 110, 'it walks the path: ' + v.join(' ')); }
      // a GROUP's insert has no lanes: no REC or WANDER
      assert(!C.can('insert.wander', { g: 0, slot: 0, t: 0 }), 'a GROUP\'s insert: no automation');
      // EXPAND: over the page and back, the song as it was
      const song0 = JSON.stringify(M.song); H.frames(1); H.clickId('mx.fx.expand'); H.frames(1); assert.strictEqual(U.cubeFocus, 'mx.fx', 'EXPAND lays it over the page');
      assert(/KHZ|HZ/.test(String(H.hit('mx.fx.fx.f0').fmt(H.hit('mx.fx.fx.f0').get()))), 'its field in Hz');
      lints('MIX, an effect\'s cube laid over the page'); H.key('Escape'); H.frames(1); assert.strictEqual(U.cubeFocus, null, 'Escape closes it'); assert.strictEqual(JSON.stringify(M.song), song0, 'the song as it was');
      // LO-RES: INSERTS, the same cube by LO.cube
      C.exec('view.lores', { on: 1 }); H.frames(2); LO.go('mix'); C.exec('lo.view', { page: 'mix', v: 'inserts' }); U.lo.scr['lo.mx.in'] = { y: 0, v: 0 }; H.frames(2);
      for (let i = 0; i < 12 && !H.hit('lo.mx.ic.xy'); ++i) { U.lo.scr['lo.mx.in'].y += 30; H.frames(1); }
      assert(H.hit('lo.mx.ic.xy'), 'LO-RES INSERTS: the cube');
      K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); assert.deepStrictEqual([...K.lint.keys(), ...K.overlapCheck()], [], 'LO-RES lints');
      const lex = K.hits.find(h => h.cmd === 'cube.focus' && h.args && h.args.id === 'lo.mx.ic'); assert(lex, 'its EXPAND'); H.clickId(lex.id); H.frames(1);
      assert.strictEqual(U.cubeFocus, 'lo.mx.ic', 'EXPAND fills the screen'); H.clickId('lo.mx.ic.fx.back'); H.frames(1);
      // by touch, a STEP axis whose places have numbers in their names (ECHO's TIME): its places to pick, not a pad
      C.exec('insert.add', { t, type: 'ECHO' }); U.mix.slot = 1; C.exec('cube.focus', { id: 'lo.mx.ic' }); H.frames(2);
      { const f0 = H.hit('lo.mx.ic.fx.f0'); assert(f0 && f0.picks, 'ECHO\'s TIME by touch: a pick list');
        assert.deepStrictEqual(f0.picks.map(q => q.label), ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'], 'its places, as said');
        const f1 = H.hit('lo.mx.ic.fx.f1'); assert(f1 && !f1.picks, 'FEEDBACK, in repeats: the pad'); }
      H.clickId('lo.mx.ic.fx.back'); H.frames(1); V.undo(); U.mix.slot = 0; H.frames(1); H.frames(1); assert.strictEqual(U.cubeFocus, null, 'BACK');
      assert.strictEqual(JSON.stringify(M.song), song0, 'the song as it was');
    } finally { K.still = was; U.cubeFocus = null; C.exec('view.lores', { on: 0 }); V.setSong(start); V.selectTrack(t0); H.frames(1); }
  };

  return T;
};
