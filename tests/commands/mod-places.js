// What a control stands for as a destination (A.destAt), and that the engine does move it: an LFO is wired to the place of a slider, and
// the sound is another. What no route can move has no destination, so the page offers none.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, T = {};
  const TRACK = 1, KIT = 0;
  /** half a second of a note */
  function heard(t, n, at = '') {
    const out = [];
    H.eng('setSong', [M.songForEngine()]);
    H.eng('allOff'); H.engAudio(at.startsWith('buses.') ? 6 : 0.8, 0);
    H.eng('noteOn', [t, n, 100]);
    H.engAudio(0.5, 0, 220, l => { for (const v of l) out.push(v); });
    H.eng('noteOff', [t, n, 64]);
    return out;
  }
  const apart = (a, b) => Math.sqrt(a.reduce((n, v, i) => n + (v - b[i]) ** 2, 0) / Math.max(1e-9, a.reduce((n, v) => n + v * v, 0)));
  T['mod: every kind of place that a chip can be put on is moved by the engine, and what it cannot move has no destination'] = () => {
    const start = JSON.stringify(M.song);
    try {
      const pad = 0, set = (at, v) => window.S88Doc.dispatch([window.S88Ops.set(at, v)]);
      set(['tracks', TRACK, 'patch'], M.patch({ ops: [M.op({ type: 'OSC', wave: 2, level: 80 })], filter: 1, cut: 80, slop: 0 }));
      set(['tracks', TRACK, 'eq', 'on'], 1);
      C.exec('insert.add', { t: TRACK, type: 'PHASER' });
      const on = `tracks.${TRACK}.`, slot = M.song.tracks[TRACK].inserts.findIndex(x => x.type === 'PHASER');
      const places = ['level', 'pan', 'sends.0', 'eq.low', 'eq.mid', 'eq.high', `inserts.${slot}.p.0`, `inserts.${slot}.mix`,
        'patch.cut', 'patch.res', 'patch.ops.0.level', 'patch.ops.0.fine', 'patch.ops.0.env.s', 'env:s'].map(k => on + k);
      const still = [];
      for (const at of [...places, 'buses.0.inserts.0.p.0', `tracks.${KIT}.kit.${pad}.strip.level`, `tracks.${KIT}.kit.${pad}.strip.pan`]) {
        const to = A.destAt(at, pad, TRACK);
        assert(to, at + ' has a destination');
        const n = to.pad >= 0 ? pad : 57, was = JSON.stringify(M.song);
        // (a drum is over before a wave has gone round: how hard it is hit moves it. A shared effect is heard only when something is sent to it)
        if (at.startsWith('buses.')) set(['tracks', TRACK, 'sends', 0], 100);
        if (at.startsWith('buses.')) heard(to.t, n, at); // (the first sound that goes to an echo finds it setting its time)
        const plain = heard(to.t, n, at);
        const same = apart(plain, heard(to.t, n, at));
        C.exec('mod.wire', to.pad >= 0 ? { src: 'VELOCITY', dst: to.id, amt: -100 } : { src: 'LFO 1', dst: to.id, amt: 60, lfo: { rate: 100 } }, { at: { track: to.t, pad: to.pad >= 0 ? to.pad : null } });
        const moved = apart(plain, heard(to.t, n, at));
        // (no two notes are quite the same: the drift of an old machine)
        if (!(moved > same * 3 + 0.01)) still.push(`${to.id} ${moved.toFixed(4)}, unmoved ${same.toFixed(4)}`);
        A.setSong(was);
      }
      assert(!still.length, 'not moved: ' + still.join(', '));
      for (const at of ['master', 'buses.0.level', 'buses.0.pan', on + 'sends.17', on + 'inserts.5.p.0', 'buses.15.inserts.0.p.0', 'buses.0.inserts.0.p.7', on + 'patch.nothing']) assert(!A.destAt(at, pad, TRACK), at + ' has none');
      set(['tracks', TRACK, 'eq', 'on'], 0);
      assert(!A.destAt(on + 'eq.mid'), 'an EQ that is off is not moved');
    } finally { A.setSong(start); }
  };
  return T;
};
