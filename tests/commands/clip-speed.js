'use strict';
// A clip played as tape at another speed (clip.speed), and the pictures that are printed into others. No engine: what is heard is
// in tests/clips.test.mjs.
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Schema: Schema } = window, RATE = 48000, MEDIA = 78;
  return {
    'clip.speed: a clip is longer or shorter by its speed, in one step, and what is out of reach is refused': () => {
      const takes = M.takes; M.takes = [{ id: MEDIA, kind: 'AUDIO', name: 'LOOP', rate: RATE, frames: RATE * 4 }];
      try {
        C.exec('track.select', { t: 0 });
        const s = JSON.parse(JSON.stringify(M.song)); Object.assign(s, { bpm: 120, tempo: [], swell: 0 }); s.tracks[0] = { ...s.tracks[0], mode: 4, clips: [{ media: MEDIA, at: 0, lock: 1, bpm: 120 }] };
        assert(A.setSong(s, null, { quiet: true, label: 'TEST' })); window.S88State.U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
        const clip = () => M.song.tracks[0].clips[0], was = JSON.stringify(clip()), n = doc.history.length;
        C.exec('clip.speed', { k: 0, value: .5 });
        assert.equal(doc.history.length, n + 1); assert.equal(clip().mode, 'REPITCH'); assert.deepEqual(clip().marks.map(q => q[1]), [0, 64]);
        C.exec('clip.reverse', { k: 0 }); C.exec('clip.speed', { k: 0, value: 2 });
        assert.deepEqual([clip().marks.at(-1)[1], clip().rev], [16, 1], 'the speed is from the recording, and not from the last speed'); assert.deepEqual(Schema.validate(M.song), []);
        assert(!C.can('clip.speed', { k: 0, value: 40 })); assert(!C.can('clip.speed', { k: 0, value: 0 }));
        while (doc.history.length > n) doc.undo(); assert.equal(JSON.stringify(clip()), was);
      } finally { M.takes = takes; }
    },
    'film: a torn row, a held block and a smear are ways to come in, and a scene in a picture goes round after some beats': () => {
      C.exec('film.load', { film: { scenes: [{ name: 'A', bars: 4, objects: [] }, { name: 'B', bars: 4, objects: [{ kind: 'SCENE', scene: 'x', every: 8 }] }] } });
      for (const mode of ['ROW TEAR', 'BLOCK HOLD', 'SIGNAL SMEAR']) { C.exec('film.change', { i: 1, set: { mode, beats: 2, amount: .5 } }); assert.equal(M.song.film.scenes[1].trans.mode, mode); }
      assert(!C.can('film.change', { i: 1, set: { mode: 'NO SUCH' } })); assert.deepEqual(Schema.validate(M.song), []);
    },
  };
};
