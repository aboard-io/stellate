// THE FOUR UNRULY PICTURES (docs/UNRULY.md): a pond, a beach, a cloth and a page of proof. Each is the machine: what is drawn is what plays,
// from the same sum (its film), and what is blue is moved by a hand.
//   S88UnrulyArt[id] = { height(w, x), draw(g, w, h, x), at(p, w, h, x), names... }
//   X: { s: the state, r: the bars that are heard (S88SeqKit.play), t: the step of them now, or null, e: the track, chosen, hold: what the hand has, name(n), calm }
//   Under a picture are its notes; those of what is chosen are lit, and one that sounds is tied to what sounds it
//   at(p) says what is under a finger: { kind, i, ... } or null
(function (/** @type {any} */ root) {
'use strict';
const msg = root.S88L10n.t, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), K = () => root.S88SeqKit, HAND = '#3a63cc', INK = '#1d2126', LIT = '#ffd45e', FACE = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
const font = (g, px, w = 600) => { g.font = w + ' ' + px + 'px ' + FACE; }, dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
/** a handle with a word on it: what a finger takes */
const handle = (g, x, y, t, on, r = 15) => { dot(g, x, y, r + (on ? 4 : 2), on ? '#fff' : 'rgba(255,255,255,.75)'); dot(g, x, y, r, HAND); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; font(g, String(t).length > 2 || r < 14 ? 12 : 13, 700); g.fillText(t, x, y + .5); };
const named = (x, note) => x.name(K().key(x.e, note, x.s.low));
/** the notes of these bars along the foot of a picture, and where we are in them */
/** a handle with an arrow (or whatever GLYPH is) in it: what a hand pulls */
const pull = (g, x, y, glyph, on, r = 16) => { dot(g, x, y, r + (on ? 4 : 2), '#fff'); dot(g, x, y, r, HAND); g.save(); g.translate(x, y); g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.lineCap = g.lineJoin = 'round'; g.stroke(new root.Path2D(glyph)); g.restore(); };
/** whose each of the notes is: OF is [{ t, i, n }], and what is chosen is ONE */
const owners = (x, of) => new Map(x.r.notes.map(q => [q, of.filter(o => Math.abs(o.t - q.s) < .01).sort((a, b) => Math.abs(a.n - q.n) - Math.abs(b.n - q.n))[0]]));
const STRIP = 54;
function strip(g, w, h, x, ink, ground, of = [], one = null, from = null) {
  const own = owners(x, of);
  const top = h - STRIP, l = x.r.notes, lo = Math.min(...l.map(q => q.n)), hi = Math.max(lo + 7, ...l.map(q => q.n)), X = s => 12 + s / x.r.len * (w - 24); g.fillStyle = ground; g.fillRect(0, top, w, STRIP); g.fillStyle = 'rgba(255,255,255,.16)'; for (let b = 0; b <= x.r.len; b += x.e.span) g.fillRect(X(b) - .5, top, 1, STRIP);
  for (const q of l) { g.globalAlpha = .45 + .55 * q.v / 127; g.fillStyle = x.t != null && x.t >= q.s && x.t < q.s + q.l ? '#ffd45e' : ink; const o = own.get(q), y = top + 6 + (hi - q.n) / (hi - lo) * (STRIP - 15), mine = o && one != null && o.i === one, now = x.t != null && x.t >= q.s && x.t < q.s + Math.max(2, q.l); if (mine) { g.globalAlpha = 1; g.fillStyle = '#fff'; } else if (one != null) g.globalAlpha *= .45;
    g.fillRect(X(q.s), y - (mine ? 1 : 0), Math.max(3, q.l / x.r.len * (w - 24) - 1), mine ? 6 : 4); const at = o && from && (now || mine && x.t == null) && from(o.i); if (at) { g.globalAlpha = now ? .8 : .28; g.strokeStyle = now ? LIT : '#fff'; g.lineWidth = now ? 2 : 1; g.beginPath(); g.moveTo(at[0], at[1]); g.quadraticCurveTo(at[0], (at[1] + y) / 2 + 20, X(q.s) + 2, y); g.stroke(); } } g.globalAlpha = 1; if (x.t != null) { g.fillStyle = '#ffd45e'; g.fillRect(X(x.t) - 1, top, 2, STRIP); }
}

// ================================================================ frogs
const heron = (g, bx, by, a) => { g.globalAlpha = a; g.strokeStyle = '#dfe7ea'; g.fillStyle = '#dfe7ea'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - 4, by + 30); g.lineTo(bx - 4, by); g.moveTo(bx + 5, by + 30); g.lineTo(bx + 5, by); g.stroke(); g.beginPath(); g.ellipse(bx, by - 8, 19, 11, -.25, 0, TAU); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(bx + 14, by - 12); g.bezierCurveTo(bx + 34, by - 24, bx + 6, by - 34, bx + 20, by - 50); g.stroke(); g.fillStyle = '#e8a33d'; g.beginPath(); g.moveTo(bx + 20, by - 54); g.lineTo(bx + 44, by - 46); g.lineTo(bx + 20, by - 46); g.fill(); };
const frogs = {
  height: w => (w < 600 ? 450 : 520), seed: 0, BANK: 46, PERCH: 40, /** where the heron stands until it is taken to the water */ perch: (w, h) => [w - 40, h - STRIP - 23],
  place(q, w, h) { return [36 + q.x / 100 * (w - 72), 42 + q.y / 100 * (h - STRIP - 84 - 30)]; }, back(p, w, h) { return { x: Math.round(clamp((p.x - 36) / (w - 72), 0, 1) * 100), y: Math.round(clamp((p.y - 42) / (h - STRIP - 84 - 30), 0, 1) * 100) }; },
  size: f => 32 - f.note * .72,
  draw(g, w, h, x) {
    const { s, r, t } = x, H = h - STRIP, sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#12353a'); sky.addColorStop(1, '#0b2226'); g.fillStyle = sky; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,210,200,.10)'; g.lineWidth = 1.5; for (let k = 0; k < 9; ++k) { const y = H * (k + .6) / 9, a = 30 + 53 * ((k * 7) % 5); g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo(a + 40, y - 5, a + 90, y); g.stroke(); }
    const at = s.frogs.map(f => frogs.place(f, w, H + STRIP)), calls = r.film.calls, sx = (w - 72) / 100, sy = (H - 114) / 100; const land = H - 34; g.fillStyle = '#35502f'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, land); for (let q = 0; q <= w; q += 40) g.quadraticCurveTo(q + 20, land - 9, q + 40, land); g.lineTo(w, H); g.fill();
    if (x.chosen != null && s.frogs[x.chosen]) { const [cx, cy] = at[x.chosen], me = s.frogs[x.chosen]; s.frogs.forEach((f, j) => { if (j === x.chosen) return; const k = Math.exp(-Math.hypot(f.x - me.x, f.y - me.y) / (s.reach * .6 + 4)); if (k < .08) return; g.strokeStyle = 'rgba(255,212,94,' + (.25 + .6 * k) + ')'; g.lineWidth = 1 + 7 * k; g.beginPath(); g.moveTo(cx, cy); g.lineTo(...at[j]); g.stroke(); }); }
    if (t != null) for (const q of calls) { const a = t - q.t; if (a < 0 || a > 7 || !at[q.i]) continue; g.strokeStyle = 'rgba(200,240,220,' + .55 * (1 - a / 7) * (q.v / 127) + ')'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(at[q.i][0], at[q.i][1] + 8, 26 + a * 17, (26 + a * 17) * .55, 0, 0, TAU); g.stroke(); }
    s.frogs.forEach((f, i) => {
      const [px, py] = at[i], z = frogs.size(f), mine = calls.filter(q => q.i === i), was = t == null ? null : mine.filter(q => q.t <= t).pop(), next = t == null ? null : mine.find(q => q.t > t), puff = was ? clamp(1 - (t - was.t) / 2.5, 0, 1) : 0, rest = t != null && r.film.rests.some(q => q.i === i && t >= q.from && t < q.to);
      g.fillStyle = '#2c5a3a'; g.beginPath(); g.ellipse(px, py + z * .55, z * 1.45, z * .75, 0, .35, TAU - .1); g.lineTo(px, py + z * .55); g.fill(); g.globalAlpha = rest ? .5 : 1; const body = i % 3 === 0 ? '#7fae3f' : i % 3 === 1 ? '#5f9a58' : '#a3a03c';
      g.fillStyle = body; g.beginPath(); g.ellipse(px, py, z, z * .8, 0, 0, TAU); g.fill(); for (const e of [-1, 1]) { dot(g, px + e * z * .55, py - z * .66, z * .3, body); if (rest) { g.strokeStyle = '#16302a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + e * z * .55 - z * .16, py - z * .66); g.lineTo(px + e * z * .55 + z * .16, py - z * .66); g.stroke(); } else { dot(g, px + e * z * .55, py - z * .68, z * .17, '#f3e9b0'); dot(g, px + e * z * .55, py - z * .68, z * .09, '#16201c'); } }
      if (puff) { g.fillStyle = '#efe7b8'; g.beginPath(); g.ellipse(px, py + z * .75, z * (.35 + .55 * puff), z * (.25 + .5 * puff), 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
      // (its clock: round once from one call to the next)
      if (was && next && !rest) { g.strokeStyle = '#ffd45e'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, z + 9, -TAU / 4, -TAU / 4 + TAU * clamp((t - was.t) / (next.t - was.t), 0, 1)); g.stroke(); } if (x.chosen === i) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, z + 14, 0, TAU); g.stroke(); } handle(g, px, py + z * .1, named(x, f.note), x.chosen === i);
    });
    // the heron, on its perch or in the hand
    { const [a, b] = x.pull ? [x.pull.x, x.pull.y] : frogs.perch(w, h); heron(g, a - 30, b - 6, 1); pull(g, a, b, 'M-7,0H7M0,-7V7M-3,-4L0,-7L3,-4M-3,4L0,7L3,4M-4,-3L-7,0L-4,3M4,-3L7,0L4,3', !!x.pull); }
    for (const b of s.herons) { const k = (b.bar - r.from) * x.e.span; if (k < 0 || k >= r.len) continue; const near = t != null && t >= k && t < k + x.e.span * 1.5, [bx, by] = frogs.place(b, w, H + STRIP); heron(g, bx, by, near ? 1 : .34); g.fillStyle = '#fff'; font(g, 12); g.textAlign = 'center'; g.fillText(msg('unruly-bar', { n: b.bar + 1 }), bx, by + 44); g.globalAlpha = 1; }
    strip(g, w, h, x, '#9fd6b0', '#081a1d', calls.map(q => ({ ...q, n: K().key(x.e, s.frogs[q.i]?.note ?? 0, s.low) })), x.chosen, i => at[i] && [at[i][0], at[i][1] + frogs.size(s.frogs[i])]); void sx; void sy;
  },
  at(p, w, h, x) { if (p.y > h - STRIP) return null; const [ax, ay] = frogs.perch(w, h); if (Math.hypot(ax - p.x, ay - p.y) < 26) return { kind: 'perch' }; let best = null, d = 34; x.s.frogs.forEach((f, i) => { const [a, b] = frogs.place(f, w, h), e = Math.hypot(a - p.x, b - p.y); if (e < d) { d = e; best = { kind: 'thing', i }; } }); if (best) return best; for (const b of x.s.herons) { const k = b.bar - x.r.from, [a, c] = frogs.place(b, w, h); if (k >= 0 && k < x.r.len / x.e.span && Math.hypot(a - p.x, c - 10 - p.y) < 36) return { kind: 'heron', bar: b.bar }; } return { kind: 'ground', ...frogs.back(p, w, h) }; },
};

// ================================================================ tide: the sea at the foot, the land at the top
const tide = {
  height: w => (w < 600 ? 450 : 520), /** the wave to be sent: a handle on the water's edge, where no rock is near */ edge(w, h, x) { const lv = x.r.film.level[clamp(Math.floor(x.t || 0), 0, x.r.len - 1)], y = Math.min(h - STRIP - 22, tide.y(lv, h)), far = q => Math.min(...x.s.rocks.map(r => Math.hypot(tide.x(r.y, w) - q, tide.y(r.x, h) - y)), 999); return [[.5, .3, .7, .12, .88].map(q => q * w).sort((a, b) => Math.min(90, far(b)) - Math.min(90, far(a)))[0], y]; },
  y: (v, h) => h - STRIP - 6 - v / 100 * (h - STRIP - 48), x: (v, w) => 30 + v / 100 * (w - 60), back(p, w, h) { return { x: Math.round(clamp((h - STRIP - 6 - p.y) / (h - STRIP - 48), 0, 1) * 100), y: Math.round(clamp((p.x - 30) / (w - 60), 0, 1) * 100) }; },
  size: f => 29 - f.note * .6,
  draw(g, w, h, x) {
    const { s, r, t } = x, H = h - STRIP, now = t == null ? 0 : t, f = r.film, level = f.level[clamp(Math.floor(now), 0, f.level.length - 1)], sand = g.createLinearGradient(0, 0, 0, H); sand.addColorStop(0, '#e9d9ae'); sand.addColorStop(1, '#c9ad77'); g.fillStyle = sand; g.fillRect(0, 0, w, H); g.fillStyle = '#7d8a55'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 14); for (let q = w; q >= 0; q -= 24) g.quadraticCurveTo(q - 12, 32, q - 24, 14); g.fill();
    // how far the water has been and will be, in these bars
    const hi = Math.max(...f.level), lo = Math.min(...f.level); g.setLineDash([6, 7]); g.strokeStyle = 'rgba(40,70,80,.35)'; g.lineWidth = 1.5; for (const v of [hi, lo]) { g.beginPath(); g.moveTo(0, tide.y(v, h)); g.lineTo(w, tide.y(v, h)); g.stroke(); } g.setLineDash([]);
    // each wave: a front that starts askew at the water's edge, runs up and goes back
    const front = (q, y) => { const a = (now - q.t - y / 100 * f.slant) / f.rise; return a <= 0 || a >= 2 ? null : level + q.run * (1 - (1 - a) ** 2); }, live = t == null ? [] : f.waves.filter(q => now >= q.t && now < q.t + f.slant + 2 * f.rise), own = x.pull ? tide.back(x.pull, w, h) : null, edge = y => Math.max(level, own ? level + Math.max(0, own.x - level) * Math.exp(-(((y - own.y) / 34) ** 2)) : 0, ...live.map(q => front(q, y) ?? 0));
    const shape = lift => { g.beginPath(); g.moveTo(0, H); for (let k = 0; k <= 40; ++k) { const y = k * 2.5; g.lineTo(k / 40 * w, tide.y(edge(y) + lift, h) + 2.5 * Math.sin(k * 1.3 + now * .5)); } g.lineTo(w, H); g.closePath(); }; shape(2.5); g.fillStyle = 'rgba(120,100,60,.22)'; g.fill(); shape(0); const sea = g.createLinearGradient(0, tide.y(level + 20, h), 0, H); sea.addColorStop(0, 'rgba(118,180,184,.72)'); sea.addColorStop(1, '#1d5b6d'); g.fillStyle = sea; g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = live.some(q => q.big) ? 6 : 3.5; g.stroke();
    s.rocks.forEach((q, i) => {
      const end = f.rocks[i], up = t == null ? 0 : Math.round(end.up * clamp(now / r.len, 0, 1)), z = tide.size({ note: q.note + up }), px = tide.x(q.y, w), py = tide.y(q.x, h), hit = t == null ? null : f.hits.filter(k => k.i === i && k.t <= now).pop(), fresh = hit ? clamp(1 - (now - hit.t) / 3, 0, 1) : 0, under = q.x < level;
      g.beginPath(); for (let k = 0; k < 9; ++k) { const a = k / 9 * TAU, d = z * (.86 + .22 * K().hash(i, k, 3)); g[k ? 'lineTo' : 'moveTo'](px + Math.cos(a) * d * 1.15, py + Math.sin(a) * d * .9); } g.closePath(); g.globalAlpha = under ? .55 : 1; g.fillStyle = ['#6e6a66', '#7c7266', '#5d6468'][i % 3]; g.shadowColor = 'rgba(40,30,10,.4)'; g.shadowOffsetY = under ? 0 : 5; g.shadowBlur = 6; g.fill(); g.shadowColor = 'transparent'; g.globalAlpha = 1;
      if (fresh) { g.strokeStyle = 'rgba(255,255,255,' + fresh * (hit.back ? .5 : .95) + ')'; g.lineWidth = 3; for (let k = 0; k < 7; ++k) { const a = -Math.PI * (k + .5) / 7, d = z + 5 + (1 - fresh) * 24; g.beginPath(); g.moveTo(px + Math.cos(a) * d, py + Math.sin(a) * d); g.lineTo(px + Math.cos(a) * (d + 9 * fresh), py + Math.sin(a) * (d + 9 * fresh)); g.stroke(); } } if (x.chosen === i) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, z + 9, 0, TAU); g.stroke(); } handle(g, px, py, named(x, q.note + up), x.chosen === i);
    });
    // the two moons: one goes round with the tide, the other with a tide of its own
    const T = r.from * x.e.span + now, day = s.day * x.e.span; for (const [p, z, c, k] of [[day, 11, '#fffbe8', 1], [day * 1.31, 3 + 7 * s.moon / 100, '#cfe0ea', s.moon ? 1 : 0]]) if (k) { const a = -TAU * T / p - TAU / 4, mx = w - 58 + Math.cos(a) * (p === day ? 22 : 34), my = 50 + Math.sin(a) * (p === day ? 22 : 34) * -1; g.beginPath(); g.arc(w - 58, 50, p === day ? 22 : 34, 0, TAU); g.strokeStyle = 'rgba(60,60,60,.25)'; g.lineWidth = 1; g.stroke(); dot(g, mx, my, z + 1.5, 'rgba(60,60,50,.5)'); dot(g, mx, my, z, c); }
    for (const q of s.surges) { const k = (q.bar - r.from) * x.e.span + q.step; if (k >= 0 && k < r.len) { const px = 12 + k / r.len * (w - 24); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px - 9, H - 3); g.quadraticCurveTo(px - 3, H - 20, px + 9, H - 14); g.quadraticCurveTo(px + 1, H - 12, px + 4, H - 3); g.fill(); } } { const [a, b] = x.pull ? [x.pull.x, x.pull.y] : tide.edge(w, h, x); pull(g, a, b, 'M0,7V-7M-5,-2L0,-7L5,-2', !!x.pull); }
    strip(g, w, h, x, '#9fd0dc', '#123b48', f.hits.map(q => ({ ...q, n: K().key(x.e, f.rocks[q.i]?.note ?? 0, s.low) })), x.chosen, i => s.rocks[i] && [tide.x(s.rocks[i].y, w), tide.y(s.rocks[i].x, h) + tide.size(s.rocks[i]) * .8]);
  },
  at(p, w, h, x) { if (p.y > h - STRIP) return null; let best = null, d = 34; x.s.rocks.forEach((q, i) => { const e = Math.hypot(tide.x(q.y, w) - p.x, tide.y(q.x, h) - p.y); if (e < d) { d = e; best = { kind: 'thing', i }; } }); if (best) return best; const [ex, ey] = tide.edge(w, h, x); if (Math.hypot(ex - p.x, ey - p.y) < 26) return { kind: 'wave' }; const q = tide.back(p, w, h), lv = x.r.film.level[clamp(Math.floor(x.t || 0), 0, x.r.len - 1)]; return q.x < Math.max(lv, 14) ? { kind: 'sea' } : { kind: 'ground', ...q }; },
};

// ================================================================ purl
const YARN = [['#b8473a', '#8a2f25'], ['#e0a63a', '#a87516'], ['#4d7a72', '#2f544e']], TOP = 60;
const purl = {
  height: (w, x) => STRIP + TOP + 12 + clamp(x.r.film.rows.length, 4, 8) * (w < 600 ? 57 : x.r.film.rows.length > 6 ? 57 : 75),
  /** the cells: how big, how many rows there is room for, and the first of them */
  grid(w, h, x) { h -= STRIP; const W = x.r.film.w, z = Math.min(72, (w - 12) / W), hz = clamp((h - TOP - 12) / Math.min(8, x.r.film.rows.length || 1), 34, w < 600 ? 60 : 82), room = Math.floor((h - TOP - 12) / hz), rows = x.r.film.rows.filter(q => q.cells.some(c => c.t > -x.r.film.gauge * W)), now = x.t == null ? 0 : rows.findIndex(q => q.cells.some(c => x.t >= c.t && x.t < c.t + x.r.film.gauge)), first = clamp(Math.max(0, now) - Math.floor(room * .55), 0, Math.max(0, rows.length - room)); return { W, z, hz, x0: (w - W * z) / 2, rows: rows.slice(first, first + room), first }; },
  /** how far over the middle of its row a stitch's handle is: on a cable it is up on the two arms, and what crosses is seen under it */
  lift: (q, hz) => (q.kind === 'c' || q.under ? Math.min(hz * .25, hz * 1.06 - 44.5) : hz * .06),
  noteY: d => 30 - clamp(d, -7, 14) * 1.05 + 4,
  draw(g, w, h, x) {
    const { s, t } = x, G = purl.grid(w, h, x), { W, z, hz, x0 } = G, ga = x.r.film.gauge; g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, h);
    // the needle, and the notes it was cast on with
    g.strokeStyle = '#a98a5c'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(8, TOP - 5); g.lineTo(w - 8, TOP - 5); g.stroke(); s.cast.forEach((d, c) => { const cx = x0 + (c + .5) * z, r = Math.min(15, z / 2 - 2), y = 25; g.strokeStyle = YARN[0][0]; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, y + r); g.lineTo(cx, TOP - 5); g.stroke(); handle(g, cx, y, d == null ? '·' : named(x, d), x.chosen && x.chosen.kind === 'cast' && x.chosen.c === c, r); });
    G.rows.forEach((row, k) => {
      const y = TOP + k * hz, [ink, dark] = YARN[row.yarn]; // (the stitch that sounds is lit from behind, before the row is drawn: a cable lies over two)
      for (const q of row.cells) if (t != null && t >= q.t && t < q.t + ga) { g.globalAlpha = 1; g.fillStyle = LIT; g.fillRect(x0 + q.c * z, y, z, hz); }
      for (const q of row.cells) {
        const cx = x0 + (q.c + .5) * z, on = t != null && t >= q.t && t < q.t + ga, done = t == null || q.t + ga <= t || on, a = z * .4, b = hz * .42, my = y + hz / 2, c = ink; g.globalAlpha = done ? 1 : .3; g.lineCap = 'round'; g.lineJoin = 'round';
        const vee = (dx = 0, tall = 1) => { for (const [col, wide] of [[on ? '#1d2126' : dark, Math.min(13, z * .27)], [c, Math.min(9, z * .19)]]) { g.strokeStyle = col; g.lineWidth = wide; g.beginPath(); g.moveTo(cx - a + dx, my - b * tall); g.quadraticCurveTo(cx - a * .7 + dx, my + b * .3, cx + dx, my + b); g.quadraticCurveTo(cx + a * .7 + dx, my + b * .3, cx + a + dx, my - b * tall); g.stroke(); } };
        if (q.ladder) { g.strokeStyle = c; g.lineWidth = 2.5; for (const e of [-.3, .05, .4]) { g.beginPath(); g.moveTo(cx - z / 2, my + e * hz); g.lineTo(cx + z / 2, my + e * hz); g.stroke(); } }
        else if (q.under) { /* (it is drawn with the one it is crossed with) */ } else if (q.kind === 'k') vee(); else if (q.kind === 'p') for (const [col, wide] of [[on ? '#1d2126' : dark, Math.min(14, hz * .34)], [c, Math.min(10, hz * .25)]]) { g.strokeStyle = col; g.lineWidth = wide; g.beginPath(); g.arc(cx, my + b * .9, a * .95, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        else if (q.kind === 's') { g.globalAlpha *= .8; vee(0, 1.7); } else if (q.kind === 'o') { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, my, a * .8, b * .75, 0, 0, TAU); g.stroke(); }
        else if (q.kind === 't') { vee(z * .1); g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.moveTo(cx + z * .75, my - b); g.quadraticCurveTo(cx + z * .5, my + b * .4, cx + z * .12, my + b); g.stroke(); }
        else { const u = q.to < q.c ? -1 : 1, over = [[cx - u * z * .1, cx + u * z * 1.1], [cx + u * z * 1.1, cx - u * z * .1]]; over.forEach(([p, r], n) => { for (const [col, wide] of [[on ? '#1d2126' : dark, 15], [n && !on ? YARN[(row.yarn + 1) % 3][0] : c, 10]]) { g.strokeStyle = col; g.globalAlpha = done ? 1 : .3; g.lineWidth = Math.min(wide, z * .3); g.beginPath(); g.moveTo(p, my - b); g.bezierCurveTo(p, my, r, my, r, my + b); g.stroke(); } }); }
        g.globalAlpha = 1; const mine = x.chosen && x.chosen.kind === 'stitch' && x.chosen.r === row.r && x.chosen.c === q.c; if (!q.ladder && z >= 33 && hz >= 40) handle(g, cx, my - purl.lift(q, hz), q.plays ? named(x, q.kind === 'p' ? 2 * x.r.film.mid - q.d : q.d) : '', mine, q.plays ? 12 : 6); else if (!q.ladder) dot(g, cx, my, 4, HAND);
        if (mine) { g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(cx - z / 2 + 1.5, y + 1.5, z - 3, hz - 3); }
      }
      g.fillStyle = '#5d6166'; if (x0 > 34) { font(g, 12); g.textAlign = row.back ? 'left' : 'right'; g.fillText((row.back ? '← ' : '') + (row.r + 1) + (row.back ? '' : ' →'), row.back ? x0 + W * z + 8 : x0 - 8, y + hz / 2); }
    });
    // a stitch that is being dropped: its thread runs down to the hand
    const q = x.chosen, k = q && q.kind === 'stitch' ? G.rows.findIndex(l => l.r === q.r) : -1; if (x.pull && k >= 0 && x.pull.far > 8) { const cx = x0 + (q.c + .5) * z, y = TOP + (k + .5) * hz, to = Math.min(h - STRIP - 14, y + x.pull.far); g.fillStyle = 'rgba(236,230,218,.92)'; g.fillRect(cx - z / 2, y, z, to - y); g.strokeStyle = YARN[G.rows[k].yarn][0]; g.lineWidth = 2.5; for (let b = y + 8; b < to; b += 11) { g.beginPath(); g.moveTo(cx - z / 2, b); g.lineTo(cx + z / 2, b); g.stroke(); } pull(g, cx, to, 'M0,-7V7M-5,2L0,7L5,2', true, 14); }
    const cells = x.r.film.rows.flatMap(l => l.cells.filter(c => c.plays).map(c => ({ t: c.t, n: K().key(x.e, c.kind === 'p' ? 2 * x.r.film.mid - c.d : c.d, s.low), i: q && (q.kind === 'cast' ? c.c === q.c : c.c === q.c && l.r === q.r) ? 1 : 0 })));
    strip(g, w, h, x, '#e9b3a4', '#3c1d19', cells, q ? 1 : null);
  },
  at(p, w, h, x) { const G = purl.grid(w, h, x), c = Math.floor((p.x - G.x0) / G.z); if (c < 0 || c >= G.W) return null; if (p.y > h - STRIP) return null; if (p.y < TOP) return { kind: 'cast', c }; const row = G.rows[Math.floor((p.y - TOP) / G.hz)]; return row ? { kind: 'stitch', c, r: row.r } : null; },
};

// ================================================================ proof
const WHY = { axiom: 'proof-axiom', corollary: 'proof-corollary', shown: 'proof-shown' };
const proof = {
  why: id => { const r = root.S88LabStore.get('proof').RULES.find(q => q[0] === id); return r ? msg(r[1]) : msg(WHY[id]); }, tip: id => { const r = root.S88LabStore.get('proof').RULES.find(q => q[0] === id); return r ? msg(r[2]) : ''; },
  /** how high a line is; the one that is chosen opens, large enough for a finger, with room for what can be said of it (ui/unruly.js puts it there) */
  row: (w, x) => (w < 600 ? 58 : Math.max(44, 470 / x.r.film.lines.length)), ROOM: 58,
  open: (k, w, x) => (k === 0 ? 232 : 104 + (k < x.r.film.lines.length - 1 ? proof.ROOM : 0)), top: (k, w, x) => 6 + k * proof.row(w, x) + (x.chosen != null && x.chosen < k ? proof.open(x.chosen, w, x) - proof.row(w, x) : 0), tall: (k, w, x) => (k === x.chosen ? proof.open(k, w, x) : proof.row(w, x)),
  height: (w, x) => proof.top(x.r.film.lines.length, w, x) + 6,
  sizes(w, wide = false) { const left = 54, text = w < 600 ? 0 : Math.min(270, w * .32); return wide ? { left, text, a: left + 24, b: w - 34 } : { left, text, a: left + 36, b: w - 12 - text }; },
  spot(q, k, w, x) { const on = k === x.chosen, { a, b } = proof.sizes(w, on), z = proof.tall(k, w, x), top = proof.top(k, w, x), y0 = top + (on ? (k ? 40 : 66) : w < 600 ? 24 : 6), tall = on ? (k ? 52 : 124) : z - (w < 600 ? 32 : 18); return { x: a + q.s / x.e.span * (b - a), y: y0 + (16 - clamp(q.d, -7, 16)) / 23 * tall, w: Math.max(5, q.l / x.e.span * (b - a) - 3), z, y0, tall, top, a, b }; },
  /** the handles of the axiom, when it is open: one for each note, off its bar on a stem, over or under it, so that every bar is seen; and each a finger's
   * width from the next. While one is held they keep to where they stood by their bars */
  stems: new Map(), key: '',
  beads(w, x) {
    if (x.chosen !== 0 || x.r.film.lines[0].why !== 'axiom') return []; const bars = x.r.film.lines[0].notes.map(q => proof.spot(q, 0, w, x)), top = proof.top(0, w, x) + 54, foot = proof.top(0, w, x) + proof.open(0, w, x) - 20, own = q => x.s.axiom.findIndex(n => n.s === q.s), l = x.r.film.lines[0].notes.map((q, i) => ({ i, of: own(q), bx: bars[i].x + Math.min(bars[i].w, 32) / 2, by: bars[i].y, x: 0, y: 0 }));
    if (x.hold && x.hold.far) { for (const q of l) { const [u, v] = proof.stems.get(q.of) || [0, -28]; q.x = q.bx + u; q.y = q.by + v; } return l; }
    const key = w + ' ' + l.map(q => [q.of, q.bx, q.by].join()).join(' '); if (proof.key === key) { for (const q of l) { const [u, v] = proof.stems.get(q.of); q.x = q.bx + u; q.y = q.by + v; } return l; }
    const cost = (q, u, v) => { const px = q.bx + u, py = q.by + v; if (px < 74 || px > w - 22 || py < top || py > foot) return 1e6; let c = Math.abs(u) * 1.2 + Math.abs(v) + (v > 0 ? 3 : 0); for (const p of bars) { const e = Math.hypot(px - clamp(px, p.x, p.x + p.w), py - clamp(py, p.y - 5, p.y + 5)); if (e < 19) c += 900 + 30 * (19 - e); } for (const o of l) if (o !== q && o.x) { const e = Math.hypot(o.x - px, o.y - py); if (e < 45) c += 600 + 40 * (45 - e); } return c; };
    for (let n = 0; n < 4; ++n) for (const q of l) { let best = Infinity, at = [0, -28]; for (let v = -100; v <= 100; v += 4) for (let u = -48; u <= 48; u += 6) { const c = cost(q, u, v); if (c < best) { best = c; at = [u, v]; } } q.x = q.bx + at[0]; q.y = q.by + at[1]; }
    proof.key = key; proof.stems = new Map(l.map(q => [q.of, [q.x - q.bx, q.y - q.by]])); return l;
  },
  draw(g, w, h, x) {
    const { t, r } = x, l = r.film.lines, { left } = proof.sizes(w), Y = k => proof.top(k, w, x), Z = k => proof.tall(k, w, x), mid = k => Y(k) + (k === x.chosen ? 22 : Z(k) / 2), base = l[0].line, now = t == null ? -1 : Math.floor(t / x.e.span), pick = x.chosen == null ? -1 : x.chosen; g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e3dccb'; g.lineWidth = 1; for (let k = 1; k < l.length; ++k) { g.beginPath(); g.moveTo(left, Y(k)); g.lineTo(w - 12, Y(k)); g.stroke(); }
    const rests = k => l.some(q => q.on.includes(base + k) && l.indexOf(q) === pick);
    l.forEach((q, k) => {
      const z = Z(k), y = Y(k), open = k === pick;
      for (const on of q.on) { const j = on - base, hot = k === pick || j === pick || k === now, reach = Math.min(40, 13 + 7 * (k - j)); g.strokeStyle = hot ? '#c2410c' : '#cbbf9f'; g.lineWidth = hot ? 3 : 2; g.beginPath(); g.moveTo(left - 3, mid(j) + 7); g.bezierCurveTo(left - reach, mid(j) + 7, left - reach, mid(k) - 7, left - 3, mid(k) - 7); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(left, mid(k) - 7); g.lineTo(left - 8, mid(k) - 11); g.lineTo(left - 8, mid(k) - 3); g.fill(); }
      if (k === now) { g.fillStyle = '#fff'; g.fillRect(left + 2, y + 1, w - left - 14, z - 2); } if (open) { g.fillStyle = '#fff'; g.fillRect(left + 2, y + 2, w - left - 14, z - 4); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(left + 2, y + 2, w - left - 14, z - 4); } if (rests(k)) { g.fillStyle = 'rgba(194,65,12,.09)'; g.fillRect(left + 2, y + 1, w - left - 14, z - 2); }
      const at = proof.spot({ s: 0, d: 0, l: 1 }, k, w, x); const { a, b } = at; g.fillStyle = '#e9e2d1'; for (let i = 0; i < x.e.span; i += x.e.beat) g.fillRect(a + i / x.e.span * (b - a), at.y0, 1, at.tall); g.fillRect(a, at.y, b - a, 1);
      for (const n of q.notes) { const p = proof.spot(n, k, w, x), on = k === now && t % x.e.span >= n.s && t % x.e.span < n.s + n.l; g.fillStyle = on ? '#e0a020' : INK; const half = open ? 5 : 3; g.fillRect(p.x, p.y - half, p.w, 2 * half); }
      if (open) { const l = proof.beads(w, x); g.strokeStyle = HAND; g.lineWidth = 2; for (const p of l) { g.beginPath(); g.moveTo(p.bx, p.by); g.lineTo(p.x, p.y); g.stroke(); } for (const p of l) handle(g, p.x, p.y, named(x, q.notes[p.i].d), false, 15); }
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#1d2126'; font(g, 15, 700); g.fillText(String(k + 1), left + 10, mid(k)); font(g, 14, 600); const word = proof.why(q.why) + (q.own ? ' *' : ''); g.fillStyle = k === l.length - 1 || !k ? INK : '#4a4d52'; if (open) { g.fillText(word, a, mid(k)); if (k && k < l.length - 1) { const at = a + g.measureText(word).width + 14; font(g, 13, 500); g.fillStyle = '#5d6166'; const tip = proof.tip(q.why); if (at + g.measureText(tip).width < w - 18) g.fillText(tip, at, mid(k)); } } else if (w < 600) g.fillText(word, a, y + 13); else { g.fillText(word, b + 18, mid(k)); }
      if (k === now) { g.fillStyle = '#e0a020'; g.fillRect(a + (t % x.e.span) / x.e.span * (b - a) - 1, y + 2, 2, z - 4); }
    });
  },
  at(p, w, h, x, held = false) { const l = x.r.film.lines, k = held ? 0 : l.findIndex((_, i) => p.y >= proof.top(i, w, x) && p.y < proof.top(i, w, x) + proof.tall(i, w, x)); if (k < 0) return null; const at = proof.spot({ s: 0, d: 0, l: 1 }, 0, w, x), { a, b } = at; if (k || x.chosen !== 0 || !held && (p.x < a - 24 || p.x > b + 24 || p.y < at.y0 - 28)) return { kind: 'line', k };
    const s = clamp(Math.floor((p.x - a) / (b - a) * x.e.span), 0, x.e.span - 1), d = clamp(Math.round(16 - (p.y - at.y0) / at.tall * 23), -7, 16); let i = -1, near = 24; for (const q of proof.beads(w, x)) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < near) { near = e; i = q.i; } } if (i < 0 && !held) i = l[0].notes.findIndex(q => { const b = proof.spot(q, 0, w, x); return p.x > b.x - 6 && p.x < b.x + b.w + 6 && Math.abs(p.y - b.y) < 11; }); /* (its bar is as good) */ return { kind: 'axiom', s, d, i }; },
};
root.S88UnrulyArt = { frogs, tide, purl, proof };
})(typeof window !== 'undefined' ? window : globalThis);
