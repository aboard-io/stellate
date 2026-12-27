// Many songs heard by the engine at once, a few threads side by side, each song as some numbers (tests/lessons-all.test.mjs).
//   await hearAll([song, ...]) -> [{ level, peak, bright, ... }, ...]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

export async function hearAll(songs) {
  const out = Array(songs.length), n = Math.min(4, availableParallelism(), songs.length); let next = 0;
  await Promise.all(Array.from({ length: n }, () => new Promise((done, bad) => {
    const w = new Worker(new URL(import.meta.url)), more = () => { if (next < songs.length) w.postMessage([next, JSON.stringify(songs[next++])]); else w.terminate().then(done, bad); };
    w.on('message', ([i, r]) => { if (i >= 0) out[i] = r; more(); }); w.on('error', bad);
  })));
  return out;
}

if (!isMainThread) {
  const { engine, rms, peak } = await import('./hosts-kit.mjs'), { bands, BANDS } = await import('./sound-kit.mjs');
  const dB = x => 20 * Math.log10(Math.max(1e-9, x));
  const heard = async song => {
    const e = await engine(song); e.call('play'); const secs = Math.max(...song.tracks.map(t => t.patterns[t.cur || 0].len)) * 15 / song.bpm;
    e.stereo(secs); const { l, r } = e.stereo(secs), mid = l.map((v, i) => (v + r[i]) / 2), w = 441, win = []; // (the second time round: its tails are in it)
    for (let i = 0; i + w < mid.length; i += w) win.push(dB(rms(mid.subarray(i, i + w)))); win.sort((a, b) => a - b);
    const q = p => win[Math.floor(p * (win.length - 1))], b = bands(mid).map(d => 10 ** (d / 10)), sum = f => b.reduce((s, v, i) => s + f(v, BANDS[i]), 0), level = dB(Math.hypot(rms(l), rms(r)) / Math.SQRT2);
    return { level, peak: dB(Math.max(peak(l), peak(r))), bright: 2 ** (sum((v, f) => v * f * Math.log2(f)) / sum((v, f) => v * f)), low: 10 * Math.log10(sum((v, f) => f < 250 ? v : 0)), top: 10 * Math.log10(sum((v, f) => f > 6000 ? v : 0)),
      tail: q(0.2), body: q(0.5), loud: q(0.95), spread: q(0.95) - q(0.2), side: dB(rms(l)) - dB(rms(r)), lost: level - dB(rms(mid)) };
  };
  parentPort.on('message', async ([i, song]) => parentPort.postMessage([i, await heard(JSON.parse(song))]));
  parentPort.postMessage([-1, null]);
}
