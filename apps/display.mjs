import { activeNotes } from '../kits/notation-kit/index.mjs';
import { spectrum } from '../kits/analysis-kit/index.mjs';

/** @param {HTMLCanvasElement} canvas @param {import('./contracts.js').Example} app @param {string} accent */
export function display(canvas, app, accent) {
  const context = canvas.getContext('2d');
  if (!context) throw Error('Canvas unavailable');
  const c = context,
    paper = '#fffae6',
    muted = '#64756e';
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} color */
  const box = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  /** @param {number} x @param {number} y @param {number} r @param {string} color */
  function disc(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  /** @param {number} x @param {number} y @param {string} value */
  function label(x, y, value, color = paper, size = 16) {
    c.font = 'bold ' + size + 'px monospace';
    c.fillStyle = color;
    c.fillText(value, x, y, 220);
  }
  /** @param {import('./contracts.js').State} state @param {import('../kits/composition-kit/index.js').Song} song @param {number} [seconds] @param {Float32Array} [pcm] */
  function draw(state, song, seconds = 0, pcm) {
    const step = (seconds * song.bpm) / 15;
    const tracks = song.tracks.map((t) => {
      if (!t.patterns[0]) throw Error('Missing pattern');
      return t.patterns[0];
    });
    if (!tracks[0] || !song.sections[0]) throw Error('Missing song section');
    /** @type {(import("../kits/composition-kit/index.js").WrittenNote|undefined)[]} */
    const live = tracks.map((p) => activeNotes({ notes: p.notes, steps: p.len }, Math.min(step, p.len))[0]);
    box(0, 0, 800, 400, '#182522');
    for (let i = 0; i < 800; i += 25) {
      box(i, 0, 1, 400, '#273731');
      box(0, i, 800, 1, '#273731');
    }
    label(26, 37, song.name.toUpperCase(), accent);
    label(640, 37, 'BAR 0' + (1 + Math.floor(step / 16)) + ' / 0' + song.sections[0].bars);
    if (app.monitor?.(c, state, song, live, seconds, pcm, { label, box, disc, paper, accent, muted })) {
      // The app rendered its signal path.
    } else if (state.body) {
      const key = (live[0]?.n ?? -1) - 60;
      for (let i = 0; i < 13; i++) {
        const x = 76 + i * 50,
          h = 220 - i * 9,
          y = 208 - h / 2 + (key === i ? 7 : 0);
        const color = i === key ? accent : paper;
        if (state.body === 'drum') {
          disc(x + 20, 208, 23, color);
          disc(x + 20, 208, 18, muted);
          disc(x + 20, 208, 16, color);
        } else if (state.body === 'string.wave') {
          for (let j = 0; j < 3; j++) box(x + 12 + j * 6, y, 2, h, color);
        } else {
          box(x, y + 6, 39, h, muted);
          box(x, y, 39, h, color);
          if (state.body === 'plate.free') box(x + 8, y + 8, 6, h - 16, '#acbab2');
        }
        for (const pos of [y + 14, y + h - 14]) disc(x + 20, pos, 4, '#182522');
        label(x + 13, 350, i === key ? '▲' : String(i + 1), i === key ? accent : muted);
      }
      const x = 96 + Math.max(0, key) * 50,
        y = 75 + Math.max(0, key) * 4.5;
      c.save();
      c.translate(x, y);
      c.rotate(0.52);
      box(-4, -104, 8, 104, accent);
      if (state.exciter === 'bow') box(-6, -120, 12, 220, accent);
      else disc(0, 0, state.exciter === 'mallet' ? 21 : 9, accent);
      c.restore();
    } else if (app.motion) {
      const height = app.motion(state, seconds).height;
      box(74, 316, 650, 12, paper);
      for (let i = 0; i < 32; i++) box(74 + 20 * i, 333, 8, 6, muted);
      const x = 124 + (500 * step) / 32,
        y = 289 - height * 94;
      disc(x, y, 27, accent);
      disc(x - 9, y - 10, 6, paper);
      for (const n of tracks[0].notes) box(124 + (n.s / 32) * 500, 317, 5, 10, accent);
    } else if (state.line1 !== undefined) {
      live.forEach((n, i) => {
        const x = 155 + 245 * i;
        c.fillStyle = n ? '#663b48' : '#2c3a36';
        c.beginPath();
        c.moveTo(x, 52);
        c.lineTo(x - 107, 310);
        c.lineTo(x + 107, 310);
        c.fill();
        disc(x, 280, 59, n ? accent : muted);
        disc(x, 186, 44, paper);
        for (const d of [-12, 12]) disc(x + d, 180, 4, '#172020');
        disc(x, 204, n ? 6 + 4 * Math.sin(seconds * 25) : 2, '#172020');
        c.textAlign = 'center';
        label(x, 112, n?.w ?? song.tracks[i]?.name ?? '', n ? accent : paper, 24);
        c.textAlign = 'left';
      });
      box(0, 310, 800, 46, '#182522');
    } else if (state.reply) {
      tracks.forEach((p, i) => {
        label(48 + i * 360, 100, i ? 'REPLY' : 'YOU');
        for (const n of p.notes) box(50 + n.s * 5.5, 240 - (n.n - 60) * 4, n.l * 5, 7, i ? accent : paper);
      });
      box(49 + step * 5.5, 116, 3, 205, accent);
    } else {
      c.save();
      c.translate(247, 205);
      c.rotate(seconds * 3.49);
      for (let r = 146; r > 50; r -= 4) {
        disc(0, 0, r, '#34443f');
        disc(0, 0, r - 1, '#0e1412');
      }
      disc(0, 0, 51, accent);
      disc(0, 0, 7, paper);
      disc(0, -32, 5, '#182522');
      c.restore();
      song.tracks.forEach((t, i) => {
        label(467, 106 + i * 64, t.name);
        for (let j = 0; j < 20; j++)
          box(467 + j * 13, 118 + i * 64, 9, 12, j < (t.level * (live[i]?.v ?? 30)) / 500 ? accent : muted);
      });
    }
    if (pcm) {
      const i = Math.floor(seconds * 48000);
      if (i + 1024 < pcm.length) {
        const bins = spectrum(pcm.subarray(i, i + 1024), 48000);
        for (let j = 0; j < 95; j++) box(23 + j * 8, 389, 6, -Math.min(28, (bins[j] ?? 0) * 460), accent);
      }
    }
    box(0, 396, (800 * step) / tracks[0].len, 4, accent);
  }
  return draw;
}
