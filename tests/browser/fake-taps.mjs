// A stand-in for the engine's taps (M.watch), in their exact shape, for the tests of a face: tests/browser/fx-face.mjs.
// It works out what an effect would say from its settings and the song's clock, so a picture drawn from it must say Test.
// Give it to page.evaluate. `real: true` leaves out the sign that it is a stand-in, to see how Live looks.
export function fakeTaps({ real = false } = {}) {
  const M = window.S88, X = window.S88FxShapes, watches = new Set();
  let at = 0; const RATE = M.sampleRate();
  const step = () => {
    for (const w of watches) {
      const s = M.song, x = s.tracks[w.place.t].inserts[w.place.slot]; if (!x || x.on === 0) continue;
      const sheet = window.S88D.effectSheet(x, s), n = 24, one = 64 / RATE * s.bpm / 15, d = w.box;
      d.at = at; d.live = true;
      const loud = p => { const b = (p / 4) % 1, hit = -4 - 46 * (1 - Math.exp(-b * 2.2)) - (Math.floor(p / 4) % 2 ? 6 : 0); return Math.max(-52, hit); };
      if (w.kind === 'gain') { d.gr = new Float32Array(n); for (let i = 0; i < n; ++i) { const p = at - (n - 1 - i) * one;
        if (sheet.picture.kind === 'dip') { const q = X.dip(sheet, x.p, s.bpm, x.mix), turn = p / 4 / q.beats; d.gr[i] = 20 * Math.log10(Math.max(1e-5, X.dipGain(q, turn - Math.floor(turn)))); }
        else d.gr[i] = -Math.max(0, loud(p) + 24) * 0.7; } }
      if (w.kind === 'level') { d.in = new Float32Array(n); d.out = new Float32Array(n); d.key = null; for (let i = 0; i < n; ++i) { const p = at - (n - 1 - i) * one; d.in[i] = loud(p); d.out[i] = loud(p) - Math.max(0, loud(p) + 24) * 0.7 + 4; } }
      if (w.kind === 'hits') d.hits = Math.floor(at / 4) !== Math.floor((at - n * one) / 4) ? [{ at: Math.floor(at / 4) * 4, level: 0.8 }] : [];
      w.fn(d);
    }
    at += 24 * 64 / RATE * M.song.bpm / 15;
  };
  M.watch = (place, kind, fn) => {
    if (watches.size >= 8) throw new Error('Eight pictures are measured already. Close one first.');
    const w = { place, kind, fn, box: { at: 0, live: false } }; watches.add(w); return () => watches.delete(w);
  };
  if (!real) M.watch.fake = true;
  window.fakeTaps = { watches, run: (count = 200) => { for (let i = 0; i < count; ++i) step(); }, timer: setInterval(step, 32) };
}
