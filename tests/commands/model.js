'use strict';
// Model a recording (ui/os/app/model-from.js) without a page or a worker: what does the work is stood in for here, so these
// hold what the commands promise. The real search is tests/model-fit.test.mjs.
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: D, S88App: A, S88: M, S88L: L } = window, state = A.modelFrom, run = (name, args) => C.exec('model.' + name, args);
  const notes = [48, 55, 60, 64].map((key, i) => ({ key, start: i, end: i + 0.9, level: -20, cents: 0, why: key === 64 ? 'short' : '', dropped: false }));
  const away = (fit, held) => ({ notes: [fit, held, fit], fit, held });
  let likely = 0.9; // (how sure the guess says it is)
  async function room(fit, test) {
    const job = require('../../ui/fit-job.js'), seen = { fits: 0 };
    const start = { values: null, away: away(6, 7), played: [] }, search = { find: async () => notes.map(n => ({ ...n })), close() {}, guess: async (samples, rate, notes, names) => names.map((name, i) => ({ name, p: i ? 0.1 : likely })),
      fit: async (model, l, held, recordings, how) => { seen.held = held; seen.recordings = recordings.length; if (how.look) return { start, best: start, heard: [] }; ++seen.fits; return fit(model, start, how); } };
    state.tools = { job, notes: { held: l => (l.length < 3 ? [] : [1]), judge: (x, sr, n) => ({ ...n, why: '' }) }, search: () => search, shapes: { of: () => null } };
    try { assert.equal(await state.load(new Float32Array(48000 * 4)), true); await test(seen); }
    finally { run('clear'); state.tools = null; }
  }
  const better = (model, start, how) => {
    const best = { values: state.tools.job.dims(model.op).map(d => d.x0), away: away(2, 3), played: [] };
    how.better({ ...best, heard: [] });
    return { start, best, heard: [] };
  };
  return {
    'model: every command has a home in the menus, and nothing is made without a recording': () => {
      for (const id of ['open', 'choose', 'record', 'note', 'use', 'guess', 'begin', 'make', 'stop', 'play', 'compare', 'keep', 'clear']) assert.match(window.S88Menu.of('model.' + id), /^Track > Sound > From a recording >/);
      for (const id of ['make', 'keep', 'play', 'choose']) assert.equal(run(id), false);
    },
    'model: every knob of a modelled instrument goes back where it came, in one step': async () => {
      const K = window.S88InstrumentKit, t = M.song.tracks.findIndex(x => x.mode < 2);
      assert.equal(C.can('instrument.reset', { t }), false); assert.match(C.whyNot('instrument.reset', { t }), /modelled/);
      C.exec('sound.put', { sound: { patch: { instrument: K.createInstrument(K.instrumentRegistry['concert-grand'].spec) } } }, { at: { track: t } });
      const controls = () => JSON.stringify(M.song.tracks[t].patch.instrument.controls), as = controls();
      C.exec('patch.set', { fields: [[['instrument', 'controls', 'decay'], 12]] }, { at: { track: t } });
      const turned = controls(), n = D.history.length; assert.notEqual(turned, as);
      assert.equal(C.exec('instrument.reset', { t }), true); assert.equal(controls(), as); assert.equal(D.history.length, n + 1);
      C.exec('edit.undo'); assert.equal(controls(), turned);
    },
    'model: a file is the recording, in one channel and no longer than three minutes, and one that is no sound says so': () => room(better, async () => {
      const wav = (rate, secs) => { const n = rate * secs, b = Buffer.alloc(44 + n * 2, 1); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; };
      const Host = window.S88Host, song = JSON.stringify(M.song), key = Host.hold(new File([wav(8000, 200)], 'secret.wav')); let quiet = 0; state.room = { quiet: () => { ++quiet; } };
      try { assert.equal(await run('choose', { file: key }), true); } finally { state.room = null; Host.letGo(key); }
      assert.equal(quiet, 1); assert.equal(state.samples.length, 180 * 48000); assert.equal(state.cut, true); assert.equal(state.notes.length, 4);
      assert.equal(await run('choose', { data: wav(44100, 1).toString('base64'), name: 'x.wav' }), true); assert.equal(state.samples.length, 48000); assert.equal(state.cut, false);
      assert.equal(await run('choose', { data: Buffer.from('no').toString('base64'), name: 'no.wav' }), false); assert.equal(state.error, 'unreadable'); assert.equal(state.samples.length, 48000);
      assert.equal(run('choose', { file: key }), false); assert.equal(JSON.stringify(M.song), song); assert.ok(!JSON.stringify(C.log || []).includes('secret'));
    }),
    'model: a recording is no edit, and what is kept is one undo with where it came from': () => room(better, async seen => {
      const t = M.song.tracks.findIndex(x => x.mode === 0);
      A.U.track = t;
      const song = JSON.stringify(M.song), n = D.history.length;
      assert.ok(state.model && state.start);
      assert.equal(await run('begin', { name: 'Nylon guitar' }), true);
      assert.equal(await run('make'), true);
      assert.deepEqual([seen.fits, seen.held, seen.recordings], [1, [1], 3]);
      assert.deepEqual(state.nearness(), { judged: true, now: 3, was: 7 });
      assert.equal(JSON.stringify(M.song), song);
      await run('keep', { name: 'Attic guitar' });
      const patch = M.song.tracks[t].patch;
      assert.equal(D.history.length, n + 1);
      assert.equal(patch.name, 'Attic guitar');
      assert.equal(patch.from, 'Modelled from a recording of 3 notes, C3 to C4, starting from Nylon guitar');
      assert.equal(patch.ops[0].type, 'GUITAR');
      assert.ok(JSON.stringify(M.song).length < song.length + 20000, 'no recording in the song');
      assert.ok(L.user.patches.some(p => p.name === 'Attic guitar'));
      assert.equal(state.name(), 'My nylon guitar');
      C.exec('edit.undo');
      assert.equal(JSON.stringify(M.song), song);
      // on a row of drums it gets a track of its own, and that is one undo too
      A.U.track = M.song.tracks.findIndex(x => x.mode === 3);
      assert.ok(A.U.track >= 0);
      const count = M.song.tracks.length;
      await run('keep', { name: 'Loft guitar' });
      assert.equal(M.song.tracks.length, count + 1);
      assert.equal(M.song.tracks[count].patch.name, 'Loft guitar');
      C.exec('edit.undo');
      assert.equal(JSON.stringify(M.song), song);
    }),
    'model: a guess that is not sure asks, with four to press, until the person says': async () => {
      likely = 0.79;
      try {
        await room(better, async () => {
          assert.equal(state.guesses.length, 4);
          assert.equal(state.model, null);
          assert.equal(state.start, null);
          assert.equal(state.best, null);
          assert.equal(state.unsure(), true);
          await run('begin', { name: state.guesses[2].model.name });
          assert.deepEqual([state.model.name, state.unsure()], [state.guesses[2].model.name, false]);
        });
      } finally { likely = 0.9; }
      await room(better, async () => assert.equal(state.unsure(), false));
    },
    'model: a corrected or dropped note starts the judging again': () => room(better, async () => {
      await run('make');
      assert.equal(state.made, true);
      assert.equal(run('note', { n: 0, key: 300 }), false);
      assert.equal(run('note', { n: 0, start: 3.9, end: 9 }), false);
      assert.equal(state.made, true);
      assert.equal(run('note', { n: 0, key: 47 }), true);
      assert.deepEqual([state.notes[0].key, state.made], [47, false]);
      run('use', { n: 1, on: false });
      assert.equal(state.usable().length, 2);
      assert.equal(state.held().length, 0);
      assert.equal(run('use', { n: 3 }), false); // (it is too short)
    }),
    'model: Stop keeps the best so far, and a failure is said': async () => {
      let told;
      await room((model, start, how) => new Promise(ok => { const got = better(model, start, how); told = how; how.stop.addEventListener('abort', () => ok(got)); }), async () => {
        const going = run('make');
        assert.equal(state.busy, 'fitting');
        assert.equal(state.best.away.held, 3); // (to be heard at once)
        assert.equal(run('keep'), false);
        assert.equal(run('stop'), true);
        assert.equal(await going, true);
        assert.deepEqual([state.made, state.busy, told.stop.aborted], [true, '', true]);
      });
      await room(() => { throw new Error('note 2'); }, async () => {
        assert.equal(await run('make'), false);
        assert.deepEqual([state.error, state.notes[2].why], ['note', 'unpitched']);
      });
    },
    'model: held-out note protects the library setting, and Stop/Keep cannot race': async () => {
      // If the search result is worse on the held-out note, the library setting wins.
      await room((model, start, how) => {
        const worse = { values: state.tools.job.dims(model.op).map(d => d.x0), away: away(1, 9), played: [] };
        how.better({ ...worse, heard: [] });
        return { start, best: worse, heard: [] };
      }, async () => {
        assert.equal(await run('make'), true);
        assert.equal(state.best.values, null);
        assert.deepEqual(state.nearness(), { judged: true, now: 7, was: 7 });
      });
      // state.made and state.best are committed before state.busy clears on Stop/finish.
      await room(better, async () => {
        let sawRace = false;
        const was = state.changed;
        state.changed = () => { if (state.busy === '' && !state.made) sawRace = true; was(); };
        await run('make');
        state.changed = was;
        assert.equal(sawRace, false);
        // Whitespace-only name falls back to state.name().
        await run('keep', { name: '   ' });
        assert.ok(state.kept.startsWith('My '));
      });
    },
    'model: bad trim, pitch re-detection, wrong-note index in guess, and worker cleanup': async () => {
      const job = require('../../ui/fit-job.js');
      let closed = 0, workersAsked = [];
      const perm = [64, 72, 48, 55].map((key, i) => ({ key, start: i, end: i + 0.9, level: -20, cents: 0, why: '', dropped: false }));
      const start = { values: null, away: away(6, 7), played: [] };
      const judged = [];
      const search = {
        find: async () => perm.map(n => ({ ...n })),
        close() { ++closed; },
        guess: async () => [{ name: 'Nylon guitar', p: 1 }],
        fit: async () => { throw new Error('note 1'); }
      };
      state.tools = {
        job,
        notes: { held: l => (l.length < 3 ? [] : [1]), judge: (x, sr, n) => { judged.push(n.key); return { ...n, key: n.key ?? 60, why: '' }; } },
        search: w => { workersAsked.push(w); return search; },
        shapes: { of: () => null }
      };
      try {
        // 'note 1' is the second of the notes that were sent
        assert.equal(await state.load(new Float32Array(48000 * 5)), false);
        assert.equal(workersAsked[0], 1, 'finding uses one worker');
        assert.equal(state.notes[1].why, 'unpitched', 'the note the fitter named');
        assert.equal(state.notes[2].why, '');
        // NaN trim is rejected; normal trim on auto-detected note passes key=null to judge; hand-set pitch is kept.
        assert.equal(C.get('model.note').run(C.ctx(), { n: 0, start: Number.NaN }), false);
        assert.equal(run('note', { n: 0, end: 0.7 }), true);
        assert.equal(judged.at(-1), null);
        assert.equal(run('note', { n: 0, key: 62 }), true);
        assert.equal(run('note', { n: 0, end: 0.6 }), true);
        assert.equal(judged.at(-1), 62);
        // discard/clear immediately closes active workers and stops playback.
        let stoppedAudio = false, rejectFit;
        state.room = { play: a => { if (a?.on === false) stoppedAudio = true; } };
        search.fit = () => new Promise((_, no) => { rejectFit = no; });
        search.close = () => { ++closed; rejectFit?.(new DOMException('Stopped', 'AbortError')); };
        closed = 0;
        const going = run('begin', { name: 'Nylon guitar' });
        for (let i = 0; i < 100 && state.busy !== 'looking'; ++i) await Promise.resolve(); // (it reads the library first)
        assert.equal(state.busy, 'looking');
        run('clear');
        assert.ok(closed >= 1, 'active workers closed immediately on clear');
        assert.equal(stoppedAudio, true);
        assert.equal(await going, false);
      } finally {
        state.room = null;
        run('clear');
        state.tools = null;
      }
    }
  };
};
