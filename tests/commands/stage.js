// THE STAGE OF THE MIXER (ui/os/app/stage.js): who stands where is the strips' own pan and depth, said by commands. What it sounds
// like is tests/s88stage.cpp's.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App, eq = assert.deepStrictEqual;
  const tr = k => M.song.tracks[k];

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
    const s = S.migrate(JSON.parse(JSON.stringify(M.song))), kept = s.song || s; eq(kept.stage, M.song.stage); eq(kept.tracks[t].depth, A.stage.FRONT);
    C.exec('mix.ab', { v: 1 }); C.exec('stage.leave', { t }); C.exec('mix.ab', { v: 0 }); eq(tr(t).depth, A.stage.FRONT); // (the other mix has its own places)
  };
  return T;
};
