'use strict';
// Model a recording (ui/os/app/model-from.js) without a page or a worker: what does the work is stood in for here, so these
// hold what the commands promise. The real search is tests/model-fit.test.mjs.
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: D, S88App: A, S88: M, S88L: L } = window, state = A.modelFrom, run = (name, args) => C.exec('model.' + name, args);
  const notes = [48, 55, 60, 64].map((key, i) => ({ key, start: i, end: i + 0.9, level: -20, cents: 0, why: key === 64 ? 'short' : '', dropped: false }));
  const away = (fit, held) => ({ notes: [fit, held, fit], fit, held });
  async function room(fit, test) {
    const job = require('../../ui/fit-job.js'), seen = { fits: 0 };
    const start = { values: null, away: away(6, 7), played: [] }, search = { find: async () => notes.map(n => ({ ...n })), close() {}, nearest: async models => models.map((model, i) => ({ model, near: i })),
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
    }
  };
};
