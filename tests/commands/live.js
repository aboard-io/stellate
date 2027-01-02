// A set played by hand (ui/os/app/live.js): clips that come and go at the bar, a part without what was taken away, and the end; and the
// same clips on a controller's pads (ui/os/core/control-surface.js). The clock is the test's.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, A = window.S88App, Doc = window.S88Doc, V = window.S88ControlSurface;
  /** a clock of the test's own, for as long as FN takes @param {(at: (bar: number) => void) => void} fn */
  const timed = fn => {
    const was = { transport: M.transport, heard: M.heardSteps, live: A.live.now(), song: JSON.stringify(M.song) };
    let bar = 0; H.T.playing = false;
    M.transport = { get playing() { return H.T.playing; }, get posSteps() { return bar * 16; }, mode: 'PATTERN' }; M.heardSteps = () => bar * 16;
    A.live.clear();
    try { fn(b => { bar = b; A.live.tick(); }); } finally { C.exec('transport.stop'); H.T.playing = false; A.live.clear(); M.transport = was.transport; M.heardSteps = was.heard; }
  };
  /** a part where at least three tracks play, and those */
  const part = (/** @type {number} */ from = 0) => { const i = M.song.scenes.findIndex((_, k) => k >= from && M.song.tracks.filter((_, t) => A.live.own(k, t) >= 0).length > 2); return { i, ts: M.song.tracks.flatMap((_, t) => (A.live.own(i, t) >= 0 ? [t] : [])) }; };
  const plays = () => A.live.sounds().flatMap((p, t) => (p >= 0 ? [t] : []));

  T['live: a clip plays alone, another joins at the bar, one is thought better of, and one goes'] = () => timed(at => {
    const { i, ts: [a, b, c] } = part(), mutes = M.song.tracks.map(t => t.mute), steps = Doc.canUndo();
    C.exec('live.clip', { t: a, i }); H.T.playing = false; A.live.tick(); assert(M.song.tracks[b].mute, 'it waits for the engine'); H.T.playing = true; assert.deepStrictEqual(plays(), [a]);
    at(1.5); C.exec('live.clip', { t: b, i }); C.exec('live.clip', { t: c, i }); C.exec('live.clip', { t: c, i });
    assert.deepStrictEqual(plays(), [a], 'not before the bar'); assert.deepStrictEqual([A.live.state(a, i), A.live.state(b, i), A.live.state(c, i)], ['on', 'next', '']);
    at(2); assert.deepStrictEqual(plays(), [a, b]); assert(!M.song.tracks[b].mute && M.song.tracks[c].mute);
    at(2.5); C.exec('live.clip', { t: a, i }); assert.strictEqual(A.live.state(a, i), 'off'); at(3); assert.deepStrictEqual(plays(), [b]);
    H.T.playing = false; at(3); assert.deepStrictEqual(M.song.tracks.map(t => t.mute), mutes, 'each mute is as it was'); assert.strictEqual(Doc.canUndo(), steps, 'nothing to undo');
  });
  T['live: a part comes whole, and pressed again while it waits, without what was taken away'] = () => timed(at => {
    const { i, ts } = part(), next = part(i + 1);
    C.exec('live.scene', { i }); H.T.playing = true; at(1.5); const gone = next.ts.find(t => ts.includes(t));
    C.exec('live.clip', { t: gone, i }); at(2.5); C.exec('live.scene', { i: next.i }); C.exec('live.scene', { i: next.i }); at(3); assert.deepStrictEqual(plays(), next.ts.filter(t => t !== gone));
    at(3.5); C.exec('live.scene', { i: next.i }); at(4); assert.deepStrictEqual(plays(), next.ts);
    at(4.5); C.exec('live.clip', { t: gone, i: next.i }); at(5.5); C.exec('live.scene', { i }); at(6); assert.deepStrictEqual(plays(), ts);
  });
  T['live: a track muted by hand stays muted, and its clip brings it back at the bar'] = () => timed(at => {
    const { i, ts } = part(); C.exec('track.mute', { t: ts[0] });
    C.exec('live.scene', { i }); H.T.playing = true; at(1.5); assert.deepStrictEqual(plays(), ts.slice(1));
    C.exec('live.clip', { t: ts[0], i }); assert(M.song.tracks[ts[0]].mute, 'not at once'); at(2); assert.deepStrictEqual(plays(), ts); assert(!M.song.tracks[ts[0]].mute);
    A.live.clear(); assert(M.song.tracks[ts[0]].mute); C.exec('track.mute', { t: ts[0] });
  });
  T['live: what is played is kept bar by bar, and becomes the arrangement when it stops'] = () => timed(at => {
    const { i, ts } = part(), next = part(i + 1), before = M.song.sections;
    assert(A.live.recording() === null); assert(C.exec('live.record') !== false); assert.strictEqual(A.live.recording(), 0);
    C.exec('live.scene', { i }); H.T.playing = true; at(0.1); at(1.5); C.exec('live.scene', { i: next.i }); at(2); at(3.5);
    assert.strictEqual(A.live.recording(), 4); C.exec('live.record', { on: false });
    assert.strictEqual(A.live.recording(), null); assert.notStrictEqual(M.song.sections, before);
    const bars = M.song.sections.flatMap(x => Array(x.bars).fill(M.song.scenes.find(q => q.id === x.scene).pats));
    assert.strictEqual(bars.length, 4); for (const t of ts) assert.strictEqual(bars[1][t], A.live.own(i, t)); for (const t of next.ts) assert.strictEqual(bars[3][t], A.live.own(next.i, t));
    Doc.undo(); assert.deepStrictEqual(M.song.sections, before);
  });
  T['live: one bar is no take, and the arrangement is as it was'] = () => timed(at => {
    const before = JSON.stringify(M.song.sections); C.exec('live.record'); H.T.playing = true; at(0.1); C.exec('transport.stop');
    assert.strictEqual(A.live.recording(), null); assert.strictEqual(JSON.stringify(M.song.sections), before);
  });
  T['live: the end waits for the bar, can be taken back, and rings for a bar'] = () => timed(at => {
    const { i, ts } = part(); assert(!C.can('live.end')); C.exec('live.scene', { i }); H.T.playing = true;
    at(1.5); C.exec('live.end'); C.exec('live.end'); at(2); assert.deepStrictEqual(plays(), ts);
    at(2.5); C.exec('live.end'); C.exec('live.clip', { t: ts[1], i }); at(3); assert.deepStrictEqual(plays(), [ts[1]], 'all but one'); at(4.5); assert(A.live.now());
    C.exec('live.end'); at(5); assert.deepStrictEqual(plays(), []); assert(A.live.now());
    at(6); assert.strictEqual(A.live.now(), null);
  });
  T['live: the clips are on the pads of a controller, and the parts on its steps'] = () => timed(at => {
    V.open({ knobs: 8, pads: 32, steps: 16 }); assert(V.send({ type: 'padsMode', mode: 'clips' }));
    const list = A.live.list(), v = V.view(), k = v.pads.findIndex(p => p && p.kind === 'clip'), p = v.pads[k];
    assert.strictEqual(v.steps.filter(Boolean).length, Math.min(16, list.length)); assert.strictEqual(v.pads.findIndex(q => q && q.i === list[0]) >= 24, true, 'the first part is the top row');
    assert(V.send({ type: 'padNote', k, on: true, vel: 100 })); H.T.playing = true; assert.deepStrictEqual(plays(), [p.t]); assert.strictEqual(V.view().pads[k].state, 'on');
    at(1.5); assert(V.send({ type: 'stepToggle', s: 1 })); assert(V.view().steps[1].now); at(2); assert(V.view().steps[1].on);
    if (v.bars > 1) { V.send({ type: 'nav', to: 'later' }); assert.notStrictEqual(V.view().pads.find(Boolean)?.i, v.pads.find(Boolean).i); }
    assert(V.send({ type: 'act', what: 'end' })); V.send({ type: 'padsMode', mode: 'play' }); assert.strictEqual(V.view().bar, 0);
  });
  return T;
};
