'use strict';
// The notes sung in a recording (ui/os/app/sung.js), against a small fake of the engine's ear: it answers sungFind and
// sungState in the shape docs/PITCH.md's two halves agreed on. What is heard is not tested here.
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Sung: N, S88Schema: Schema } = window;
  const RATE = 48000, MEDIA = 77, t = 0;
  const f = s => Math.round(s * RATE), found = [[0, 0.5, 59.8], [0.5, 1, 62.3], [1.5, 2, 63.9], [2, 2.5, 66.8]].map(([a, b, was]) => ({ a: f(a), b: f(b), was }));
  const answer = more => ({ ok: true, notes: found, curve: { hop: 240, from: 0, semis: Array.from({ length: 800 }, (_, i) => { const n = found.find(q => i * 240 >= q.a && i * 240 < q.b); return n ? n.was : null; }), loud: Array.from({ length: 800 }, (_, i) => i < 200 ? -30 : -10) }, sure: 0.9, chords: 0.05, ...more });
  /** a song with one recording, and an engine that answers this */
  const rig = (reply = () => answer(), clip = {}) => {
    const call = M.call, takes = M.takes, asked = [];
    M.takes = [{ id: MEDIA, kind: 'AUDIO', name: 'VOICE', rate: RATE, frames: f(4) }];
    M.call = (id, ...a) => { if (id === 'sungFind') { asked.push(a[0]); return Promise.resolve(reply(a[0])); } if (id === 'sungState') return Promise.resolve({ ready: true, making: [] }); return call(id, ...a); };
    C.exec('track.select', { t });
    const s = JSON.parse(JSON.stringify(M.song)); Object.assign(s, { bpm: 120, key: 0, scale: 'MAJOR', tuning: null, tempo: [], swell: 0 }); s.tracks[t] = { ...s.tracks[t], name: 'VOICE', mode: 4, tuning: null, clips: [{ media: MEDIA, at: 16, lock: 0, ...clip }] };
    assert(A.setSong(s, null, { quiet: true, label: 'TEST' })); A.sung.of(MEDIA).curve = null; delete A.sung.of(MEDIA).asked; window.S88State.U.sung = null; window.S88State.U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
    return { asked, off: () => { M.call = call; M.takes = takes; } };
  };
  const clip = (k = 0) => M.song.tracks[t].clips[k], notes = () => N.notes(clip()), pitches = () => notes().map(N.pitch), run = (id, a) => C.exec(id, a || {});
  const steps = () => doc.history.length, valid = () => assert.deepEqual(Schema.validate(M.song), []);
  const with1 = (name, fn, ...how) => async () => { const r = rig(...how); try { await fn(r); } finally { r.off(); } };
  const ready = fn => with1('', async r => { await run('sung.find'); await fn(r); });
  return {
    'sung: finds the notes, once, as one step, and undo takes them away': with1('', async r => {
      const n0 = steps(); await run('sung.find');
      assert.deepEqual(r.asked, [{ media: MEDIA, from: 0, len: f(4) }]); assert.deepEqual(notes(), found); assert.equal(steps(), n0 + 1); valid();
      doc.undo(); assert(!('sung' in clip())); doc.redo(); assert.equal(notes().length, 4);
      assert.equal(await A.sung.curve(clip()), false, 'its curve is known');
    }),
    'sung: a pitch is heard, and a note as it was tuned, once the engine has made it': ready(async () => {
      const { ear } = window.S88Host, hz = p => 440 * 2 ** ((p - 69) / 12), before = JSON.stringify(M.song);
      await C.exec('sung.hear', { t, note: 1 }); assert(Math.abs(ear.sound.tones[0].hz - hz(62.3)) < .01); assert.equal(JSON.stringify(M.song), before);
      await C.exec('sung.hear', { t, key: 69 }); assert(Math.abs(ear.sound.tones[0].hz - hz(69)) < .01);
      assert.equal(C.exec('sung.hear', { t, note: 99 }), false); assert.equal(C.exec('sung.hear', { t }), false);
      // the part comes before it is asked for, or after
      const data = new Float32Array(65536 * 2).fill(.25), part = () => { ear.parts({ media: MEDIA, sung: JSON.parse(JSON.stringify(clip().sung)) }, 0, data); };
      await C.exec('sung.hear', { t, note: 0 }); run('sung.move', { notes: [0], by: 1 }); part(); assert(ear.sound.tones, 'not before it is let go');
      assert.equal(await C.exec('sung.hear', { t, note: 0, voice: true }), true); assert(ear.sound.left.length > 0 && ear.sound.left.every(v => v === .25)); assert.equal(ear.sound.gain, .65);
      run('sung.move', { notes: [0], by: 1 }); const asked = C.exec('sung.hear', { t, note: 0, voice: true }); ear.sound = null;
      ear.parts({ media: MEDIA, sung: { notes: [] } }, 0, data); assert.equal(ear.sound, null, 'what it was before is not heard'); part(); assert.equal(await asked, true); assert(ear.sound.left);
      const never = C.exec('sung.hear', { t, note: 0, voice: true }); H.wait(700); assert.equal(await never, false); C.exec('library.hush');
    }),
    'sung: an engine that cannot listen says so and nothing changes': async () => {
      for (const reply of [() => true, () => null, () => { throw new Error('no'); }]) { const r = rig(reply); try { const n0 = steps(); await assert.rejects(async () => run('sung.find')); assert.equal(steps(), n0); assert(A.sung.of(MEDIA).why); } finally { r.off(); } }
      const call = M.call; M.call = () => true; assert.equal(await A.sung.able(), false); M.call = call;
    },
    'sung: chords and silence are refused in a sentence': async () => {
      let r = rig(() => answer({ chords: 0.9 })); try { await assert.rejects(async () => run('sung.find'), /chords/); assert(!clip().sung); } finally { r.off(); }
      r = rig(() => answer({ notes: [] })); try { await assert.rejects(async () => run('sung.find'), /No notes/); } finally { r.off(); }
    },
    'sung: a listen can be stopped, and a clip that has gone gets nothing': async () => {
      let let1; const r = rig(() => new Promise(ok => { let1 = () => ok(answer()); }));
      try {
        assert(!C.when('sung.stop', {})); const p = run('sung.find'); assert(C.when('sung.stop', {})); run('sung.stop'); await p; let1(); await 0; assert(!clip().sung);
        const q = run('sung.find'); run('clip.remove', { k: 0 }); let1(); await q; assert.equal(M.song.tracks[t].clips.length, 0);
      } finally { r.off(); }
    },
    'sung: a very long recording is heard only where the clip plays': with1('', async r => { M.takes[0].frames = f(2000); await run('sung.find'); assert.deepEqual(r.asked[0], { media: MEDIA, from: f(100), len: f(30) }); }, undefined, { from: f(100), len: f(30) }),
    'sung.snap: to the key, a scale or a semitone, by an amount': ready(() => {
      const n0 = steps(); run('sung.snap'); assert.deepEqual(pitches(), [60, 62, 64, 67]); assert.equal(steps(), n0 + 1); valid(); doc.undo();
      run('sung.snap', { to: 'scale', key: 0, scale: 'MINOR' }); assert.deepEqual(pitches(), [60, 62, 63, 67]); doc.undo();
      run('sung.snap', { to: 'semitone', amount: 50, notes: [1] }); assert.deepEqual(pitches(), [59.8, 62.15, 63.9, 66.8]); assert(!C.can('sung.snap', { to: 'nowhere' })); assert(!C.can('sung.snap', { scale: 'constructor' }));
    }),
    'sung.snap: in the song’s own tuning': ready(() => {
      const quarter = Array.from({ length: 24 }, (_, i) => (i + 1) * 50); H.write(s => { s.tuning = { name: '24', scale: quarter, root: 60 }; });
      run('sung.snap'); assert.deepEqual(pitches(), [60, 62.5, 64, 67]); H.write(s => { s.tuning = null; });
    }),
    'sung.move: semitones, cents, steps of the scale, a pitch, and a drag that begins again from where it was': ready(() => {
      assert(!C.can('sung.move', { by: 1 }), 'nothing is chosen'); run('sung.select', { notes: [0, 1] }); assert.deepEqual(A.sung.chosen(C.ctx(), {}), [0, 1]);
      const was = notes().slice(), n0 = steps(); for (const by of [1, 2, 3]) C.exec('sung.move', { by, snap: 'key', was }, { merge: 'drag1' }); assert.deepEqual(pitches(), [62, 65, 63.9, 66.8]); assert.equal(steps(), n0 + 1, 'a drag is one step');
      C.exec('sung.move', { by: 0, was }, { merge: 'drag1' }); assert.deepEqual(notes(), was);
      run('sung.move', { notes: [2], cents: 10 }); assert.equal(pitches()[2], 64); run('sung.move', { notes: [2], steps: 1 }); assert.equal(pitches()[2], 65); run('sung.move', { notes: 'all', to: 57 }); assert.deepEqual(pitches(), [57, 57, 57, 57]);
    }),
    'sung.set and sung.reset': ready(() => {
      run('sung.set', { notes: [1], drift: 0, vib: 150, bend: 20, gain: -3, throat: 2 }); assert.deepEqual(notes()[1], { ...found[1], drift: 0, vib: 150, bend: 20, gain: -3, throat: 2 }); valid();
      assert(!C.can('sung.set', {}));
      run('sung.set', { vib: 0 });
      assert(notes().every(n => n.vib === 0), 'none chosen: all of them');
      run('sung.snap');
      run('sung.time', { notes: [1], end: 23 });
      const changed = notes(), before = steps();
      assert(!C.can('sung.reset', {}));
      assert(!C.can('sung.reset', { notes: [] }));
      assert(!C.can('sung.reset', { notes: 'typo' }));
      run('sung.select', { notes: [1] });
      run('sung.reset');
      assert.deepEqual(notes(), [changed[0], found[1], ...changed.slice(2)]);
      assert.equal(steps(), before + 1);
      doc.undo(); assert.deepEqual(notes(), changed);
      run('sung.select', { notes: [0, 2] });
      run('sung.reset');
      assert.deepEqual(notes(), [found[0], changed[1], found[2], changed[3]]);
      run('sung.reset', { notes: 'all' });
      assert.deepEqual(notes(), found);
    }),
    'sung.reset: all restores only the notes played by a trimmed clip': ready(() => {
      run('sung.snap');
      const before = notes();
      run('clip.split', { k: 0, at: 20 });
      run('sung.reset', { k: 0, notes: 'all' });
      assert.deepEqual(notes(), [found[0], ...before.slice(1)]);
      assert.deepEqual(N.notes(clip(1)), before);
    }),
    'sung.find: warn only when another listen replaces edits': ready(async () => {
      const changed = () => A.sung.replacesEdits(clip());
      assert(!changed());
      for (const [id, args] of [
        ['sung.snap', {}], ['sung.set', { gain: -4 }], ['sung.time', { notes: [1], end: 23 }],
        ['sung.split', { notes: [0] }], ['sung.join', { notes: [0, 1] }],
        ['sung.remove', { notes: [2] }],
      ]) {
        run(id, args);
        assert(changed(), id);
        doc.undo();
        assert(!changed(), 'undo ' + id);
      }
      run('sung.set', { notes: [0], throat: 3 });
      const edited = notes();
      await run('sung.find');
      assert.deepEqual(notes(), found);
      assert(!changed());
      doc.undo();
      assert.deepEqual(notes(), edited);
      assert(changed());
    }),
    'sung.time and sung.quantise: on the song, in sixteenths': ready(() => {
      const at = i => A.sung.spans(clip(), A.sung.geo(C.ctx(), clip()), notes()[i])[0].map(v => Math.round(v * 100) / 100);
      assert.deepEqual(at(2), [28, 32]); run('sung.time', { notes: [2], start: 26 }); assert.deepEqual(at(2), [26, 32]); run('sung.time', { notes: [2, 3], by: 1 }); assert.deepEqual([at(2), at(3)], [[27, 33], [33, 37]]); valid();
      run('sung.quantise', { grid: 4 }); assert.deepEqual([at(0), at(2)], [[16, 20], [28, 32]]); run('clip.reverse', { k: 0 }); assert(!C.can('sung.quantise')); 
      const [s0] = at(3); run('sung.time', { notes: [3], start: s0 + 1 }); assert.equal(at(3)[0], s0 + 1, 'backwards, its start is still its start');
    }),
    'sung.split, join and remove': ready(() => {
      run('sung.split', { notes: [1], at: 22 }); assert.deepEqual(notes().slice(1, 3).map(n => [n.a, n.b, n.was]), [[f(0.5), f(0.75), 62.3], [f(0.75), f(1), 62.3]]); assert.deepEqual(A.sung.chosen(C.ctx(), {}), [1, 2]);
      run('sung.join'); assert.deepEqual(notes(), found); run('sung.remove', { notes: [0, 3] }); assert.deepEqual(notes(), found.slice(1, 3)); run('sung.remove', { notes: 'all' }); assert(!clip().sung); valid();
    }),
    'sung.notes: on a new track, and in the place of what another plays': ready(async () => {
      const n = M.song.tracks.length, n0 = steps(); const r = await run('sung.notes', { name: 'Tune' }); assert.equal(M.song.tracks.length, n + 1); assert.equal(steps(), n0 + 1); assert.equal(r.notes, 4); valid();
      const written = k => window.S88Score.fromSong(M.song).parts.find(p => p.t === k).notes.map(q => [q.t, q.n]), want = [[4, 60], [5, 62], [7, 64], [8, 67]];
      assert.deepEqual(written(n).slice(0, 4), want); const v = window.S88Score.fromSong(M.song).parts.find(p => p.t === n).notes; assert(v[0].v < v[3].v, 'louder is harder'); doc.undo(); assert.equal(M.song.tracks.length, n);
      const to = M.song.tracks.findIndex(q => q.mode === 0 || q.mode === 1); await run('sung.notes', { to }); assert.equal(M.song.tracks.length, n); assert.deepEqual(written(to).slice(0, 4), want); valid();
    }),
    'sung.match: the notes another track plays with them': ready(async () => {
      await run('sung.move', { notes: 'all', by: 3 }); await run('sung.notes'); const from = M.song.tracks.length - 1, want = pitches().map(Math.round); run('sung.reset', { notes: 'all' });
      const front = { t, k: 0 }; run('sung.match', { ...front, from }); assert.deepEqual(pitches(), want); assert(!C.can('sung.match', { ...front, from: t }), 'not to a recording');
    }),
    'sung.harmony: the same recording on a new track, a third above in the scale': ready(() => {
      const n = M.song.tracks.length, n0 = steps(); run('sung.harmony', { by: 2 }); assert.equal(M.song.tracks.length, n + 1); assert.equal(steps(), n0 + 1); const x = M.song.tracks[n].clips[0]; assert.equal(x.media, MEDIA); assert.deepEqual(x.sung.notes.map(N.pitch), [64, 65, 67, 71]); assert.deepEqual(notes(), found); valid();
    }),
    'sung: the song’s file and its text keep the notes, and an edit of the sound itself takes them along': ready(async () => {
      run('sung.snap'); run('sung.set', { notes: [0], vib: 30 }); const want = notes();
      assert.deepEqual(Schema.readSong(JSON.parse(JSON.stringify(M.song))).tracks[t].clips[0].sung.notes, want);
      const text = window.S88SongSpl.write(M.song), was = JSON.stringify(notes()); run('sung.remove', { notes: 'all' });
      const ran = await window.S88Spl.run(text, A.splHost); assert(ran.ok, ran.error); assert.equal(JSON.stringify(notes()), was, 'its text says them all');
      const edit = M.audioEdit, more = M.refreshTakes; M.audioEdit = async () => 78; M.refreshTakes = async () => { M.takes = M.takes.concat([{ ...M.takes[0], id: 78 }]); };
      try { await run('audio.edit', { op: 'GAIN' }); assert.equal(clip().media, 78); assert.deepEqual(notes(), want); await run('audio.edit', { op: 'REVERSE' }); assert.deepEqual(notes().map(n => n.b - n.a), [...want].reverse().map(n => n.b - n.a), 'turned round with the sound'); valid(); } finally { M.audioEdit = edit; M.refreshTakes = more; }
    }),
    'sung: a clip cut, copied and turned round by its own commands keeps notes that fit': ready(() => {
      run('sung.snap'); const want = notes(); run('clip.split', { k: 0, at: 20 }); assert.equal(M.song.tracks[t].clips.length, 2); for (const x of M.song.tracks[t].clips) assert.deepEqual(x.sung.notes, want);
      const plays = k => { const c = C.ctx(); return A.sung.played(c, clip(k)); }; assert.deepEqual([plays(0), plays(1)], [[0], [1, 2, 3]]); run('clip.duplicate', { k: 1 }); run('clip.reverse', { k: 2 }); assert.deepEqual(clip(2).sung.notes, want); assert.deepEqual(plays(2), [1, 2, 3]); valid();
      run('sung.move', { k: 1, notes: [2], to: 70 }); assert.equal(N.notes(clip(0))[2].to, want[2].to, 'one clip’s notes are its own');
    }),
    'sung: a comp’s part, a part of notes and a missing recording are refused in words': ready(() => {
      assert.match(C.whyNot('sung.find', { t: 1 }), /recordings/); M.takes = []; assert.match(C.whyNot('sung.find', {}), /not here/); assert(!C.can('sung.snap', {}));
    }),
  };
};
