// The sound of Model a recording (ui/room-model.js): a file or the microphone comes in, and the recorded notes and the
// model's play side by side, always both, at one loudness, so that a switch is heard at once and at the same place in the
// note. What was recorded goes from here to the workers and nowhere else.
(function () {
'use strict';
const { S88: M, S88Web: web, S88App: A } = window;
const state = A.modelFrom;
const LOUD = -20; // LUFS the notes are heard at, or less where a peak would clip

window.S88Rooms.modelAudio = changed => {
  const J = window.S88FitJob, RATE = J.RATE, MOST = 180;
  /** @type {any} */ let own = null, bus = null, mic = null, now = null;
  let model = false, ending = 0, alive = true, starting = false;
  const context = () => web?.context?.() || (own ||= new AudioContext());
  const measured = new WeakMap();
  /** its loudness and its peak, dB, once for each sound */
  function level(x) {
    if (!measured.has(x)) {
      const meter = A.referenceMath.meter(RATE, false);
      meter.push(x, x);
      let top = 1e-6;
      for (const v of x) top = Math.max(top, Math.abs(v));
      measured.set(x, { loud: meter.finish().lufsI ?? -60, top: 20 * Math.log10(top) });
    }
    return measured.get(x);
  }
  /** both at one loudness, as high as neither clips */
  function gains(sounds) {
    const l = sounds.map(level), up = Math.min(0, ...l.map(q => -1 - (q.top + LOUD - q.loud)));
    return l.map(q => 10 ** ((LOUD - q.loud + up) / 20));
  }
  function out() {
    const ac = context();
    clearTimeout(ending);
    M.start?.();
    ac.resume?.();
    // (through the page's own way to the speakers, so that what stands in for them, Listen on, is heard here too)
    bus ||= web?.compare?.(() => { hush(); bus = null; });
    if (bus) bus.reference.gain.value = 1;
    return bus ? bus.reference : ac.destination;
  }
  /** note n: the recording and the model start together, and one of them is heard */
  function begin(n, more) {
    const ac = context(), to = out(), note = state.notes[n], i = state.usable().indexOf(note);
    const theirs = i >= 0 && state.best?.played[i]?.audio, sounds = [J.cut(state.samples, note), ...(theirs && theirs.length ? [theirs] : [])];
    if (!sounds[0].length) return;
    const g = gains(sounds), t = ac.currentTime + 0.02;
    const voices = sounds.map((x, k) => {
      const buffer = ac.createBuffer(1, x.length, RATE), source = ac.createBufferSource(), gain = ac.createGain(), length = x.length / RATE;
      buffer.copyToChannel(x, 0);
      source.buffer = buffer;
      gain.gain.value = theirs && (k === 1) !== model ? 0 : g[k];
      source.connect(gain).connect(to);
      source.start(t);
      return { source, gain, level: g[k], length };
    });
    now = { n, voices, more, theirs: !!theirs, from: t };
    voices[0].source.onended = () => {
      const was = now;
      if (!was || was.voices !== voices) return;
      const all = state.notes.map((q, j) => j).filter(j => !state.notes[j].why && !state.notes[j].dropped);
      if (was.more && all.length && !document.hidden) begin(all[(all.indexOf(n) + 1) % all.length], true); else { now = null; quiet(); }
      changed();
    };
  }
  function hush() {
    const was = now, ac = was && context();
    now = null;
    for (const v of was?.voices || []) {
      v.gain.gain.setTargetAtTime(0, ac.currentTime, 0.006);
      v.source.stop(ac.currentTime + 0.05);
    }
  }
  function quiet() {
    clearTimeout(ending);
    ending = setTimeout(() => { bus?.release(); bus = null; }, 90);
  }
  async function resample(x, rate) {
    if (!x.length || rate === RATE) return x;
    const ac = new OfflineAudioContext(1, Math.max(1, Math.ceil(x.length * RATE / rate)), RATE), buffer = ac.createBuffer(1, x.length, rate), source = ac.createBufferSource();
    buffer.copyToChannel(x, 0);
    source.buffer = buffer;
    source.connect(ac.destination);
    source.start();
    return (await ac.startRendering()).getChannelData(0);
  }
  const heard = {
    get playing() { return now ? now.n : -1; }, get round() { return !!now?.more; }, get model() { return model; }, get recording() { return !!mic; }, get starting() { return starting; },
    /** where it is in the note, 0 to 1 of its length in seconds, or -1 */
    seconds: () => (now ? Math.max(0, context().currentTime - now.from) : -1),
    /** note n once, or with no n every note in turn, round and round */
    play({ n, on = n != null || !now?.more } = {}) {
      const round = n == null;
      hush();
      if (!on) { quiet(); changed(); return true; }
      const all = state.usable();
      if (n == null) n = state.notes[state.at]?.why || state.notes[state.at]?.dropped ? state.notes.indexOf(all[0]) : state.at;
      if (!state.notes[n]) return false;
      begin(n, round);
      changed();
      return true;
    },
    compare({ model: want = !model } = {}) {
      model = want;
      if (now?.theirs) now.voices.forEach((v, k) => v.gain.gain.setTargetAtTime((k === 1) === model ? v.level : 0, context().currentTime, 0.008));
      changed();
      return true;
    },
    /** a file's sound, one channel at the fitter's rate */
    async read(file) {
      const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
      const n = Math.min(buffer.length, MOST * buffer.sampleRate + 1), x = new Float32Array(n);
      for (let c = 0; c < buffer.numberOfChannels; ++c) { const d = buffer.getChannelData(c); for (let i = 0; i < n; ++i) x[i] += d[i] / buffer.numberOfChannels; }
      return resample(x, buffer.sampleRate);
    },
    /** the microphone, until finish(). level(peak, seconds) as it goes */
    async record(level) {
      if (mic || starting) return;
      starting = true;
      let stream = null;
      try {
        const ac = context();
        M.start?.();
        ac.resume?.();
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        await ac.audioWorklet.addModule('fit-recorder.js?2');
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        const from = ac.createMediaStreamSource(stream), node = new AudioWorkletNode(ac, 's88-fit-recorder'), still = ac.createGain(), parts = [];
        const rate = ac.sampleRate, limit = MOST * rate + 1;
        let length = 0, top = 0, told = 0;
        still.gain.value = 0;
        from.connect(node).connect(still).connect(ac.destination); // (silent: only so that it runs)
        node.port.onmessage = ({ data }) => {
          if (length >= limit) return;
          const chunk = length + data.length > limit ? data.subarray(0, limit - length) : data;
          parts.push(chunk);
          length += chunk.length;
          for (const v of chunk) top = Math.max(top, Math.abs(v));
          if (length - told > rate / 12) { told = length; level(top, length / rate); top = 0; }
        };
        mic = { stream, from, node, still, rate, samples() { const x = new Float32Array(length); let at = 0; for (const p of parts) { x.set(p, at); at += p.length; } return x; } };
      } catch (e) {
        stream?.getTracks().forEach(t => t.stop());
        throw e;
      } finally {
        starting = false;
      }
    },
    async finish(discard = false) {
      const was = mic;
      mic = null;
      if (!was) return null;
      was.node.port.onmessage = null;
      was.stream.getTracks().forEach(t => t.stop());
      was.from.disconnect(); was.node.disconnect(); was.still.disconnect();
      if (discard) return null;
      return resample(was.samples(), was.rate);
    },
    close() { alive = false; clearTimeout(ending); hush(); bus?.release(); bus = null; heard.finish(true); own?.close(); }
  };
  return heard;
};
})();
