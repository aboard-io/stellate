// SIDEBOARD's panel (ui/kit/drum-bench.js): a walnut cabinet whose lid is a map in marquetry of its twenty rhythms, each a piece of
// another wood, with a brass puck on it. Where the puck stands is what plays. Between two rhythms it is both: what they share is
// certain, and what only one has is as likely as it is near. After the preset boxes of the seventies (docs/CLONES.md).
(function (root) {
'use strict';
const TAU = Math.PI * 2, WOODS = ['#8a4f26', '#c08a4a', '#5e2f17', '#d9b173', '#74401f', '#a9713a', '#3f2112', '#e3c48d', '#93562c', '#b67b3d'], B = () => root.S88DrumBeats.of('sideboard'), pos = (c, b) => [(.04 + b.at[0] / 100 * .92) * c.w, (.05 + b.at[1] / 100 * .9) * c.h];
let wood = null; // (cut once for a size)
const spots = new WeakMap(); // (where the puck was left, for a beat that is none of the twenty)
function inlay(c) {
  const z = c.zoom || 1, W = Math.round(c.w * z), H = Math.round(c.h * z), key = W + ' ' + H; if (wood && wood.key === key) return wood.cv;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), at = B().map(b => pos(c, b)), cols = WOODS.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5), 16)]), turn = at.map((_, i) => i * 2.4), noise = (x, y) => { const s = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return s - Math.floor(s); };
  for (let y = 0; y < H; ++y) for (let x = 0; x < W; ++x) {
    const u = x / z, v = y / z; let a = 1e9, b = 1e9, k = 0; for (let i = 0; i < at.length; ++i) { const d = Math.hypot(u - at[i][0], (v - at[i][1]) * 1.15); if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d; }
    const s = Math.sin(turn[k]), q = Math.cos(turn[k]), l = u * q + v * s, n = -u * s + v * q, grain = Math.sin(n * 1.25 + 2.2 * Math.sin(l * .021 + k) + 1.1 * Math.sin(l * .06 + n * .1)) * .5 + Math.sin(n * 4.1 + Math.sin(l * .05) * 3) * .22 + (noise(x >> 1, y >> 1) - .5) * .35, edge = b - a, m = edge < 1.5 ? .35 : 1 + .11 * grain + (edge < 3.4 ? .12 : 0), o = (y * W + x) * 4, col = cols[k % cols.length];
    im.data[o] = col[0] * m; im.data[o + 1] = col[1] * m; im.data[o + 2] = col[2] * m; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); g.setTransform(z, 0, 0, z, 0, 0); g.lineCap = g.lineJoin = 'round'; g.lineWidth = c.phone ? .85 : 1;
  B().forEach((b, i) => { // (its name, let into the wood)
    const [x, y] = pos(c, b), l = b.name.toUpperCase().split(' '), half = Math.ceil(l.length / 2), t = l.length > 1 && b.name.length > 9 ? [l.slice(0, half).join(' '), l.slice(half).join(' ')] : [l.join(' ')], size = c.phone ? 4.3 : 5.2; g.strokeStyle = i % 2 ? '#2b1409' : '#f7e6c0';
    t.forEach((q, j) => { const d = / d="([^"]*)"/.exec(root.S88ClassicLine.word(q, x, y + 2 + (j - (t.length - 1) / 2) * (c.phone ? 7.4 : 8.8), { size, track: .14 })); if (d) g.stroke(new Path2D(d[1])); });
  });
  wood = { key, cv }; return cv;
}
/** how much of each rhythm is heard at a place: the three nearest, and the fourth is where a third comes in from nothing */
function shares(c, x, y) {
  const l = B().map((b, i) => { const [u, v] = pos(c, b); return [1 / (Math.hypot(x - u, y - v) ** 2 + 60), i]; }).sort((a, b) => b[0] - a[0]), w = l.slice(0, 3).map(([q, i]) => [q - l[3][0], i]), all = w.reduce((a, q) => a + q[0], 0); return w.map(([q, i]) => [q / all, i]);
}
/** the beat of those shares: how likely a hit is is how much of what is heard has it */
function mixed(c, list) {
  if (list[0][0] > .8) return root.S88DrumBeats.read(c.machine, B()[list[0][1]]);
  const first = root.S88DrumBeats.read(c.machine, B()[list[0][1]]), same = list.map(([w, i]) => [w, root.S88DrumBeats.read(c.machine, B()[i])]).filter(([, r]) => r.len === first.len), all = same.reduce((a, q) => a + q[0], 0), at = new Map(); let shuffle = 0; // (a rhythm in three keeps out of one in four)
  for (const [w, r] of same) { shuffle += w / all * r.shuffle; for (const [k, s, q] of r.hits) { const o = at.get(k + ' ' + s) || at.set(k + ' ' + s, { k, s, p: 0, v: 0, a: 0, r: q.r }).get(k + ' ' + s); o.p += w / all * (q.p || 100) / 100; o.v += w / all * q.v; o.a += w / all * (q.a || 0); o.n = (o.n || 0) + w / all; } }
  return { hits: [...at.values()].filter(o => o.p > .12).map(o => [o.k, o.s, { v: Math.round(o.v / o.n), ...(o.a / o.n > .5 ? { a: 1 } : {}), ...(o.p < .88 ? { p: Math.round(o.p * 20) * 5 } : {}), ...(o.r > 1 ? { r: o.r } : {}) }]), len: first.len, shuffle: Math.round(shuffle) };
}
const puck = c => { const i = c.beat(); return i >= 0 ? pos(c, B()[i]) : spots.get(c.state) && spots.get(c.state).pat === c.pat ? [spots.get(c.state).x * c.w, spots.get(c.state).y * c.h] : null; };
root.S88DrumBench.make('sideboard', { title: 'SIDEBOARD', face: 'engraved', case: '#5a2f18', finish: 'satin', ink: '#f2dfb4', level: '#c79a3e', knob: '#e8d9b4', point: '#3b1e0f', on: '#f0b64a', keys: '#d8b871', colours: ['#e9dcbc', '#c79a5a', '#e9dcbc', '#c79a5a'], lit: '#f0b64a', hard: '#fff0c4', glass: '#1d120b', off: '#a88950', model: 'dome',
  trim: (P, W, H, phone) => P.plate(phone ? 5 : 10, phone ? 149 : 45, W - (phone ? 10 : 552), phone ? 224 : 260, '#b98d3c', 'satin', 2, 'cl-raised'),
  picture: { h: 250, small: 214,
    draw(g, c) {
      g.drawImage(inlay(c), 0, 0, c.w, c.h); const at = puck(c); if (!at) { g.fillStyle = 'rgba(20,8,2,.18)'; g.fillRect(0, 0, c.w, c.h); return; }
      const [x, y] = at, l = c.beat() >= 0 ? [[1, c.beat()]] : shares(c, x, y); g.lineCap = 'round';
      for (const [w, i] of l) { const [u, v] = pos(c, B()[i]); g.strokeStyle = `rgba(255,218,130,${(.25 + .7 * w).toFixed(2)})`; g.lineWidth = 1 + 5 * w; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); g.beginPath(); g.arc(u, v, 5 + 13 * w, 0, TAU); g.lineWidth = 1.6; g.stroke(); }
      const beat = c.step >= 0 ? c.step / c.pat.len * TAU : -1, r = c.phone ? 17 : 15; g.fillStyle = 'rgba(20,8,2,.45)'; g.beginPath(); g.arc(x + 2, y + 3.5, r, 0, TAU); g.fill(); const m = g.createRadialGradient(x - 5, y - 6, 1, x, y, r); m.addColorStop(0, '#fff3cb'); m.addColorStop(.4, '#dcae4e'); m.addColorStop(1, '#7c5516'); g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(80,48,8,.6)'; g.lineWidth = 1; for (const q of [.8, .55, .3]) { g.beginPath(); g.arc(x, y, r * q, 0, TAU); g.stroke(); }
      if (beat >= 0) { g.strokeStyle = '#fff8dc'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 3, -Math.PI / 2, -Math.PI / 2 + beat + .02); g.stroke(); }
    },
    grab(c, x, y) {
      let was = ''; const to = (u, v) => { u = Math.max(4, Math.min(c.w - 4, u)); v = Math.max(4, Math.min(c.h - 4, v)); const b = mixed(c, shares(c, u, v)), s = JSON.stringify(b); if (s !== was) { was = s; c.put(b, 'puck ' + c.grip); } const o = c.place, D = root.S88ClassicDrums; spots.set(c.state, { x: u / c.w, y: v / c.h, pat: D.pattern(o).pat }); };
      to(x, y); return { move: to };
    } } });
})(typeof window !== 'undefined' ? window : globalThis);
