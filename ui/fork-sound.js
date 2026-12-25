// What the Fork is heard with (docs/FORK.md): one sound, once or twice, at any distance. The sound itself, sped up or slowed
// down, so its partials move together and stay what they are. Defines S88ForkSound:
//   fork(set, rate)            a fork's own sound, worked out from its tines: Float32Array, 6 s
//   mixer()                    { strike(sound, cents, gain), hold(sound, part, cents), rest(), sleep(), live }
// A SOUND is { pcm, rate, tap: { at, secs }, ring: { at, secs } } (ui/os/app/fork-ear.js hear).
(function (root) {
'use strict';
const TAU = 2 * Math.PI, LONG = 6;

function fork(set, rate) {
  const out = new Float32Array(rate * LONG);
  for (const { f, fall, a } of root.S88App.fork.tones(set)) {
    const less = 10 ** (-3 / fall / rate), w = TAU * f / rate;
    let level = .22 * a / root.S88ForkEar.weigh(f);
    for (let i = 0; i < out.length && level > 1e-6; i++) {
      out[i] += level * Math.sin(w * i) * Math.min(1, i / 48);
      level *= less;
    }
  }
  return out;
}
/** a stretch of a sound that goes round without a seam, and without fading: its own fall is taken out of it */
function loop(sound, part) {
  const { at, secs } = sound[part], { pcm, rate } = sound, from = Math.round(at * rate), n = Math.round(Math.min(secs, 1.2) * rate);
  const x = pcm.slice(from, from + n), step = Math.round(.03 * rate), e = [];
  for (let i = 0; i < n; i += step) {
    let v = 0;
    for (let k = i; k < Math.min(n, i + step); k++) v += x[k] * x[k];
    e.push(Math.sqrt(v / Math.min(step, n - i)) + 1e-6);
  }
  const top = Math.max(...e);
  // (its loudness is made even over a tenth of a second. What is quicker, its beating, stays)
  const even = e.map((_, i) => {
    let s = 0, c = 0;
    for (let k = -3; k <= 3; k++) if (e[i + k]) { s += e[i + k]; c++; }
    return Math.max(s / c, top * .01);
  });
  for (let i = 0; i < n; i++) {
    const p = Math.min(even.length - 1.001, Math.max(0, i / step - .5)), k = Math.floor(p);
    x[i] *= .11 / (even[k] + (even[Math.min(even.length - 1, k + 1)] - even[k]) * (p - k));
  }
  const over = Math.round(n * .3), out = x.slice(0, n - over);
  for (let i = 0; i < over; i++) {
    const f = i / over * Math.PI / 2;
    out[i] = x[i] * Math.sin(f) + x[n - over + i] * Math.cos(f);
  }
  return out;
}

function mixer() {
  let ac = null, out, held = [], struck = [], asleep = 0;
  const kept = new WeakMap(), CLOSE = .03;
  function wake() {
    if (!ac) {
      ac = new AudioContext({ latencyHint: 'interactive' });
      out = ac.createDynamicsCompressor();
      out.threshold.value = -14;
      out.ratio.value = 8;
      out.attack.value = .004;
      out.connect(ac.destination);
    }
    clearTimeout(asleep);
    if (ac.state !== 'running') ac.resume();
    return ac;
  }
  function buffer(sound, part) {
    let own = kept.get(sound);
    if (!own) kept.set(sound, own = {});
    if (!own[part]) {
      const x = part === 'whole' ? sound.pcm : loop(sound, part);
      own[part] = ac.createBuffer(1, Math.max(1, x.length), sound.rate);
      own[part].copyToChannel(x, 0);
    }
    return own[part];
  }
  function voice(sound, part, cents, gain, round) {
    const node = ac.createBufferSource(), level = ac.createGain();
    node.buffer = buffer(sound, part);
    node.loop = round;
    node.playbackRate.value = 2 ** (cents / 1200);
    level.gain.setValueAtTime(round ? 0 : gain, ac.currentTime);
    if (round) level.gain.setTargetAtTime(gain, ac.currentTime, CLOSE);
    node.connect(level).connect(out);
    node.start(0, round ? 0 : Math.max(0, sound.tap.at - .003));
    const v = {
      node,
      move(c) { node.playbackRate.setTargetAtTime(2 ** (c / 1200), ac.currentTime, .012); },
      end(slow = CLOSE) {
        level.gain.setTargetAtTime(0, ac.currentTime, slow);
        try { node.stop(ac.currentTime + slow * 8); } catch { /* it had ended */ }
      },
    };
    const list = round ? held : struck;
    list.push(v);
    node.onended = () => {
      const i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1);
      node.disconnect();
      level.disconnect();
    };
    return v;
  }
  /** nothing sounds: after a moment the browser may stop its audio */
  function sleep() {
    clearTimeout(asleep);
    asleep = setTimeout(() => { if (!held.length && !struck.length) ac?.suspend(); else sleep(); }, 1500);
  }
  return {
    strike(sound, cents = 0, gain = 1) {
      wake();
      while (struck.length > 11) struck.shift().end();
      let top = 1e-4;
      for (const v of sound.pcm) top = Math.max(top, Math.abs(v));
      const v = voice(sound, 'whole', cents, gain * .4 / top, false);
      sleep();
      return v;
    },
    hold(sound, part, cents = 0, gain = 1) { wake(); return voice(sound, part, cents, gain, true); },
    rest(slow) { for (const v of [...held, ...struck]) v.end(slow); if (ac) sleep(); },
    end() { clearTimeout(asleep); const c = ac; ac = null; held = []; struck = []; c?.close(); },
    get sounds() { return ac?.state === 'running' ? held.length + struck.length : 0; },
    get tap() { return out; },
    get context() { return ac; },
  };
}
root.S88ForkSound = { fork, loop, mixer, LONG };
})(window);
