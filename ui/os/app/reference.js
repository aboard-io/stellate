// Only Reach changes the document. Files and playback belong to the room.
// No file, name or PCM ever goes through the command log.
(function () {
'use strict';
const M = window.S88, C = window.S88C, A = window.S88App;
/** Playing notes which pattern each track is on. Nobody hears that, so a measurement stands. */
const playingOnly = ops => ops?.length > 0 && ops.every(q =>
  q.path.length === 3 && q.path[0] === 'tracks' && q.path[2] === 'cur');
const presets = { streaming: -14, club: -10, speech: -23, album: -19 };
const state = {
  presets, target: null, purpose: 'streaming', job: null, pending: null, error: '', reason: '', progress: 0, trial: 0,
  reading: null, measured: null, base: null, monitor: null, changed: () => {},
  current: () => state.measured === M.song ? state.reading : null,
  goal: () => state.target ?? presets.streaming
};
A.reference = state;

function target(_, { purpose = 'custom', value }) {
  const level = purpose === 'custom' ? value : presets[purpose];
  if (!Number.isFinite(level) || level < -40 || level > -5) return false;
  state.error = '';
  if (state.trial && level !== state.goal()) state.job?.abort();
  state.target = level;
  state.purpose = purpose;
  state.changed();
  return true;
}

async function measure(c, apply) {
  if (state.job || !A.measureMix) return false;
  const song = c.s, job = new AbortController();
  // Stop also releases the UI during setup, before a worker even exists.
  const stopped = new Promise(resolve => job.signal.addEventListener('abort',
    () => resolve(null), { once: true }));
  let timeout;
  function progress(p) {
    if (job.signal.aborted || state.job !== job) return;
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      state.error = 'timeout';
      job.abort();
    }, 60000);
    state.progress = Math.min(99, Math.floor(100 * p));
    state.advanced?.();
  }
  function render(source, trial = 0) {
    state.trial = trial;
    progress(0);
    return Promise.race([A.measureMix(source, job.signal, progress), stopped]);
  }
  const valid = () => M.song === state.base && !job.signal.aborted;
  state.base = song;
  state.job = job;
  state.reason = '';
  state.progress = 0;
  state.error = '';
  state.changed();
  try {
    let reading = apply && state.current() || await render(song);
    if (!valid()) return false;
    if (!reading) { state.error = 'failed'; return false; }
    state.reading = reading;
    state.measured = M.song;
    if (!Number.isFinite(reading.lufsI)) { state.error = 'silent'; return false; }
    if (!apply) return reading;

    // Gain precedes a nonlinear chain. Check candidate gains on copies before
    // dispatching one edit. Never keep pushing into a saturated limiter.
    const goal = state.goal();
    let gain = song.mix?.gain || 0, slope = 1;
    for (let i = 0; i < 3 && Math.abs(goal - reading.lufsI) > 0.2; i++) {
      const next = Math.round((gain + (goal - reading.lufsI) / slope) * 100) / 100;
      if (Math.abs(next) > 24) break;
      const copy = { ...song, mix: { ...M.MIX_DEFAULTS(), ...song.mix, gain: next } };
      const trial = await render(copy, i + 1);
      if (!valid()) return false;
      if (!Number.isFinite(trial?.lufsI)) { state.error = 'limited'; return false; }
      slope = (trial.lufsI - reading.lufsI) / (next - gain);
      reading = trial;
      gain = next;
      if (slope < 0.15) break;
    }
    if (Math.abs(goal - reading.lufsI) > 0.2 || reading.truePeak > 0) {
      state.error = reading.truePeak > 0 ? 'over' : 'limited';
      return false;
    }
    if (gain === (song.mix?.gain || 0)) return [];
    const ops = A.mixOps(song, { gain });
    // The graph dispatches the returned ops after this promise resolves.
    state.pending = { op: ops[0], reading };
    return ops;
  } catch (err) {
    if (valid()) {
      state.error = 'failed';
      state.reason = err?.message || String(err);
    }
    return false;
  } finally {
    clearTimeout(timeout);
    state.trial = 0;
    state.job = null;
    if (M.song !== state.base) state.error = 'changed';
    state.changed();
  }
}
window.S88Doc.listeners.push((_, ops) => {
  const next = state.pending;
  state.pending = null;
  if (next && ops.length === 1 && ops[0] === next.op) {
    state.measured = M.song;
    state.reading = next.reading;
    state.changed();
  } else if (playingOnly(ops)) {
    if (state.job) state.base = M.song;
    if (state.reading) state.measured = M.song;
  } else {
    state.job?.abort();
    state.measured = state.reading = null;
    state.error = '';
  }
});

const screen = S88L10n.t('ui-reference-open-whole-song-in-mix-to-notice');
function monitor(id, label, tip, args) {
  return { id: 'reference.' + id, icon: 'reference', writes: [], screen,
    label, tip, args, when: () => !!state.monitor, whyNot: screen,
    run: (_, a) => state.monitor[id](a) };
}
C.defs('mix', [
  { id: 'reference.open', copyKeys: 'lt', icon: 'reference',
    args: {}, writes: [],
    screen: S88L10n.t('command-reference-open-screen'), run: () => state.open ? state.open() : false },
  { id: 'reference.target', copyKeys: 'lt', icon: 'reference',

    args: { purpose: 'str?', value: 'num?' }, writes: [], run: target },
  { id: 'reference.measure', copyKeys: 'lt', icon: 'reference',
    screen: S88L10n.t('command-reference-measure-screen'),
    args: {}, writes: [], run: c => measure(c, false) },
  { id: 'reference.reach', copyKeys: 'lt', icon: 'reference',
    screen: S88L10n.t('command-reference-reach-screen'), args: {}, writes: ['mix'],
    run: c => measure(c, true) },
  monitor('choose', S88L10n.t('ui-reference-choose-reference-label'), S88L10n.t('ui-reference-open-a-local-file-or-use-tip'), { take: 'int?' }),
  monitor('compare', S88L10n.t('ui-reference-switch-reference-label'), S88L10n.t('ui-reference-switch-between-mine-and-reference-tip'), { on: 'bool?' }),
  monitor('match', S88L10n.t('ui-reference-match-loudness-label'), S88L10n.t('ui-reference-turn-down-the-louder-side-tip'), { on: 'bool?' }),
  monitor('loop', S88L10n.t('ui-reference-loop-reference-label'), S88L10n.t('ui-reference-listen-between-two-times-in-seconds-tip'),
    { from: 'num?', to: 'num?' }),
  monitor('clear', S88L10n.t('ui-reference-remove-reference-label'), S88L10n.t('ui-reference-return-to-mine-and-release-the-tip'), {})
].map((/** @type {any} */ c) => ({ ...c, gen: () => null }))); // (a room to listen in, and renders of the whole song: no random walk)
})();
