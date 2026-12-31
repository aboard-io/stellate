// THE STAGE OF THE MIXER (ui/os/app/stage.js): who stands where is the strips' own pan and depth, said by commands. What it sounds
// like is tests/s88stage.cpp's.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App, eq = assert.deepStrictEqual;
  const tr = (/** @type {number} */ k) => M.song.tracks[k];

  T['stage: two independent voices keep their height and motion through save, undo and leave'] = () => {
    const t = M.song.tracks.findIndex((/** @type {{mode:number}} */ x) => x.mode !== 3);
    C.exec('stage.split', { t, count: 2 });
    const first = tr(t).voicePlaces[0], second = { t, v: 1 };
    C.exec('stage.height', { ...second, value: 63 });
    C.exec('stage.lfo', { ...second, shape: 3, rate: 78, sync: 1, phase: 145 });
    const voices = tr(t).voicePlaces;
    eq(voices[0], first);
    eq([voices[1].height, voices[1].lfo.shape, voices[1].lfo.phase], [63, 3, 145]);
    eq(M.readSong(JSON.parse(JSON.stringify(M.song))).tracks[t].voicePlaces, voices);
    Doc.seal?.();
    C.exec('stage.leave', { t });
    assert(!tr(t).voicePlaces);
    Doc.undo();
    eq(tr(t).voicePlaces, voices);
  };
  T['stage: turned on, everyone comes on where their pan is, and off again each plays by its pan'] = () => {
    const pans = M.song.tracks.map(t => t.pan || 0), was = JSON.stringify(M.song); Doc.seal?.();
    C.exec('stage.on');
    const all = A.stage.strips(); assert(all.length > 3);
    for (const a of all) { eq(A.stage.at(a), { x: A.stage.pathOf(a).reduce((x, k) => x[k], M.song).pan || 0, depth: A.stage.FRONT }); assert(A.stage.stands(a)); }
    eq(M.song.tracks.map(t => t.pan || 0), pans);
    Doc.undo(); eq(JSON.stringify(M.song), was); Doc.redo(); // (one step)
    C.exec('stage.on'); eq(M.song.stage.on, 0); assert(all.every(a => !A.stage.stands(a) && A.stage.at(a))); // (its places are kept)
  };
  T['stage: a place is the pan and the depth, whichever says it'] = () => {
    C.exec('stage.on'); const t = A.stage.strips()[1].t;
    C.exec('stage.place', { t, x: -60, depth: 70 }); eq([tr(t).pan, tr(t).depth], [-60, 70]);
    C.act('track.pan', { t }, 40); eq(A.stage.at({ t }), { x: 40, depth: 70 });
    C.exec('stage.depth', { t, value: 130 }); eq(tr(t).depth, 100);
    C.exec('stage.leave', { t }); eq(A.stage.at({ t }), null); eq(tr(t).pan, 40);
  };
  T['stage: a drum has a place of its own, beside its kit; a track in a group stands as its group'] = () => {
    C.exec('stage.on'); const t = M.song.tracks.findIndex(x => x.mode === 3), [a] = A.stage.drums(M.song, t);
    C.act('track.pan', { t }, 10);
    C.exec('stage.place', { ...a, x: -50, depth: 5 }); eq(A.stage.at(a), { x: -50, depth: 5 }); eq(tr(t).kit[a.pad].strip.pan, -60);
    assert(!M.padStripPass(tr(t).kit[a.pad].strip));
    C.exec('bus.add', { name: 'Group' }); const g = M.song.buses.length - 1, k = A.stage.strips().find(q => q.t != null && q.t !== t).t;
    C.exec('track.out', { t: k, value: g + 1 });
    assert(!C.when('stage.place', { t: k, x: 0, depth: 0 })); assert(C.whyNot('stage.place', { t: k }).length > 5);
    C.exec('stage.place', { g, x: 20, depth: 60 }); eq(A.stage.at({ g }), { x: 20, depth: 60 });
    C.exec('stage.bus', { value: g + 1 }); eq(A.stage.strips(), [{ t: k }]); // (the stage of that bus: the track in it stands there)
    C.exec('bus.remove', { g }); eq(M.song.stage.bus, 0);
  };
  T['stage: each preset puts everyone somewhere, no two at one place, in one step'] = () => {
    for (const id of Object.keys(A.stage.PRESETS)) {
      const was = JSON.stringify(M.song); Doc.seal?.(); C.exec('stage.preset', { id });
      const all = A.stage.strips(), at = all.map(a => A.stage.at(a)); assert(at.every(Boolean), id); eq(new Set(at.map(q => q.x + ',' + q.depth)).size, all.length, id);
      if (id === 'around') assert(A.stage.standing().filter(a => a.pad != null).length > 3);
      Doc.undo(); eq(JSON.stringify(M.song), was, id);
    }
  };
  T['stage: its places and settings can be moved by routes and by lanes, and are kept in the file'] = () => {
    C.exec('stage.on'); C.act('stage.size', {}, 77); const t = A.stage.strips().find(a => tr(a.t).mode < 3).t;
    eq(A.destAt(`tracks.${t}.depth`).id, 'DEPTH'); eq(A.destAt('stage.walls', 0, t).id, 'STAGE WALLS'); eq(A.destFor('stage.ear').id, 'STAGE LISTENER');
    C.exec('mod.wire', { src: 'LFO 1', dst: 'DEPTH', amt: 50 }, { at: { track: t, pad: null } }); eq(A.reachOf(tr(t).patch, 'DEPTH').routes.length, 1);
    const go = target => window.S88Automation.goes(M.song, { target }).path;
    eq(go({ track: t, param: 'depth' }), ['tracks', t, 'depth']); eq(go({ module: 'master', param: 'stage_size' }), ['stage', 'size']); eq(go({ module: 'bus', k: 0, param: 'bus_depth' })?.at(-1), 'depth');
    const S = window.S88Schema; eq(S.validate(M.song), []);
    const s = S.readSong(JSON.parse(JSON.stringify(M.song))), kept = s.song || s; eq(kept.stage, M.song.stage); eq(kept.tracks[t].depth, A.stage.FRONT);
    C.exec('mix.ab', { v: 1 }); C.exec('stage.leave', { t }); C.exec('mix.ab', { v: 0 }); eq(tr(t).depth, A.stage.FRONT); // (the other mix has its own places)
  };
  T['stage: a track that is frozen or bounced goes on standing where it stood'] = async () => {
    const O = window.S88Ops, t = 2, media = A.printTake; let printed = null;
    C.exec('stage.on'); C.exec('stage.place', { t, x: -40, depth: 80 });
    Doc.dispatch([O.set(['tracks', t, 'place'], { render: 'PHONES', az: 90, el: 0, dist: 4 }), O.set(['tracks', t, 'patterns', 0, 'lanes'], [{ dst: 'DEPTH', vals: Array(tr(t).patterns[0].len).fill(60), play: 'LOOP', on: 1 }]),
      O.set(['automation'], [{ id: 'far', target: { track: t, param: 'depth' }, points: [{ bar: 0, val: 0.2 }, { bar: 4, val: 0.9 }], on: 1 }])]);
    eq(Doc.errors, []);
    A.printTake = async song => { printed = song; return 41; };
    try {
      assert(await C.exec('track.freeze', { t }));
      // (the take is the dry sound: its place, and a PLACE that is not heard on the stage, are not in it)
      assert(!printed.stage?.on); assert(!printed.tracks[t].place || printed.tracks[t].place.render === 'OFF');
      eq(printed.tracks[t].patterns[0].lanes, []); eq((printed.automation || []).length, 0);
      const plays = () => JSON.parse(M.songForEngine()), now = plays();
      eq([now.tracks[t].pan, now.tracks[t].depth, now.stage.on], [-40, 80, 1]); eq(now.tracks[t].patterns[0].lanes[0].dst, 'DEPTH'); eq(now.automation.length, 1);
      C.exec('stage.place', { t, x: 10, depth: 15 }); assert(tr(t).freeze && !tr(t).freeze.stale); eq(plays().tracks[t].depth, 15);
      // (off the stage its PLACE would be heard, and the take has none)
      C.exec('stage.leave', { t }); assert(tr(t).freeze.stale); Doc.undo(); assert(!tr(t).freeze.stale);
      C.exec('track.unfreeze', { t });
      assert(await C.exec('track.bounceInPlace', { t })); eq([tr(t + 1).pan, tr(t + 1).depth], [10, 15]); Doc.undo();
      // a kit whose drums stand apart is one sound once it is printed: it says so
      const k = M.song.tracks.findIndex(x => x.mode === 3), [a] = A.stage.drums(M.song, k);
      assert(await C.exec('track.freeze', { t: k })); C.exec('stage.place', { ...a, x: -50, depth: 5 }); assert(!tr(k).freeze);
      assert(!C.when('track.freeze', { t: k }) && !C.when('track.bounceInPlace', { t: k })); assert(C.whyNot('track.freeze', { t: k }).length > 10);
      C.exec('stage.on'); assert(await C.exec('track.freeze', { t: k })); C.exec('stage.on'); assert(!tr(k).freeze); // (off, they do not; on again, they do)
    } finally { A.printTake = media; }
  };
  T['stage: a preset sets the level of the stage by the places, once, and a drag leaves it'] = () => {
    const level = () => M.song.stage.level, t = A.stage.strips()[0].t, heard = [];
    C.exec('stage.preset', { id: 'quartet' }); const first = level(); assert(first > 50, 'who stands further off is lifted: ' + first);
    C.exec('stage.place', { t, x: 0, depth: 100 }); eq(level(), first); C.act('track.level', { t }, 20); eq(level(), first);
    Doc.undo(); Doc.undo();
    for (const id of Object.keys(A.stage.PRESETS)) { C.exec('stage.preset', { id }); heard.push(level()); }
    C.exec('stage.preset', { id: 'quartet' }); assert(Math.abs(level() - first) < 0.5, 'round them all and back again: ' + [first, ...heard, level()]);
  };
  return T;
};
