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
    'clip.media: another recording in the place of a clip, which keeps its place and loudness, in one step': () => {
      const takes = M.takes; M.takes = [MEDIA, MEDIA + 1].map(id => ({ id, kind: 'AUDIO', name: 'LOOP', rate: RATE, frames: RATE * 4 }));
      try {
        const s = JSON.parse(JSON.stringify(M.song)); s.tracks[0] = { ...s.tracks[0], mode: 4, clips: [{ media: MEDIA, at: 16, gain: -6, off: 100, len: 200, hits: [5] }] };
        assert(A.setSong(s, null, { quiet: true, label: 'TEST' })); C.exec('track.select', { t: 0 });
        const clip = () => M.song.tracks[0].clips[0], was = JSON.stringify(clip()), n = doc.history.length;
        assert.equal(C.exec('clip.media', { k: 0, media: 999 }), false); assert.match(C.whyNot('clip.media', { k: 0, media: 999 }), /recording/);
        C.exec('clip.media', { k: 0, media: MEDIA + 1, name: 'OTHER' });
        assert.equal(doc.history.length, n + 1); assert.deepEqual([clip().media, clip().at, clip().gain, clip().len, clip().hits, clip().name], [MEDIA + 1, 16, -6, undefined, undefined, 'OTHER']); assert.deepEqual(Schema.validate(M.song), []);
        doc.undo(); assert.equal(JSON.stringify(clip()), was);
      } finally { M.takes = takes; }
    },
    'clip.speed: one marker, no frames and the limits of a warp': () => {
      const K = window.S88Clips, C = K.clock({ bpm: 120 });
      const take = { rate: () => RATE, len: () => RATE };
      const c = { at: 0, media: MEDIA, lock: 1, bpm: 120 };
      const one = K.atSpeed({ ...c, marks: [[6000, 1]] }, .5, take, C);
      assert.equal(K.speed(one, take, C), .5);
      const empty = { ...c, from: RATE };
      assert.equal(K.atSpeed(empty, 2, take, C), empty);
      for (const [rate, bpm, value, frames] of [
        [96000, 20, 16, 96000], [11025, 240, 1 / 16, 11025],
        [48000, 120, 16, 5], [48000, 300, 1 / 16, 172800000],
      ]) {
        const t = { rate: () => rate, len: () => frames };
        assert.equal(K.atSpeed(c, value, t, K.clock({ bpm })), c);
      }
      const warped = { ...c, marks: [[0, 0], [100, 1], [48000, 8]] };
      assert.equal(K.atSpeed(warped, 1 / 16, take, C), warped);
    },
    'clip.speed: the command refuses a dropped mark and shorter loops fit both fades': () => {
      const takes = M.takes, song = M.song;
      M.takes = [{ id: MEDIA, kind: 'AUDIO', name: 'LOOP', rate: 96000, frames: 96000 }];
      try {
        const s = JSON.parse(JSON.stringify(song));
        Object.assign(s, { bpm: 20, tempo: [], swell: 0 });
        const c = { at: 0, media: MEDIA, lock: 1, bpm: 120, loops: 4, fadeOut: 192000 };
        Object.assign(s.tracks[0], { mode: 4, clips: [c] });
        doc.load(s);
        C.exec('track.select', { t: 0 });
        assert(!C.can('clip.speed', { k: 0, value: 16 }));
        assert(C.can('clip.speed', { k: 0, value: 12 }));
        C.exec('clip.set', { k: 0, set: { loops: 1 } });
        assert.equal(M.song.tracks[0].clips[0].fadeOut, 96000);
      } finally { M.takes = takes; doc.load(song); }
    },
    'clip.speed: trims fit both fades inside a single or looped run': () => {
      const K = window.S88Clips, C = K.clock({ bpm: 120 });
      const t = { rate: () => RATE, len: () => 2 * RATE };
      const c = { at: 0, media: MEDIA, lock: 0, fadeIn: 38400, fadeOut: 38400 };
      for (const loops of [1, 4]) {
        const x = loops === 1 ? c : { ...c, loops, fadeOut: 4 * RATE };
        const n = loops === 1 ? 8 : 16;
        const start = K.trimStart(x, 16 * loops - n, t, C), end = K.trimEnd(x, n, t, C);
        for (const y of [start, end]) assert.equal(y.fadeIn + y.fadeOut, n * 6000);
      }
    },
    'film: a torn row, a held block and a smear are ways to come in, and a scene in a picture goes round after some beats': () => {
      C.exec('film.load', { film: { scenes: [{ name: 'A', bars: 4, objects: [] }, { name: 'B', bars: 4, objects: [{ kind: 'SCENE', scene: 'x', every: 8 }] }] } });
      for (const mode of ['ROW TEAR', 'BLOCK HOLD', 'SIGNAL SMEAR']) { C.exec('film.change', { i: 1, set: { mode, beats: 2, amount: .5 } }); assert.equal(M.song.film.scenes[1].trans.mode, mode); }
      assert(!C.can('film.change', { i: 1, set: { mode: 'NO SUCH' } })); assert.deepEqual(Schema.validate(M.song), []);
    },
  };
};
