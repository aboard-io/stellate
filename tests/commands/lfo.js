// The LFO by its commands: its points, its way of running and its place in a cube, each one Undo, and kept in a song that is written out.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, D = window.S88D, A = window.S88App, T = {};
  const at = { at: { track: 1, pad: null } }, l = (k = 0) => M.song.tracks[1].patch.lfo[k], run = (id, args) => C.exec(id, args, at);
  // Since 92ed9bcfe an ordinary edit must keep the instrument family. Only reset the LFOs.
  const start = f => () => { const was = JSON.stringify(M.song); try { assert(window.S88Doc.dispatch([window.S88Ops.set(['tracks', 1, 'patch', 'lfo'], M.patch({ lfo: [M.lfo()] }).lfo)])); f(); } finally { M.song = JSON.parse(was); } };
  T['lfo: a point of a stock shape moved makes it a drawn one, a point can be added and taken off, and each is one Undo'] = start(() => {
    run('lfo.point', { k: 0, i: 1, level: 40, bend: 50 });
    assert(l().shape === 11 && l().pts.length === 4 && l().pts[1][1] === 40 && l().pts[1][2] === 50, JSON.stringify(l().pts));
    run('lfo.pointAdd', { k: 0, at: 600, level: 80 }); assert(l().pts[3][0] === 600 && l().pts.length === 5, 'the new point stands in its place');
    run('lfo.point', { k: 0, i: 3, at: 990 }); assert(l().pts[3][0] === 750, 'a point stops at the next one');
    run('lfo.pointRemove', { k: 0, i: 3 }); assert(l().pts.length === 4, 'taken off');
    C.exec('edit.undo'); C.exec('edit.undo'); C.exec('edit.undo'); C.exec('edit.undo'); assert(l().shape === 0 && !l().pts, 'four steps back it is the sine');
    run('lfo.shape', { k: 0, value: 6 }); assert(D.lfoPoints(l()) === null, 'a shape of chance has no points');
  });
  T['lfo: points are as near to every stock shape as lines come'] = () => {
    for (const shape of [0, 1, 2, 3, 4, 5, 8, 9, 10]) { const pts = D.lfoPoints({ shape }); let far = 0; for (let i = 0; i < 500; ++i) { const p = (i + 0.5) / 500; far = Math.max(far, Math.min(...[-1, 0, 1].map(d => Math.abs(M.lfoPoints(pts, p) - M.lfoShapeAt(shape, (p + d * 0.002 + 1) % 1, {}))))); } assert(far < 0.09, M.LFO_SHAPES[shape] + ' ' + far); }
  };
  T['lfo: it runs one way at a time, and a drum shares with nobody'] = start(() => {
    for (const how of ['once', 'free', 'shared', 'note']) { run('lfo.runs', { k: 0, how }); assert(A.lfoRuns(l()) === how, how); }
    assert(l().retrig === 1 && !('once' in l()) && !('share' in l()), 'as it was');
  });
  T['lfo: a cube, its place, its skew and its wait are in the song that is written out and read again'] = start(() => {
    run('lfo.put', { k: 0, lfo: { shape: 13, table: 'LFO WALKS', pos: 20, posY: 30, posZ: 40 } }); run('lfo.posZ', { k: 0, value: 90 }); run('lfo.skew', { k: 0, value: -30 }); run('lfo.wait', { k: 0, value: 250 }); run('lfo.phase', { k: 0, value: 45 });
    run('lfo.put', { k: 1, lfo: { shape: 11, pts: [[0, -100, 0], [500, 100, 20]] } });
    const X = window.S88SongSpl, was = JSON.stringify([l(), l(1)]), out = X.write(M.song);
    assert(/LFO WALKS/.test(out) && /skew: ?-30/.test(out) && /pts:/.test(out), 'they are written');
    const errs = window.S88Schema.check(window.S88Schema.song, JSON.parse(JSON.stringify(M.song))); assert(!errs.filter(e => /lfo/.test(JSON.stringify(e))).length, JSON.stringify(errs).slice(0, 300));
    const q = window.S88Schema.readSong(JSON.parse(JSON.stringify(M.song))).tracks[1].patch.lfo;
    assert(JSON.stringify([M.lfo(q[0]), M.lfo(q[1])]) === was, JSON.stringify(q.slice(0, 2)) + was);
    for (const [own, id] of [['pos', 'SHAPE'], ['posY', 'Y'], ['posZ', 'Z'], ['skew', 'SKEW'], ['phase', 'PHASE'], ['rate', 'RATE']]) assert(A.destAt('tracks.1.patch.lfo.0.' + own).id === 'LFO 1 ' + id, own);
  });
  return T;
};
