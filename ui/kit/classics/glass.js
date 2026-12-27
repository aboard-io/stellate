// LOOKING GLASS's panel (ui/kit/drum-bench.js): what the drum in hand is made of, from low to high, with a mirror standing at half
// the clock it is read at. What the recording has is on the left. On the right is its reflection, which no filter takes away, and which is the
// brightness people like it for. Pull the mirror and the clock follows: down, and the drum is lower, and the reflection comes in where it is heard.
// After the digital machine of 1982 (docs/CLONES.md).
(function (root) {
'use strict';
// each of the machine's own sounds as the engine makes it at its first clock: 40 bands of 350 Hz, a digit of base 36 for 1.7 dB each, 0 for 60 under the loudest
const HAS = { 46: 'zhghghdeeeba6633140101000000000000000000', 47: 'zukkmomooppppqqqqsspoopommnnmnmklllkkjlj', 48: 'qtxzvwwxxvuuuustsrsqpqnoqnmmljkhihigffed', 49: 'giklntqutzpztvzvvsxutysssytrtwwuttttttrr', 50: '9djjjrlrmzlyqszpsmqosyqpowqnosrppoorornm', 51: 'ziecefda67540000000000000000000000000000', 52: 'hwmlzvonhjrytokgillic8efeadada8886333444', 53: 'mzvjpedpjeecjfffeccbcedbadaccba9999aaba9', 54: 'zupjfhhegeed9797520000000000000000000000', 55: 'chkloorrtuwwwwuwyywyyzyxwwvvttusrrrrqpqo', 56: '9bbeeeihhjkkmprxlxpozokhbjsuynjigd7pohae', 57: 'bnoslotrrttvwwwyzzxzyzyzzyyyxyxyxvxwwxww', 58: '9onuwtlwqmoptvqrttstuutuwzttututsttrstst' };
const TOP = 28000, voice = c => root.S88DrumMachines.defs.glass.voices[Math.max(0, c.voice)], clock = c => 28000 * 2 ** ((c.knob(voice(c)[0], 'TUNE') - 5) / 5), X = (c, hz) => 6 + hz / TOP * (c.w - 12), foot = c => c.h - 20, STEPS = (c) => 8 - c.knob(voice(c)[0], 'BITS') * .45;
root.S88DrumBench.make('glass', { title: 'LOOKING GLASS', face: 'square', wide: 1, case: '#24262b', finish: 'satin', ink: '#e8ecef', level: '#4fc3c9', knob: '#d4d8dc', point: '#24262b', on: '#6fe3e6', keys: '#d4d8dc', colours: ['#d4d8dc', '#8fa3ad', '#d4d8dc', '#8fa3ad'], lit: '#6fe3e6', hard: '#ffffff', glass: '#0b0e11',
  picture: { h: 250, small: 200,
    print: (P, w, h) => `<g style="--pt-ink:rgba(210,228,234,.75)">${[5, 10, 15, 20, 25].map(k => P.word(k + ' KHZ', X({ w }, k * 1000), h - 7, { size: 4.8 })).join('')}</g>`,
    draw(g, c) {
      const { w, h } = c, base = foot(c), fc = clock(c), mid = fc / 2, V = voice(c), has = HAS[V[2]], band = 350 * fc / 28000, age = c.hit(Math.max(0, c.voice)) / 1000, lit = c.still ? .3 : Math.max(.18, Math.exp(-age * 3)), high = base - 16, xm = X(c, Math.min(TOP, mid));
      g.fillStyle = '#0b0e11'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,180,190,.13)'; g.lineWidth = 1; for (let k = 5; k < 28; k += 5) { g.beginPath(); g.moveTo(X(c, k * 1000), 6); g.lineTo(X(c, k * 1000), base); g.stroke(); }
      const gone = g.createLinearGradient(xm, 0, w, 0); gone.addColorStop(0, 'rgba(120,200,215,.16)'); gone.addColorStop(1, 'rgba(120,200,215,.02)'); g.fillStyle = gone; g.fillRect(xm, 6, w - xm, base - 6);
      // the bands, and beyond the mirror the same turned about, as low as a held step leaves them: sin(x)/x of the clock
      for (let turn = 0; turn < 3; ++turn) for (let i = 0; i < 40; ++i) {
        const at = turn === 0 ? i * band : turn === 1 ? fc - (i + 1) * band : fc + i * band; if (at > TOP) continue; const q = Math.PI * (at + band / 2) / fc, held = 20 * Math.log10(Math.max(.02, Math.abs(Math.sin(q) / q))), db = (parseInt(has[i], 36) - 35) * 60 / 35 + (turn ? held : 0), a = Math.max(0, 1 + db / 60); if (!a) continue;
        const x = X(c, at), bw = Math.max(1.2, X(c, at + band) - x - 1.2), hh = a * high; g.fillStyle = turn ? `rgba(150,215,235,${(.16 + .45 * lit).toFixed(2)})` : `rgba(${Math.round(80 + 150 * lit)},${Math.round(205 + 40 * lit)},${Math.round(205 + 40 * lit)},${(.5 + .5 * lit).toFixed(2)})`; g.fillRect(x, base - hh, Math.min(bw, w - 4 - x), hh);
      }
      const floor = base - Math.max(0, 1 - STEPS(c) * 6.02 / 60) * high; g.setLineDash([3, 4]); g.strokeStyle = 'rgba(255,190,110,.75)'; g.beginPath(); g.moveTo(6, floor); g.lineTo(w - 6, floor); g.stroke(); g.setLineDash([]);
      const gl = g.createLinearGradient(xm - 5, 0, xm + 5, 0); gl.addColorStop(0, '#5f757d'); gl.addColorStop(.45, '#f4fbfd'); gl.addColorStop(1, '#7f98a1'); g.fillStyle = gl; g.fillRect(xm - 3, 4, 6, base - 2); g.fillStyle = '#e9f6f8'; g.beginPath(); g.moveTo(xm - 9, 4); g.lineTo(xm + 9, 4); g.lineTo(xm, 15); g.fill();
      g.font = '600 12px ui-monospace, monospace'; g.fillStyle = '#e9f6f8'; const t = (fc / 1000).toFixed(1) + ' kHz', right = xm + 92 < w; g.textAlign = right ? 'left' : 'right'; g.fillText(t, xm + (right ? 13 : -13), 18);
      if (c.step >= 0 && !c.still) { const s = c.pat.notes.some(n => n.n === c.voice && n.s === c.step); g.fillStyle = s ? '#fff' : 'rgba(255,255,255,.2)'; g.fillRect(6, base + 1, (c.step + 1) / c.pat.len * (w - 12), 2); }
    },
    grab(c, x) {
      if (c.voice < 0) c.pick(0); const v = voice(c)[0], from = X(c, clock(c) / 2), id = 'mirror ' + c.grip, put = u => { const hz = Math.max(7000, Math.min(TOP, (u - 6) / (c.w - 12) * TOP)); c.set([[v, 'TUNE', 5 + 5 * Math.log2(2 * hz / 28000)]], 'MIRROR', id); }, near = Math.abs(x - from) < 40; if (!near) put(x);
      return { move(u) { put(near ? from + u - x : u); }, up() { if (!c.playing) c.pick(c.voice); } };
    } } });
})(typeof window !== 'undefined' ? window : globalThis);
