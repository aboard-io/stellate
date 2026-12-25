// Only Reach changes the document. Files and playback belong to the room.
// No file, name or PCM ever goes through the command log.
(function () {
'use strict';
const M = window.S88, C = window.S88C, A = window.S88App;
const presets = { streaming: -14, club: -10, speech: -23, album: -19 };
const state = {
  presets, target: null, purpose: 'streaming', job: null, pending: null, error: '',
  reading: null, measured: null, monitor: null, changed: () => {},
  current: () => state.measured === M.song ? state.reading : null,
  goal: () => state.target ?? presets.streaming
};
A.reference = state;

function target(_, { purpose = 'custom', value }) {
  const level = purpose === 'custom' ? value : presets[purpose];
  if (!Number.isFinite(level) || level < -40 || level > -5 || state.job) return false;
  state.error = '';
  state.target = level;
  state.purpose = purpose;
  state.changed();
  return true;
}

async function measure(c, apply) {
  if (state.job || !A.measureMix) return false;
  const song = c.s, job = new AbortController();
  const goal = state.goal();
  const valid = () => M.song === song && !job.signal.aborted;
  state.job = job;
  state.error = '';
  state.changed();
  try {
    let reading = apply && state.current() || await A.measureMix(song, job.signal);
    if (!valid() || !reading) return false;
    state.reading = reading;
    state.measured = song;
    if (!Number.isFinite(reading.lufsI)) { state.error = 'silent'; return false; }
    if (!apply) return reading;

    // Gain precedes a nonlinear chain. Check candidate gains on copies before
    // dispatching one edit. Never keep pushing into a saturated limiter.
    let gain = song.mix?.gain || 0, slope = 1;
    for (let i = 0; i < 3 && Math.abs(goal - reading.lufsI) > 0.2; i++) {
      const next = Math.round((gain + (goal - reading.lufsI) / slope) * 100) / 100;
      if (Math.abs(next) > 24) break;
      const copy = { ...song, mix: { ...M.MIX_DEFAULTS(), ...song.mix, gain: next } };
      const trial = await A.measureMix(copy, job.signal);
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
  } catch {
    if (valid()) state.error = 'failed';
    return false;
  } finally {
    state.job = null;
    if (M.song !== song) state.error = 'changed';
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
  } else {
    state.measured = state.reading = null;
    state.error = '';
  }
});

const screen = 'Open Whole song in Mix to listen in the browser.';
function monitor(id, label, tip, args) {
  return { id: 'reference.' + id, icon: 'reference', writes: [], screen,
    label, tip, args, when: () => !!state.monitor, whyNot: screen,
    run: (_, a) => state.monitor[id](a) };
}
C.defs('mix', [
  { id: 'reference.open', label: 'Finish the mix', icon: 'reference',
    args: {}, writes: [], tip: 'Check loudness and tone against a recording.',
    screen: 'Opens the Mix page.', run: () => state.open ? state.open() : false },
  { id: 'reference.target', label: 'Loudness target', icon: 'reference',
    tip: 'Choose streaming, club, speech, album or a custom value in LUFS.',
    args: { purpose: 'str?', value: 'num?' }, writes: [], run: target },
  { id: 'reference.measure', label: 'Measure the whole song', icon: 'reference',
    screen: 'Needs the export renderer.', tip: 'Measure the master offline.',
    args: {}, writes: [], run: c => measure(c, false) },
  { id: 'reference.reach', label: 'Bring to target', icon: 'reference',
    screen: 'Needs the export renderer.', args: {}, writes: ['mix'],
    tip: 'Adjust master gain without rebalancing the tracks.', run: c => measure(c, true) },
  monitor('choose', 'Choose reference', 'Open a local file or use a take.', { take: 'int?' }),
  monitor('compare', 'Switch reference', 'Switch between Mine and Reference.', { on: 'bool?' }),
  monitor('match', 'Match loudness', 'Turn down the louder side.', { on: 'bool?' }),
  monitor('loop', 'Loop reference', 'Listen between two times in seconds, or follow the song.',
    { from: 'num?', to: 'num?' }),
  monitor('clear', 'Remove reference', 'Return to Mine and release the recording.', {})
]);
})();
