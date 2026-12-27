// SIDEBOARD's panel (ui/kit/drum-bench.js): a map in marquetry of its twenty rhythms, each a piece of veneer dyed another
// colour, in a case of ochre, with a puck on it. Where the puck stands is what plays. Between two rhythms it is both: what they share is
// certain, and what only one has is as likely as it is near. After the preset boxes of the seventies (docs/CLONES.md).
(function (root) {
'use strict';
const TAU = Math.PI * 2, WOODS = ['#a83f2b', '#f0e2c4', '#4f6136', '#e8bd6c', '#2f3b33', '#c9cfae', '#7a3b4a', '#eaae8c', '#8a4a1f', '#dcc6d1'] /* dark, light, by turns: for their names */, B = () => root.S88DrumBeats.of('sideboard'), places = new Map();
/** where each rhythm lies: where its book has it, moved off its neighbours until each has room for its name and, under that, for the puck. The corner is the puck's own */
const DISH = 56, pos = (c, b) => {
  const key = c.w + ' ' + c.h; let l = places.get(key); if (!l) { l = B().map(b => [(.1 + b.at[0] / 100 * .8) * c.w, (.07 + b.at[1] / 100 * .86) * c.h]); const X = c.w < 400 ? 84 : 96, Y = 54; let more = true;
    for (let turn = 0; more && turn < 400; ++turn) {
      more = false; for (const p of l) for (const q of l) { const dx = q[0] - p[0], dy = q[1] - p[1], over = 1 - Math.max(Math.abs(dx) / X, Math.abs(dy) / Y); if (p === q || over <= .01) continue; more = true; const along = Math.abs(dx) / X > Math.abs(dy) / Y, s = Math.sign(along ? dx : dy) || 1; if (along) { p[0] -= s * over * X / 4; q[0] += s * over * X / 4; } else { p[1] -= s * over * Y / 4; q[1] += s * over * Y / 4; } }
      for (const r of l) { r[0] = Math.max(X / 2, Math.min(c.w - X / 2, r[0])); r[1] = Math.max(Y / 2, Math.min(c.h - Y / 2 - 3, r[1])); const in0 = r[0] + X / 2 - (c.w - DISH), in1 = r[1] + Y / 2 - (c.h - DISH); if (in0 > 0 && in1 > 0) { if (in0 < in1) r[0] -= in0; else r[1] -= in1; } }
    }
    places.set(key, l); }
  return l[B().indexOf(b)]; };
/** where the puck lies when it is that rhythm and no other: under the name, never on it */
const home = (c, b) => { const [x, y] = pos(c, b); return [x, y + 15]; }, dish = c => [c.w - 27, c.h - 27];
/** the middle of its piece of wood: of the name and the puck's place together */
const heart = (c, b) => { const [x, y] = pos(c, b); return [x, y - (b.name.includes(' ') ? 5 : 0)]; };
let wood = null; // (cut once for a size)
const spots = new WeakMap(); // (where the puck was left, for a beat that is none of the twenty)
function inlay(c) {
  const z = c.zoom || 1, W = Math.round(c.w * z), H = Math.round(c.h * z), key = W + ' ' + H; if (wood && wood.key === key) return wood.cv;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), at = B().map(b => heart(c, b)), cols = WOODS.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5), 16)]), turn = at.map((_, i) => i * 2.4), noise = (x, y) => { const s = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return s - Math.floor(s); };
  for (let y = 0; y < H; ++y) for (let x = 0; x < W; ++x) {
    const u = x / z, v = y / z; let a = 1e9, b = 1e9, k = 0; for (let i = 0; i < at.length; ++i) { const d = Math.hypot(u - at[i][0], (v - at[i][1]) * 1.5); if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d; }
    const s = Math.sin(turn[k]), q = Math.cos(turn[k]), l = u * q + v * s, n = -u * s + v * q, grain = Math.sin(n * 1.25 + 2.2 * Math.sin(l * .021 + k) + 1.1 * Math.sin(l * .06 + n * .1)) * .5 + Math.sin(n * 4.1 + Math.sin(l * .05) * 3) * .22 + (noise(x >> 1, y >> 1) - .5) * .35, edge = b - a, m = edge < 1.5 ? .35 : 1 + .11 * grain + (edge < 3.4 ? .12 : 0), o = (y * W + x) * 4, col = cols[k % cols.length];
    im.data[o] = col[0] * m; im.data[o + 1] = col[1] * m; im.data[o + 2] = col[2] * m; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); g.setTransform(z, 0, 0, z, 0, 0); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 1.25;
  B().forEach((b, i) => { // (its name, let into the wood)
    const [x, y] = pos(c, b), l = b.name.toUpperCase().split(' '), cut = l.map((_, j) => [l.slice(0, j).join(' '), l.slice(j).join(' ')]).slice(1).sort((a, b) => Math.max(...a.map(q => q.length)) - Math.max(...b.map(q => q.length)))[0], t = cut || l, size = 9.2, lead = 12.6; g.strokeStyle = (i % WOODS.length) % 2 ? '#2b1409' : '#fbf1da';
    t.forEach((q, j) => { const d = / d="([^"]*)"/.exec(root.S88ClassicLine.word(q, x, y - 7.4 - (t.length - 1) * 3 + (j - (t.length - 1) / 2) * lead, { size, track: .08, wide: .84 })); if (d) g.stroke(new Path2D(d[1])); });
    const [u, v] = home(c, b); g.beginPath(); g.arc(u, v, 3, 0, TAU); g.stroke();
  });
  { const [x, y] = dish(c), l = g.createLinearGradient(0, y - 20, 0, y + 20); l.addColorStop(0, '#1c0f07'); l.addColorStop(1, '#4a2f1c'); g.fillStyle = l; g.beginPath(); g.arc(x, y, 20, 0, TAU); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#d9b36a'; g.stroke(); }
  wood = { key, cv }; return cv;
}
/** how much of each rhythm is heard at a place: the three nearest of the nearest one's length (a rhythm in three keeps out of one in four), and the fourth is where a third comes in from nothing */
function shares(c, x, y) {
  const n = b => root.S88DrumBeats.read(c.machine, b).len, all4 = B().map((b, i) => { const [u, v] = home(c, b); return [1 / (Math.hypot(x - u, y - v) ** 2 + 60), i]; }).sort((a, b) => b[0] - a[0]), long = n(B()[all4[0][1]]), l = all4.filter(([, i]) => n(B()[i]) === long), w = l.slice(0, 3).map(([q, i]) => [q - (l[3] ? l[3][0] : 0), i]), all = w.reduce((a, q) => a + q[0], 0); return w.map(([q, i]) => [q / all, i]);
}
/** the beat of those shares: how likely a hit is is how much of what is heard has it */
function mixed(c, list) {
  if (list[0][0] > .8) return root.S88DrumBeats.read(c.machine, B()[list[0][1]]);
  const same = list.map(([w, i]) => [w, root.S88DrumBeats.read(c.machine, B()[i])]), first = same[0][1], at = new Map(); let shuffle = 0;
  for (const [w, r] of same) { shuffle += w * r.shuffle; for (const [k, s, q] of r.hits) { const o = at.get(k + ' ' + s) || at.set(k + ' ' + s, { k, s, p: 0, v: 0, a: 0, r: q.r }).get(k + ' ' + s); o.p += w * (q.p || 100) / 100; o.v += w * q.v; o.a += w * (q.a || 0); o.n = (o.n || 0) + w; } }
  return { hits: [...at.values()].filter(o => o.p > .12).map(o => [o.k, o.s, { v: Math.round(o.v / o.n), ...(o.a / o.n > .5 ? { a: 1 } : {}), ...(o.p < .88 ? { p: Math.round(o.p * 20) * 5 } : {}), ...(o.r > 1 ? { r: o.r } : {}) }]), len: first.len, shuffle: Math.round(shuffle) };
}
/** where it was put, or on the rhythm that plays, or in its dish */
const puck = c => { const at = spots.get(c.state), i = c.beat(); return at && at.pat === c.pat ? [at.x * c.w, at.y * c.h] : i >= 0 ? home(c, B()[i]) : null; };
root.S88DrumBench.make('sideboard', { face: 'engraved', case: '#c9973a', finish: 'satin', ink: '#2a1c10', level: '#a83f2b', knob: '#2f3b33', point: '#f7efdc', on: '#e2694a', keys: '#f4ead2', colours: ['#f7efdc', '#dfe0c4', '#f7efdc', '#dfe0c4'], model: 'dome',
  picture: { h: 360, small: 380,
    draw(g, c) {
      g.drawImage(inlay(c), 0, 0, c.w, c.h); const at = puck(c); if (!at) return;
      const [x, y] = at, l = shares(c, x, y).filter(([w], i) => !i || w > .02); g.lineCap = 'round';
      for (const [w, i] of l) { const [u, v] = home(c, B()[i]); for (const [ink, more] of [[`rgba(32,24,16,${(.3 + .5 * w).toFixed(2)})`, 2.4], [`rgba(255,248,224,${(.35 + .65 * w).toFixed(2)})`, 0]]) { g.strokeStyle = ink; g.lineWidth = 1 + 5 * w + more; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); g.beginPath(); g.arc(u, v, 5 + 9 * w, 0, TAU); g.lineWidth = 1.6 + more; g.stroke(); } }
      const beat = c.step >= 0 ? c.step / c.pat.len * TAU : -1, r = 11.5;
      if (beat >= 0) { g.strokeStyle = '#fff8dc'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + beat + .02); g.stroke(); }
    },
    hands: c => { const [x, y] = puck(c) || dish(c); return [{ id: 'puck', x, y, way: 'both', held: true }]; },
    grab(c) {
      let was = ''; return { move(u, v) { u = Math.max(20, Math.min(c.w - 20, u)); v = Math.max(20, Math.min(c.h - 20, v)); const b = mixed(c, shares(c, u, v)), s = JSON.stringify(b); if (s !== was) { was = s; c.put(b, 'puck ' + c.grip); } spots.set(c.state, { x: u / c.w, y: v / c.h, pat: root.S88ClassicDrums.pattern(c.place).pat }); } };
    },
    // (a press on a piece of it: that rhythm)
    tap(c, x, y) { const far = b => { const [u, v] = heart(c, b); return Math.hypot(x - u, (y - v) * 1.5); }, b = B().slice().sort((a, b) => far(a) - far(b))[0]; spots.delete(c.state); c.put(root.S88DrumBeats.read(c.machine, b)); root.S88ClassicDrums.turnTo(c.state, 0); } } });
})(typeof window !== 'undefined' ? window : globalThis);
