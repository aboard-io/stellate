// Crowds measured (docs/WILD.md): the shape of the roar in octave bands, how much each band heaves, how alike the two sides are.
//   node tools/wild/crowds.mjs FOLDER [pattern]      the middle of a folder of recordings (read only, never one file's)
//   node tools/wild/crowds.mjs file a.wav ...        ours, one by one
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const F = [125, 250, 500, 1000, 2000, 4000, 8000, 16000], dB = x => 10 * Math.log10(x + 1e-14), mid = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b[b.length >> 1]; };
export function wav(file) { // 16-bit PCM, any place of its data chunk
  const d = readFileSync(file); let at = 12, ch = 2, sr = 44100;
  for (;;) { const id = d.toString('latin1', at, at + 4), n = d.readUInt32LE(at + 4); if (id === 'fmt ') { ch = d.readUInt16LE(at + 10); sr = d.readUInt32LE(at + 12); } if (id === 'data') { const len = Math.min(n, d.length - at - 8), c = Array.from({ length: ch }, () => new Float64Array(len / 2 / ch | 0)); for (let i = 0; i < c[0].length; ++i) for (let k = 0; k < ch; ++k) c[k][i] = d.readInt16LE(at + 8 + 2 * (i * ch + k)) / 32768; return { c, sr }; } at += 8 + n + (n & 1); }
}
function band(x, sr, f) { // an octave wide, two poles twice; its power every 20 ms
  const w = 2 * Math.PI * Math.min(f, 0.45 * sr) / sr, al = Math.sin(w) / (2 * 1.414), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let y = x; for (let p = 0; p < 2; ++p) { const o = new Float64Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; ++i) { const v = b * (y[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; } y = o; }
  const h = sr / 50 | 0, e = []; for (let i = h * 5; i + h < y.length; i += h) { let s = 0; for (let j = 0; j < h; ++j) s += y[i + j] ** 2; e.push(s / h); }
  return e;
}
export function crowd({ c, sr }) {
  const L = c[0], R = c[1] || c[0], m = L.map((v, i) => (v + R[i]) / 2), all = F.map(f => band(m, sr, f)), P = all.map(e => e.reduce((s, v) => s + v, 0) / e.length), top = Math.max(...P);
  const heave = all.map(e => { const d = e.map(dB), slow = d.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 25); k < Math.min(d.length, i + 25); ++k) { s += d[k]; ++n; } return s / n; }); return Math.sqrt(d.reduce((s, v, i) => s + (v - slow[i]) ** 2, 0) / d.length); });
  let a = 0, b = 0, x = 0; for (let i = 0; i < L.length; ++i) { a += L[i] ** 2; b += R[i] ** 2; x += L[i] * R[i]; }
  return { shape: P.map(p => dB(p / top)), heave, alike: x / Math.sqrt(a * b + 1e-20) };
}
const [, , what, ...more] = process.argv;
if (what) {
  const dir = mkdtempSync(join(tmpdir(), 's88crowd-')), w = join(dir, 'a.wav'), show = (name, r) => { console.log(name.padEnd(12), 'shape', r.shape.map(v => v.toFixed(1).padStart(6)).join(''), '  heave', r.heave.map(v => v.toFixed(1).padStart(5)).join(''), '  alike', r.alike.toFixed(2)); };
  console.log('octaves at', F.join(' '));
  if (what === 'file') for (const f of more) show(f.split('/').pop().slice(0, 12), crowd(wav(f)));
  else {
    const rows = []; for (const f of readdirSync(what).filter(f => /\.(aiff?|wav)$/i.test(f) && new RegExp(more[0] || '.', 'i').test(f))) { execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@48000', join(what, f), w]); rows.push(crowd(wav(w))); }
    show(rows.length + ' sounds', { shape: F.map((_, i) => mid(rows.map(r => r.shape[i]))), heave: F.map((_, i) => mid(rows.map(r => r.heave[i]))), alike: mid(rows.map(r => r.alike)) });
  }
  rmSync(dir, { recursive: true });
}
