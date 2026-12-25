// An effect's face: the thing itself, drawn at work, and its settings under it. What moves is what is heard: the picture is given how
// loud it is (page.loud) and where the settings stand, and works as the effect does (a bucket is passed on at each tick of the clock).
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const page = root.S88Page, face = root.S88Face, { h } = root.S88Plain, about = page.about, W = 840, INK = '#1c1e21', WOOD = '#e9b872', DARK = '#a4632b', METAL = '#c3cbd3', PALE = '#e8ecef', BLACK = '#26262b', PAPER = '#f5f3ec';
let g = null, H = 280, canvas = null, k = 1; const at = n => { const i = about.params.findIndex(p => p.name === n); return i < 0 ? 0 : page.p[i]; }, is = n => Math.round(page.real(about.params.findIndex(p => p.name === n), at(n))), mix = (a, b, x) => a + (b - a) * x, TAU = Math.PI * 2;
const path = (f, fill, line = INK, w = 1.5) => { g.beginPath(); f(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
const box = (x, y, w, hh, r, fill, line, lw) => path(() => g.roundRect(x, y, w, hh, r), fill, line, lw), ball = (x, y, r, fill, line, lw) => path(() => g.arc(x, y, Math.max(0, r), 0, TAU), fill, line, lw), say = (t, x, y, o = {}) => { g.fillStyle = o.ink || INK; g.font = `${o.w || 600} ${o.size || 12}px "Avenir Next", system-ui, sans-serif`; g.textAlign = o.at || 'center'; g.fillText(t, x, y); };
let loud = 0, was = 0, dt = 0; const noise = i => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };

// ---- BUCKET: a line of buckets, each poured into the next at every tick of the clock
const N = 13, water = Array(N + 1).fill(0); let tick = 0;
function bucket() {
  const slow = at('Time'), wob = Math.sin(was / 1000 * TAU * mix(0.15, 3, at('Rate'))) * at('Depth'), rate = mix(7, 1.3, Math.sqrt(slow)) * (1 + wob * 0.35); tick += dt * rate;
  if (tick >= 1) { tick %= 1; const last = water[N]; for (let i = N; i > 0; --i) water[i] = water[i - 1]; water[0] = Math.min(1, loud * 1.2 + last * at('Regen') * 0.9); }
  const step = (W - 150) / N, y0 = 92, tint = `hsl(208 ${mix(80, 45, slow)}% ${mix(52, 34, slow)}%)`, pour = Math.max(0, Math.min(1, (tick - 0.35) / 0.5)), x = i => 62 + step * i;
  // the pipe that brings some of it back
  const r = at('Regen'); path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, INK, 15); path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, PALE, 12); if (r > 0.02) path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, tint, 12 * r);
  say(msg('plugin-regen'), W / 2, 260); box(50, 58, 20, 16, 3, METAL); path(() => { g.moveTo(W - 78, 150); g.lineTo(W - 14, 150); g.lineTo(W - 36, 178); g.lineTo(W - 56, 178); g.closePath(); }, METAL);
  path(() => { g.moveTo(40, 34); g.lineTo(W - 20, 34); }, null, INK, 7); path(() => { g.moveTo(40, 34); g.lineTo(W - 20, 34); }, null, METAL, 4);
  for (let i = 0; i < N; ++i) {
    const full = water[i], tilt = (tick < 0.35 ? tick / 0.35 : tick < 0.85 ? 1 : (1 - tick) / 0.15) * 0.62, cx = x(i) + wob * 5, w = 34, d = 42;
    if (full > 0.02 && tick > 0.3 && tick < 0.9) path(() => { g.moveTo(cx + 24, y0 + 6); g.quadraticCurveTo(cx + 40, y0 + 8, x(i + 1) + wob * 5 - 2, y0 + 40 + (i === N - 1 ? 40 : 0)); }, null, tint, 1.5 + full * 7);
    path(() => { g.moveTo(cx, 34); g.lineTo(cx, 56); }, null, INK, 2); g.save(); g.translate(cx, y0 - 8); g.rotate(tilt);
    path(() => g.arc(0, 0, 21, Math.PI, 0), null, INK, 2.5); path(() => { g.moveTo(-w / 2 - 4, 0); g.lineTo(w / 2 + 4, 0); g.lineTo(w / 2 - 3, d); g.lineTo(-w / 2 + 3, d); g.closePath(); }, i % 2 ? '#dfe5ea' : METAL);
    const lv = full * (1 - pour * 0.75); if (lv > 0.01) { g.save(); g.beginPath(); g.moveTo(-w / 2 - 3, 1); g.lineTo(w / 2 + 3, 1); g.lineTo(w / 2 - 4, d - 1); g.lineTo(-w / 2 + 4, d - 1); g.closePath(); g.clip(); g.rotate(-tilt); g.fillStyle = tint; g.fillRect(-60, d - 4 - lv * (d - 4), 120, 90); g.restore(); }
    path(() => { g.moveTo(-w / 2 + 0, 14); g.lineTo(w / 2, 14); }, null, 'rgba(28,30,33,.35)', 1); g.restore(); ball(cx, 56, 3.5, INK, null);
  }
  const lamp = tick < 0.18; ball(W - 26, 34, 9, lamp ? '#ffb800' : '#fff'); say(msg('plugin-clock'), W - 46, 16, { at: 'center' });
}

// ---- WORN TAPE: the reels, the heads, and the video it is copied to
let turned = 0, speed = 1; const reel = (x, y, r, full, a) => { ball(x, y, r + 4, 'rgba(28,30,33,.12)', null); ball(x, y, full, '#5a3a28'); for (let i = 1; i < 5; ++i) ball(x, y, full * (0.4 + i * 0.14), null, 'rgba(255,240,220,.10)', 1); g.save(); g.translate(x, y); g.rotate(a); path(() => { for (let i = 0; i < 3; ++i) { const b = i * TAU / 3; g.moveTo(0, 0); g.arc(0, 0, r, b - 0.34, b + 0.34); g.lineTo(0, 0); } g.moveTo(r * 0.36, 0); g.arc(0, 0, r * 0.36, 0, TAU); }, METAL, null); path(() => g.arc(0, 0, r, 0, TAU), null, METAL, 6); path(() => g.arc(0, 0, r + 3, 0, TAU), null, INK, 1.5); path(() => g.arc(0, 0, r - 3, 0, TAU), null, INK, 1); ball(0, 0, 13, PALE); for (let i = 0; i < 3; ++i) ball(Math.cos(i * TAU / 3) * 7, Math.sin(i * TAU / 3) * 7, 2, INK, null); g.restore(); };
function tape() {
  const stop = is('Stop') === 1, wow = at('Wow'), t = was / 1000; speed += ((stop ? 0 : 1) - speed) * Math.min(1, dt * 2.2); turned += dt * 2.6 * speed * (1 + wow * 0.5 * Math.sin(t * 4.3) + wow * 0.2 * Math.sin(t * 19));
  box(12, 12, 556, H - 24, 14, '#d9dcdc'); const lx = 138, rx = 442, y = 112, sway = Math.sin(t * 4.3) * wow * 5 * speed;
  path(() => { g.moveTo(lx - 62, y + 48); g.lineTo(118, 226); g.lineTo(462, 226); g.lineTo(rx + 62, y + 48); }, null, '#5a3a28', 4 + sway * 0.12); reel(lx, y, 82, 74, turned); reel(rx, y, 82, 58, turned * 1.22);
  for (const x of [118, 462]) ball(x, 220, 10, PALE); box(190, 190, 200, 58, 8, BLACK); [[msg('plugin-head-erase'), '#8c97a3'], [msg('plugin-head-record'), '#e5533d'], [msg('plugin-head-play'), '#ffb800']].forEach(([n, c], i) => { box(206 + i * 62, 200 + sway * 0.4, 44, 26, 5, METAL); box(224 + i * 62, 200 + sway * 0.4, 8, 26, 0, c, null); say(n, 228 + i * 62, 241, { ink: '#fff', size: 11 }); });
  const hot = Math.min(1, loud * (0.6 + at('Drive'))), a = mix(-0.95, 0.95, hot); box(256, 50, 68, 50, 6, '#fffaf0'); path(() => g.arc(290, 104, 40, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75), null, INK, 1.5); path(() => g.arc(290, 104, 40, -Math.PI / 2 + 0.3, -Math.PI / 2 + 0.75), null, '#d2330f', 3); g.save(); g.beginPath(); g.rect(256, 50, 68, 50); g.clip(); path(() => { g.moveTo(290, 106); g.lineTo(290 + Math.sin(a) * 44, 106 - Math.cos(a) * 44); }, null, INK, 2); g.restore(); say(msg('plugin-tape'), 290, 120);
  // the video copy: the bars, torn as the tracking slips, and holes where the tape has lost its coat
  const on = at('Video mix'), track = at('Video tracking'), drop = at('Video dropouts'), X = 598, Y = 34, w = 214, hh = 158; box(X - 16, Y - 16, w + 32, hh + 62, 16, '#4a3a30'); box(X - 6, Y - 6, w + 12, hh + 12, 12, BLACK); g.save(); g.beginPath(); g.roundRect(X, Y, w, hh, 16); g.clip(); g.fillStyle = '#101418'; g.fillRect(X, Y, w, hh);
  if (on > 0.01) { g.globalAlpha = 0.25 + on * 0.75; const cols = ['#e8e8e0', '#d9cf3a', '#3fc4cf', '#48b957', '#c04bb8', '#cf4636', '#3550c0'], soft = at('Video tone'), slip = (t * 0.23) % 1.3; for (let j = 0; j < 40; ++j) { const f = j / 40, near = Math.max(0, 1 - Math.abs(f - slip) * 9), off = (Math.sin(t * 7 + j * 0.9) * 3 + near * 60 * (noise(j + Math.floor(t * 12)) - 0.3)) * track * speed; cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(X - 30 + i * 40 + off, Y + f * hh, 41, hh / 40 + 1); }); if (noise(j * 7 + Math.floor(t * 15)) < drop * 0.16) { g.fillStyle = '#fff'; g.fillRect(X + noise(j + Math.floor(t * 15)) * w * 0.8, Y + f * hh, 30 + noise(j) * 70, 3); } } g.fillStyle = `rgba(20,24,30,${0.45 * (1 - soft)})`; g.fillRect(X, Y, w, hh); g.globalAlpha = 1; } g.fillStyle = 'rgba(0,0,0,.13)'; for (let j = 0; j < hh; j += 4) g.fillRect(X, Y + j, w, 1.5); g.restore(); path(() => g.roundRect(X, Y, w, hh, 16), null, INK, 1.5);
  say(on > 0.01 ? msg('plugin-video') : msg('plugin-video-off'), X + w / 2, Y + hh + 33, { ink: '#fff', size: 13 });
}

// ---- SPRING TANK: springs in a steel tray, and what runs along them
const past = Array(240).fill(0);
function spring() {
  past.unshift(loud); past.length = 240; const n = is('Tanks') + 1, len = at('Length'), boing = at('Boing'), drip = at('Drip'), t = was / 1000; box(14, 14, W - 28, H - 28, 12, METAL); box(30, 30, W - 60, H - 60, 6, '#8f99a3'); box(36, 36, W - 72, H - 72, 4, '#717b86', null);
  for (const [x, y] of [[23, 23], [W - 23, 23], [23, H - 23], [W - 23, H - 23]]) { ball(x, y, 5, PALE); path(() => { g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); }, null, INK, 1.2); }
  const x0 = 96, x1 = W - 96; for (const [x, name] of [[44, msg('plugin-in')], [W - 92, msg('plugin-out')]]) { box(x, 48, 48, H - 96, 5, '#d8b26a'); for (let i = 0; i < 9; ++i) path(() => { g.moveTo(x + 6, 62 + i * (H - 124) / 8); g.lineTo(x + 42, 62 + i * (H - 124) / 8); }, null, '#a4632b', 2.5); box(x + 6, H / 2 - 11, 36, 22, 4, '#fff'); say(name, x + 24, H / 2 + 4, { size: 13 }); }
  for (let s = 0; s < 3; ++s) {
    const y = 74 + s * (H - 148) / 2, on = s < n, turns = [58, 70, 82][s], P = turns * 8, r = [15, 13, 11][s]; g.globalAlpha = on ? 1 : 0.16; const run = v => { const f = v / P, late = Math.floor(f * mix(40, 150, len)), a = past[Math.min(239, late)] || 0, b = past[Math.min(239, 160 - Math.floor(f * 70))] || 0; return [Math.sin(f * 40 - t * 26 + s) * a * mix(6, 24, boing), (a * drip + b * 0.4) * 7 * Math.sin(f * 90 - t * 40)]; };
    path(() => { g.moveTo(x0 - 8, y); g.lineTo(x1 + 8, y); }, null, 'rgba(0,0,0,.18)', 9);
    const M = turns * 24, pt = q => { const v = q / 24, f = v / turns, a = v * TAU, [dy, dx] = run(v * 8); return [x0 + (x1 - x0) * f + Math.cos(a) * 3.2 + dx, y + Math.sin(a) * r + dy * Math.sin(f * Math.PI)]; }, half = (near, c, lw) => path(() => { let on2 = false; for (let q = 0; q <= M; ++q) { if ((Math.floor((q % 24 + 6) / 12) % 2 === 0) !== near) { on2 = false; continue; } const [x, yy] = pt(q); on2 ? g.lineTo(x, yy) : g.moveTo(x, yy); on2 = true; } }, null, c, lw);
    half(false, '#2c3238', 3.4); half(false, '#8b959f', 2); half(true, '#2c3238', 4.6); half(true, '#f0f4f7', 2.8); g.globalAlpha = 1;
  }
}

// ---- GRAINS: the last few seconds, and the pieces taken from them
const heard = Array(300).fill(0), bits = []; let roll = 0, due = 0;
function grains() {
  const ice = is('Freeze') === 1, pos = at('Position'), size = at('Size'), dens = at('Density'), pitch = at('Pitch') - 0.5, spread = at('Spread'), y = 196, left = 26, wide = W - 52, X = i => left + wide - i / 299 * wide; if (!ice) { roll += dt * 60; while (roll >= 1) { roll -= 1; heard.unshift(loud); heard.pop(); } }
  box(14, y - 52, W - 28, 104, 12, ice ? '#dcebf6' : '#fffdf6'); path(() => { heard.forEach((v, i) => { const a = 2 + v * 44 * (0.55 + 0.45 * noise(i + (ice ? 0 : 0))); g.moveTo(X(i), y - a); g.lineTo(X(i), y + a); }); }, null, ice ? '#5b8fb5' : '#9a4fb8', 1.7); say(msg('plugin-now'), W - 24, y + 68, { at: 'right' }); say(ice ? msg('plugin-frozen') : msg('plugin-seconds-ago'), 24, y + 68, { at: 'left' });
  const px = left + wide - pos * wide * 0.92 - 10, half = 8 + size * 46; g.fillStyle = 'rgba(154,79,184,.16)'; g.fillRect(px - half, y - 50, half * 2, 100); path(() => { g.moveTo(px, y - 52); g.lineTo(px, y + 52); }, null, INK, 2); path(() => { g.moveTo(px - 7, y + 52); g.lineTo(px + 7, y + 52); g.lineTo(px, y + 42); g.closePath(); }, INK, null);
  due += dt * mix(3, 34, dens); while (due >= 1) { due -= 1; const i = Math.round((left + wide - px) / wide * 299), v = heard[Math.max(0, Math.min(299, i + Math.round((Math.random() - 0.5) * 20)))]; if (v > 0.01 || Math.random() < 0.12) bits.push({ x: px + (Math.random() - 0.5) * half, y: y - 40, to: px + (Math.random() - 0.5) * wide * (0.06 + spread * 1.1), top: mix(96, 40, Math.random()) - pitch * 40, w: 7 + size * 26, v: Math.max(0.15, v), n: 0, life: mix(0.7, 2.2, size) }); }
  for (const b of bits) { b.n += dt / b.life; const f = b.n, x = b.x + (Math.max(22, Math.min(W - 22, b.to)) - b.x) * (1 - (1 - f) ** 2), yy = b.y + (b.top - b.y) * (1 - (1 - f) ** 3), a = Math.sin(Math.min(1, f) * Math.PI), tall = 5 + b.v * 20; g.globalAlpha = a; path(() => { g.moveTo(x - b.w, yy); g.quadraticCurveTo(x, yy - tall, x + b.w, yy); g.quadraticCurveTo(x, yy + tall, x - b.w, yy); }, `hsl(${mix(300, 200, pitch + 0.5)} 48% ${mix(68, 50, b.v)}%)`, INK, 1.2); g.globalAlpha = 1; }
  while (bits.length && (bits[0].n >= 1 || bits.length > 120)) bits.shift(); for (let i = bits.length - 1; i >= 0; --i) if (bits[i].n >= 1) bits.splice(i, 1);
}

const DRAW = { bucket, 'worn-tape': tape, 'spring-tank': spring, grains }, GROUPS = { 'worn-tape': [[msg('plugin-tape'), ['Drive', 'Wow', 'Hiss', 'Mix'], 'Stop'], [msg('plugin-video'), ['Video tracking', 'Video ticks', 'Video dropouts', 'Video tone', 'Video mix']], [msg('plugin-out'), ['Output']]], bucket: [[msg('plugin-the-chip'), ['Time', 'Depth', 'Rate', 'Regen'], 'Mode'], [msg('plugin-out'), ['Mix', 'Output']]], 'spring-tank': [[msg('plugin-the-tank'), ['Length', 'Drip', 'Boing'], 'Tanks'], [msg('plugin-out'), ['Mix', 'Output']]], grains: [[msg('plugin-where-from'), ['Position', 'Size', 'Density'], 'Freeze'], [msg('plugin-where-to'), ['Pitch', 'Spread', 'Feedback']], [msg('plugin-out'), ['Mix', 'Output']]] };
Object.assign(face, {
  mount(el) {
    const i = n => about.params.findIndex(p => p.name === n), small = about.params.length > 9; canvas = h('canvas', { role: 'img', 'aria-label': msg('plugin-at-work', { name: about.name }) });
    el.append(h('div', { class: 'fx pl' }, h('div', { class: 'fx-pic' }, canvas), h('div', { class: 'sets' }, GROUPS[about.id].map(([name, list, pick]) => h('section', { class: 'pc-mod' }, h('h4', null, name, pick && page.choice(i(pick), pick, { Tanks: msg('plugin-springs'), Freeze: msg('plugin-freeze') }[pick])), h('div', { class: 'kn' }, list.map(n => page.control(i(n), { k: '', label: n.replace(/^Video (.)/, (_, c) => c.toUpperCase()), with: { size: small ? 'S' : 'M', shape: 'cap' } }))))))));
    const size = () => { const r = canvas.parentElement; H = r.clientHeight; k = 2 * Math.max(1, page.z || 1); canvas.width = Math.round(r.clientWidth * k); canvas.height = Math.round(H * k); canvas.style.width = r.clientWidth + 'px'; canvas.style.height = H + 'px'; k *= r.clientWidth / W; H /= r.clientWidth / W; g = canvas.getContext('2d'); }; size(); root.addEventListener('resize', size);
  },
  tick(now) { if (!g) return; dt = Math.min(0.1, (now - was) / 1000); was = now; const to = Math.min(1, Math.sqrt((page.pretend ? page.pretend(now) : page.loud) || 0) * 1.1); loud += (to - loud) * (to > loud ? 0.6 : 0.16); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; DRAW[about.id](); },
});
})(window);
