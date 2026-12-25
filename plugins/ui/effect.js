// An effect's face: still drawings of its settings, paired with real input/output level taps (M.watch).
// Nothing moves by chance or guesses from loudness.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const page = root.S88Page, face = root.S88Face, { h } = root.S88Plain, about = page.about, W = 840, INK = '#1c1e21', METAL = '#c3cbd3', PALE = '#e8ecef', BLACK = '#26262b', PAPER = '#f5f3ec';
let g = null, H = 280, canvas = null, k = 1;
const at = n => { const i = about.params.findIndex(p => p.name === n); return i < 0 ? 0 : page.p[i]; };
const is = n => Math.round(page.real(about.params.findIndex(p => p.name === n), at(n)));
const mix = (a, b, x) => a + (b - a) * x, TAU = Math.PI * 2;
const path = (f, fill, line = INK, w = 1.5) => { g.beginPath(); f(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
const box = (x, y, w, hh, r, fill, line, lw) => path(() => g.roundRect(x, y, w, hh, r), fill, line, lw);
const ball = (x, y, r, fill, line, lw) => path(() => g.arc(x, y, Math.max(0, r), 0, TAU), fill, line, lw);
const say = (t, x, y, o = {}) => { g.fillStyle = o.ink || INK; g.font = `${o.w || 600} ${o.size || 12}px "Avenir Next", system-ui, sans-serif`; g.textAlign = o.at || 'center'; g.fillText(t, x, y); };
const db01 = db => Math.max(0, Math.min(1, (db + 60) / 60));

// Real engine tap state (input and output peak dB per 64 frames from M.watch)
let tapIn = 0, tapOut = 0, tapLive = false, stopTap = null;
const heard = Array(300).fill(0);
function onLevelTap(d) {
  tapLive = !!d.live;
  if (!tapLive) { tapIn = 0; tapOut = 0; return; }
  let pkIn = -120, pkOut = -120;
  const ice = about.id === 'grains' && is('Freeze') === 1;
  for (let i = 0; i < d.in.length; ++i) {
    const vi = d.in[i], vo = d.out[i];
    if (vi > pkIn) pkIn = vi;
    if (vo > pkOut) pkOut = vo;
    if (about.id === 'grains' && !ice) { heard.unshift(db01(vi)); heard.pop(); }
  }
  tapIn = db01(pkIn);
  tapOut = db01(pkOut);
}

// ---- BUCKET: still drawing of the BBD stages, modulation depth, and regen path + real in/out level bars
function bucket() {
  const N = 13, slow = at('Time'), depth = at('Depth'), r = at('Regen');
  const step = (W - 150) / N, y0 = 92, tint = `hsl(208 ${mix(80, 45, slow)}% ${mix(52, 34, slow)}%)`, x = i => 62 + step * i;
  path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, INK, 15);
  path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, PALE, 12);
  if (r > 0.02) path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, tint, 12 * r);
  say(msg('plugin-regen'), W / 2, 260);
  box(50, 58, 20, 16, 3, METAL);
  path(() => { g.moveTo(W - 78, 150); g.lineTo(W - 14, 150); g.lineTo(W - 36, 178); g.lineTo(W - 56, 178); g.closePath(); }, METAL);
  path(() => { g.moveTo(40, 34); g.lineTo(W - 20, 34); }, null, INK, 7);
  path(() => { g.moveTo(40, 34); g.lineTo(W - 20, 34); }, null, METAL, 4);
  for (let i = 0; i < N; ++i) {
    const cx = x(i), w = 34, d = 42, f = i / (N - 1);
    const fillLv = tapLive ? Math.max(0, mix(tapIn, tapOut, f)) : 0;
    path(() => { g.moveTo(cx, 34); g.lineTo(cx, 56); }, null, INK, 2);
    g.save(); g.translate(cx, y0 - 8);
    path(() => g.arc(0, 0, 21, Math.PI, 0), null, INK, 2.5);
    path(() => { g.moveTo(-w / 2 - 4, 0); g.lineTo(w / 2 + 4, 0); g.lineTo(w / 2 - 3, d); g.lineTo(-w / 2 + 3, d); g.closePath(); }, i % 2 ? '#dfe5ea' : METAL);
    if (fillLv > 0.01) {
      g.save(); g.beginPath(); g.moveTo(-w / 2 - 3, 1); g.lineTo(w / 2 + 3, 1); g.lineTo(w / 2 - 4, d - 1); g.lineTo(-w / 2 + 4, d - 1); g.closePath(); g.clip();
      g.fillStyle = tint; g.fillRect(-40, d - 4 - fillLv * (d - 4), 80, 50); g.restore();
    }
    const markY = 14 + depth * 12;
    path(() => { g.moveTo(-w / 2, markY); g.lineTo(w / 2, markY); }, null, 'rgba(28,30,33,.35)', 1);
    g.restore(); ball(cx, 56, 3.5, INK, null);
  }
  ball(W - 26, 34, 9, tapLive ? '#ffb800' : '#fff');
  say(msg('plugin-clock'), W - 46, 16, { at: 'center' });
}

// ---- WORN TAPE: still drawing of reels, heads, and video settings + real output VU needle from tap
const reel = (x, y, r, full, a) => {
  ball(x, y, r + 4, 'rgba(28,30,33,.12)', null); ball(x, y, full, '#5a3a28');
  for (let i = 1; i < 5; ++i) ball(x, y, full * (0.4 + i * 0.14), null, 'rgba(255,240,220,.10)', 1);
  g.save(); g.translate(x, y); g.rotate(a);
  path(() => { for (let i = 0; i < 3; ++i) { const b = i * TAU / 3; g.moveTo(0, 0); g.arc(0, 0, r, b - 0.34, b + 0.34); g.lineTo(0, 0); } g.moveTo(r * 0.36, 0); g.arc(0, 0, r * 0.36, 0, TAU); }, METAL, null);
  path(() => g.arc(0, 0, r, 0, TAU), null, METAL, 6); path(() => g.arc(0, 0, r + 3, 0, TAU), null, INK, 1.5); path(() => g.arc(0, 0, r - 3, 0, TAU), null, INK, 1);
  ball(0, 0, 13, PALE); for (let i = 0; i < 3; ++i) ball(Math.cos(i * TAU / 3) * 7, Math.sin(i * TAU / 3) * 7, 2, INK, null); g.restore();
};
function tape() {
  const stop = is('Stop') === 1, wow = at('Wow'), drive = at('Drive');
  box(12, 12, 556, H - 24, 14, '#d9dcdc'); const lx = 138, rx = 442, y = 112;
  path(() => { g.moveTo(lx - 62, y + 48); g.lineTo(118, 226); g.lineTo(462, 226); g.lineTo(rx + 62, y + 48); }, null, '#5a3a28', 4);
  reel(lx, y, 82, 74, stop ? 0 : 0.35 + wow * 0.6); reel(rx, y, 82, 58, stop ? 0.5 : 0.85 - wow * 0.4);
  for (const x of [118, 462]) ball(x, 220, 10, PALE); box(190, 190, 200, 58, 8, BLACK);
  [[msg('plugin-head-erase'), '#8c97a3'], [msg('plugin-head-record'), '#e5533d'], [msg('plugin-head-play'), '#ffb800']].forEach(([n, c], i) => {
    box(206 + i * 62, 200, 44, 26, 5, METAL); box(224 + i * 62, 200, 8, 26, 0, c, null); say(n, 228 + i * 62, 241, { ink: '#fff', size: 11 });
  });
  const a = mix(-0.95, 0.95, tapLive ? tapOut : 0);
  box(256, 50, 68, 50, 6, '#fffaf0');
  path(() => g.arc(290, 104, 40, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75), null, INK, 1.5);
  path(() => g.arc(290, 104, 40, -Math.PI / 2 + 0.3 - drive * 0.35, -Math.PI / 2 + 0.75), null, '#d2330f', 3);
  g.save(); g.beginPath(); g.rect(256, 50, 68, 50); g.clip();
  path(() => { g.moveTo(290, 106); g.lineTo(290 + Math.sin(a) * 44, 106 - Math.cos(a) * 44); }, null, INK, 2); g.restore();
  say(msg('plugin-tape'), 290, 120);
  const on = at('Video mix'), track = at('Video tracking'), drop = at('Video dropouts'), soft = at('Video tone');
  const X = 598, Y = 34, w = 214, hh = 158;
  box(X - 16, Y - 16, w + 32, hh + 62, 16, '#4a3a30'); box(X - 6, Y - 6, w + 12, hh + 12, 12, BLACK);
  g.save(); g.beginPath(); g.roundRect(X, Y, w, hh, 16); g.clip(); g.fillStyle = '#101418'; g.fillRect(X, Y, w, hh);
  if (on > 0.01) {
    g.globalAlpha = 0.25 + on * 0.75;
    const cols = ['#e8e8e0', '#d9cf3a', '#3fc4cf', '#48b957', '#c04bb8', '#cf4636', '#3550c0'];
    const bandY = Y + hh * 0.62, bandH = 8 + track * 26, shift = track * 22;
    cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(X + i * (w / 7), Y, w / 7 + 1, hh); });
    if (track > 0.02) cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(X + i * (w / 7) + shift - 12, bandY, w / 7 + 1, bandH); });
    const nDrops = Math.round(drop * 6);
    g.fillStyle = '#fff';
    for (let j = 0; j < nDrops; ++j) g.fillRect(X + 14 + ((j * 53) % (w - 60)), Y + 18 + j * 22, 24 + (j % 3) * 14, 2.5);
    g.fillStyle = `rgba(20,24,30,${0.45 * (1 - soft)})`; g.fillRect(X, Y, w, hh); g.globalAlpha = 1;
  }
  g.fillStyle = 'rgba(0,0,0,.13)'; for (let j = 0; j < hh; j += 4) g.fillRect(X, Y + j, w, 1.5); g.restore();
  path(() => g.roundRect(X, Y, w, hh, 16), null, INK, 1.5);
  say(on > 0.01 ? msg('plugin-video') : msg('plugin-video-off'), X + w / 2, Y + hh + 33, { ink: '#fff', size: 13 });
}

// ---- SPRING TANK: still drawing of the tray and 1..3 springs by Length/Boing/Drip + real IN/OUT bars from tap
function spring() {
  const n = is('Tanks') + 1, len = at('Length'), boing = at('Boing'), drip = at('Drip');
  box(14, 14, W - 28, H - 28, 12, METAL); box(30, 30, W - 60, H - 60, 6, '#8f99a3'); box(36, 36, W - 72, H - 72, 4, '#717b86', null);
  for (const [x, y] of [[23, 23], [W - 23, 23], [23, H - 23], [W - 23, H - 23]]) { ball(x, y, 5, PALE); path(() => { g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); }, null, INK, 1.2); }
  const x0 = 96, x1 = W - 96;
  for (const [x, name, lv] of [[44, msg('plugin-in'), tapLive ? tapIn : 0], [W - 92, msg('plugin-out'), tapLive ? tapOut : 0]]) {
    box(x, 48, 48, H - 96, 5, '#d8b26a');
    for (let i = 0; i < 9; ++i) path(() => { g.moveTo(x + 6, 62 + i * (H - 124) / 8); g.lineTo(x + 42, 62 + i * (H - 124) / 8); }, null, '#a4632b', 2.5);
    if (lv > 0.01) { const bh = (H - 110) * lv; g.fillStyle = 'rgba(28,30,33,.28)'; g.fillRect(x + 4, H - 55 - bh, 40, bh); }
    box(x + 6, H / 2 - 11, 36, 22, 4, '#fff'); say(name, x + 24, H / 2 + 4, { size: 13 });
  }
  for (let s = 0; s < 3; ++s) {
    const y = 74 + s * (H - 148) / 2, on = s < n, turns = Math.round(mix(36, 78, len)) + s * 10, r = ([15, 13, 11][s]) * mix(0.85, 1.2, boing);
    g.globalAlpha = on ? 1 : 0.16;
    path(() => { g.moveTo(x0 - 8, y); g.lineTo(x1 + 8, y); }, null, 'rgba(0,0,0,.18)', 9);
    const M = turns * 16;
    const pt = q => { const v = q / 16, f = v / turns, a = v * TAU; return [x0 + (x1 - x0) * f + Math.cos(a) * (2.6 + drip * 2.2), y + Math.sin(a) * r]; };
    const half = (near, c, lw) => path(() => { let on2 = false; for (let q = 0; q <= M; ++q) { if ((Math.floor((q % 16 + 4) / 8) % 2 === 0) !== near) { on2 = false; continue; } const [x, yy] = pt(q); on2 ? g.lineTo(x, yy) : g.moveTo(x, yy); on2 = true; } }, null, c, lw);
    half(false, '#2c3238', 3.4); half(false, '#8b959f', 2); half(true, '#2c3238', 4.6); half(true, '#f0f4f7', 2.8); g.globalAlpha = 1;
  }
}

// ---- GRAINS: real input level history from tap (frozen on Freeze) + still settings diagram for window/spread/pitch/density
function grains() {
  const ice = is('Freeze') === 1, pos = at('Position'), size = at('Size'), dens = at('Density'), pitch = at('Pitch') - 0.5, spread = at('Spread');
  const y = 196, left = 26, wide = W - 52, X = i => left + wide - i / 299 * wide;
  box(14, y - 52, W - 28, 104, 12, ice ? '#dcebf6' : '#fffdf6');
  path(() => { heard.forEach((v, i) => { const a = 1.5 + v * 44; g.moveTo(X(i), y - a); g.lineTo(X(i), y + a); }); }, null, ice ? '#5b8fb5' : '#9a4fb8', 1.7);
  say(msg('plugin-now'), W - 24, y + 68, { at: 'right' }); say(ice ? msg('plugin-frozen') : msg('plugin-seconds-ago'), 24, y + 68, { at: 'left' });
  const px = left + wide - pos * wide * 0.92 - 10, half = 8 + size * 46;
  g.fillStyle = 'rgba(154,79,184,.16)'; g.fillRect(px - half, y - 50, half * 2, 100);
  path(() => { g.moveTo(px, y - 52); g.lineTo(px, y + 52); }, null, INK, 2);
  path(() => { g.moveTo(px - 7, y + 52); g.lineTo(px + 7, y + 52); g.lineTo(px, y + 42); g.closePath(); }, INK, null);
  // Still diagram of density, size, spread and pitch above the waveform
  const count = Math.max(1, Math.round(mix(1, 9, dens))), span = wide * (0.08 + spread * 0.72);
  const topY = 74 - pitch * 36, gw = 8 + size * 24, gh = 14;
  const col = `hsl(${mix(300, 200, pitch + 0.5)} 48% 58%)`;
  for (let i = 0; i < count; ++i) {
    const f = count === 1 ? 0 : (i / (count - 1)) - 0.5;
    const gx = Math.max(26 + gw, Math.min(W - 26 - gw, px + f * span));
    path(() => { g.moveTo(gx - gw, topY); g.quadraticCurveTo(gx, topY - gh, gx + gw, topY); g.quadraticCurveTo(gx, topY + gh, gx - gw, topY); }, col, INK, 1.2);
  }
}

const DRAW = { bucket, 'worn-tape': tape, 'spring-tank': spring, grains }, GROUPS = { 'worn-tape': [[msg('plugin-tape'), ['Drive', 'Wow', 'Hiss', 'Mix'], 'Stop'], [msg('plugin-video'), ['Video tracking', 'Video ticks', 'Video dropouts', 'Video tone', 'Video mix']], [msg('plugin-out'), ['Output']]], bucket: [[msg('plugin-the-chip'), ['Time', 'Depth', 'Rate', 'Regen'], 'Mode'], [msg('plugin-out'), ['Mix', 'Output']]], 'spring-tank': [[msg('plugin-the-tank'), ['Length', 'Drip', 'Boing'], 'Tanks'], [msg('plugin-out'), ['Mix', 'Output']]], grains: [[msg('plugin-where-from'), ['Position', 'Size', 'Density'], 'Freeze'], [msg('plugin-where-to'), ['Pitch', 'Spread', 'Feedback']], [msg('plugin-out'), ['Mix', 'Output']]] };
Object.assign(face, {
  mount(el) {
    const i = n => about.params.findIndex(p => p.name === n), small = about.params.length > 9;
    canvas = h('canvas', { role: 'img', 'aria-label': msg('plugin-at-work', { name: about.name }) });
    el.append(h('div', { class: 'fx pl' }, h('div', { class: 'fx-pic' }, canvas), h('div', { class: 'sets' }, GROUPS[about.id].map(([name, list, pick]) => h('section', { class: 'pc-mod' }, h('h4', null, name, pick && page.choice(i(pick), pick, { Tanks: msg('plugin-springs'), Freeze: msg('plugin-freeze') }[pick])), h('div', { class: 'kn' }, list.map(n => page.control(i(n), { k: '', label: n.replace(/^Video (.)/, (_, c) => c.toUpperCase()), with: { size: small ? 'S' : 'M', shape: 'cap' } }))))))));
    const size = () => { const r = canvas.parentElement; H = r.clientHeight; k = 2 * Math.max(1, page.z || 1); canvas.width = Math.round(r.clientWidth * k); canvas.height = Math.round(H * k); canvas.style.width = r.clientWidth + 'px'; canvas.style.height = H + 'px'; k *= r.clientWidth / W; H /= r.clientWidth / W; g = canvas.getContext('2d'); };
    size(); root.addEventListener('resize', size);
    if (root.S88 && typeof root.S88.watch === 'function') {
      try { stopTap = root.S88.watch({ t: 0, slot: 0 }, 'level', onLevelTap, { hz: 30 }); } catch (e) { stopTap = null; }
      root.addEventListener('pagehide', () => { if (stopTap) { stopTap(); stopTap = null; } });
    }
  },
  tick() { if (!g) return; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; DRAW[about.id](); },
});
})(window);
