// STELLATE 88: Zero-dependency WAV 100 Hz acoustic feature extractor for PlayerNet training.
// Supports PCM 16-bit / 24-bit / 32-bit float mono or stereo WAV files (e.g., VocalSet, OpenSinger, NSynth).
// Extracts 100 Hz frames: { f0Hz, midi, rms, zcr, centroidHz, f1, f2, f3, tilt } for optional corpus training.

import fs from 'node:fs';
import path from 'node:path';

/** Read a PCM/float WAV file into mono Float64Array + sampleRate. */
export function readWavMono(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a valid RIFF/WAVE file: ' + filePath);
  }
  let pos = 12, fmt = 1, ch = 1, sr = 48000, bps = 16, dataOff = -1, dataLen = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const sz = buf.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      fmt = buf.readUInt16LE(pos + 8);
      ch = buf.readUInt16LE(pos + 10);
      sr = buf.readUInt32LE(pos + 12);
      bps = buf.readUInt16LE(pos + 22);
    } else if (id === 'data') {
      dataOff = pos + 8;
      dataLen = Math.min(sz, buf.length - dataOff);
      break;
    }
    pos += 8 + sz + (sz & 1);
  }
  if (dataOff < 0) throw new Error('Missing data chunk: ' + filePath);
  const bytesPerSample = bps >> 3;
  const frameBytes = bytesPerSample * ch;
  const n = Math.floor(dataLen / frameBytes);
  const out = new Float64Array(n);
  for (let i = 0; i < n; ++i) {
    let s = 0;
    for (let c = 0; c < ch; ++c) {
      const o = dataOff + i * frameBytes + c * bytesPerSample;
      if (fmt === 3 && bps === 32) s += buf.readFloatLE(o);
      else if (bps === 16) s += buf.readInt16LE(o) / 32768;
      else if (bps === 24) {
        let v = buf[o] | (buf[o + 1] << 8) | (buf[o + 2] << 16);
        if (v & 0x800000) v |= ~0xffffff;
        s += v / 8388608;
      } else if (bps === 8) s += (buf[o] - 128) / 128;
    }
    out[i] = s / ch;
  }
  return { samples: out, sampleRate: sr };
}

/** Extract 100 Hz acoustic trajectory frames from a mono audio signal. */
export function extract100HzFeatures(samples, sampleRate) {
  const hop = Math.max(1, Math.round(sampleRate / 100));
  const win = Math.min(2048, Math.max(256, 1 << Math.ceil(Math.log2(hop * 3))));
  const minLag = Math.max(8, Math.floor(sampleRate / 1100));
  const maxLag = Math.min(win >> 1, Math.floor(sampleRate / 65));
  const frames = [];

  for (let start = 0; start + win <= samples.length; start += hop) {
    let e = 0, zc = 0;
    for (let i = 0; i < win; ++i) {
      const x = samples[start + i];
      e += x * x;
      if (i > 0 && ((x >= 0) !== (samples[start + i - 1] >= 0))) zc++;
    }
    const rms = Math.sqrt(e / win);
    const zcr = zc / win;

    // Normalized autocorrelation F0 estimate
    let bestLag = 0, bestCorr = 0;
    if (rms > 1e-4) {
      for (let lag = minLag; lag <= maxLag; ++lag) {
        let num = 0, d1 = 0, d2 = 0;
        for (let i = 0; i < win - lag; i += 2) {
          const a = samples[start + i], b = samples[start + i + lag];
          num += a * b; d1 += a * a; d2 += b * b;
        }
        const corr = num / (Math.sqrt(d1 * d2) + 1e-9);
        if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
      }
    }
    const f0Hz = bestCorr > 0.35 && bestLag > 0 ? sampleRate / bestLag : 0;
    const midi = f0Hz > 0 ? 69 + 12 * Math.log2(f0Hz / 440) : 60;

    // Coarse 3-band spectral formant peak tracker (F1: 220-1050, F2: 750-2600, F3: 1850-3550 Hz)
    const bandPeak = (loHz, hiHz, steps) => {
      let bestF = 0.5 * (loHz + hiHz), bestP = -1;
      for (let s = 0; s < steps; ++s) {
        const f = loHz + (hiHz - loHz) * (s / Math.max(1, steps - 1));
        const w = (2 * Math.PI * f) / sampleRate;
        let re = 0, im = 0;
        for (let i = 0; i < win; i += 2) {
          const x = samples[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win));
          re += x * Math.cos(w * i);
          im -= x * Math.sin(w * i);
        }
        const p = re * re + im * im;
        if (p > bestP) { bestP = p; bestF = f; }
      }
      return bestF;
    };
    const f1 = bandPeak(240, 1000, 14);
    const f2 = bandPeak(Math.max(f1 + 250, 800), 2550, 18);
    const f3 = bandPeak(Math.max(f2 + 350, 1950), 3450, 12);
    const centroidHz = Math.min(6000, 400 + zcr * sampleRate * 0.45);
    const voicing = Math.max(0, Math.min(1, (bestCorr - 0.25) / 0.55));
    const tilt = Math.max(0.7, Math.min(2.6, 2.3 - 1.4 * Math.min(1, centroidHz / 3200)));

    frames.push({ f0Hz, midi, rms, zcr, voicing, centroidHz, f1, f2, f3, tilt });
  }
  return frames;
}

/** Load all .wav files recursively under a dataset directory into 100 Hz sequences. */
export function loadWavDirectory(dir, maxFiles = 64) {
  if (!dir || !fs.existsSync(dir)) return [];
  const files = [];
  const walk = d => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      if (files.length >= maxFiles) return;
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.isFile() && ent.name.toLowerCase().endsWith('.wav')) files.push(p);
    }
  };
  walk(dir);
  return files.map(f => {
    const { samples, sampleRate } = readWavMono(f);
    return { file: f, frames: extract100HzFeatures(samples, sampleRate) };
  }).filter(x => x.frames.length >= 16);
}
