// Procedural studio interface foley driven by our own material constants
// (src/stellate88/table/Materials.h: density, along/across stiffness, loss).
// Zero audio files. Runs on a quiet Web Audio bus completely outside the
// recording/export graph, stays silent while recording, and toggles off cleanly.
// Defines window.S88HudSound.
(function (root) {
'use strict';

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Physical constants from src/stellate88/table/Materials.h:
// [density kg/m3, along GPa, across GPa, loss @ 1kHz, slope]
/** @type {Record<HudSoundMaterialName, HudSoundMaterialSpec>} */
const MATERIALS = {
  brass: [8500, 104, 104, 0.001, 0],
  nickelSilver: [8700, 128, 128, 0.001, 0],
  springSteel: [7800, 210, 210, 0.0006, 0],
  aluminium: [2700, 69, 69, 0.0001, 0],
  walnut: [610, 11.6, 1.23, 0.012, 0.2],
  birchPly: [680, 10.5, 7.0, 0.02, 0.1],
  damperFelt: [200, 0.0001, 0.0001, 0.4, 0],
  ivorySubstitute: [1190, 3.1, 3.1, 0.05, 0],
  blackLacquer: [1200, 3.5, 3.5, 0.04, 0],
  card: [750, 4.0, 2.0, 0.03, 0.1],
};

/** @param {string} name */
function matSpec(name) {
  return MATERIALS[/** @type {HudSoundMaterialName} */ (name)] || MATERIALS.walnut;
}

/**
 * Sound speed along grain (m/s), matching s88::stuff::speed().
 * @param {string} name
 */
function speedOf(name) {
  const m = matSpec(name);
  return Math.sqrt((m[1] * 1e9) / m[0]);
}

/**
 * Modal loss at frequency hz, matching s88::stuff::loss().
 * @param {string} name
 * @param {number} hz
 */
function lossAt(name, hz) {
  const m = matSpec(name);
  return m[4] > 0 ? m[3] * Math.pow(hz * 0.001, m[4]) : m[3];
}

/**
 * Modal decay time (seconds) for a studio part of material `name` at `hz`.
 * @param {string} name
 * @param {number} hz
 * @param {number} [scale]
 */
function decayOf(name, hz, scale = 1) {
  const eta = Math.max(0.004, lossAt(name, hz) * 14);
  return clamp(scale / (Math.PI * hz * eta), 0.014, 0.24);
}

/**
 * Create a procedural HUD foley voice.
 * `opts.isRecording()` returns true while a take is being recorded (forces silence).
 * @param {HudSoundOpts} [opts]
 * @returns {HudSoundVoice}
 */
function make(opts = {}) {
  let enabled = opts.enabled !== false;
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {AudioBuffer | null} */
  let noiseBuf = null;
  /** @type {HudEngineKnockFn | null} */
  let engineKnock = null;
  let lastSlideAt = 0;
  let lastRatchetAt = 0;
  /** @type {HudSoundLogEntry[]} */
  const log = [];

  function ensureAudio() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {});
      return ctx;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const len = Math.floor((ctx.sampleRate || 44100) * 0.25);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
      const ch = noiseBuf.getChannelData(0);
      let s = 1337;
      for (let i = 0; i < len; ++i) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        ch[i] = ((s >>> 8) / 8388608) - 1;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  /**
   * @param {AudioContext} audio
   * @param {number} panX
   * @param {number} gainVal
   * @param {number} t0
   */
  function route(audio, panX, gainVal, t0) {
    const g = audio.createGain();
    g.gain.setValueAtTime(Math.max(1e-4, gainVal), t0);
    if (typeof audio.createStereoPanner === 'function') {
      const p = audio.createStereoPanner();
      p.pan.setValueAtTime(clamp(panX, -0.65, 0.65), t0);
      g.connect(p);
      p.connect(audio.destination);
    } else {
      g.connect(audio.destination);
    }
    return g;
  }

  /**
   * Trigger one damped modal partial from a Materials.h material.
   * @param {AudioContext} audio
   * @param {AudioNode} dest
   * @param {string} mat
   * @param {number} hz
   * @param {number} amp
   * @param {number} t0
   * @param {number} [durScale]
   * @param {number} [slideTo]
   */
  function mode(audio, dest, mat, hz, amp, t0, durScale = 1, slideTo = 0) {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    const dur = decayOf(mat, hz, durScale);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur * 0.7);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.0025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  /**
   * Trigger a short band-passed friction/paper/impact burst.
   * @param {AudioContext} audio
   * @param {AudioNode} dest
   * @param {number} freq
   * @param {number} q
   * @param {number} dur
   * @param {number} amp
   * @param {number} t0
   * @param {number} [endFreq]
   */
  function burst(audio, dest, freq, q, dur, amp, t0, endFreq = 0) {
    if (!noiseBuf) return;
    const src = audio.createBufferSource();
    src.buffer = noiseBuf;
    const flt = audio.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq, t0);
    if (endFreq > 0) flt.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    flt.Q.setValueAtTime(q, t0);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + Math.min(0.006, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.015);
  }

  /**
   * Play a very quiet, spatially placed studio interface sound.
   * Enabled by default; silenced when toggled off OR while a song plays or records.
   * @param {string} kind
   * @param {number} [pan]
   * @param {number} [intensity]
   */
  function play(kind, pan = 0, intensity = 1) {
    if (!enabled) return false;
    if (opts.isSilent?.() || opts.isPlaying?.() || opts.isRecording?.()) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (kind === 'slide') {
      if (now - lastSlideAt < 56) return false;
      lastSlideAt = now;
    } else if (kind === 'ratchet') {
      if (now - lastRatchetAt < 38) return false;
      lastRatchetAt = now;
    }
    const level = clamp(intensity, 0.2, 1.2) * 0.045;
    log.push({ kind, pan: clamp(pan, -1, 1), at: now });
    if (log.length > 32) log.shift();

    if (engineKnock) {
      try { if (engineKnock(kind, pan, level) === true) return true; } catch { /* fall back */ }
    }

    const audio = ensureAudio();
    if (!audio) return true;
    const t0 = audio.currentTime + 0.004;
    const dest = route(audio, pan * 0.55, level, t0);

    // Base acoustic scale from Materials.h sound speed
    const nickelHz = speedOf('nickelSilver') * 0.62;  // ~2380 Hz catch snap
    const brassHz = speedOf('brass') * 0.54;          // ~1890 Hz brass catch
    const walnutHz = speedOf('walnut') * 0.046;       // ~200 Hz case thump

    if (kind === 'caseOpen') {
      // Two nickel catches spring free (clack-clack), then padded oxblood thump
      for (const dt of [0, 0.072]) {
        mode(audio, dest, 'nickelSilver', nickelHz * (dt ? 1.07 : 1), 0.72, t0 + dt, 0.7);
        mode(audio, dest, 'springSteel', nickelHz * 1.62, 0.32, t0 + dt, 0.45);
        burst(audio, dest, 3400, 2.4, 0.022, 0.45, t0 + dt);
      }
      mode(audio, dest, 'walnut', walnutHz * 0.72, 0.85, t0 + 0.145, 1.3, walnutHz * 0.45);
      burst(audio, dest, 260, 1.1, 0.065, 0.48, t0 + 0.145, 130);
    } else if (kind === 'caseClose') {
      mode(audio, dest, 'walnut', walnutHz * 0.68, 0.78, t0, 1.1, walnutHz * 0.42);
      burst(audio, dest, 280, 1.2, 0.055, 0.42, t0, 140);
      mode(audio, dest, 'nickelSilver', nickelHz * 0.92, 0.50, t0 + 0.065, 0.55);
    } else if (kind === 'catchReturn') {
      mode(audio, dest, 'brass', brassHz, 0.68, t0, 0.65);
      mode(audio, dest, 'brass', brassHz * 1.48, 0.28, t0, 0.45);
      burst(audio, dest, 2800, 2.5, 0.018, 0.30, t0);
    } else if (kind === 'paper') {
      burst(audio, dest, 1850, 1.2, 0.075, 0.55, t0, 920);
      mode(audio, dest, 'card', 340, 0.22, t0 + 0.012, 0.5);
    } else if (kind === 'reel') {
      // Dry metallic 4-tooth zip as the cinema reel turns a quarter turn
      for (let i = 0; i < 4; ++i) {
        const dt = i * 0.026;
        mode(audio, dest, 'springSteel', 2600 + i * 240, 0.44, t0 + dt, 0.38);
        burst(audio, dest, 4100 + i * 260, 3.2, 0.014, 0.34, t0 + dt);
      }
    } else if (kind === 'drawer') {
      // Smooth wooden runner glide ending in a walnut stop
      burst(audio, dest, 680, 1.4, 0.085, 0.40, t0, 460);
      mode(audio, dest, 'walnut', walnutHz * 0.95, 0.62, t0 + 0.072, 0.9, walnutHz * 0.62);
    } else if (kind === 'detent') {
      // Precise vintage broadcast Bakelite & brass detent click
      mode(audio, dest, 'blackLacquer', 1380, 0.65, t0, 0.38);
      mode(audio, dest, 'brass', brassHz * 1.18, 0.36, t0, 0.34);
      burst(audio, dest, 2900, 2.2, 0.014, 0.38, t0);
    } else if (kind === 'slide') {
      // Very faint ivory-on-anodised-aluminium fader whisper
      burst(audio, dest, 1550, 1.8, 0.024, 0.16, t0, 1280);
    } else if (kind === 'ratchet') {
      // Tiny mechanical ring ratchet tick
      mode(audio, dest, 'brass', brassHz * 1.32, 0.52, t0, 0.28);
      burst(audio, dest, 3800, 3.4, 0.010, 0.28, t0);
    }
    return true;
  }

  return {
    play,
    get enabled() { return enabled; },
    setEnabled(v) { enabled = Boolean(v); },
    setEngineKnock(fn) { engineKnock = typeof fn === 'function' ? fn : null; },
    recent: () => log.slice(),
    off() {
      try { ctx?.close?.(); } catch { /* ignore */ }
      ctx = null;
      noiseBuf = null;
    },
  };
}

root.S88HudSound = { MATERIALS, speedOf, lossAt, decayOf, make };
})(typeof window !== 'undefined' ? window : globalThis);
