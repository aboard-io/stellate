import { wave } from '../kits/publish-kit/index.mjs';

// All examples go through the same engine, at the same rate, for listening and export.
export function audioSession(session, onLevel) {
  const worker = new Worker(new URL('./render.mjs', import.meta.url), { type: 'module' });
  let serial = 0,
    context,
    playing,
    output,
    analyser,
    frame,
    level = 1;
  const samples = new Float32Array(2048);
  let sources = 0;
  function meter() {
    analyser.getFloatTimeDomainData(samples);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    onLevel(Math.min(1, peak));
    frame = requestAnimationFrame(meter);
  }
  function connect(source) {
    source.connect(output);
    if (++sources === 1) frame = requestAnimationFrame(meter);
    source.onended = () => {
      if (--sources === 0) {
        cancelAnimationFrame(frame);
        onLevel(0);
      }
    };
  }
  function volume(percent) {
    level = percent / 100;
    if (output) output.gain.setTargetAtTime(level, context.currentTime, 0.01);
  }
  const pending = new Map();
  function abort(error) {
    for (const task of pending.values()) task.reject(error);
    pending.clear();
  }
  worker.onerror = (e) => abort(new Error(e.message || 'Engine unavailable'));
  worker.onmessage = ({ data: { id, error, channels } }) => {
    const task = pending.get(id);
    pending.delete(id);
    if (error) task.reject(new Error(error));
    else task.resolve(channels);
  };
  function render(project, key, velocity) {
    return new Promise((resolve, reject) => {
      const id = ++serial;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, project, key, velocity });
    });
  }
  function unlock() {
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = level;
      analyser = context.createAnalyser();
      analyser.fftSize = samples.length;
      output.connect(analyser).connect(context.destination);
    }
    return context.resume();
  }
  function stop() {
    playing?.stop();
    playing = null;
  }
  function play(channels, preview = false) {
    const buffer = context.createBuffer(2, channels[0].length, 48000);
    channels.forEach((channel, i) => buffer.copyToChannel(channel, i));
    const source = context.createBufferSource();
    source.buffer = buffer;
    connect(source);
    if (!preview) {
      stop();
      playing = source;
    }
    const start = context.currentTime;
    source.start(start);
    return () => context.currentTime - start;
  }
  // Count-in and capture use the audio clock even when a frame is late.
  function count(bpm) {
    const beat = 60 / bpm,
      start = context.currentTime + 0.05;
    const clicks = Array.from({ length: 20 }, (_, i) => {
      const osc = context.createOscillator(),
        gain = context.createGain(),
        at = start + i * beat;
      osc.frequency.value = i % 4 ? 800 : 1200;
      gain.gain.setValueAtTime(0.1, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
      osc.connect(gain).connect(output);
      osc.start(at);
      osc.stop(at + 0.05);
      return osc;
    });
    return {
      step: () => 4 * ((context.currentTime - start) / beat - 4),
      cancel: () => clicks.forEach((o) => o.disconnect()),
    };
  }
  session.onClose(() => {
    abort(new Error('Session closed'));
    worker.terminate();
    cancelAnimationFrame(frame);
    context?.close();
  });
  return {
    volume,
    play,
    render,
    unlock,
    stop,
    count,
    exportWave: async (song) => {
      const [left, right] = await render(song);
      return wave(left, 48000, right);
    },
  };
}
