// Stellate 88 Smart Oscilloscope & Stereo Analyzer
// Exposes window.S88Scope with zero-alloc-per-frame DSP analysis (YIN-lite pitch-locked trigger,
// stereo correlation/width/balance, peak/RMS/crest/clip, log spectrum + peak hold, LUFS telemetry)
// and crisp theme-aware HiDPI rendering for both the Final Mix mini-bay and expanded modal.
(function () {
'use strict';
const msg = (globalThis.S88L10n || require('./lib/l10n/index.js')).t;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LOG_MIN_HZ = 20;
const LOG_MAX_HZ = 20000;
const LOG_SPAN = Math.log10(LOG_MAX_HZ / LOG_MIN_HZ);
// One analyzer: its settings, peaks and trails are its own. MAX_BINS is the finest spectrum it draws (S88Scope draws 1024;
// S88Scope.make(n) is another beside it).
function make(MAX_BINS) {
const GHOST_CAP = 3;
const GHOST_LEN = 512;
const MODES = ['dual', 'wave', 'spec', 'xy', 'quad'];
const MINI_MODES = ['dual', 'wave', 'spec', 'xy'];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const toDb = lin => (lin > 1e-6 ? 20 * Math.log10(lin) : -100);

function freqToNote(hz) {
  if (!Number.isFinite(hz) || hz < 16 || hz > 20000) return { note: '--', cents: 0, midi: -1 };
  const midiF = 69 + 12 * Math.log2(hz / 440) - (window.S88TuningLine && window.S88?.song ? window.S88TuningLine.shift(window.S88.song, null) : 0); // (cents from the song's own A)
  const midi = Math.round(midiF);
  const cents = Math.round((midiF - midi) * 100);
  const name = NOTE_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  return { note: name, cents, midi };
}

function fmtHz(hz) {
  if (!Number.isFinite(hz) || hz <= 0) return '--';
  if (hz >= 1000) return (hz / 1000).toFixed(hz >= 10000 ? 1 : 2) + 'kHz';
  return Math.round(hz) + 'Hz';
}

function fmtDb(db) {
  if (!Number.isFinite(db) || db <= -90) return '--';
  return (db > -0.05 && db < 0 ? '0.0' : db.toFixed(1)) + 'dB';
}

function hzToLogU(hz) {
  return clamp(Math.log10(clamp(hz, LOG_MIN_HZ, LOG_MAX_HZ) / LOG_MIN_HZ) / LOG_SPAN, 0, 1);
}

function logUToHz(u) {
  return LOG_MIN_HZ * Math.pow(10, clamp(u, 0, 1) * LOG_SPAN);
}

// Persistent pre-allocated buffers (zero per-frame heap churn)
const peakHoldBins = new Float32Array(MAX_BINS);
const ghostFrames = Array.from({ length: GHOST_CAP }, () => ({
  a: new Float32Array(GHOST_LEN),
  b: new Float32Array(GHOST_LEN),
  len: 0,
}));
let ghostWrite = 0;
let ghostCount = 0;
const cmndBuf = new Float32Array(1024);

const state = {
  mode: 'dual',      // 'dual' | 'wave' | 'spec' | 'xy' | 'quad'
  timebase: 'auto',  // 'auto' | '1cyc' | '5ms' | '20ms' | 'beat'
  channel: 'lr',     // 'lr' | 'ms' | 'mono'
  hold: false,
  persist: true,
  peakHoldDb: -100,
  peakHoldAt: 0,
  clipUntil: 0,
  prevTrigIdx: 0,
  frozenSnap: null,
  hover: { active: false, x: 0, y: 0, w: 0, h: 0 },
  lastInfo: null,
  lastRenderAt: 0,
};

function resetPeaks() {
  state.peakHoldDb = -100;
  state.peakHoldAt = 0;
  state.clipUntil = 0;
  peakHoldBins.fill(0);
  ghostCount = 0;
  ghostWrite = 0;
}

function captureSnapshot(data) {
  if (!data) return null;
  const mono = data.mono || data.l;
  const l = data.l || mono;
  const r = data.r || mono;
  const bins = data.bins || null;
  if (!mono) return null;
  return {
    mono: new Float32Array(mono),
    l: new Float32Array(l),
    r: new Float32Array(r),
    bins: bins ? new Uint8Array(bins) : null,
    sampleRate: data.sampleRate || 48000,
  };
}

function setHold(on, data) {
  const next = !!on;
  state.hold = next;
  state.frozenSnap = next ? (captureSnapshot(data) || state.frozenSnap) : null;
  return state.hold;
}

function getPalette() {
  return {
    bg: '#FFFFFF',
    paneBg: '#FAFAF7',
    grid: '#E8E5DC',
    gridMajor: '#CFCBC0',
    axis: '#9A968B',
    text: '#111111',
    muted: '#66635B',
    chA: '#00A859',
    chAFill: 'rgba(0, 168, 89, 0.14)',
    chAGhost: 'rgba(0, 168, 89, ',
    chB: '#1D5BFF',
    chBGhost: 'rgba(29, 91, 255, ',
    specStroke: '#F07C00',
    specFill: 'rgba(240, 124, 0, 0.18)',
    specBackdropFill: 'rgba(240, 124, 0, 0.11)',
    specBackdropStroke: 'rgba(240, 124, 0, 0.48)',
    specPeak: 'rgba(229, 37, 33, 0.55)',
    xyLine: '#00A859',
    xyDot: 'rgba(29, 91, 255, 0.65)',
    good: '#00A859',
    warn: '#E69F00',
    bad: '#E52521',
    trig: '#E52521',
    cross: 'rgba(17, 17, 17, 0.42)',
    tagBg: 'rgba(255, 255, 255, 0.86)',
  };
}

// YIN-lite cumulative mean normalized difference pitch detector + rising zero-crossing trigger
function detectPitchAndTrigger(sig, sr, prevTrig, rmsLin) {
  const n = sig ? sig.length : 0;
  if (n < 128 || rmsLin < 0.001) {
    return { period: 0, freqHz: 0, confidence: 0, trigIdx: 0, note: '--', cents: 0 };
  }
  const minLag = Math.max(16, Math.floor(sr / 2200));
  const maxLag = Math.min(Math.floor(n * 0.48), Math.min(960, Math.floor(sr / 45)));
  const winLen = Math.min(512, n - maxLag - 1);
  if (maxLag <= minLag + 4 || winLen < 64) {
    return { period: 0, freqHz: 0, confidence: 0, trigIdx: 0, note: '--', cents: 0 };
  }

  // Stride 2 for fast O(N) CPU budget while keeping exact lag accuracy
  const stride = winLen >= 256 ? 2 : 1;
  let runningSum = 0;
  cmndBuf[0] = 1;
  let bestLag = 0;
  let bestCmnd = 10;
  let dipLag = 0;
  const threshold = 0.22;

  for (let tau = 1; tau <= maxLag; tau++) {
    let diff = 0;
    for (let i = 0; i < winLen; i += stride) {
      const d = sig[i] - sig[i + tau];
      diff += d * d;
    }
    runningSum += diff;
    const cmnd = runningSum > 1e-12 ? (diff * tau) / runningSum : 1;
    cmndBuf[tau] = cmnd;
    if (tau >= minLag) {
      if (cmnd < bestCmnd) {
        bestCmnd = cmnd;
        bestLag = tau;
      }
      if (!dipLag && cmnd < threshold && tau > minLag) {
        // Walk forward until local minimum of dip
        if (cmnd <= cmndBuf[tau - 1]) {
          // keep looking on next iteration
        } else if (cmndBuf[tau - 1] < threshold) {
          dipLag = tau - 1;
        }
      }
    }
  }

  const chosenLag = dipLag || bestLag;
  const chosenVal = chosenLag > 0 ? cmndBuf[chosenLag] : 1;
  let period = chosenLag;
  if (chosenLag > minLag && chosenLag < maxLag) {
    const a = cmndBuf[chosenLag - 1];
    const b = cmndBuf[chosenLag];
    const c = cmndBuf[chosenLag + 1];
    const denom = 2 * (a - 2 * b + c);
    if (Math.abs(denom) > 1e-9) {
      const shift = clamp((a - c) / denom, -0.5, 0.5);
      period = chosenLag + shift;
    }
  }

  const confidence = clamp(1 - chosenVal, 0, 1);
  const tonal = confidence > 0.52 && period >= minLag;
  const freqHz = tonal ? sr / period : 0;
  const noteInfo = tonal ? freqToNote(freqHz) : { note: '--', cents: 0 };

  // Rising zero-crossing trigger search inside first period (or first 384 samples)
  const searchEnd = Math.min(n - 2, tonal ? Math.max(64, Math.ceil(period * 1.15)) : 384);
  let trigIdx = 0;
  let bestScore = -1e9;
  for (let i = 1; i <= searchEnd; i++) {
    const s0 = sig[i - 1];
    const s1 = sig[i];
    if (s0 <= 0 && s1 > 0) {
      const slope = s1 - s0;
      const distPenalty = prevTrig > 0 ? Math.abs(i - prevTrig) * 0.00018 : 0;
      const score = slope - distPenalty;
      if (score > bestScore) {
        bestScore = score;
        trigIdx = i;
      }
    }
  }
  return {
    period: tonal ? period : 0,
    freqHz,
    confidence,
    trigIdx,
    note: noteInfo.note,
    cents: noteInfo.cents,
  };
}

function analyzeFrame(data, bpm = 120, opts = {}) {
  const now = opts.nowMs != null ? opts.nowMs : (typeof performance !== 'undefined' ? performance.now() : 0);
  const mono = (data && (data.mono || data.l)) || null;
  const l = (data && data.l) || mono;
  const r = (data && data.r) || mono;
  const bins = (data && data.bins) || null;
  const sr = (data && data.sampleRate) || 48000;
  const mix = opts.mix || (typeof window !== 'undefined' && window.S88 && window.S88.status && window.S88.status.mix) || null;
  const n = mono ? mono.length : 0;

  let peak = 0;
  let sumSq = 0;
  let sumL2 = 0;
  let sumR2 = 0;
  let sumLR = 0;
  let sumM2 = 0;
  let sumS2 = 0;

  for (let i = 0; i < n; i++) {
    const vl = l[i] || 0;
    const vr = r[i] || 0;
    const vm = (vl + vr) * 0.5;
    const vs = (vl - vr) * 0.5;
    const al = Math.abs(vl);
    const ar = Math.abs(vr);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
    sumSq += vm * vm;
    sumL2 += vl * vl;
    sumR2 += vr * vr;
    sumLR += vl * vr;
    sumM2 += vm * vm;
    sumS2 += vs * vs;
  }

  const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
  const peakDb = toDb(peak);
  const rmsDb = toDb(rms);
  const crestDb = peak > 1e-5 && rms > 1e-6 ? Math.max(0, peakDb - rmsDb) : 0;
  const clip = peakDb >= -0.2;
  if (opts.updateHold !== false) {
    if (peakDb >= state.peakHoldDb) {
      state.peakHoldDb = peakDb;
      state.peakHoldAt = now;
    } else if (now - state.peakHoldAt > 1200) {
      state.peakHoldDb = Math.max(peakDb, state.peakHoldDb - 0.35);
    }
    if (clip) state.clipUntil = now + 900;
  }

  const energyLR = Math.sqrt(sumL2 * sumR2);
  const corr = energyLR > 1e-8 ? clamp(sumLR / energyLR, -1, 1) : 1;
  const rmsMid = n > 0 ? Math.sqrt(sumM2 / n) : 0;
  const rmsSide = n > 0 ? Math.sqrt(sumS2 / n) : 0;
  const widthPct = (rmsMid + rmsSide) > 1e-6 ? clamp((rmsSide / (rmsMid + rmsSide)) * 100, 0, 100) : 0;
  const balance = (sumL2 + sumR2) > 1e-8 ? clamp((Math.sqrt(sumR2) - Math.sqrt(sumL2)) / (Math.sqrt(sumR2) + Math.sqrt(sumL2)), -1, 1) : 0;

  const pitch = n > 0 ? detectPitchAndTrigger(mono, sr, state.prevTrigIdx, rms) : { period: 0, freqHz: 0, confidence: 0, trigIdx: 0, note: '--', cents: 0 };
  if (opts.updateHold !== false) state.prevTrigIdx = pitch.trigIdx;

  // Spectral peak + 3-band energy balance + peak hold decay
  let specPeakHz = 0;
  let specPeakVal = 0;
  let lowE = 0, midE = 0, highE = 0;
  if (bins && bins.length) {
    const nb = Math.min(MAX_BINS, bins.length);
    const binHz = sr / (nb * 2);
    for (let i = 1; i < nb; i++) {
      const v = bins[i] || 0;
      if (opts.updateHold !== false) {
        const held = peakHoldBins[i] - 0.65;
        peakHoldBins[i] = v > held ? v : (held > 0 ? held : 0);
      }
      if (v > specPeakVal) {
        specPeakVal = v;
        specPeakHz = i * binHz;
      }
      const f = i * binHz;
      const e = (v * v) / 65025;
      if (f < 250) lowE += e;
      else if (f < 3000) midE += e;
      else highE += e;
    }
  }
  const totE = lowE + midE + highE;
  const bands = totE > 1e-6 ? { low: lowE / totE, mid: midE / totE, high: highE / totE } : { low: 0, mid: 0, high: 0 };
  const specNote = specPeakVal > 14 ? freqToNote(specPeakHz) : { note: '--', cents: 0 };

  // Compute display window length in samples according to timebase
  const tb = opts.timebase || state.timebase;
  let viewSamples = Math.min(n - pitch.trigIdx, Math.round(sr * 0.014));
  let viewLabel = 'AUTO';
  if (tb === '1cyc') {
    if (pitch.period > 0) { viewSamples = Math.round(pitch.period * 1.05); viewLabel = '1 CYC'; }
    else { viewSamples = Math.round(sr * 0.01); viewLabel = '10ms'; }
  } else if (tb === '5ms') {
    viewSamples = Math.round(sr * 0.005); viewLabel = '5ms';
  } else if (tb === '20ms') {
    viewSamples = Math.round(sr * 0.02); viewLabel = '20ms';
  } else if (tb === 'beat') {
    viewSamples = Math.round(sr * Math.min(0.04, 60 / Math.max(40, bpm) * 0.08)); viewLabel = 'BEAT';
  } else if (pitch.period > 0) {
    viewSamples = Math.round(pitch.period * 2); viewLabel = 'AUTO 2x';
  } else {
    viewSamples = Math.round(sr * 0.012); viewLabel = 'AUTO';
  }
  viewSamples = clamp(viewSamples, 32, Math.max(32, n - pitch.trigIdx));

  const info = {
    sr,
    n,
    peak,
    peakDb,
    peakHoldDb: state.peakHoldDb,
    rms,
    rmsDb,
    crestDb,
    clip,
    clipLit: now < state.clipUntil,
    corr,
    widthPct,
    balance,
    period: pitch.period,
    freqHz: pitch.freqHz,
    confidence: pitch.confidence,
    trigIdx: pitch.trigIdx,
    note: pitch.note,
    cents: pitch.cents,
    specPeakHz,
    specPeakVal,
    specNote: specNote.note,
    bands,
    viewSamples,
    viewLabel,
    lufsM: mix && Number.isFinite(Number(mix.lufsM)) ? Number(mix.lufsM) : -100,
    lufsS: mix && Number.isFinite(Number(mix.lufsS)) ? Number(mix.lufsS) : -100,
    lufsI: mix && Number.isFinite(Number(mix.lufsI)) ? Number(mix.lufsI) : -100,
    truePeak: mix && Number.isFinite(Number(mix.truePeak)) ? Number(mix.truePeak) : -100,
    glue: mix && Array.isArray(mix.glue) ? mix.glue : null,
    limGr: mix && Number.isFinite(Number(mix.limGr)) ? Number(mix.limGr) : 0,
  };
  if (opts.updateHold !== false) state.lastInfo = info;
  return info;
}

const FACE = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
function drawTag(g, x, y, text, color, bg, align = 'left') {
  g.save();
  g.font = '700 11px ' + FACE;
  g.textBaseline = 'top';
  g.textAlign = align;
  const tw = g.measureText(text).width;
  const padX = 3;
  const bx = align === 'right' ? x - tw - padX * 2 : (align === 'center' ? x - tw * 0.5 - padX : x);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(bx, y, tw + padX * 2, 14);
  }
  g.fillStyle = color;
  g.fillText(text, align === 'right' ? x - padX : (align === 'center' ? x : x + padX), y + 1.5);
  g.restore();
}

function sampleSeries(data, info, chMode) {
  const l = (data && (data.l || data.mono)) || null;
  const r = (data && (data.r || data.mono)) || null;
  if (!l || !r || !info.n) return { a: null, b: null };
  return { l, r, chMode };
}

function drawWaveform(g, rect, data, info, pal, compact) {
  const { x, y, w, h } = rect;
  const midY = y + h * 0.5;
  const ampY = h * 0.43;

  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  // Calibrated grid (-6 dB ≈ 0.5, -12 dB ≈ 0.25)
  g.strokeStyle = pal.grid;
  g.lineWidth = 1;
  g.beginPath();
  for (const frac of [0.25, 0.5, 0.75, 1]) {
    const oy = frac * ampY;
    if (compact && frac !== 0.5) continue;
    g.moveTo(x, midY - oy); g.lineTo(x + w, midY - oy);
    g.moveTo(x, midY + oy); g.lineTo(x + w, midY + oy);
  }
  const vDivs = compact ? 4 : 8;
  for (let i = 1; i < vDivs; i++) {
    const vx = x + (i / vDivs) * w;
    g.moveTo(vx, y); g.lineTo(vx, y + h);
  }
  g.stroke();

  // Zero-crossing axis
  g.strokeStyle = pal.gridMajor;
  g.beginPath();
  g.moveTo(x, midY);
  g.lineTo(x + w, midY);
  g.stroke();

  if (!compact) {
    g.font = '600 11px ' + FACE;
    g.fillStyle = pal.muted;
    g.textBaseline = 'middle';
    g.fillText(msg('scope-full-level'), x + 4, midY - ampY + 6);
    g.fillText('-6', x + 4, midY - ampY * 0.5);
    g.fillText('-6', x + 4, midY + ampY * 0.5);
  }

  // Phosphor ghost trails (when enabled & live)
  const sr = sampleSeries(data, info, state.channel);
  if (sr.l && info.n > 1) {
    const t0 = info.trigIdx;
    const span = Math.max(2, info.viewSamples);
    const ch = state.channel;
    const nPts = Math.min(GHOST_LEN, Math.max(64, Math.floor(w * 1.5)));

    if (state.persist && ghostCount > 0) {
      for (let gi = 0; gi < ghostCount; gi++) {
        const idx = (ghostWrite - 1 - gi + GHOST_CAP) % GHOST_CAP;
        const gf = ghostFrames[idx];
        if (!gf || gf.len < 2) continue;
        const alpha = (compact ? 0.14 : 0.22) * (1 - gi / (GHOST_CAP + 0.5));
        g.strokeStyle = pal.chAGhost + alpha.toFixed(2) + ')';
        g.lineWidth = compact ? 1.2 : 1.5;
        g.beginPath();
        for (let i = 0; i < gf.len; i++) {
          const px = x + (i / (gf.len - 1)) * w;
          const py = midY - clamp(gf.a[i], -1.05, 1.05) * ampY;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();
        if (ch !== 'mono') {
          g.strokeStyle = pal.chBGhost + (alpha * 0.8).toFixed(2) + ')';
          g.beginPath();
          for (let i = 0; i < gf.len; i++) {
            const px = x + (i / (gf.len - 1)) * w;
            const py = midY - clamp(gf.b[i], -1.05, 1.05) * ampY;
            if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.stroke();
        }
      }
    }

    // Prepare current ghost slot if live & not held
    const curGhost = (!state.hold && state.persist && info.rms > 0.0005) ? ghostFrames[ghostWrite] : null;
    if (curGhost) curGhost.len = nPts;

    // Channel B (R or Side)
    if (ch !== 'mono') {
      g.strokeStyle = pal.chB;
      g.lineWidth = compact ? 1.5 : 1.8;
      g.beginPath();
      for (let i = 0; i < nPts; i++) {
        const si = Math.min(info.n - 1, t0 + Math.floor((i / (nPts - 1)) * span));
        const val = ch === 'ms' ? (sr.l[si] - sr.r[si]) * 0.5 : sr.r[si];
        if (curGhost) curGhost.b[i] = val;
        const px = x + (i / (nPts - 1)) * w;
        const py = midY - clamp(val, -1.05, 1.05) * ampY;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }

    // Channel A (L or Mid or Mono) with subtle fill
    g.beginPath();
    for (let i = 0; i < nPts; i++) {
      const si = Math.min(info.n - 1, t0 + Math.floor((i / (nPts - 1)) * span));
      const val = ch === 'lr' ? sr.l[si] : (sr.l[si] + sr.r[si]) * 0.5;
      if (curGhost) curGhost.a[i] = val;
      const px = x + (i / (nPts - 1)) * w;
      const py = midY - clamp(val, -1.05, 1.05) * ampY;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokeStyle = info.clipLit ? pal.bad : pal.chA;
    g.lineWidth = compact ? 1.8 : 2.1;
    g.stroke();

    if (!compact) {
      g.lineTo(x + w, midY);
      g.lineTo(x, midY);
      g.closePath();
      g.fillStyle = pal.chAFill;
      g.fill();
    }

    if (curGhost) {
      ghostWrite = (ghostWrite + 1) % GHOST_CAP;
      if (ghostCount < GHOST_CAP) ghostCount++;
    }

    // Trigger lock caret on left edge
    g.fillStyle = info.freqHz > 0 ? pal.trig : pal.muted;
    g.beginPath();
    g.moveTo(x, midY - 4);
    g.lineTo(x + 5, midY);
    g.lineTo(x, midY + 4);
    g.closePath();
    g.fill();
  }

  // Subtle corner status tag
  if (!compact) {
    const tag = state.hold ? 'FROZEN' : (info.freqHz > 0 ? (info.viewLabel + ' · LOCK') : info.viewLabel);
    drawTag(g, x + w - 4, y + 3, tag, state.hold ? pal.warn : pal.muted, pal.tagBg, 'right');
  }
  g.restore();
}

function drawSpectrum(g, rect, data, info, pal, compact, asBackdrop) {
  const { x, y, w, h } = rect;
  const bins = data && data.bins;
  const sr = (data && data.sampleRate) || info.sr || 48000;

  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  const ticks = [60, 250, 1000, 4000, 12000];
  if (!asBackdrop) {
    g.strokeStyle = pal.grid;
    g.lineWidth = 1;
    g.beginPath();
    for (const f of ticks) {
      const tx = x + hzToLogU(f) * w;
      g.moveTo(tx, y);
      g.lineTo(tx, y + h);
    }
    for (const row of [0.25, 0.5, 0.75]) {
      const ty = y + row * h;
      g.moveTo(x, ty);
      g.lineTo(x + w, ty);
    }
    g.stroke();

    if (!compact) {
      g.font = '600 11px ' + FACE;
      g.fillStyle = pal.muted;
      g.textBaseline = 'bottom';
      for (const f of ticks) {
        const tx = x + hzToLogU(f) * w;
        const lbl = f >= 1000 ? (f / 1000) + 'k' : String(f);
        g.fillText(lbl, tx + 2, y + h - 2);
      }
    }
  }

  if (bins && bins.length) {
    const nb = Math.min(MAX_BINS, bins.length);
    const binHz = sr / (nb * 2);
    const steps = Math.max(48, Math.min(256, Math.floor(w)));
    const padB = asBackdrop ? 0 : (compact ? 2 : 14);
    const innerH = Math.max(4, h - padB - 4);
    const baseY = y + h - padB;

    const fine = nb > 1024, stepUp = Math.pow(10, LOG_SPAN / steps); // (a fine spectrum: a step shows the strongest bin it covers)
    const sampleBinAtHz = (arr, hz) => {
      const fIdx = hz / binHz;
      if (fine && fIdx * (stepUp - 1) > 1) {
        let m = 0;
        for (let i = clamp(Math.floor(fIdx), 1, nb - 1), to = Math.min(nb - 1, Math.floor(fIdx * stepUp)); i <= to; ++i) if (arr[i] > m) m = arr[i];
        return m;
      }
      const i0 = clamp(Math.floor(fIdx), 1, nb - 1);
      const i1 = Math.min(nb - 1, i0 + 1);
      const frac = clamp(fIdx - i0, 0, 1);
      return (arr[i0] || 0) * (1 - frac) + (arr[i1] || 0) * frac;
    };

    // Peak-hold envelope (full spectrum view only)
    if (!asBackdrop) {
      g.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const hz = logUToHz(u);
        const pv = sampleBinAtHz(peakHoldBins, hz) / 255;
        const px = x + u * w;
        const py = baseY - pv * innerH;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokeStyle = pal.specPeak;
      g.lineWidth = 1.2;
      g.stroke();
    }

    // Live spectrum curve & fill
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const hz = logUToHz(u);
      const v = sampleBinAtHz(bins, hz) / 255;
      const px = x + u * w;
      const py = baseY - v * innerH;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokeStyle = asBackdrop ? pal.specBackdropStroke : pal.specStroke;
    g.lineWidth = asBackdrop ? 1.2 : (compact ? 1.6 : 2);
    g.stroke();

    g.lineTo(x + w, baseY);
    g.lineTo(x, baseY);
    g.closePath();
    g.fillStyle = asBackdrop ? pal.specBackdropFill : pal.specFill;
    g.fill();

    // Dominant peak marker
    if (!asBackdrop && info.specPeakVal > 18 && info.specPeakHz >= 25) {
      const px = x + hzToLogU(info.specPeakHz) * w;
      const py = baseY - (info.specPeakVal / 255) * innerH;
      g.fillStyle = pal.specStroke;
      g.fillRect(px - 2, py - 2, 4, 4);
      if (!compact) {
        const lbl = fmtHz(info.specPeakHz) + (info.specNote !== '--' ? ' ' + info.specNote : '');
        const align = px > x + w * 0.72 ? 'right' : 'left';
        drawTag(g, align === 'right' ? px - 4 : px + 4, Math.max(y + 2, py - 12), lbl, pal.specStroke, pal.tagBg, align);
      }
    }
  }
  g.restore();
}

function drawGoniometer(g, rect, data, info, pal, compact) {
  const { x, y, w, h } = rect;
  const corrH = compact ? 10 : 18;
  const vh = Math.max(20, h - corrH - 2);
  const cx = x + w * 0.5;
  const cy = y + vh * 0.5;
  const rad = Math.min(w, vh) * 0.44;

  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  // Reference circle & L / R / M diagonals
  g.strokeStyle = pal.grid;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, rad, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = pal.gridMajor;
  g.beginPath();
  g.moveTo(cx - rad * 0.76, cy - rad * 0.76);
  g.lineTo(cx + rad * 0.76, cy + rad * 0.76);
  g.moveTo(cx + rad * 0.76, cy - rad * 0.76);
  g.lineTo(cx - rad * 0.76, cy + rad * 0.76);
  g.moveTo(cx, cy - rad);
  g.lineTo(cx, cy + rad);
  g.stroke();

  g.font = '700 11px ' + FACE;
  g.fillStyle = pal.muted;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(msg('scope-left'), cx - rad * 0.84, cy - rad * 0.78);
  g.fillText(msg('scope-right'), cx + rad * 0.84, cy - rad * 0.78);
  if (!compact) g.fillText(msg('scope-middle'), cx, Math.max(y + 5, cy - rad - 6));

  // 45° rotated M/S Lissajous trace
  const l = data && (data.l || data.mono);
  const r = data && (data.r || data.mono);
  if (l && r && info.n > 1) {
    const count = Math.min(info.n, compact ? 220 : 420);
    const step = Math.max(1, Math.floor(info.n / count));
    const scale = rad * 1.1;
    g.strokeStyle = info.corr < -0.15 ? pal.bad : pal.xyLine;
    g.lineWidth = compact ? 1.2 : 1.5;
    g.globalAlpha = 0.85;
    g.beginPath();
    for (let i = 0; i < count; i++) {
      const si = i * step;
      const vl = l[si] || 0;
      const vr = r[si] || 0;
      const px = cx + (vl - vr) * 0.7071 * scale;
      const py = cy - (vl + vr) * 0.7071 * scale;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    g.globalAlpha = 1;
  }

  // Calibrated phase correlation bar (-1 .. 0 .. +1)
  const barY = y + vh + 2;
  const barX = x + 6;
  const barW = Math.max(16, w - 12);
  const barH = compact ? 4 : 6;
  g.fillStyle = pal.grid;
  g.fillRect(barX, barY, barW, barH);
  const midX = barX + barW * 0.5;
  const cVal = clamp(info.corr, -1, 1);
  const cCol = cVal < -0.15 ? pal.bad : (cVal < 0.25 ? pal.warn : pal.good);
  g.fillStyle = cCol;
  if (cVal >= 0) g.fillRect(midX, barY, cVal * (barW * 0.5), barH);
  else g.fillRect(midX + cVal * (barW * 0.5), barY, Math.abs(cVal) * (barW * 0.5), barH);
  g.fillStyle = pal.axis;
  g.fillRect(midX - 0.5, barY - 1, 1, barH + 2);

  if (!compact) {
    g.font = '600 11px ' + FACE;
    g.fillStyle = pal.muted;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText('-1', barX, barY + barH + 1);
    g.textAlign = 'center';
    g.fillText(msg('scope-correlation',{value:window.S88Units.number(cVal,{places:2,sign:true}),width:window.S88Units.percent(info.widthPct)}), midX, barY + barH + 1);
    g.textAlign = 'right';
    g.fillText('+1', barX + barW, barY + barH + 1);
  }
  g.restore();
}

function drawQuad(g, w, h, data, info, pal) {
  const splitX = Math.floor(w * 0.64);
  const splitY = Math.floor(h * 0.52);

  // Subtle pane dividers
  g.strokeStyle = pal.gridMajor;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(splitX, 0); g.lineTo(splitX, h);
  g.moveTo(0, splitY); g.lineTo(splitX, splitY);
  g.stroke();

  drawWaveform(g, { x: 0, y: 0, w: splitX, h: splitY }, data, info, pal, false);
  drawSpectrum(g, { x: 0, y: splitY, w: splitX, h: h - splitY }, data, info, pal, false, false);
  drawGoniometer(g, { x: splitX, y: 0, w: w - splitX, h }, data, info, pal, false);

  drawTag(g, 4, 3, 'Wave · ' + state.channel, pal.muted, pal.tagBg, 'left');
  drawTag(g, 4, splitY + 3, 'Spectrum', pal.muted, pal.tagBg, 'left');
  drawTag(g, splitX + 4, 3, 'Stereo', pal.muted, pal.tagBg, 'left');
}

function drawHoverCrosshair(g, w, h, info, pal, mode) {
  if (!state.hover.active || w < 240) return;
  const hx = clamp(state.hover.x, 0, w);
  const hy = clamp(state.hover.y, 0, h);
  g.save();
  g.strokeStyle = pal.cross;
  g.lineWidth = 1;
  g.setLineDash([3, 3]);
  g.beginPath();
  g.moveTo(hx, 0); g.lineTo(hx, h);
  g.moveTo(0, hy); g.lineTo(w, hy);
  g.stroke();
  g.setLineDash([]);

  let label = '';
  if (mode === 'spec' || (mode === 'quad' && hx < w * 0.64 && hy >= h * 0.52)) {
    const pw = mode === 'quad' ? w * 0.64 : w;
    const ph = mode === 'quad' ? h * 0.48 : h;
    const py0 = mode === 'quad' ? h * 0.52 : 0;
    const hz = logUToHz(hx / Math.max(1, pw));
    const nt = freqToNote(hz);
    const db = clamp(0 - ((hy - py0) / Math.max(1, ph)) * 72, -72, 0);
    label = fmtHz(hz) + ' ' + nt.note + ' · ' + db.toFixed(0) + 'dB';
  } else if (mode === 'wave' || mode === 'dual' || (mode === 'quad' && hx < w * 0.64 && hy < h * 0.52)) {
    const pw = mode === 'quad' ? w * 0.64 : w;
    const ph = mode === 'quad' ? h * 0.52 : h;
    const ms = ((hx / Math.max(1, pw)) * info.viewSamples / info.sr) * 1000;
    const amp = clamp((ph * 0.5 - hy) / Math.max(1, ph * 0.43), -1, 1);
    label = ms.toFixed(2) + 'ms · ' + (amp >= 0 ? '+' : '') + amp.toFixed(2);
  }
  if (label) {
    const align = hx > w * 0.7 ? 'right' : 'left';
    drawTag(g, align === 'right' ? hx - 6 : hx + 6, Math.max(4, hy - 16), label, pal.text, pal.tagBg, align);
  }
  g.restore();
}

function syncCanvasBacking(cvs, fallbackW, fallbackH) {
  const rect = cvs.getBoundingClientRect ? cvs.getBoundingClientRect() : null;
  const cssW = Math.round((rect && rect.width > 0 ? rect.width : (cvs.width || fallbackW)));
  const cssH = Math.round((rect && rect.height > 0 ? rect.height : (cvs.height || fallbackH)));
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const targetW = Math.max(1, Math.round(cssW * dpr));
  const targetH = Math.max(1, Math.round(cssH * dpr));
  if (cvs.width !== targetW || cvs.height !== targetH) {
    cvs.width = targetW;
    cvs.height = targetH;
  }
  return { cssW, cssH, dpr };
}

function render(cvs, data, opts = {}) {
  if (!cvs) return null;
  const compact = !!opts.compact;
  const { cssW, cssH, dpr } = syncCanvasBacking(cvs, compact ? 256 : 780, compact ? 70 : 320);
  const g = cvs.getContext('2d');
  if (!g) return null;

  const activeData = state.hold && state.frozenSnap ? state.frozenSnap : data;
  const bpm = opts.bpm || 120;
  const mode = opts.mode || (compact && state.mode === 'quad' ? 'dual' : state.mode);
  const info = opts.info || analyzeFrame(activeData, bpm, {
    nowMs: opts.nowMs,
    mix: opts.mix,
    updateHold: !state.hold,
  });
  const pal = getPalette();

  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = pal.bg;
  g.fillRect(0, 0, cssW, cssH);

  const fullRect = { x: 0, y: 0, w: cssW, h: cssH };
  if (mode === 'quad' && !compact) {
    drawQuad(g, cssW, cssH, activeData, info, pal);
  } else if (mode === 'spec') {
    drawSpectrum(g, fullRect, activeData, info, pal, compact, false);
  } else if (mode === 'xy') {
    drawGoniometer(g, fullRect, activeData, info, pal, compact);
  } else if (mode === 'wave') {
    drawWaveform(g, fullRect, activeData, info, pal, compact);
  } else {
    // 'dual': subtle log spectrum silhouette behind pitch-locked stereo waveform
    drawSpectrum(g, fullRect, activeData, info, pal, compact, true);
    drawWaveform(g, fullRect, activeData, info, pal, compact);
  }

  // Compact telemetry overlays inside the Final Mix scope bay
  if (compact) {
    if (info.note !== '--') {
      const pitchTxt = info.note + ' ' + Math.round(info.freqHz) + 'Hz';
      drawTag(g, 2, 2, pitchTxt, pal.text, pal.tagBg, 'left');
    } else if (state.hold) {
      drawTag(g, 2, 2, 'Hold', pal.warn, pal.tagBg, 'left');
    }
    const rightTxt = info.clipLit
      ? 'CLIP'
      : (info.peakDb > -85 ? fmtDb(info.peakDb) : (info.lufsM > -90 ? info.lufsM.toFixed(1) + 'LU' : 'IDLE'));
    drawTag(g, cssW - 2, 2, rightTxt, info.clipLit ? pal.bad : pal.muted, pal.tagBg, 'right');

    // Bottom phase-correlation strip for waveform/dual views
    if (mode !== 'xy') {
      const cVal = clamp(info.corr, -1, 1);
      const cw = cssW * 0.4;
      const cx = (cssW - cw) * 0.5;
      const cy = cssH - 4;
      g.fillStyle = pal.grid;
      g.fillRect(cx, cy, cw, 2);
      g.fillStyle = cVal < -0.15 ? pal.bad : (cVal < 0.25 ? pal.warn : pal.good);
      const mid = cx + cw * 0.5;
      if (cVal >= 0) g.fillRect(mid, cy, cVal * cw * 0.5, 2);
      else g.fillRect(mid + cVal * cw * 0.5, cy, Math.abs(cVal) * cw * 0.5, 2);
    }
  } else {
    drawHoverCrosshair(g, cssW, cssH, info, pal, mode);
  }

  g.restore();
  state.lastRenderAt = typeof performance !== 'undefined' ? performance.now() : 0;
  return info;
}

function updateModalTelemetry(info) {
  if (!info || typeof document === 'undefined') return;
  const set = (key, txt, tone) => {
    const el = document.querySelector('[data-scope-m="' + key + '"]');
    if (!el) return;
    if (el.textContent !== txt) el.textContent = txt;
    if (tone) el.dataset.tone = tone;
    else delete el.dataset.tone;
  };
  const pitchTxt = info.note !== '--'
    ? info.note + ' ' + Math.round(info.freqHz) + 'Hz (' + (info.cents >= 0 ? '+' : '') + info.cents + '¢)'
    : (info.specPeakVal > 20 ? fmtHz(info.specPeakHz) + ' ' + info.specNote : '--');
  set('pitch', pitchTxt, info.note !== '--' ? 'good' : '');
  const peakTxt = info.clipLit
    ? 'CLIP ' + fmtDb(info.peakDb)
    : fmtDb(info.peakDb) + (info.peakHoldDb > -85 ? ', held ' + fmtDb(info.peakHoldDb) : '');
  set('peak', peakTxt, info.clipLit ? 'bad' : (info.peakDb > -3 ? 'warn' : ''));
  set('rms', fmtDb(info.rmsDb) + (info.crestDb > 0 ? ', peaks +' + info.crestDb.toFixed(1) : ''), '');
  set('lufs', info.lufsM > -90 ? info.lufsM.toFixed(1) + (info.lufsS > -90 ? ', 3 s ' + info.lufsS.toFixed(1) : '') : '--', '');
  const corrTxt = (info.corr >= 0 ? '+' : '') + info.corr.toFixed(2) + ', width ' + Math.round(info.widthPct) + '%';
  set('corr', corrTxt, info.corr < -0.15 ? 'bad' : (info.corr < 0.25 ? 'warn' : 'good'));
  const glueSum = info.glue ? (Math.max(info.glue[0] || 0, info.glue[1] || 0, info.glue[2] || 0)) : 0;
  set('dyn', glueSum.toFixed(1) + ' dB' + (info.limGr > 0.05 ? ', limiter ' + info.limGr.toFixed(1) : ''), glueSum > 4 ? 'warn' : '');
}

return {
  state,
  MODES,
  MINI_MODES,
  analyzeFrame,
  render,
  updateModalTelemetry,
  resetPeaks,
  setHold,
  captureSnapshot,
  freqToNote,
  fmtHz,
  fmtDb,
  getPalette,
};
}
// Calibrated sweeps for the bench, score, lesson and stereo views. Positions
// are fractional samples so changing the start of the buffer keeps phase.
const MS=[.1,.2,.5,1,2,5,10,20,50,100,200], V=[.01,.02,.05,.1,.2,.5];
const time=v=>MS[Math.round(v.TIME/10)], volts=v=>V[Math.round(v.VOLTS/20)];
const span=(v,rate)=>rate*time(v)/100;
function sample(x,i) {
  const j=Math.floor(i);
  return (x[j]||0)*(1-i+j)+(x[j+1]||0)*(i-j);
}
// Interpolate the crossing, and distinguish the fundamental edge from
// smaller crossings by the signed excursion on both sides over several scales.
function trigger(x,rate,v,lo=1,hi=x.length-1) {
  const level=v.LEVEL/50-1, sign=v.SLOPE>=50?-1:1;
  let best=-Infinity, start=-1;
  const reach=Math.round(rate*.0015);
  for(let i=Math.max(1,lo);i<=Math.min(x.length-1,hi);i++) {
    const l=(x[i-1]-level)*sign,r=(x[i]-level)*sign;
    if(!(l<=0 && r>0)) continue;
    const at=i-1-l/(r-l);
    if(v.SINGLE>=50) return at;
    let score=0;
    for(let d=1;d<=reach;d*=2) score+=sign*(sample(x,at+d)-sample(x,at-d));
    if(score>best) {best=score;start=at;}
  }
  return start;
}
function sweep(a,b,rate,v,forced) {
  const length=span(v,rate), x=v.FROM>=50?b:a;
  const end=Math.max(1,Math.floor(x.length-length-1));
  const start=forced??trigger(x,rate,v,Math.max(1,end-Math.floor(.08*rate)),end);
  if(start<0 && v.SINGLE>=50) return null;
  return {a,b,rate,length,start:start<0?end:start,locked:start>=0};
}
function cursor(q,v) {
  if(!q) return null;
  const at=p=>q.start+q.length*p/100;
  const ms=Math.abs(v.LAST-v.FIRST)*time(v)/10;
  const hz=ms?1000/ms:0;
  const read=x=>[sample(x,at(v.FIRST)),sample(x,at(v.LAST))];
  return {ms,hz,note:window.S88Scope.freqToNote(hz).note,a:read(q.a),b:read(q.b)};
}
window.S88Scope = Object.assign(make(1024), { make, time, volts, span, trigger, sample, sweep, cursor });
})();
