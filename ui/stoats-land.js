// The hill of Stoats (docs/STOATS.md): its skies, clouds, mountains and trees, the boughs, the grass and the halls under it, all of
// them pixels made here with the tools of ui/stoats-art.js. The sun of every sky is at the upper right, and lights what it can reach;
// below the ground the lamps do.
(function (root) {
'use strict';
const { Px, ink, mix, weave, hash, BAYER, ball, OAK, IRON, BRASS, MOSS, EARTHY, PITH, CREAM, INK, stuff } = root.S88StoatsArt;

// skies top to bottom, the far hills, the near ones, grass, leaves. `falls` is what comes down; `air` what the light does to whoever is
// out in it, as parts of red, green and blue
// <spl skies> made by tools/content.mjs from ui/spl/starts/skies.spl: change it there
const SKY = {
  spring: { sky: ['#4f9fc9', '#7cc0d6', '#b4dcd8', '#e6eecb'], far: ['#7fb0ac', '#9cc6b4'], near: ['#4c8a5c', '#6ba564'], grass: ['#2f5e34', '#4d8a3c', '#86b84a', '#c7dd72'], leaf: ['#2c5a3a', '#43843f', '#79b04a', '#f3b7c8'], sun: ['#fff6c8', 0.82, 0.2], falls: '' },
  dawn: { sky: ['#4a4a86', '#8d5f97', '#d97c88', '#f8b27f', '#ffe3a3'], far: ['#7d6594', '#a07a9c'], near: ['#4a5674', '#5f6f7c'], grass: ['#2c4a42', '#46714a', '#7ba254', '#e2c871'], leaf: ['#33454f', '#4c6a55', '#7f9a5c', '#f0b978'], sun: ['#fff1b8', 0.8, 0.62], falls: '', air: [1, 0.94, 0.95] },
  noon: { sky: ['#2b86c5', '#4fabd9', '#8fd0e2', '#d3eedd'], far: ['#6fa7b9', '#92c1bf'], near: ['#3f8463', '#62a262'], grass: ['#2a5b34', '#45893a', '#7fba44', '#cfe36c'], leaf: ['#23573a', '#3a8142', '#70af45', '#b9d95a'], sun: ['#fffbe0', 0.84, 0.16], falls: '' },
  dusk: { sky: ['#2c2a5e', '#5b3a7c', '#a8497f', '#e8705f', '#fbb35c'], far: ['#5a3f72', '#7b4f7d'], near: ['#39375c', '#4c4a68'], grass: ['#27394a', '#3a5c4f', '#648552', '#d9a355'], leaf: ['#2a3350', '#40535a', '#6f7d55', '#e08d54'], sun: ['#ffd27a', 0.78, 0.7], falls: '', air: [0.98, 0.86, 0.9] },
  rain: { sky: ['#4c5f74', '#657a8b', '#8597a0', '#a9b4b0'], far: ['#6d818c', '#7f939a'], near: ['#42605f', '#54736a'], grass: ['#25483a', '#3a6b42', '#648e4d', '#9db86a'], leaf: ['#244740', '#386849', '#5f8a50', '#8fae62'], sun: null, falls: 'rain', air: [0.88, 0.92, 0.98] },
  autumn: { sky: ['#5f86a8', '#94abb0', '#d5c7a0', '#f3dba0'], far: ['#9a8f94', '#b8a48f'], near: ['#8a6a4c', '#a9814e'], grass: ['#4d4a2c', '#7a7034', '#b09a3f', '#e8c659'], leaf: ['#8a3a22', '#c4592a', '#e88d35', '#f8c94e'], sun: ['#fff1c0', 0.8, 0.34], falls: 'leaves' },
  storm: { sky: ['#1f2338', '#343a55', '#4f5a70', '#7a8286'], far: ['#3d4860', '#4c5870'], near: ['#2a3f4a', '#375058'], grass: ['#1c3432', '#2d5140', '#4c754c', '#86a05e'], leaf: ['#1b3438', '#2c4f47', '#497052', '#7a965a'], sun: null, falls: 'storm', air: [0.74, 0.8, 0.92] },
  night: { sky: ['#0f1130', '#1a1f4c', '#2a3468', '#445a86'], far: ['#27335f', '#33426f'], near: ['#1c2c4c', '#28405a'], grass: ['#14283a', '#1f4147', '#386453', '#7d9c6a'], leaf: ['#16273f', '#234148', '#3a6153', '#6c8a66'], sun: ['#f4f0d2', 0.8, 0.2, 'moon'], falls: 'fireflies', air: [0.86, 0.88, 1.02] },
  fog: { sky: ['#93a5a8', '#abbab6', '#c5cec2', '#dee0cd'], far: ['#a9b8b3', '#b7c3b9'], near: ['#7f988c', '#90a797'], grass: ['#3d5b48', '#5b7d55', '#8aa568', '#c4d088'], leaf: ['#45614f', '#64845e', '#8ea770', '#bcc98a'], sun: ['#f7f4dc', 0.76, 0.3], falls: 'mist', air: [0.97, 0.98, 0.98] },
  snow: { sky: ['#5a6fa0', '#8b9dc0', '#bccbdc', '#ecdfdc'], far: ['#a3b1cd', '#c3cddf'], near: ['#7f93b3', '#a9b9d0'], grass: ['#7387aa', '#b4c4da', '#e6eef6', '#ffffff'], leaf: ['#556a80', '#8fa4bb', '#dfe8f2', '#ffffff'], sun: ['#fff4dc', 0.8, 0.4], falls: 'snow', winter: true },
};
// </spl>
const EARTH = ['#271722', '#3a2430', '#4b2c38', '#5f3a40', '#74463f', '#8c5a42'], HALL = ['#2b1a28', '#3b2431', '#4d2f36', '#62403a', '#7a5240', '#96683f', '#b58246', '#d6a357', '#f0c675'];
/** a colour ramp drawn out to n steps */
const drawn = (hexes, n) => Array.from({ length: n }, (_, i) => { const q = i / (n - 1) * (hexes.length - 1), k = Math.min(hexes.length - 2, Math.floor(q)); return mix(hexes[k], hexes[k + 1], q - k); });
const at = (s, v) => { const q = Math.max(0, Math.min(1, v)) * (s.sky.length - 1), k = Math.min(s.sky.length - 2, Math.floor(q)); return mix(s.sky[k], s.sky[k + 1], q - k); };
const dark = (c, t) => mix(c, '#1c1430', t), pale = (c, t) => mix(c, '#fffbe8', t);
/** a rough line that meets itself after w: noise of several sizes, -1 to 1 */
function rough(seed, w, sizes) {
  return x => sizes.reduce((s, [n, a]) => { const u = ((x / w * n) % n + n) % n, k = Math.floor(u), f = u - k, e = f * f * (3 - 2 * f); return s + a * ((hash(k % n, seed + n) * (1 - e) + hash((k + 1) % n, seed + n) * e) * 2 - 1); }, 0);
}

// ---------------------------------------------------------------- the sky and what is in it
/** the sky is the same all the way along, so eight dots of it are enough */
function sky(s, h, ground) { const p = new Px(8, h), r = drawn(s.sky, 25).map(ink), deep = Math.max(80, ground); for (let y = 0; y < h; ++y) for (let x = 0; x < 8; ++x) p.d[y * 8 + x] = weave(r, y / deep, x, y, 0.4); return p; }
/** the sun with its glow, or the moon: { p, x: 0 to 1 across the hill, y } */
function sun(s, ground) {
  if (!s.sun) return null; const [c, fx, fy, moon] = s.sun, deep = Math.max(80, ground), r = moon ? 18 : 21, y = Math.round(Math.max(r + 12, deep * fy)), R = Math.round(r * 2.2), p = new Px(R * 2 + 1, R * 2 + 1), here = at(s, y / deep), glow = [mix(here, c, 0.16), mix(here, c, 0.34), mix(here, c, 0.58)].map(ink), body = [mix(c, here, 0.32), mix(c, here, 0.12), c, '#ffffff'].map(ink);
  for (let j = -R; j <= R; ++j) for (let i = -R; i <= R; ++i) { const q = Math.hypot(i, j) / r, b = BAYER[(j + 64 & 3) * 4 + (i + 64 & 3)]; let g = 0; if (q <= 1) { g = moon ? body[i - j * 0.8 < -r * 0.75 + b * 3 ? 0 : i - j < -r * 0.2 + b * 3 ? 1 : 2] : body[q > 0.93 ? 1 : 2]; } else { const f = (2.1 - q) / 1.1 * 3; if (f > 0) { const k = Math.floor(f), v = f - k > 0.3 + b * 0.4 ? k + 1 : k; g = v ? glow[Math.min(2, v - 1)] : 0; } } if (g) p.d[(j + R) * p.w + i + R] = g; }
  if (moon) for (const [mx, my, mr] of [[-6, -4, 4], [5, 6, 3], [7, -6, 2], [-2, 9, 2]]) ball(p, R + mx, R + my, mr, mr * 0.9, (u, v) => (u - v > 0.7 ? body[3] : body[u - v < -0.4 ? 0 : 1]));
  return { p, x: fx, y: y - R, r: R };
}
/** four clouds, no two alike, round above and flat below */
function clouds(s, seed = 0) {
  const heavy = ['rain', 'storm'].includes(s.falls), last = s.sky[s.sky.length - 1], under = at(s, heavy ? 0.1 : 0.5), top = heavy ? at(s, 0.75) : pale(last, s.falls === 'fireflies' ? 0.1 : 0.62), r = [under, mix(under, top, 0.3), mix(under, top, 0.62), mix(under, top, 0.86), top].map((c, i) => ink(s.falls === 'mist' ? mix(c, last, 0.4) : i < 2 ? mix(c, under, 0.2) : c));
  return [0, 1, 2, 3].map(n => {
    const wide = [58, 40, 74, 28][n] * (heavy ? 1.35 : 1), h = [30, 22, 34, 15][n], p = new Px(wide * 2 + 8, h + 6), base = h + 2, puffs = [];
    const many = 9 + n * 2 + (heavy ? 5 : 0); for (let i = 0; i < many; ++i) { const u = (i + 0.5) / many * 2 - 1 + (hash(i, seed + n) - 0.5) * 0.16, big = (heavy ? 1 - Math.abs(u) ** 2.4 : n === 1 ? Math.max(0.05, 1 - Math.abs(u - 0.25) * 1.25) * 1.25 : n === 2 ? (0.5 + 0.5 * Math.abs(Math.sin(u * 2.6 + 0.5))) * (1 - u ** 6) * 0.8 : 1 - Math.abs(u) ** 1.7) * (0.45 + hash(i, seed + n + 40) * 0.6), pr = 3.5 + big * h * 0.42; puffs.push([p.w / 2 + u * (wide - pr), base - pr * 0.45 - big * h * 0.36, pr]); }
    for (let y = 0; y < base; ++y) for (let x = 0; x < p.w; ++x) {
      let z = -1, nx = 0, ny = 0; for (const [cx, cy, pr] of puffs) { const dx = (x - cx) / pr, dy = (y - cy) / pr, d = 1 - dx * dx - dy * dy; if (d > 0) { const q = Math.sqrt(d) * pr - (cy - base) * 0.35; if (q > z) { z = q; nx = dx; ny = dy; } } }
      if (z < 0) { if (base - y > 6 || Math.abs(x - p.w / 2) > wide * 0.8 - (base - y)) continue; ny = 0.6; } const low = (base - y) / h; p.d[y * p.w + x] = weave(r, 0.4 + nx * 0.1 - ny * 0.46 + (low - 0.42) * 0.62, x, y, 0.3);
    }
    // (a wisp or two under it)
    for (const [a, l] of [[], [[0.3, 0.26]], [[0.2, 0.34], [0.62, 0.12]], []][n]) for (let i = 0; i < p.w * l; ++i) if (i > 2 || i % 2) p.dot(p.w * a + i, base + 2, r[1]);
    return p;
  });
}

// ---------------------------------------------------------------- what is far away
/** mountains, lit on the side to the sun, with snow on them. All three of these meet themselves after w */
function peaks(s, w, h) {
  const p = new Px(w, h), [a, b] = s.far, haze = at(s, 0.93), line = rough(3, w, [[Math.max(3, Math.round(w / 210)), 0.5], [Math.max(6, Math.round(w / 74)), 0.3], [Math.max(14, Math.round(w / 26)), 0.13], [Math.max(40, Math.round(w / 9)), 0.05]]);
  const shade = [mix(a, dark(a, 0.25), 0.5), a, mix(a, haze, 0.4), mix(a, haze, 0.72)].map(ink), light = [pale(b, 0.16), b, mix(b, haze, 0.45), mix(b, haze, 0.76)].map(ink), white = [ink(mix(haze, '#ffffff', s.winter ? 0.75 : 0.42)), ink(mix(a, '#ffffff', s.winter ? 0.4 : 0.24))];
  const tops = Array.from({ length: w }, (_, x) => h * 0.42 - line(x) * h * 0.52);
  // (a spur runs down from every top, wandering: to the right of it is the sun)
  for (let x = 0; x < w; ++x) {
    const y0 = Math.round(tops[x]); for (let y = Math.max(0, y0); y < h; ++y) {
      const d = y - y0, look = 3 + d * 0.42, wander = Math.round(Math.sin(y * 0.21 + x * 0.02) * 3 + (hash(y >> 2, 5) - 0.5) * 5), l = tops[((x - Math.round(look) + wander) % w + w) % w], r = tops[((x + Math.round(look) + wander) % w + w) % w], sunny = l < r;
      const v = d / (h * 0.62); let c = weave(sunny ? light : shade, v + (hash(x >> 1, y >> 1) - 0.5) * 0.09, x, y, 0.22); if (y0 < h * 0.3 && d < (h * 0.3 - y0) * (0.62 + 0.3 * Math.sin(x * 0.55 + Math.sin(x * 0.19) * 2) + 0.12 * Math.sin(x * 1.3))) c = sunny ? white[0] : white[1]; p.d[y * w + x] = c;
    }
  }
  return p;
}
/** hills in the middle distance: fields and hedges, and mist lying between them */
function downs(s, w, h) {
  const p = new Px(w, h), haze = at(s, 0.95), a = mix(s.near[0], s.far[0], 0.52), b = mix(s.near[1], s.far[1], 0.5), body = [pale(b, 0.18), b, mix(a, b, 0.5), mix(a, haze, 0.18), mix(a, haze, 0.4), mix(a, haze, 0.62)].map(ink), hedge = ink(dark(a, 0.14)), hedge2 = ink(mix(a, dark(a, 0.2), 0.3));
  for (const [k, seed] of [[0, 21], [1, 22]]) {
    const line = rough(seed, w, [[Math.max(2, Math.round(w / 300)), 0.6], [Math.max(4, Math.round(w / 120)), 0.32], [Math.max(9, Math.round(w / 50)), 0.08]]), top = x => h * (0.34 + k * 0.24) - line(x) * h * 0.24;
    for (let x = 0; x < w; ++x) { const y0 = Math.round(top(x)), slope = top(x + 3) - top(x - 3); for (let y = Math.max(0, y0); y < h; ++y) p.d[y * w + x] = weave(body, (y - y0) / (h * 0.55) + (y - y0 < 2 ? 0 : 0.16) - Math.max(-0.14, Math.min(0.14, slope * 0.05)) + (hash(x >> 2, y >> 1) - 0.5) * 0.06, x, y, 0.25); }
    // hedges follow the ground, and small round trees stand in them
    for (let i = 0; i < w / 46; ++i) { let x = hash(i, seed + 3) * w; const run = 14 + hash(i, seed + 4) * 34, drop = 3 + hash(i, seed + 5) * h * 0.2, lean = (hash(i, seed + 6) - 0.5) * 0.5; for (let q = 0; q < run; ++q, ++x) { const xx = Math.round(x) % w, y = Math.round(top(xx) + drop + q * lean); if (y > top(xx)) { p.dot(xx, y, hedge); if (hash(Math.round(x), i) > 0.45) p.dot(xx, y - 1, hedge2); if (hash(Math.round(x), i + 9) > 0.9) ball(p, xx, y - 2, 2.4, 2.2, (u, v) => (u - v > 0.5 ? body[1] : hedge)); } } }
  }
  return p;
}
function pine(p, x, y, t, tones, snow) { // (tones: dark, body, light)
  p.box(x, y - 2, 2, 3, tones[0]); let row = 0;
  for (let j = 0; j < t; ++j) { const tier = 4 + Math.floor(j / 6), inner = j % tier, wide = 0.6 + j / t * t * 0.2 + inner * 0.72, edge = inner === tier - 1; for (let i = -Math.floor(wide); i <= wide; ++i) { if (edge && hash(i + 40, j + x) > 0.62) continue; const far = i / (wide + 0.5); p.dot(x + i + (i > 0 ? 0 : 0), y - t + j - 1, snow && inner < 2 && far > -0.7 ? snow[far > 0 ? 0 : 1] : far > 0.42 && inner > 0 ? tones[2] : inner === 0 && j || far < -0.35 ? tones[0] : tones[1]); } row++; }
}
function oak(p, x, y, t, tones, snow) {
  p.box(x - 1, y - t * 0.34, 2, t * 0.36, tones[0]); const r = t * 0.42, puffs = [[-0.55, -0.42, 0.62], [0.55, -0.46, 0.62], [0, -0.86, 0.7], [-0.1, -0.4, 0.74]];
  for (let j = -Math.ceil(r * 2); j <= 1; ++j) for (let i = -Math.ceil(r * 1.4); i <= r * 1.4; ++i) { let z = -1, nx = 0, ny = 0; for (const [cx, cy, pr] of puffs) { const dx = (i - cx * r) / (pr * r), dy = (j - (cy - 0.1) * r) / (pr * r), d = 1 - dx * dx - dy * dy; if (d > 0 && d + pr * 0.1 > z) { z = d + pr * 0.1; nx = dx; ny = dy; } } if (z < 0 || z < 0.16 && hash(i + 50, j + x) > 0.6) continue; const v = nx * 0.55 - ny * 0.65 + (hash((i + 90) >> 1, (j + 90 + x) >> 1) - 0.5) * 0.5; p.dot(x + i, y - t * 0.28 + j, snow && v > 0.42 ? snow[0] : v > 0.34 ? tones[2] : v > -0.22 ? tones[1] : tones[0]); }
}
/** the wood along the near ridge: firs and round trees, in front of one another */
function wood(s, w, h) {
  const p = new Px(w, h), haze = at(s, 0.95), [a, b] = s.near.map(c => mix(c, haze, s.winter ? 0 : 0.17)), line = rough(5, w, [[Math.max(2, Math.round(w / 260)), 0.62], [Math.max(5, Math.round(w / 96)), 0.3], [Math.max(12, Math.round(w / 34)), 0.08]]), top = x => h * 0.56 - line(x) * h * 0.26, leaf = s.falls === 'leaves', snow = s.winter ? [ink('#ffffff'), ink('#d5dfec')] : null;
  const body = [pale(b, 0.2), b, mix(a, b, 0.55), a, mix(a, dark(a, 0.2), 0.5), dark(a, 0.2)].map(ink), far = [mix(a, dark(a, 0.3), 0.3), a, mix(a, b, 0.6)].map(ink), near = [dark(a, 0.28), dark(a, 0.08), mix(a, b, 0.55)].map(ink), warm = leaf ? [[s.leaf[0], s.leaf[1], s.leaf[2]], [dark(s.leaf[1], 0.3), s.leaf[2], s.leaf[3]], [dark(s.leaf[0], 0.3), s.leaf[0], s.leaf[1]]].map(q => q.map(c => ink(mix(c, a, 0.3)))) : null;
  const stand = (n, seed, down, tones, size) => { const list = Array.from({ length: Math.round(w / n) }, (_, i) => ({ x: Math.floor((i + hash(i, seed) * 0.9) * n), i })); for (const { x, i } of list) { const grove = hash(Math.floor(x / 92), seed + 7); if (grove < 0.24) continue; const t = Math.round(size * (0.62 + hash(i, seed + 1) * 0.7)), y = Math.round(top(x) + down + hash(i, seed + 2) * 5), fir = hash(i, seed + 3) < (grove > 0.62 ? 0.85 : 0.28); for (const q of x < 40 ? [0, w] : x > w - 40 ? [-w, 0] : [0]) (fir ? pine : oak)(p, x + q, y, t, !fir && warm ? warm[i % 3] : tones, snow); } };
  stand(11, 31, 1, far, 17);
  for (let x = 0; x < w; ++x) { const y0 = Math.round(top(x)) + 1, slope = top(x + 3) - top(x - 3); for (let y = y0; y < h; ++y) p.d[y * w + x] = weave(body, (y - y0) / (h * 0.6) + (y - y0 < 2 ? 0 : 0.14) - Math.max(-0.1, Math.min(0.12, slope * 0.04)) + (hash(x >> 2, y >> 1) - 0.5) * 0.08, x, y, 0.25); }
  stand(17, 51, 7, near, 23);
  for (let i = 0; i < w / 9; ++i) { const x = Math.floor(hash(i, 71) * w), y = Math.round(top(x) + 6 + hash(i, 72) * h * 0.4); p.box(x, y, 2, 1, body[hash(i, 73) > 0.5 ? 0 : 4]); }
  return p;
}

// ---------------------------------------------------------------- the paths
/** where the lamps of a hall hang: half way between the beams */
const lamps = (r, w) => r.beats.map((x, i) => (i ? r.beats[i - 1] : -8) + (x - (i ? r.beats[i - 1] : -8)) / 2).concat(r.beats.length ? (r.beats[r.beats.length - 1] + w) / 2 : [w / 2]).map(Math.round);
/** how light it is at a place in a hall, 0 to 1 */
const chain = x => Math.floor(hash(x, 23) * 8);
const glow = (x, y, list, roof) => { let d = 1e9; for (const l of list) d = Math.min(d, Math.hypot((x - l) * 0.8, y - roof - 17 - chain(l))); return Math.max(0, 1 - d / 104); };
/** the paths themselves and all that stands still about them, and the blades of grass that stand before one's feet.
 *  rows: { kind: 'branch' | 'grass' | 'tunnel', y: where feet stand, room, beats: [x], paces: [x], beats4 } @returns {{ back: any, front: any }} */
function ground(s, w, h, rows, seed) {
  const p = new Px(w, h), front = new Px(w, h), grass = rows.find(r => r.kind === 'grass'), top = grass ? grass.y : h - 12, soil = EARTH.map(ink), hall = HALL.map(ink), G = [dark(s.grass[0], 0.25), s.grass[0], s.grass[1], mix(s.grass[1], s.grass[2], 0.5), s.grass[2], s.grass[3], pale(s.grass[3], 0.4)].map(ink), stone = ['#33262f', '#54444c', '#75656a', '#988a88', '#bfb3a8'].map(ink);
  // the earth in its layers, darker as it goes down, with stones in it
  const bed = rough(seed + 2, w, [[Math.max(2, Math.round(w / 180)), 5], [Math.max(5, Math.round(w / 60)), 2]]);
  for (let y = top; y < h; ++y) for (let x = 0; x < w; ++x) { const d = y - top, layer = Math.floor((d + bed(x)) / 17), seam = (d + bed(x)) % 17 < 1.4; p.d[y * w + x] = weave(soil, 1 - d / Math.max(70, h - top) * 1.05 + (hash(layer, 7) - 0.5) * 0.2 - (seam ? 0.2 : 0) + (hash(x >> 1, y) - 0.5) * 0.1, x, y, 0.4); }
  const pebble = (x, y, r, lamp = 0) => { ball(p, x, y, r * 1.45, r, (u, v, z) => { const q = u * 0.5 - v * 0.7 + z * 0.3 + lamp; return stone[q > 0.75 ? 4 : q > 0.4 ? 3 : q > 0 ? 2 : 1]; }); for (let i = -Math.floor(r); i <= r; ++i) p.dot(x + i, y + r + 1, soil[0]); };
  for (let i = 0; i < w * (h - top) / 1500; ++i) pebble(hash(i, seed + 1) * w, top + 20 + hash(i, seed + 2) * (h - top), 1.4 + hash(i, 5) ** 2 * 4.2);
  for (const r of rows) if (r.kind === 'tunnel') tunnel(p, s, w, r, soil, hall, pebble, seed);
  if (h - top > 40) lost(p, w, h, rows, seed);
  if (grass) {
    const fringe = x => 9 + Math.floor(hash(x >> 1, seed) * 4 + Math.sin(x * 0.13 + seed) * 2);
    for (let x = 0; x < w; ++x) { const deep = fringe(x); for (let k = 0; k < deep; ++k) p.dot(x, top + 1 + k, G[k < 1 ? 5 : k < 3 ? 4 : k < 5 ? (hash(x, k) > 0.4 ? 3 : 4) : k < 8 ? (hash(x, k) > 0.35 ? 2 : 3) : 1]); p.dot(x, top + 1 + deep, soil[0]); if (hash(x, seed + 3) > 0.86) for (let k = 0; k < 4 + hash(x, 8) * 9; ++k) p.dot(x + Math.sin(k * 0.8 + x) * 1.2, top + 1 + deep + k, ink(k < 3 ? '#a87a55' : '#7a5440')); }
    // blades in tufts, behind the feet and a few before them; daisies, and in the woods' shade a toadstool
    const tuft = (q, x, y, n, t, bright) => { for (let i = 0; i < n; ++i) { const l = 2 + hash(x + i, seed + 5) * t, lean = (i - (n - 1) / 2) / n * 3.2 + 0.6; for (let k = 0; k <= l; ++k) q.dot(x + (i - n / 2) * 1.4 + lean * (k / l) ** 2 * 1.6, y - k, G[Math.min(6, (k > l - 1.2 ? 4 : k > l * 0.5 ? 3 : 2) + bright + (i > n / 2 ? 1 : 0))]); } };
    for (let i = 0; i < w / 6; ++i) tuft(p, Math.floor(hash(i, seed + 4) * w), top, 2 + Math.floor(hash(i, 6) * 3), 5 + hash(i, 7) * 4, 0);
    for (let i = 0; i < w / 26; ++i) tuft(front, Math.floor((i + hash(i, seed + 14)) * 26), top + 5, 3 + Math.floor(hash(i, 16) * 3), 3, 0);
    if (!s.winter) for (let i = 0; i < w / 40; ++i) { const x = Math.floor((i + hash(i, seed + 9) * 0.9) * 40), y = top - 4 - Math.floor(hash(i, seed + 10) * 4), c = [stuff.linen, stuff.yellow, stuff.berry][i % 3]; for (let k = y; k < top + 1; ++k) p.dot(x, k, G[2]); p.box(x - 1, y - 1, 3, 1, c[4]); p.box(x, y - 2, 1, 3, c[5]); p.dot(x, y - 1, stuff.yellow[i % 3 === 1 ? 2 : 3]); }
    if (['autumn', 'fog', 'rain'].includes(Object.keys(SKY).find(k => SKY[k] === s))) for (let i = 0; i < w / 150; ++i) { const x = Math.floor((i + 0.2 + hash(i, seed + 12) * 0.6) * 150); p.box(x, top - 4, 2, 5, CREAM[3]); p.box(x + 1, top - 4, 1, 5, CREAM[4]); p.box(x - 2, top - 6, 6, 2, stuff.red[3]); p.box(x - 1, top - 7, 4, 1, stuff.red[4]); p.dot(x, top - 6, CREAM[5]); p.dot(x + 2, top - 7, CREAM[5]); }
  }
  rows.forEach((r, n) => { if (r.kind === 'branch') bough(p, s, w, r, n + seed); });
  // a pebble where each pace is heard, a flat stone at each beat
  const slab = [INK, ...['#8f7f78', '#b8a898', '#dccdb6', '#f6ead2', '#fffaf0'].map(ink)];
  for (const r of rows) r.paces.forEach((x, i) => { if (x == null) return; const n = r.beats4[i] ? 11 : 5, y = r.y + 1; for (let j = -1; j <= 7; ++j) for (let k = -n - 1; k <= n; ++k) { const cut = j === -1 || j === 7 ? 2 : j === 0 || j === 6 ? 1 : 0; if (k < -n - 1 + cut || k > n - cut) continue; const rim = j === -1 || j === 7 || k === -n - 1 + cut || k === n - cut; p.dot(x + k, y + j, rim ? slab[0] : slab[j < 1 ? 5 : j < 4 ? (r.beats4[i] ? (k > 0 ? 5 : 4) : 3) : j < 5 ? 2 : 1]); } if (r.beats4[i]) { p.box(x - 5, y + 3, 3, 1, slab[2]); p.box(x + 2, y + 2, 4, 1, slab[3]); } });
  return { back: p, front };
}
/** a hall, cut out of the earth and lit by its lamps: a wall of packed soil with stones in it, beams, roots, and what stoats keep on a shelf */
function tunnel(p, s, w, r, soil, hall, pebble, seed) {
  const roof = r.y - r.room, list = lamps(r, w), line = rough(r.y, w, [[Math.max(4, Math.round(w / 90)), 2.4], [Math.max(10, Math.round(w / 24)), 1.8], [Math.max(20, Math.round(w / 8)), 1]]), up = x => roof + 4 + Math.round(line(x)), near = x => { let b = 1e9, l = 0; for (const q of list) if (Math.abs(x - q) < b) { b = Math.abs(x - q); l = q; } return l; };
  const wall = drawn(HALL, 15).map(ink);
  for (let x = 0; x < w; ++x) { const y0 = up(x); for (let y = y0; y <= r.y; ++y) p.dot(x, y, y < y0 + 2 ? soil[0] : weave(wall, glow(x, y, list, roof) * 0.98 - (y < y0 + 5 ? 0.14 : 0) + (hash(x >> 2, y >> 1) - 0.5) * 0.06, x, y, 0.35)); }
  // stones and scratches in the wall, each with its light on the side of the lamp
  for (let i = 0; i < w * r.room / 900; ++i) { const x = Math.floor(hash(i, r.y + 5) * w), y = Math.floor(roof + 12 + hash(i, r.y + 6) * (r.room - 20)), g = glow(x, y, list, roof), a = 2 + Math.floor(hash(i, 3) * 3), d = near(x) > x ? 1 : -1, tone = Math.floor(g * 8); if (hash(i, 4) > 0.45) { p.box(x, y, a + 1, 1, hall[Math.max(0, tone - 2)]); continue; } ball(p, x, y, a, a * 0.7, (u, v) => hall[Math.max(0, Math.min(8, tone + (u * d - v > 0.6 ? 1 : u * d - v < -0.3 ? -2 : -1)))]); }
  // the floor: trodden, with an edge that catches the light
  for (let x = 0; x < w; ++x) { const g = glow(x, r.y, list, roof); p.dot(x, r.y + 1, hall[Math.min(8, 3 + Math.floor(g * 6))]); p.dot(x, r.y + 2, hall[Math.min(7, 2 + Math.floor(g * 5))]); p.dot(x, r.y + 3, soil[hash(x, 3) > 0.4 ? 4 : 3]); if (hash(x, 13) > 0.6) p.dot(x, r.y + 4, soil[3]); }
  for (let i = 0; i < w / 40; ++i) { let x = hash(i, r.y) * w; const len = 6 + hash(i, r.y + 1) * Math.min(20, r.room * 0.3); for (let k = 0; k < len; ++k) { const g = glow(x, roof + k, list, roof); p.dot(x, up(Math.round(x)) + k, hall[Math.min(8, 3 + Math.floor(g * 5))]); if (k < len * 0.4) p.dot(x + 1, up(Math.round(x)) + k, hall[2]); if (k > 4 && hash(i * 31 + k, 2) > 0.8) p.dot(x + (k & 1 ? 1 : -1), up(Math.round(x)) + k, hall[4]); x += (hash(i * 31 + k) - 0.5) * 1.5; } }
  // on the wall, high up, between a beam and a lamp: a shelf of jars, onions on a string, somebody's grandmother
  list.forEach((l, i) => { const x = Math.round(l + (i ? 0 : 0) + 44), y = roof + 24; if (r.room < 76 || x > w - 30 || r.beats.some(b => Math.abs(b - x) < 26)) return; const g = v => hall[Math.max(1, Math.min(8, v))], what = [0, 3, 1, 2, 3, 0, 1][(i + Math.floor(hash(r.y, seed) * 7)) % 7];
    if (what === 0) { p.box(x - 14, y + 11, 28, 2, g(5)); p.box(x - 14, y + 13, 28, 1, g(1)); for (const [a, b, c] of [[-12, 7, stuff.berry[1]], [-4, 9, BRASS[1]], [5, 6, MOSS[1]]]) { p.box(x + a, y + 11 - b, 6, b, c); p.box(x + a + 4, y + 12 - b, 1, b - 3, g(6)); p.box(x + a, y + 10 - b, 6, 2, g(5)); } }
    if (what === 1) { p.box(x, y - 14, 1, 12, g(3)); for (const [a, b] of [[-3, 0], [2, 1], [-1, 5], [3, 7], [-2, 10]]) ball(p, x + a, y + b, 2.8, 2.6, (u, v) => (u + v < -0.5 ? g(6) : u + v > 0.7 ? g(2) : g(4))); }
    if (what === 2) { p.box(x - 7, y - 4, 15, 17, g(2)); p.box(x - 6, y - 3, 13, 15, g(6)); p.box(x - 4, y - 1, 9, 11, g(2)); ball(p, x, y + 3, 3, 3, g(5)); p.box(x - 3, y - 1, 2, 2, g(5)); p.box(x + 2, y - 1, 2, 2, g(5)); p.box(x - 3, y + 7, 7, 3, g(4)); p.dot(x - 1, y + 3, g(1)); p.dot(x + 1, y + 3, g(1)); } });
  for (const x of r.beats) { const L = near(x + 1) > x; for (let y = roof + 6; y <= r.y; ++y) { const g = Math.floor(glow(x, y, list, roof) * 5), grain = hash(y >> 1, x) > 0.78 ? 1 : 0; for (let i = -2; i <= 2; ++i) p.dot(x + i, y, Math.abs(i) === 2 && i === (L ? -2 : 2) ? INK : OAK[Math.max(1, Math.min(5, (i * (L ? 1 : -1) > 0 ? 3 : 2) + (g > 1 ? 1 : 0) - grain))]); } p.box(x - 9, roof + 4, 19, 1, OAK[4]); p.box(x - 9, roof + 5, 19, 2, OAK[3]); p.box(x - 9, roof + 7, 19, 1, OAK[1]); for (let i = 0; i < 5; ++i) { p.dot(x - 3 - i, roof + 12 - i, OAK[2]); p.dot(x + 3 + i, roof + 12 - i, OAK[2]); } p.box(x - 3, r.y - 1, 7, 2, OAK[2]); }
  for (const x of list) { const y = roof + 10 + chain(x); for (let j = up(x); j < y; ++j) p.dot(x, j, IRON[2]); p.box(x - 1, y, 3, 1, IRON[4]); p.box(x - 3, y + 1, 7, 2, IRON[2]); p.box(x - 3, y + 1, 7, 1, IRON[4]); p.box(x - 3, y + 3, 7, 9, IRON[1]); p.box(x - 2, y + 3, 5, 9, stuff.yellow[3]); p.box(x - 1, y + 4, 3, 7, stuff.yellow[4]); p.box(x, y + 6, 1, 4, ink('#ffffff')); p.box(x - 1, y + 7, 3, 2, ink('#ffffff')); p.box(x - 4, y + 12, 9, 2, IRON[2]); p.box(x - 4, y + 12, 9, 1, IRON[3]); }
}
/** what has been lost in the ground: a bone, a key, a shell that was once in a sea */
function lost(p, w, h, rows, seed) {
  const low = Math.max(...rows.map(r => r.y)) + 14; if (h - low < 10) return; const c = { a: ink('#b7a48c'), b: ink('#e2d3b4'), k: ink('#6d5a50'), g: BRASS[2], G: BRASS[4] };
  const things = [['.bb.......bb.', 'bbbb.....bbbb', '.bbbbbbbbbbba', 'baaa.....aaaa', '.aa.......aa.'], ['.GGG........', 'G...G.......', 'G...GGGGGGGG', 'g...g...g.g.', '.ggg....g.g.'], ['..bbbb..', '.b....b.', 'b..bb..a', 'b.b..b.a', 'b.b.aa.a', '.b.b...a', '..aaaaa.']];
  for (let i = 0; i < w / 260; ++i) p.rows(Math.floor((i + 0.2 + hash(i, seed + 31) * 0.6) * 260), Math.floor(low + hash(i, seed + 32) * Math.max(0, h - low - 9)), things[Math.floor(hash(i, seed + 33) * 3)], c);
}
/** leaves in a bunch, laid on from the dark ones at the back to those in the light */
function bunch(p, x, y, r, L, seed, back) {
  ball(p, x, y, r * 1.12, r * 0.6, (u, v, z, i, j) => (u * u + v * v > 0.55 && hash(i >> 1, j) > 0.5 ? 0 : L[back || v > 0.1 ? 0 : 1]));
  const n = Math.round(r * r * (back ? 0.5 : 0.8)); for (let i = 0; i < n; ++i) { const a = hash(i, seed) * 6.283, d = Math.sqrt(hash(i, seed + 1)), u = Math.cos(a) * d, v = Math.sin(a) * d, k = i / n, light = u * 0.45 - v * 0.75 + (hash(i, seed + 2) - 0.5) * 0.5, tone = back ? (light > 0.55 && k > 0.6 ? 1 : 0) : k < 0.3 ? (light > 0.2 ? 2 : 1) : light > 0.62 ? 5 : light > 0.3 ? 4 : light > -0.15 ? 3 : light > -0.5 ? 2 : 1, px = x + u * r * 1.3, py = y + v * r * 0.78, dir = hash(i, seed + 3) > 0.5 ? 1 : -1;
    p.box(px - 1, py, 3, 1, L[tone]); p.dot(px + dir, py - 1, L[tone]); p.dot(px - dir, py + 1, L[Math.max(0, tone - 1)]); if (r > 9) p.dot(px + dir * 2, py - 1, L[tone]); }
}
function bough(p, s, w, r, n) {
  const y = r.y + 1, line = rough(n + 3, w, [[Math.max(3, Math.round(w / 90)), 1.6], [Math.max(8, Math.round(w / 30)), 0.9]]), fat = x => 9 + Math.round((1 - x / w) * 4 + line(x)), L = [dark(s.leaf[0], 0.22), s.leaf[0], mix(s.leaf[0], s.leaf[1], 0.6), s.leaf[1], s.leaf[2], s.leaf[3]].map(ink);
  for (let i = 0; i < w / 54; ++i) if (hash(i, n + 21) > 0.24) bunch(p, (i + hash(i, n) * 0.8) * 54, y + 13, 13 + hash(i, n + 3) * 6, L, i * 9 + n, true);
  for (let x = 0; x < w; ++x) { const f = fat(x); for (let k = 0; k < f; ++k) { const t = k / f, g = Math.sin(x * 0.11 + k * 1.3 + Math.sin(x * 0.037 + n) * 2) > 0.72; p.dot(x, y + k, k === f - 1 ? OAK[0] : OAK[Math.max(1, (t < 0.12 ? 5 : t < 0.36 ? 4 : t < 0.68 ? 3 : 2) - (g ? 1 : 0))]); } if (s.winter) { const d = 2 + Math.round(hash(x >> 2, n) * 2 + Math.sin(x * 0.2)); for (let k = -1; k < d; ++k) p.dot(x, y + k, ink(k < 1 ? '#ffffff' : k < d - 1 ? '#eaf1f8' : '#b9c8de')); } else if (hash(x >> 3, n + 6) > 0.62) for (let k = 0; k < 1 + hash(x, n) * 2.4; ++k) p.dot(x, y + k, MOSS[k ? 3 : 4]); }
  for (let i = 0; i < w / 130; ++i) { const x = (i + hash(i, n + 11)) * 130; ball(p, x, y + 5, 3.4, 2.4, (u, v) => OAK[u * u + v * v < 0.3 ? 1 : u - v > 0.5 ? 4 : 2]); }
  for (let i = 0; i < w / 78; ++i) { if (hash(i, n + 22) < 0.22) continue; const x = Math.round((i + 0.2 + hash(i, n + 9) * 0.6) * 78), f = fat(x); for (let k = 0; k < 11; ++k) p.box(x + k, y + f - 2 + Math.round(k * 0.8), 2, 2, OAK[k < 5 ? 3 : 2]); bunch(p, x + 13, y + f + 8, 7 + hash(i, n + 5) * 8, L, i * 13 + n + 77, false); if (s.leaf[3] === '#f3b7c8') for (let q = 0; q < 7; ++q) p.box(x + 4 + hash(q, i) * 20, y + f + 2 + hash(q, i + 5) * 12, 2, 2, ink('#ffdbe4')); }
}
/** the big tree the boughs grow from, at the left edge of the hill */
function trunk(s, from, to) {
  const w = 34, p = new Px(w, to + 2), edge = y => 17 + Math.sin(y / 23) * 2 + Math.sin(y / 7) * 0.8 + Math.max(0, y - to + 22) ** 1.5 * 0.13;
  for (let y = Math.max(0, from); y <= to + 1; ++y) { const e = edge(y); for (let x = 0; x < Math.min(w, e); ++x) { const u = x / e, a = u * 5.2 + Math.sin(y * 0.09 + u * 4) * 0.5 + Math.sin(y * 0.31) * 0.12, g = a - Math.floor(a), v = 1.1 + u * 3.1 - (g < 0.2 ? 1.6 : g > 0.75 ? -0.5 : 0) + (hash(Math.floor(a), y >> 3) - 0.5) * 0.8; p.dot(x, y, x > e - 1.6 ? OAK[0] : OAK[Math.max(1, Math.min(5, Math.round(v)))]); } if (s.winter && hash(y >> 2, 4) > 0.6) p.box(edge(y) - 3, y, 2, 1, ink('#ffffff')); }
  for (let y = from + 60; y < to - 40; y += 118) { ball(p, 8, y, 5, 7, (u, v) => (u * u + v * v < 0.4 ? INK : u - v > 0.5 ? OAK[4] : OAK[1])); } // (somebody lives in there)
  return p;
}

root.S88StoatsLand = { SKY, sky, sun, clouds, peaks, downs, wood, ground, trunk, lamps, glow };
})(window);
