// WHAT GOES INTO AN EFFECT, SEEN: how each dry sound of the Synth Book looks (ui/synthbook/play.js DRY), so that a page shows "before"
// from the first moment. ui/synthbook/pages/dry.json: { voice: { env, spec }, ... }, measured as the page's own analyser measures
// (Blackman, 2048, -100 to -30 dB, at the player's 0.9). node tools/synthbook.mjs dry makes it, after a change of a dry sound.
import { writeFileSync } from 'node:fs';
import { ready, render, RATE } from './bench.mjs';
const N = 2048, WINDOW = Float64Array.from({ length: N }, (_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N));
function fft(re, im) {
  for (let i = 1, j = 0; i < N; ++i) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let l = 2; l <= N; l <<= 1) for (let i = 0; i < N; i += l) for (let k = 0; k < l / 2; ++k) { const a = -2 * Math.PI * k / l, c = Math.cos(a), s = Math.sin(a), p = i + k, q = p + l / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
}
export async function dry() {
  await ready(); await import('../../ui/synthbook/leaf.js');
  const Play = window.S88SynthbookPlay, { bandsOf, BANDS, SLOTS } = window.S88SynthbookLeaf, out = {};
  for (const name of Object.keys(Play.DRY)) {
    const song = await Play.dry(name), secs = song.tracks[0].patterns[0].len / 4 * 60 / song.bpm, { l, r } = await render(song, 2 * secs), long = Math.floor(secs * RATE);
    const at = i => 0.45 * ((l[long + i] || 0) + (r[long + i] || 0)), spec = new Float64Array(BANDS); let n = 0; // (the second round: what rings over from the first is in it)
    for (let from = 0; from + N < long; from += N) { const re = Float64Array.from(WINDOW, (w, i) => w * at(from + i)), im = new Float64Array(N); fft(re, im); const bins = Array.from({ length: N / 2 }, (_, k) => Math.max(0, Math.min(255, (20 * Math.log10(Math.hypot(re[k], im[k]) / N + 1e-9) + 100) / 70 * 255))); bandsOf(bins, RATE).forEach((v, i) => { spec[i] += v; }); ++n; }
    const env = Array.from({ length: SLOTS }, (_, k) => { let top = 0; for (let i = Math.floor(k * long / SLOTS); i < (k + 1) * long / SLOTS; ++i) top = Math.max(top, Math.abs(at(i))); return +top.toFixed(3); });
    out[name] = { env, spec: Array.from(spec, v => +(v / n).toFixed(3)) };
  }
  writeFileSync(new URL('../../ui/synthbook/pages/dry.json', import.meta.url), JSON.stringify(out) + '\n'); return out;
}
