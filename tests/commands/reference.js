'use strict';
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: D, S88App: A, S88: M } = window;
  const state = A.reference;
  const run = (name, args) => C.exec('reference.' + name, args);
  async function withRender(fn) {
    const old = A.measureMix, { purpose, target } = state;
    try { await fn(); }
    finally {
      A.measureMix = old;
      Object.assign(state, { purpose, target, monitor: null });
    }
  }
  return {
    'reference: command homes and private monitoring leave no edits': () => withRender(async () => {
      const song = JSON.stringify(M.song), n = D.history.length, hits = [];
      assert.equal(run('compare'), false);
      state.monitor = {};
      for (const name of ['choose', 'match', 'compare', 'loop', 'clear']) {
        assert.match(window.S88Menu.of('reference.' + name), /^Mix > Whole song >/);
        state.monitor[name] = async () => hits.push(name);
        assert.equal(await run(name), hits.length);
      }
      assert.equal(run('target', { value: 70 }), false);
      assert.equal(run('target', { purpose: 'club' }), true);
      assert.equal(A.smartOpts(M.song).target, -10);
      assert.equal(JSON.stringify(M.song), song);
      assert.equal(D.history.length, n);
    }),
    'reference: switch target, stop during setup, time out and report render errors': () => withRender(async () => {
      const n = D.history.length;
      let progress, signal;
      A.measureMix = (_, s, p) => {
        progress = p;
        signal = s;
        return new Promise(() => {});
      };
      const pending = run('measure');
      progress(0.32);
      assert.equal(state.progress, 32);
      assert.equal(run('target', { purpose: 'speech' }), true);
      assert.equal(state.goal(), -23);
      assert.ok(!signal.aborted);
      state.job.abort();
      assert.equal(await pending, false);
      assert.equal(state.job, null);
      assert.ok(signal.aborted);
      const stalled = run('measure');
      H.wait(60001);
      assert.equal(await stalled, false);
      assert.equal(state.error, 'timeout');
      assert.equal(state.job, null);
      A.measureMix = async () => { throw new Error('Missing take 3'); };
      assert.equal(await run('measure'), false);
      assert.equal(state.reason, 'Missing take 3');
      assert.equal(state.job, null);
      assert.equal(D.history.length, n);
    }),
    'reference: gated result, verified gain and one undo': () => withRender(async () => {
      const before = JSON.stringify(M.song), n = D.history.length;
      const gain = M.song.mix?.gain || 0;
      A.measureMix = async s => ({ lufsI: -18 + ((s.mix?.gain || 0) - gain) * 0.8,
        truePeak: -3 });
      run('target', { value: -14 });
      const job = run('measure');
      assert.equal(typeof job.then, 'function');
      assert.equal((await job).lufsI, -18);
      assert.equal(D.history.length, n);
      await run('reach');
      assert.equal(M.song.mix.gain, gain + 5);
      assert.equal(state.current().lufsI, -14);
      assert.equal(D.history.length, n + 1);
      C.exec('edit.undo');
      assert.equal(state.current(), null);
      assert.equal(JSON.stringify(M.song), before);
    }),
    'reference: silent, clipped and outdated renders cannot edit': () => withRender(async () => {
      const n = D.history.length;
      for (const r of [{ lufsI: null }, { lufsI: -14, truePeak: 1 }]) {
        A.measureMix = async () => r;
        await run('measure');
        assert.equal(await run('reach'), false);
      }
      assert.equal(D.history.length, n);
      A.measureMix = async () => ({ lufsI: -17, truePeak: -3 });
      const pending = run('measure');
      C.exec('song.master', { value: 52 });
      assert.equal(await pending, false);
      assert.equal(state.current(), null);
    })
  };
};
