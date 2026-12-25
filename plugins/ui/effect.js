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
let settingsChanged = true, levelsChanged = true;
function onLevelTap(d) {
  levelsChanged = true;
  tapLive = d.live && d.in.length > 0;
  if (!tapLive) return;
  let pkIn = -120, pkOut = -120;
  for (let i = 0; i < d.in.length; ++i) {
    const vi = d.in[i], vo = d.out[i];
    if (vi > pkIn) pkIn = vi;
    if (vo > pkOut) pkOut = vo;
  }
  tapIn = db01(pkIn);
  tapOut = db01(pkOut);
}

// ---- BUCKET: still drawing of the BBD stages, modulation depth, and regen path + real in/out level bars
const backTo = r => W - 46 - r * (W - 76), level = d => 36 - 28 * d;
function bucket() {
  const N = 13, slow = at('Time'), depth = at('Depth'), r = at('Regen');
  const step = (W - 150) / N, y0 = 92, tint = `hsl(208 ${mix(80, 45, slow)}% ${mix(52, 34, slow)}%)`, x = i => 62 + step * i;
  path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, INK, 15);
  path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(30, 236); g.lineTo(30, 66); g.lineTo(50, 66); }, null, PALE, 12);
  if (r > 0.005) path(() => { g.moveTo(W - 46, 176); g.lineTo(W - 46, 236); g.lineTo(backTo(r), 236); }, null, tint, 9); // (how far back it goes: all the way is all of it)
  say(msg('plugin-regen'), W / 2, 260);
  box(50, 58, 20, 16, 3, METAL);
  path(() => { g.moveTo(W - 78, 150); g.lineTo(W - 14, 150); g.lineTo(W - 36, 178); g.lineTo(W - 56, 178); g.closePath(); }, METAL);
  path(() => { g.moveTo(40, 34); g.lineTo(W - 20, 34); }, null, INK, 7);
  path(() => { g.moveTo(40, 34); g.lineTo(W - 20, 34); }, null, METAL, 4);
  for (let i = 0; i < N; ++i) {
    const cx = x(i), w = 34, d = 42;
    path(() => { g.moveTo(cx, 34); g.lineTo(cx, 56); }, null, INK, 2);
    g.save(); g.translate(cx, y0 - 8);
    path(() => g.arc(0, 0, 21, Math.PI, 0), null, INK, 2.5);
    path(() => { g.moveTo(-w / 2 - 4, 0); g.lineTo(w / 2 + 4, 0); g.lineTo(w / 2 - 3, d); g.lineTo(-w / 2 + 3, d); g.closePath(); }, i % 2 ? '#dfe5ea' : METAL);
    const top = level(depth), lean = 3 * top / d; // (what is in it: how far the clock sways)
    path(() => { g.moveTo(-w / 2 + lean - 2, top); g.lineTo(w / 2 - lean + 2, top); g.lineTo(w / 2 - 5, d - 2); g.lineTo(-w / 2 + 5, d - 2); g.closePath(); }, tint, null);
    g.restore(); ball(cx, 56, 3.5, INK, null);
  }
  ball(W - 26, 34, 9, '#fff');
  say(msg('plugin-clock'), W - 46, 16, { at: 'center' });
}

// ---- WORN TAPE: still drawing of reels, heads, and video settings
const reel = (x, y, r, full, a) => {
  ball(x, y, r + 4, 'rgba(28,30,33,.12)', null); ball(x, y, full, '#5a3a28');
  for (let i = 1; i < 5; ++i) ball(x, y, full * (0.4 + i * 0.14), null, 'rgba(255,240,220,.10)', 1);
  g.save(); g.translate(x, y); g.rotate(a);
  path(() => { for (let i = 0; i < 3; ++i) { const b = i * TAU / 3; g.moveTo(0, 0); g.arc(0, 0, r, b - 0.34, b + 0.34); g.lineTo(0, 0); } g.moveTo(r * 0.36, 0); g.arc(0, 0, r * 0.36, 0, TAU); }, METAL, null);
  path(() => g.arc(0, 0, r, 0, TAU), null, METAL, 6); path(() => g.arc(0, 0, r + 3, 0, TAU), null, INK, 1.5); path(() => g.arc(0, 0, r - 3, 0, TAU), null, INK, 1);
  ball(0, 0, 13, PALE); for (let i = 0; i < 3; ++i) ball(Math.cos(i * TAU / 3) * 7, Math.sin(i * TAU / 3) * 7, 2, INK, null); g.restore();
};
function tape() {
  const stop = is('Stop') === 1, wow = at('Wow');
  box(12, 12, 556, H - 24, 14, '#d9dcdc'); const lx = 138, rx = 442, y = 112;
  path(() => { g.moveTo(lx - 62, y + 48); g.lineTo(118, 226); g.lineTo(462, 226); g.lineTo(rx + 62, y + 48); }, null, '#5a3a28', 4);
  reel(lx, y, 82, 74, angle(wow));
  reel(rx, y, 82, 58, angle(wow));
  if (stop) box(282, 136, 16, 16, 2, INK);
  for (const x of [118, 462]) ball(x, 220, 10, PALE); box(190, 190, 200, 58, 8, BLACK);
  [[msg('plugin-head-erase'), '#8c97a3'], [msg('plugin-head-record'), '#e5533d'], [msg('plugin-head-play'), '#ffb800']].forEach(([n, c], i) => {
    box(206 + i * 62, 200, 44, 26, 5, METAL); box(224 + i * 62, 200, 8, 26, 0, c, null); say(n, 228 + i * 62, 241, { ink: '#fff', size: 11 });
  });
  say(msg('plugin-tape'), 290, 120);
  const on = is('Video on') ? at('Video mix') : 0, track = at('Video tracking'), drop = at('Video dropouts'), soft = at('Video tone');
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
const endOf = len => mix(400, W - 96, len); // (a longer spring is longer)
function spring() {
  const n = is('Tanks') + 1, len = at('Length'), boing = at('Boing'), drip = at('Drip');
  box(14, 14, W - 28, H - 28, 12, METAL); box(30, 30, W - 60, H - 60, 6, '#8f99a3'); box(36, 36, W - 72, H - 72, 4, '#717b86', null);
  for (const [x, y] of [[23, 23], [W - 23, 23], [23, H - 23], [W - 23, H - 23]]) { ball(x, y, 5, PALE); path(() => { g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); }, null, INK, 1.2); }
  const x0 = 96, x1 = endOf(len);
  for (const [x, name] of [[44, msg('plugin-in')], [x1 + 4, msg('plugin-out')]]) {
    box(x, 48, 48, H - 96, 5, '#d8b26a');
    for (let i = 0; i < 9; ++i) path(() => { g.moveTo(x + 6, 62 + i * (H - 124) / 8); g.lineTo(x + 42, 62 + i * (H - 124) / 8); }, null, '#a4632b', 2.5);
    box(x + 6, H / 2 - 11, 36, 22, 4, '#fff'); say(name, x + 24, H / 2 + 4, { size: 13 });
  }
  for (let s = 0; s < 3; ++s) {
    const y = 74 + s * (H - 148) / 2, on = s < n, turns = Math.round((x1 - x0) / 8.4) + s * 10, r = ([15, 13, 11][s]) * mix(0.85, 1.2, boing);
    g.globalAlpha = on ? 1 : 0.16;
    path(() => { g.moveTo(x0 - 8, y); g.lineTo(x1 + 8, y); }, null, 'rgba(0,0,0,.18)', 9);
    const M = turns * 16;
    const pt = q => { const v = q / 16, f = v / turns, a = v * TAU; return [x0 + (x1 - x0) * f + Math.cos(a) * (2.6 + drip * 2.2), y + Math.sin(a) * r]; };
    const half = (near, c, lw) => path(() => { let on2 = false; for (let q = 0; q <= M; ++q) { if ((Math.floor((q % 16 + 4) / 8) % 2 === 0) !== near) { on2 = false; continue; } const [x, yy] = pt(q); on2 ? g.lineTo(x, yy) : g.moveTo(x, yy); on2 = true; } }, null, c, lw);
    half(false, '#2c3238', 3.4); half(false, '#8b959f', 2); half(true, '#2c3238', 4.6); half(true, '#f0f4f7', 2.8); g.globalAlpha = 1;
  }
}

// ---- GRAINS: settings diagram for window/spread/pitch/density
function grains() {
  const ice = is('Freeze') === 1, pos = at('Position'), size = at('Size'), dens = at('Density'), pitch = at('Pitch') - 0.5, spread = at('Spread');
  const y = 196, left = 26, wide = W - 52;
  box(14, y - 52, W - 28, 104, 12, ice ? '#dcebf6' : '#fffdf6');
  say(ice ? msg('plugin-frozen') : msg('plugin-position-range'), W / 2, y + 68);
  const px = left + wide - pos * wide, half = 8 + size * 46;
  g.fillStyle = 'rgba(154,79,184,.16)'; g.fillRect(px - half, y - 50, half * 2, 100);
  path(() => { g.moveTo(px, y - 52); g.lineTo(px, y + 52); }, null, INK, 2);
  path(() => { g.moveTo(px - 7, y + 52); g.lineTo(px + 7, y + 52); g.lineTo(px, y + 42); g.closePath(); }, INK, null);
  // Still diagram of density, size, spread and pitch above the position control
  const count = Math.max(1, Math.round(mix(1, 9, dens))), span = wide * (0.08 + spread * 0.72);
  const topY = 74 - pitch * 36, gw = 8 + size * 24, gh = 14;
  const col = `hsl(${mix(300, 200, pitch + 0.5)} 48% 58%)`;
  for (let i = 0; i < count; ++i) {
    const f = count === 1 ? 0 : (i / (count - 1)) - 0.5;
    const gx = Math.max(26 + gw, Math.min(W - 26 - gw, px + f * span));
    path(() => { g.moveTo(gx - gw, topY); g.quadraticCurveTo(gx, topY - gh, gx + gw, topY); g.quadraticCurveTo(gx, topY + gh, gx - gw, topY); }, col, INK, 1.2);
  }
}

// ---- what can be taken hold of in them: a grip in the one blue, where the thing it moves is. ACROSS or up and down; AT says where it
// is in the picture, TAKE what its setting is when it is taken there, and WHEN whether there is anything to take
const pin = () => 26 + (W - 52) * (1 - at('Position')), side = x => (pin() + x > W - 24 ? -1 : 1), half = () => 8 + at('Size') * 46, span = () => (W - 52) * (0.04 + at('Spread') * 0.36) + 34;
// The only continuous tape speed control is Wow. Both spokes turn
// together, even with the transport stopped, to show the stored setting.
const angle = v => Math.asin(.85 - 1.7 * v);
const spoke = x => ({
  n: 'Wow', label: msg('plot-wow'),
  at: () => {
    const a = angle(at('Wow'));
    return [x + 60 * Math.cos(a), 112 + 60 * Math.sin(a)];
  },
  take: (_, y) => (.85 - (y - 112) / 60) / 1.7,
});
const clock = { n: 'Time', across: 1, at: () => [62 + (W - 150) * at('Time'), 34],
  take: x => (x - 62) / (W - 150) };
const GRIPS = {
  bucket: [clock, { n: 'Depth', at: () => [62 + (W - 150) / 13 * 6, 84 + level(at('Depth'))], take: (x, y) => (120 - y) / 28 }, { n: 'Regen', across: 1, at: () => [backTo(at('Regen')), 236], take: x => (W - 46 - x) / (W - 76) }],
  'worn-tape': [spoke(138), spoke(442), { n: 'Video tracking', at: () => [705, 34 + 158 * 0.62 + 8 + at('Video tracking') * 26], take: (x, y) => (y - 34 - 158 * 0.62 - 8) / 26, when: () => is('Video on') && at('Video mix') > 0.01 }],
  'spring-tank': [{ n: 'Length', across: 1, at: () => [endOf(at('Length')) + 28, H / 2 + 46], take: x => (x - 28 - 400) / (W - 496) }],
  grains: [{ n: 'Position', across: 1, at: () => [pin(), 243], take: x => 1 - (x - 26) / (W - 52) }, { n: 'Size', across: 1, at: () => [pin() + side(60) * half(), 192], take: x => (Math.abs(x - pin()) - 8) / 46 },
    { n: 'Pitch', at: () => [pin(), 92 - at('Pitch') * 36], take: (x, y) => (92 - y) / 36 }, { n: 'Spread', across: 1, at: () => [pin() + side(span()) * span(), 92 - at('Pitch') * 36], take: x => ((Math.abs(x - pin()) - 34) / (W - 52) - 0.04) / 0.36 }],
};
const grips = [];
/** one of them, over the canvas: the finger's way is added up, a tenth of it with Shift; twice puts it back */
function grip(q, pic) {
  const i = about.params.findIndex(p => p.name === q.n);
  if (i < 0) return;
  const tag = h('output', { class: 'fx-tag', 'aria-hidden': 'true', hidden: true }), kept = v => Math.max(0, Math.min(1, v));
  const e = h('div', { class: 'fx-grip' + (q.across ? ' is-across' : ''), role: 'slider', tabindex: 0, 'data-grip': q.n, 'aria-label': q.label || q.n, 'aria-orientation': q.across ? 'horizontal' : 'vertical', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('b', null), tag);
  let held = null, later = 0; const say = ms => { tag.hidden = false; clearTimeout(later); if (ms) later = setTimeout(() => { tag.hidden = !held; }, ms); };
  const set = v => { v = Math.round(kept(v) * 1000) / 1000; if (v !== page.p[i]) page.move(i, v); };
  const start = () => set(page.first ? page.first[i] : 0.5);
  const scale = () => pic.clientWidth / W;
  e.addEventListener('pointerdown', ev => {
    if (ev.button || held || ev.isPrimary === false) return;
    ev.preventDefault();
    e.focus({ preventScroll: true });
    e.setPointerCapture(ev.pointerId);
    const [x, y] = q.at();
    held = { x, y, last: ev, scale: pic.getBoundingClientRect().width / W };
    page.ask('grip', i, true);
    e.classList.add('is-held');
    say();
  });
  e.addEventListener('pointermove', ev => {
    if (!held || ev.pointerId !== held.last.pointerId) return;
    const gear = (ev.shiftKey ? .1 : 1) / held.scale;
    held.x += (ev.clientX - held.last.clientX) * gear;
    held.y += (ev.clientY - held.last.clientY) * gear * H / (H - 24);
    held.last = ev;
    set(q.take(held.x, held.y));
  });
  function end(ev) {
    if (!held || ev.pointerId !== held.last.pointerId) return;
    held = null;
    page.ask('grip', i, false);
    e.classList.remove('is-held');
    say(700);
  }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, end);
  e.addEventListener('dblclick', start);
  e.addEventListener('keydown', ev => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key];
    if (by) set(at(q.n) + by * (ev.shiftKey ? .1 : 1) / 100);
    else if (ev.key === 'Home' || ev.key === 'End') set(+(ev.key === 'End'));
    else if (ev.key === 'Backspace') start();
    else return;
    ev.preventDefault();
    ev.stopPropagation();
    say(1500);
  });
  /** where its setting has it */
  e.place = () => {
    e.hidden = !!q.when && !q.when(); const [x, y] = q.at(), s = scale(), text = page.text(i, at(q.n)); e.style.transform = `translate(${(x * s - 22).toFixed(1)}px, ${((24 + y * (H - 24) / H) * s - 22).toFixed(1)}px)`;
    e.style.transform += ' scale(' + Math.max(1, 1 / (page.z || 1)) + ')';
    tag.style.bottom = y < 56 ? '-20px' : '46px';
    tag.style.transform = x < 90 ? 'none' : x > W - 90 ? 'translateX(-100%)' : '';
    if (tag.textContent !== text) tag.textContent = text; e.setAttribute('aria-valuenow', String(Math.round(at(q.n) * 100))); e.setAttribute('aria-valuetext', text);
  };
  pic.append(e); grips.push(e);
}

const DRAW = { bucket, 'worn-tape': tape, 'spring-tank': spring, grains }, GROUPS = { 'worn-tape': [[msg('plugin-tape'), ['Drive', 'Wow', 'Hiss', 'Mix'], ['Stop', 'Tape on']], [msg('plugin-video'), ['Video tracking', 'Video ticks', 'Video dropouts', 'Video tone', 'Video mix'], 'Video on'], [msg('plugin-out'), ['Output']]], bucket: [[msg('plugin-the-chip'), ['Time', 'Depth', 'Rate', 'Regen'], 'Mode'], [msg('plugin-out'), ['Mix', 'Output']]], 'spring-tank': [[msg('plugin-the-tank'), ['Length', 'Drip', 'Boing'], 'Tanks'], [msg('plugin-out'), ['Mix', 'Output']]], grains: [[msg('plugin-where-from'), ['Position', 'Size', 'Density'], 'Freeze'], [msg('plugin-where-to'), ['Pitch', 'Spread', 'Feedback']], [msg('plugin-out'), ['Mix', 'Output']]] };
Object.assign(face, {
  mount(el) {
    const i = n => about.params.findIndex(p => p.name === n), small = about.params.length > 9;
    canvas = h('canvas', { role: 'img', 'aria-label': msg('plugin-at-work', { name: about.name }) });
    el.append(h('div', { class: 'fx pl' }, h('div', { class: 'fx-pic' }, canvas), h('div', { class: 'sets' }, GROUPS[about.id].map(([name, list, pick]) => h('section', { class: 'pc-mod' }, h('h4', null, name, [].concat(pick || []).map(n => page.choice(i(n), n, { Tanks: msg('plugin-springs'), Freeze: msg('plugin-freeze') }[n]))), h('div', { class: 'kn' }, list.map(n => page.control(i(n), { k: '', label: n.replace(/^Video (.)/, (_, c) => c.toUpperCase()), with: { size: small ? 'S' : 'M', shape: 'cap' } }))))))));
    for (const q of GRIPS[about.id] || []) grip(q, canvas.parentElement);
    const size = () => { const r = canvas.parentElement; H = r.clientHeight; k = 2 * Math.max(1, page.z || 1); canvas.width = Math.round(r.clientWidth * k); canvas.height = Math.round(H * k); canvas.style.width = r.clientWidth + 'px'; canvas.style.height = H + 'px'; k *= r.clientWidth / W; H /= r.clientWidth / W; g = canvas.getContext('2d'); };
    const resize = () => { size(); settingsChanged = true; };
    resize();
    root.addEventListener('resize', resize);
    const sync = () => {
      if (stopTap && !root.document.hidden && canvas.isConnected) return;
      if (stopTap) stopTap();
      stopTap = null;
      tapLive = false;
      levelsChanged = true;
      if (root.document.hidden || !canvas.isConnected) return;
      try { stopTap = root.S88.watch({ t: 0 }, 'level', onLevelTap); }
      catch { /* The missing mark stays visible. */ }
    };
    root.document.addEventListener('visibilitychange', sync);
    root.addEventListener('pagehide', () => { if (stopTap) stopTap(); stopTap = null; });
    root.addEventListener('pageshow', sync);
    sync();
  },
  moved() { settingsChanged = true; },
  opened() { settingsChanged = true; },
  tick() {
    if (!g || !(settingsChanged || levelsChanged)) return;
    if (settingsChanged) {
      g.setTransform(k, 0, 0, k * (H - 24) / H, 0, 24 * k);
      g.fillStyle = PAPER;
      g.fillRect(0, 0, W, H);
      g.lineJoin = g.lineCap = 'round';
      DRAW[about.id](); for (const e of grips) e.place();
      settingsChanged = false;
    }
    levelsChanged = false;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, 24);
    g.fillStyle = INK;
    g.font = '600 12px system-ui';
    g.textAlign = 'left';
    g.fillText(msg('plugin-settings-below'), 14, 17);
    g.fillText(tapLive ? msg('plugin-live-peak') : msg('plugin-live-none'), 112, 17);
    g.fillText(msg('plugin-in'), 240, 17);
    g.fillText('−60', 266, 17);
    g.fillText('0', 510, 17);
    g.fillText(msg('plugin-out'), 532, 17);
    g.fillText('−60', 566, 17);
    g.fillText('0', 810, 17);
    if (!tapLive) return;
    g.fillStyle = METAL;
    g.fillRect(296, 7, tapIn * 208, 10);
    g.fillStyle = '#236b88';
    g.fillRect(596, 7, tapOut * 208, 10);
  },
});
})(window);
