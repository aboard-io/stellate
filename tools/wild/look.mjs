// A picture of a sound: spectrograms of WAV files, stacked, as a PNG (docs/WILD.md). For looking at what cannot be heard here.
//   node tools/wild/look.mjs out.png a.wav b.wav ... [--top 8000] [--log]
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { fft, readWav } from '../wind_measure.mjs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return +v; };
const top = opt('--top', 10000), li = args.indexOf('--log'), log = li >= 0; if (log) args.splice(li, 1);
const [out, ...files] = args, W = 1100, H = 230, N = 2048;
const px = Buffer.alloc((W * 3 + 1) * H * files.length);
files.forEach((f, k) => {
  const { data: x, sr } = readWav(readFileSync(f));
  const frames = [];
  let peak = 1e-9;
  for (let c = 0; c < W; ++c) {
    const at = Math.floor(c / W * x.length) - N / 2, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; ++i) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    const m = new Float64Array(N / 2);
    for (let i = 0; i < N / 2; ++i) { m[i] = Math.hypot(re[i], im[i]); peak = Math.max(peak, m[i]); }
    frames.push(m);
  }
  for (let r = 0; r < H; ++r) for (let c = 0; c < W; ++c) {
    const u = 1 - r / H, hz = log ? 40 * (top / 40) ** u : u * top, b = Math.min(N / 2 - 2, hz / sr * N), i = Math.floor(b);
    const v = Math.max(0, 1 + 20 * Math.log10((frames[c][i] * (1 - b + i) + frames[c][i + 1] * (b - i)) / peak + 1e-9) / 70);
    const o = (k * H + r) * (W * 3 + 1) + 1 + c * 3, line = r === H - 1;
    px[o] = line ? 255 : 255 * Math.min(1, v * 1.7); px[o + 1] = line ? 255 : 255 * Math.max(0, v * 1.8 - 0.7); px[o + 2] = line ? 255 : 255 * Math.max(0, Math.min(1, v < .4 ? v * 1.5 : v * 2 - 1));
  }
});
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b) >>> 0); return Buffer.concat([l, b, c]); };
const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H * files.length, 4); h[8] = 8; h[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(px)), chunk('IEND', Buffer.alloc(0))]));
