// THE PICTURE OF THE YARD (ui/yard.js, docs/YARD.md): the world and what is in it, drawn from where things are (S88YardPlayer.poses).
// A thing's colour is its kind's. What a hand can move of the chosen one has a blue grip, and nothing else is that blue.
//   Art.view(w, h, zoom, [x, y])   how metres lie on the canvas: { k: pixels a metre, x(m), y(m), back(px, py) }. The ground is always at the foot when all is seen
//   Art.draw(g, w, h, view, o)     o: { poses, chosen, lit(id) 0 to 1, ghost: { kind, x, y }, calm, name(t) }
//   Art.grips(q, state)            the grips of a thing: [{ what, x, y }] in metres
//   Art.at(px, py, view, poses, chosen, still)   what is under a finger: { q, grip? } or null
//   Art.icon(kind)                 a small picture for the palette, as an svg
// Defines window.S88YardArt.
(function (/** @type {any} */ root) {
'use strict';
const TAU = Math.PI * 2, HAND = '#3a63cc', INK = '#26282b', WIDE = 16, HIGH = 10, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COLOUR = { ball: '#d8472b', swing: '#b57a17', planet: '#7a4fa3', fly: '#e8b800', flower: '#d9638f', stone: '#7d8286', string: '#3b3a37' };
const PETALS = ['#d9638f', '#e08a52', '#c65a9c', '#e3a33b'];
const view = (w, h, zoom = 1, [cx, cy] = [WIDE / 2, HIGH / 2]) => {
  const fit = Math.min((w - 16) / WIDE, (h - 40) / (HIGH + 0.4)), k = fit * zoom, foot = Math.max(34, (h - fit * HIGH) * 0.22); let ox = w / 2 - WIDE / 2 * k, oy = h - foot;
  if (zoom > 1.001) { const hx = w / 2 / k, hy = h / 2 / k; cx = WIDE < hx * 2 ? WIDE / 2 : clamp(cx, hx - 0.4, WIDE - hx + 0.4); cy = clamp(cy, hy - foot / k, Math.max(hy - foot / k, HIGH - hy + 0.6)); ox = w / 2 - cx * k; oy = h / 2 + cy * k; }
  return { k, zoom, at: [cx, cy], x: m => ox + m * k, y: m => oy - m * k, back: (px, py) => [(px - ox) / k, (oy - py) / k] };
};
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); g.fill(); }, line = (g, c, wide, ...p) => { g.strokeStyle = c; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
/** how large a thing is on the canvas: never too small to be seen */
const size = (q, V) => Math.max(({ ball: 7, loose: 5, swing: 8, planet: 8, fly: 4, flower: 9, stone: 9 })[q.kind] || 6, q.r * V.k);

const back = (g, w, h, V) => {
  const top = V.y(HIGH), land = V.y(0), sky = g.createLinearGradient(0, Math.min(0, top), 0, land); sky.addColorStop(0, '#d5dfd6'); sky.addColorStop(0.7, '#eef0e2'); sky.addColorStop(1, '#f4ecd4'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  // hills far off, and a fence: the walls stand where the posts are
  const hill = (c, high, far, turn) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, land); for (let x = 0; x <= w + 12; x += 12) { const m = V.back(x, 0)[0]; g.lineTo(x, land - V.k * (high + Math.sin(m / far + turn) * high * 0.5 + Math.sin(m / far * 2.3 + turn) * high * 0.18)); } g.lineTo(w, land); g.fill(); };
  hill('#d3dcc4', 1.7, 3.4, 0.6); hill('#bccda9', 0.9, 2.1, 2.2);
  const grass = g.createLinearGradient(0, land, 0, land + Math.max(30, V.k)); grass.addColorStop(0, '#7f9f5a'); grass.addColorStop(1, '#688a49'); g.fillStyle = grass; g.fillRect(0, land, w, Math.max(0, h - land));
  g.fillStyle = 'rgba(70,76,60,.16)'; for (const x of [V.x(0) - 5, V.x(WIDE)]) g.fillRect(x, Math.max(0, top), 5, land - Math.max(0, top)); g.fillRect(V.x(0) - 5, top - 5, WIDE * V.k + 10, 5);
};
const glow = (g, x, y, r, a) => { if (a <= 0) return; g.globalAlpha = a * 0.55; dot(g, x, y, r * (1.35 + (1 - a) * 0.9), '#ffd45e'); g.globalAlpha = 1; };
const DRAW = {
  ball: (g, q, V, a) => { const x = V.x(q.x), y = V.y(q.y), r = size(q, V); glow(g, x, y, r + 3, a); dot(g, x, y, r, COLOUR.ball); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.26, 0, TAU); g.fill(); },
  loose: (g, q, V, a) => { const x = V.x(q.x), y = V.y(q.y), r = size(q, V); glow(g, x, y, r + 2, a); dot(g, x, y, r, '#e88a70'); },
  swing: (g, q, V, a) => { const x = V.x(q.x), y = V.y(q.y), r = size(q, V), px = V.x(q.at[0]), py = V.y(q.at[1]); line(g, '#6d5c44', Math.max(2, V.k * 0.06), [px, py], [x, y]); dot(g, px, py, Math.max(3.5, V.k * 0.1), '#6d5c44'); glow(g, x, y, r + 3, a); dot(g, x, y, r, COLOUR.swing); g.strokeStyle = '#8a5a0c'; g.lineWidth = 1.5; g.stroke(); },
  planet: (g, q, V, a) => { const cx = V.x(q.at[0]), cy = V.y(q.at[1]), R = q.wide * V.k, x = V.x(q.x), y = V.y(q.y), r = size(q, V), t = q.t; g.globalAlpha = 0.5; g.strokeStyle = COLOUR.planet; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.globalAlpha = 1;
    const steps = Math.round(t.steps), hits = Math.min(steps, Math.round(t.hits)); for (let i = 0; i < steps; ++i) { const u = i / steps * TAU, on = (i * hits) % steps < hits, mx = cx + Math.sin(u) * R, my = cy - Math.cos(u) * R; if (on) dot(g, mx, my, Math.max(3, V.k * 0.1), COLOUR.planet); else dot(g, mx, my, 1.5, 'rgba(122,79,163,.55)'); }
    dot(g, cx, cy, 3, COLOUR.planet); glow(g, x, y, r + 3, a); dot(g, x, y, r, COLOUR.planet); g.strokeStyle = '#d9c7ec'; g.lineWidth = Math.max(1.5, r * 0.18); g.beginPath(); g.ellipse(x, y, r * 1.45, r * 0.42, -0.35, -0.35, Math.PI + 0.35); g.stroke(); },
  fly: (g, q, V, a, calm) => { const x = V.x(q.x), y = V.y(q.y), r = size(q, V); void a; const s = g.createRadialGradient(x, y, 0, x, y, r * 3.4); s.addColorStop(0, 'rgba(255,214,60,.75)'); s.addColorStop(1, 'rgba(255,214,60,0)'); g.fillStyle = s; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); const up = calm ? 0.5 : 0.5 + 0.5 * Math.sin((q.x + q.y) * 40); g.fillStyle = 'rgba(255,255,255,.8)'; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(x + e * r * 0.8, y - r * 0.8, r, r * (0.3 + 0.35 * up), e * -0.6, 0, TAU); g.fill(); } dot(g, x, y, r, '#5a4a12'); dot(g, x, y + r * 0.35, r * 0.68, COLOUR.fly); },
  flower: (g, q, V, a) => { const x = V.x(q.x), y = V.y(q.y), r = size(q, V), bx = V.x(q.at[0]), by = V.y(0), mid = [(bx + x) / 2 + (bx - x) * 0.25, (by + y) / 2]; g.strokeStyle = '#567a3a'; g.lineWidth = Math.max(2.5, V.k * 0.08); g.lineCap = 'round'; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mid[0], mid[1], x, y); g.stroke();
    if (by - y > 26) { g.fillStyle = '#6b9147'; g.beginPath(); g.ellipse(mid[0] + r * 0.45, mid[1] + 3, r * 0.55, r * 0.2, -0.5, 0, TAU); g.fill(); } glow(g, x, y, r + 2, a); const c = PETALS[((q.t.note % 4) + 4) % 4], n = 6; for (let i = 0; i < n; ++i) { const u = i / n * TAU - q.a; dot(g, x + Math.cos(u) * r * 0.62, y + Math.sin(u) * r * 0.62, r * 0.44, c); } dot(g, x, y, r * 0.4, '#f6dd7a'); },
  stone: (g, q, V, a) => { const x = V.x(q.x), y = V.y(q.y), r = size(q, V); glow(g, x, y, r + 3, a); dot(g, x, y, r, COLOUR.stone); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.35, r * 0.5, r * 0.25, -0.3, 0, TAU); g.fill(); },
  string: (g, q, V, a, calm) => { const [u, v] = ends(q), A = [V.x(u[0]), V.y(u[1])], B = [V.x(v[0]), V.y(v[1])], wide = Math.max(2.5, V.k * 0.1); if (a > 0) { g.globalAlpha = a * 0.7; line(g, '#ffd45e', wide + 9, A, B); g.globalAlpha = 1; } if (a > 0 && !calm) { const nx = (B[1] - A[1]), ny = A[0] - B[0], l = Math.hypot(nx, ny) || 1, sway = Math.sin(a * 60) * a * 5; g.strokeStyle = COLOUR.string; g.lineWidth = wide; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo((A[0] + B[0]) / 2 + nx / l * sway * 2, (A[1] + B[1]) / 2 + ny / l * sway * 2, ...B); g.stroke(); } else line(g, COLOUR.string, wide, A, B); for (const p of [A, B]) dot(g, p[0], p[1], wide * 0.95, '#8c6a3c'); },
};
const ends = q => { const c = Math.cos(q.a) * q.long / 2, s = Math.sin(q.a) * q.long / 2; return [[q.x - c, q.y - s], [q.x + c, q.y + s]]; };
/** where a hand takes hold of the chosen one, besides itself */
const grips = q => (q.kind === 'swing' ? [{ what: 'pivot', x: q.at[0], y: q.at[1] }] : q.kind === 'planet' ? [{ what: 'middle', x: q.at[0], y: q.at[1] }, { what: 'rim', x: q.at[0] + q.wide * 0.7071, y: q.at[1] - q.wide * 0.7071 }] : q.kind === 'string' ? ends(q).map(([x, y], i) => ({ what: i ? 'end' : 'begin', x, y })) : []);
const draw = (g, w, h, V, o) => {
  back(g, w, h, V); const l = o.poses, order = ['planet', 'flower', 'string', 'stone', 'swing', 'ball', 'loose', 'fly']; for (const kind of order) for (const q of l) if (q.kind === kind) { g.globalAlpha = 1; DRAW[kind](g, q, V, o.lit(q), o.calm); }
  g.globalAlpha = 1; const q = l.find(x => x.id === o.chosen && x.kind !== 'loose'); if (q) {
    const x = V.x(q.x), y = V.y(q.y), r = q.kind === 'string' ? 9 : size(q, V) + 6; g.strokeStyle = HAND; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); for (const p of grips(q)) { const gx = V.x(p.x), gy = V.y(p.y); dot(g, gx, gy, 9, '#fff'); dot(g, gx, gy, 7, HAND); }
    if (q.kind === 'ball' && o.still && (q.t.vx || q.t.vy)) { const ex = V.x(q.x + q.t.vx / 10 * 0.25), ey = V.y(q.y + q.t.vy / 10 * 0.25), a = Math.atan2(ey - y, ex - x); line(g, HAND, 3, [x, y], [ex, ey]); line(g, HAND, 3, [ex - Math.cos(a - 0.5) * 9, ey - Math.sin(a - 0.5) * 9], [ex, ey], [ex - Math.cos(a + 0.5) * 9, ey - Math.sin(a + 0.5) * 9]); }
    const say = o.name(q.t); if (say) { g.font = '600 14px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; const wide = g.measureText(say).width + 14, tx = clamp(x, wide / 2 + 4, w - wide / 2 - 4), ty = y - r - 25 < 4 ? y + r + 8 : y - r - 25; g.fillStyle = INK; g.beginPath(); g.roundRect(tx - wide / 2, ty, wide, 21, 5); g.fill(); g.fillStyle = '#fff'; g.fillText(say, tx, ty + 15.5); }
  }
  if (o.ghost) { g.globalAlpha = 0.6; const G = o.ghost; DRAW[G.kind](g, G, V, 0, true); g.globalAlpha = 1; }
};
const REACH = 23; // (px: half of what a finger covers)
const away = (px, py, q, V) => { if (q.kind !== 'string') return Math.hypot(px - V.x(q.x), py - V.y(q.y)) - Math.max(0, size(q, V) - 10); const [a, b] = ends(q).map(p => [V.x(p[0]), V.y(p[1])]), dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy) + 6; };
const at = (px, py, V, poses, chosen) => {
  const own = poses.find(q => q.id === chosen && q.kind !== 'loose'); if (own) for (const p of grips(own)) if (Math.hypot(px - V.x(p.x), py - V.y(p.y)) < REACH) return { q: own, grip: p.what };
  let best = null, far = REACH; for (const q of poses) { const d = away(px, py, q, V) - (q.kind === 'fly' || q.kind === 'loose' ? -4 : 0) - (q.id === chosen ? 6 : 0); if (d < far) { far = d; best = { q }; } }
  if (!best) for (const q of poses) for (const p of grips(q)) if (p.what === 'pivot' || p.what === 'middle') { const d = Math.hypot(px - V.x(p.x), py - V.y(p.y)); if (d < far) { far = d; best = { q, grip: p.what }; } } return best;
};
/** a finger from one place to another: does it cross this thing? */
const crosses = (a, b, q, V) => { if (q.kind === 'string') { const [c, d] = ends(q).map(p => [V.x(p[0]), V.y(p[1])]), side = (o, p, r) => (p[0] - o[0]) * (r[1] - o[1]) - (p[1] - o[1]) * (r[0] - o[0]); return side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) < 0; } const x = V.x(q.x), y = V.y(q.y), r = size(q, V), was = Math.hypot(a[0] - x, a[1] - y) < r, is = Math.hypot(b[0] - x, b[1] - y) < r; return is && !was; };
const ICON = {
  ball: '<circle cx="12" cy="12" r="7" fill="#d8472b"/>', swing: '<path d="M6 3L16 16" stroke="#6d5c44" stroke-width="2.5"/><circle cx="17" cy="17" r="4.5" fill="#b57a17"/>', planet: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#7a4fa3" stroke-width="1.8"/><circle cx="18" cy="6" r="4.2" fill="#7a4fa3"/>',
  fly: '<ellipse cx="8" cy="9" rx="5" ry="2.6" transform="rotate(30 8 9)" fill="#fff" stroke="#5a4a12"/><ellipse cx="16" cy="9" rx="5" ry="2.6" transform="rotate(-30 16 9)" fill="#fff" stroke="#5a4a12"/><circle cx="12" cy="13" r="4" fill="#5a4a12"/><circle cx="12" cy="14.6" r="2.7" fill="#e8b800"/>',
  flower: '<path d="M12 11V22" stroke="#567a3a" stroke-width="2.4"/><g fill="#d9638f"><circle cx="12" cy="4.6" r="3"/><circle cx="7.6" cy="7.6" r="3"/><circle cx="16.4" cy="7.6" r="3"/><circle cx="9.3" cy="12" r="3"/><circle cx="14.7" cy="12" r="3"/></g><circle cx="12" cy="8.8" r="2.5" fill="#f6dd7a"/>', stone: '<ellipse cx="12" cy="14" rx="9" ry="6.5" fill="#7d8286"/>', string: '<path d="M3 17L21 8" stroke="#3b3a37" stroke-width="2.6"/><circle cx="3.5" cy="17" r="2.2" fill="#8c6a3c"/><circle cx="20.5" cy="8" r="2.2" fill="#8c6a3c"/>',
};
const icon = kind => { const s = root.document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICON[kind]; return s; };
root.S88YardArt = { view, draw, at, grips, crosses, icon, size, WIDE, HIGH, COLOUR };
})(typeof window !== 'undefined' ? window : globalThis);
