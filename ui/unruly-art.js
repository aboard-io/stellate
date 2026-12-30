// THE FOUR UNRULY PICTURES (docs/UNRULY.md), as light on displays (ui/kit/display.js, docs/DISPLAYS.md): a field of LEDs, a phosphor grid, rods of
// acrylic and a green tube. Each is the machine: what is lit is what plays, from the same sum (its film), what will be is dim, and what is blue is
// moved by a hand.
//   S88UnrulyArt[id] = { height(w, x), light(w, h, x), put(lit, w, h, x), foot(lit, w, h, x), over(g, w, h, x), mark(w, h, x), at(p, w, h, x), names... }
//   LIGHT is which display it is: { kind, house, h, o }, H high. PUT lights it: LIT is its cells, or its pen. FOOT lights the notes along the foot, on a
//   display of their own: what has been is dim, what comes is brighter, what sounds is orange. OVER draws on the glass what a hand can take, with its
//   name, and is drawn again when MARK is another
//   X: { s: the state, r: the bars that are heard (S88SeqKit.play), t: the step of them now, or null, e: the track, chosen, hold: what the hand has,
//        near: what the pointer is on, name(n), calm }
//   at(p) says what is under a finger: { kind, i, ... } or null
(function (/** @type {any} */ root) {
'use strict';
const msg = root.S88L10n.t, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), K = () => root.S88SeqKit, SAYS = '#dbe4ff', FACE = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
const font = (g, px, w = 600) => { g.font = w + ' ' + px + 'px ' + FACE; }, dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
let blue = ''; const HAND = () => (blue = blue || root.getComputedStyle(root.document.documentElement).getPropertyValue('--blue').trim() || '#1d5bff');
/** a handle with a word in it: a thin open ring at rest, full light under the hand. BEHIND: how dark the glass is made for the word */
const handle = (g, x, y, t, lit, r = 15, behind = .5, ink = SAYS) => {
  if (lit) { for (const [k, a] of [[1.55, .16], [1.25, .28], [1, 1]]) { g.globalAlpha = a; dot(g, x, y, r * k, HAND()); } g.globalAlpha = 1; } else if (behind) dot(g, x, y, r, `rgba(4,6,8,${behind})`);
  g.strokeStyle = lit ? '#fff' : HAND(); g.lineWidth = lit ? 2 : 1.8; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); if (t === '') return; g.fillStyle = lit ? '#fff' : ink; g.textAlign = 'center'; g.textBaseline = 'middle'; font(g, String(t).length > 2 || r < 14 ? 12 : 13, 700); g.fillText(t, x, y + .5); };
const pull = (g, x, y, way, lit) => root.S88Display.hand(g, x, y, way, lit), named = (x, note) => x.name(K().key(x.e, note, x.s.low)), held = (x, kind) => (x.hold && x.hold.far ? !!x.pull && (kind === 'any' || !!x.hold.q && x.hold.q.kind === kind) : !!x.near && x.near.kind === kind);
/** a thing by its number is in the hand, or under the pointer */
const lit = (x, i) => (x.hold && x.hold.q ? x.hold.q.kind === 'thing' && x.hold.q.i === i : !!x.near && x.near.kind === 'thing' && x.near.i === i);
/** whose each of the notes is: OF is [{ t, i, n }], and what is chosen is ONE */
const owners = (x, of) => new Map(x.r.notes.map(q => [q, of.filter(o => Math.abs(o.t - q.s) < .01).sort((a, b) => Math.abs(a.n - q.n) - Math.abs(b.n - q.n))[0]]));
/** the foot of a picture: the notes' own display, and the gap over it */
const STRIP = 54, FOOT = 48, CELL = 4.4;
const cells = (w, h, z, kind, house, more = {}) => ({ kind, house, h, o: { w, h, cols: Math.round(w / z), rows: Math.round(h / z), ...more } }), footed = w => cells(w, FOOT, CELL, 'grid');
/** the notes of these bars, on dots of phosphor. UNDER(s), 0 to 1, is something else that is known of each step; MARKS are steps where a hand has done something */
function strip(out, w, x, of = [], one = null, under = null, marks = []) {
  const { cols, rows } = footed(w).o, l = x.r.notes, own = owners(x, of), lo = Math.min(...l.map(q => q.n)), hi = Math.max(lo + 7, ...l.map(q => q.n)), C = s => (12 + s / x.r.len * (w - 24)) / w * cols, now = x.t == null ? -1 : Math.floor(C(x.t));
  const set = (c, r, a, b) => { if (c < 0 || c >= cols || r < 0 || r >= rows) return; const i = 2 * (c + r * cols); out[i] = Math.max(out[i], a); out[i + 1] = Math.max(out[i + 1], b); };
  if (under) for (let c = 2; c < cols - 2; ++c) { const top = rows - Math.round(under(clamp((c / cols * w - 12) / (w - 24) * x.r.len, 0, x.r.len - .01)) * (rows - 1)); for (let r = top; r < rows; ++r) set(c, r, r === top ? .34 : .11, 0); }
  for (let b = 0; b <= x.r.len; b += x.e.span) for (let r = 0; r < rows; r += 2) set(Math.min(cols - 3, Math.floor(C(b))), r, .3, 0);
  for (const s of marks) for (let r = 0; r < 3; ++r) for (let c = r - 2; c <= 2 - r; ++c) set(Math.floor(C(s)) + c, r, 0, .8);
  if (now >= 0) for (let r = 0; r < rows; ++r) set(now, r, 0, .32);
  for (const q of l) { const r = 1 + Math.round((hi - q.n) / (hi - lo) * (rows - 3)), a = Math.floor(C(q.s)), b = Math.max(a + 1, Math.floor(C(q.s + q.l)) - 1), on = x.t != null && x.t >= q.s && x.t < q.s + Math.max(1.5, q.l), past = x.t != null && !on && q.s < x.t, o = own.get(q), mine = one == null || !!o && o.i === one; for (let c = a; c <= b; ++c) if (on) set(c, r, 0, 1); else set(c, r, (past ? .4 : .95) * (.6 + .4 * q.v / 127) * (mine ? 1 : .42), 0); }
}
/** the cells whose middles are about R from X, Y, each with its turn from the top, 0 to 1; and those inside, that a name is read on, are put out by DARK */
const around = (o, x, y, R, go) => { const a = o.w / o.cols, b = o.h / o.rows; for (let r = Math.max(0, Math.floor((y - R) / b) - 1); r <= Math.min(o.rows - 1, (y + R) / b + 1); ++r) for (let c = Math.max(0, Math.floor((x - R) / a) - 1); c <= Math.min(o.cols - 1, (x + R) / a + 1); ++c) { const u = (c + .5) * a - x, v = (r + .5) * b - y, d = Math.hypot(u, v), i = 2 * (c + r * o.cols); if (d < R + a * .5) { const q = (Math.atan2(u, -v) / TAU + 1) % 1; go(i, d, d >= R - a * .5 ? q : -1, q); } } };

// ================================================================ frogs: each is a point of light on a field of LEDs. The ring round it fills from one call to its next; a call runs out over the
// field in green, as far and as bright as the others hear it; amber is what is about to call, and red is where it has been quietened
const frogs = {
  flows: true, height: w => (w < 600 ? 450 : 520), /** what is pulled on to the field to quieten those near it: where it stands until then */ perch: (w, h) => [w - 40, h - STRIP - 30],
  place(q, w, h) { return [36 + q.x / 100 * (w - 72), 42 + q.y / 100 * (h - STRIP - 84 - 30)]; }, back(p, w, h) { return { x: Math.round(clamp((p.x - 36) / (w - 72), 0, 1) * 100), y: Math.round(clamp((p.y - 42) / (h - STRIP - 84 - 30), 0, 1) * 100) }; },
  size: f => 32 - f.note * .72, ring: f => Math.max(23, 34 - f.note * .72),
  light: (w, h) => cells(w, h - STRIP, w < 600 ? 7.8 : 8.6, 'leds', 'window'),
  put(out, w, h, x) {
    const { s, r, t } = x, { o } = frogs.light(w, h), { cols, rows } = o, a = w / cols, b = o.h / rows, sx = (w - 72) / 100, sy = (h - STRIP - 114) / 100, at = s.frogs.map(f => frogs.place(f, w, h)), far = s.reach * .6 + 4, { calls, rests } = r.film;
    const on = (i, green, red) => { if (green > out[2 * i + 1]) out[2 * i + 1] = green; if (red > out[2 * i]) out[2 * i] = red; };
    // who hears whom: a row of dies between them, as bright as they are near
    s.frogs.forEach((f, i) => s.frogs.forEach((q, j) => { const mine = x.chosen === i || x.chosen === j, k = Math.exp(-Math.hypot(q.x - f.x, q.y - f.y) / far); if (j <= i || k < (mine ? .1 : .24)) return; const [x0, y0] = at[i], [x1, y1] = at[j], n = Math.ceil(Math.max(Math.abs(x1 - x0) / a, Math.abs(y1 - y0) / b)), flat = Math.abs(x1 - x0) / a > Math.abs(y1 - y0) / b, v = mine ? .3 + .6 * k : (t == null ? .2 : .1) + .3 * k; for (let m = 0; m <= n; ++m) { const X = (x0 + (x1 - x0) * m / n) / a - .5, Y = (y0 + (y1 - y0) * m / n) / b - .5, c = flat ? Math.round(X) : Math.floor(X), e = flat ? Math.floor(Y) : Math.round(Y), u = flat ? Y - e : X - c; for (const [C, E, q] of [[c, e, 1 - u], [c + !flat, e + flat, u]]) if (C >= 0 && C < cols && E >= 0 && E < rows && q > .12) on(C + E * cols, v * q, mine ? v * q : 0); } }));
    // where it is quiet: at once as far as it is heard, and then less and less, as those far off begin again
    for (const q of s.herons) { const k = (q.bar - r.from) * x.e.span; if (k < 0 && t == null || k >= r.len) continue; const age = t == null ? -1 : t - k, reach = age < 0 ? 16 : 75 * clamp(1 - (age / x.e.span - .25) / 2.25, 0, 1), [px, py] = frogs.place(q, w, h); if (reach <= 0 || k < -3 * x.e.span) continue; for (let e = 0; e < rows; ++e) for (let c = 0; c < cols; ++c) { const d = Math.hypot(((c + .5) * a - px) / sx, ((e + .5) * b - py) / sy), edge = Math.abs(d - reach) * Math.min(sx, sy) < a * .7; if (d < reach || edge) on(c + e * cols, 0, edge ? (age < 0 ? .34 : .8) : age < 0 ? 0 : .1 + .22 * (1 - d / 75)); } }
    // each call runs out, heard less and less
    if (t != null) for (const q of calls) { const age = t - q.t, f = s.frogs[q.i]; if (age < 0 || age > 9 || !f) continue; const R = age * 8, k = q.v / 127 * Math.exp(-R / far * .55) * (1 - age / 9); if (k < .05) continue; const [px, py] = at[q.i], slack = 1.5 * a / Math.min(sx, sy), out_ = R + slack, in_ = R - slack;
      for (let e = Math.max(0, Math.ceil((py - out_ * sy) / b - .5)); e < rows; ++e) { const v = ((e + .5) * b - py) / sy; if (v > out_) break; const X = Math.sqrt(Math.max(0, out_ * out_ - v * v)), I = Math.abs(v) < in_ ? Math.sqrt(in_ * in_ - v * v) : 0; /* (only where the ring is, on its left and on its right) */
        for (const [l, r] of I ? [[-X, -I], [I, X]] : [[-X, X]]) for (let c = Math.max(0, Math.ceil((px + l * sx) / a - .5)), end = Math.min(cols - 1, Math.floor((px + r * sx) / a - .5)); c <= end; ++c) { const u = ((c + .5) * a - px) / sx, d = Math.hypot(u, v) || .01, off = Math.abs(d - R) * d / Math.hypot(u / sx, v / sy); if (off < a * 1.5) { const m = 2 * (c + e * cols) + 1; out[m] = Math.min(1, out[m] + k * (1 - (off / (a * 1.5)) ** 2)); } } } }
    // and each itself: how far it is on its way to its next call
    s.frogs.forEach((f, i) => { const mine = calls.filter(q => q.i === i), was = t == null ? null : mine.filter(q => q.t <= t).pop(), next = t == null ? null : mine.find(q => q.t > t), asleep = t != null && rests.some(q => q.i === i && t >= q.from && t < q.to), hot = was ? clamp(1 - (t - was.t) / 2, 0, 1) : 0, turn = was && next && !asleep ? (t - was.t) / (next.t - was.t) : next && !asleep ? 1 - clamp((next.t - t) / x.e.span, 0, 1) : 0, [px, py] = at[i];
      const R = frogs.ring(f); around(o, px, py, R + a * .5, (m, d, _q, q) => { const k = clamp(1.25 - Math.abs(d - R) / a, 0, 1), way = q < turn; if (d < R - a * 1.25) { out[m] = out[m + 1] = 0; return; } out[m] = k * (asleep ? .8 : way ? .85 * (1 - hot) : t == null ? .42 : .1); out[m + 1] = asleep ? 0 : k * Math.max(hot, way ? .7 : t == null ? .36 : .17); }); });
  },
  foot(out, w, _h, x) { const { s, r } = x; strip(out, w, x, r.film.calls.map(q => ({ ...q, n: K().key(x.e, s.frogs[q.i]?.note ?? 0, s.low) })), x.chosen, null, s.herons.map(q => (q.bar - r.from) * x.e.span).filter(k => k >= 0 && k < r.len)); },
  mark: (_w, _h, x) => [x.chosen, x.r.from].join(),
  over(g, w, h, x) {
    const { s, r } = x; for (const q of s.herons) { const k = q.bar - r.from; if (k < 0 || k >= r.len / x.e.span) continue; const [a, b] = frogs.place(q, w, h), say = msg('unruly-bar', { n: q.bar + 1 }); font(g, 12); const z = g.measureText(say).width + 12; g.fillStyle = 'rgba(4,5,6,.86)'; g.beginPath(); g.roundRect(a - z / 2, b - 10, z, 20, 3); g.fill(); g.fillStyle = '#ffb3a0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(say, a, b + .5); }
    s.frogs.forEach((f, i) => { const [a, b] = frogs.place(f, w, h); handle(g, a, b, named(x, f.note), lit(x, i) || x.chosen === i); });
    const [a, b] = x.pull ? [x.pull.x, x.pull.y] : frogs.perch(w, h); dot(g, a, b, 14, 'rgba(4,6,8,.8)'); pull(g, a, b, 'both', !!x.pull || held(x, 'perch'));
  },
  at(p, w, h, x) { if (p.y > h - STRIP) return null; const [ax, ay] = frogs.perch(w, h); if (Math.hypot(ax - p.x, ay - p.y) < 26) return { kind: 'perch' }; let best = null, d = 34; x.s.frogs.forEach((f, i) => { const [a, b] = frogs.place(f, w, h), e = Math.hypot(a - p.x, b - p.y); if (e < d) { d = e; best = { kind: 'thing', i }; } }); if (best) return best; for (const b of x.s.herons) { const k = b.bar - x.r.from, [a, c] = frogs.place(b, w, h); if (k >= 0 && k < x.r.len / x.e.span && Math.hypot(a - p.x, c - 10 - p.y) < 36) return { kind: 'heron', bar: b.bar }; } return { kind: 'ground', ...frogs.back(p, w, h) }; },
};

// ================================================================ tide: the water is phosphor, low at the foot. A front runs up askew and goes back; the dots over it say how far the next one will run. What
// it touches flares orange, and what it is about to touch begins to
const tide = {
  flows: true, height: w => (w < 600 ? 450 : 520), /** the wave to be sent: a handle on the water's edge, where no rock is near */ edge(w, h, x) { const lv = x.r.film.level[clamp(Math.floor(x.t || 0), 0, x.r.len - 1)], y = Math.min(h - STRIP - 22, tide.y(lv, h)), far = q => Math.min(...x.s.rocks.map(r => Math.hypot(tide.x(r.y, w) - q, tide.y(r.x, h) - y)), 999); return [[.5, .3, .7, .12, .88].map(q => q * w).sort((a, b) => Math.min(90, far(b)) - Math.min(90, far(a)))[0], y]; },
  y: (v, h) => h - STRIP - 6 - v / 100 * (h - STRIP - 48), x: (v, w) => 30 + v / 100 * (w - 60), back(p, w, h) { return { x: Math.round(clamp((h - STRIP - 6 - p.y) / (h - STRIP - 48), 0, 1) * 100), y: Math.round(clamp((p.x - 30) / (w - 60), 0, 1) * 100) }; },
  size: f => 29 - f.note * .6, ring: f => Math.max(22, 31 - f.note * .6),
  light: (w, h) => cells(w, h - STRIP, 6.2, 'grid', 'window'),
  put(out, w, h, x) {
    const { s, r, t } = x, { o } = tide.light(w, h), { cols, rows } = o, a = w / cols, b = o.h / rows, f = r.film, now = t == null ? 0 : t, level = f.level[clamp(Math.floor(now), 0, f.level.length - 1)], own = x.pull ? tide.back(x.pull, w, h) : null, row = v => clamp(Math.round((tide.y(v, h)) / b - .5), 0, rows - 1);
    const front = (q, y) => { const k = (now - q.t - y / 100 * f.slant) / f.rise; return k <= 0 || k >= 2 ? null : level + q.run * (1 - (1 - k) ** 2); }, live = t == null ? [] : f.waves.filter(q => now >= q.t && now < q.t + f.slant + 2 * f.rise), big = live.some(q => q.big);
    // how far the next one will run
    const next = f.waves.find(q => q.t >= now - .01 && (t == null || !live.includes(q))); if (next) { const e = row(next.h + next.run); for (let c = 1; c < cols; c += 3) out[2 * (c + e * cols)] = .5; }
    const still = row(level); for (let c = 0; c < cols; ++c) {
      const y = ((c + .5) * a - 30) / (w - 60) * 100; let top = level, up = false; for (const q of live) { const v = front(q, y); if (v != null && v > top) { top = v; up = (now - q.t - y / 100 * f.slant) / f.rise < 1; } } if (own) top = Math.max(top, level + Math.max(0, own.x - level) * Math.exp(-(((y - own.y) / 24) ** 2)));
      const e = row(top), wet = top > level + 1; for (let k = e; k < rows; ++k) { const d = k - e, i = 2 * (c + k * cols), foam = wet && k < still; out[i] = d === 0 ? (wet ? (up || own ? 1 : .6) : .62) : d === 1 && wet && up ? (big ? 1 : .6) : k === still ? .5 : foam ? .12 + .34 * Math.exp(-d / 5) : .1 + .2 * Math.exp(-(k - still) / 9); }
    }
    s.rocks.forEach((q, i) => { const px = tide.x(q.y, w), py = tide.y(q.x, h), R = tide.ring(q), mine = f.hits.filter(k => k.i === i), was = t == null ? null : mine.filter(k => k.t <= now).pop(), comes = t == null ? mine[0] : mine.find(k => k.t > now), fresh = was ? clamp(1 - (now - was.t) / 3, 0, 1) * (was.back ? .55 : 1) * (.45 + .55 * was.v / 127) : 0, soon = comes ? (t == null ? .4 : .22 + .5 * clamp(1 - (comes.t - now) / x.e.beat, 0, 1)) : 0;
      if (fresh > .03) { const far = R + 4 + (1 - clamp(1 - (now - was.t) / 3, 0, 1)) * 26; around(o, px, py, far, (m, _d, k) => { if (k >= 0 && (Math.round(k * 24) & 1)) out[m + 1] = Math.max(out[m + 1], fresh); }); }
      around(o, px, py, R, (m, _d, k) => { out[m] = k < 0 ? 0 : soon || fresh ? 0 : .3; out[m + 1] = k < 0 ? 0 : Math.max(fresh, soon); }); });
  },
  foot(out, w, _h, x) { const { s, r } = x, f = r.film; strip(out, w, x, f.hits.map(q => ({ ...q, n: K().key(x.e, f.rocks[q.i]?.note ?? 0, s.low) })), x.chosen, k => clamp((f.level[Math.floor(k)] - 6) / 62, .04, 1), s.surges.map(q => (q.bar - r.from) * x.e.span + q.step).filter(k => k >= 0 && k < r.len)); },
  mark: (_w, _h, x) => [x.chosen, x.r.from, x.t == null ? '' : Math.floor(x.t)].join(),
  over(g, w, h, x) {
    const { s, r, t } = x, f = r.film; s.rocks.forEach((q, i) => { const up = t == null ? 0 : Math.round((f.rocks[i]?.up || 0) * clamp(t / r.len, 0, 1)); handle(g, tide.x(q.y, w), tide.y(q.x, h), named(x, q.note + up), lit(x, i) || x.chosen === i); });
    const [a, b] = x.pull ? [x.pull.x, x.pull.y] : tide.edge(w, h, x); dot(g, a, b, 15, 'rgba(4,6,8,.86)'); pull(g, a, b, 'up', !!x.pull || held(x, 'wave'));
  },
  at(p, w, h, x) { if (p.y > h - STRIP) return null; let best = null, d = 34; x.s.rocks.forEach((q, i) => { const e = Math.hypot(tide.x(q.y, w) - p.x, tide.y(q.x, h) - p.y); if (e < d) { d = e; best = { kind: 'thing', i }; } }); if (best) return best; const [ex, ey] = tide.edge(w, h, x); if (Math.hypot(ex - p.x, ey - p.y) < 26) return { kind: 'wave' }; const q = tide.back(p, w, h), lv = x.r.film.level[clamp(Math.floor(x.t || 0), 0, x.r.len - 1)]; return q.x < Math.max(lv, 14) ? { kind: 'sea' } : { kind: 'ground', ...q }; },
};

// ================================================================ purl: every stitch gets its note from the row over it, down a rod of clear acrylic. Straight: the same note. With a bar across: turned
// over. From two: both at once. Crossed: the two change places. From the side: the note before lasts. None: a new note
const YARN = [[1, .3, .13], [1, .68, .16], [.16, .86, .7]], NOW = [1, .95, .86], TOP = 60;
const purl = {
  height: (w, x) => STRIP + TOP + 12 + clamp(x.r.film.rows.length, 4, 8) * (w < 600 ? 57 : x.r.film.rows.length > 6 ? 57 : 75),
  /** the cells: how big, how many rows there is room for, and the first of them */
  grid(w, h, x) { h -= STRIP; const W = x.r.film.w, z = w < 600 ? Math.min(72, (w - 12) / W) : Math.min(108, (w - 112) / W), hz = clamp((h - TOP - 12) / Math.min(8, x.r.film.rows.length || 1), 34, w < 600 ? 60 : 82), room = Math.floor((h - TOP - 12) / hz), rows = x.r.film.rows.filter(q => q.cells.some(c => c.t > -x.r.film.gauge * W)), now = x.t == null ? 0 : rows.findIndex(q => q.cells.some(c => x.t >= c.t && x.t < c.t + x.r.film.gauge)), first = clamp(Math.max(0, now) - Math.floor(room * .55), 0, Math.max(0, rows.length - room)); return { W, z, hz, x0: (w - W * z) / 2, rows: rows.slice(first, first + room), first }; },
  /** how far over the middle of its row a stitch's handle is: it stands at the row's foot, and what brings its note is seen over it */
  lift: (_q, hz) => 17 - hz / 2,
  light: (w, h) => ({ kind: 'pipes', house: 'lens', h: h - STRIP, o: { w, h: h - STRIP } }),
  put(pen, w, h, x) {
    const { t } = x, G = purl.grid(w, h, x), { z, hz, x0 } = G, ga = x.r.film.gauge, wide = clamp(z * .13, 5, 9), X = c => x0 + (c + .5) * z, r = z >= 33 && hz >= 40 ? 13 : 5, order = G.rows.flatMap(l => l.cells).filter(q => t != null && q.t > t).sort((a, b) => a.t - b.t)[0], q = x.chosen, open = x.pull && q && q.kind === 'stitch' ? q : null;
        G.rows.forEach((row, k) => { const ink = YARN[row.yarn], y = k || G.first ? TOP + k * hz - 2 : 42, at = TOP + (k + .5) * hz - purl.lift(null, hz), foot = at - r - 1;
      const each = [...row.cells].sort((a, b) => (a.under ? 1 : 0) - (b.under ? 1 : 0));
      for (const c of each) { const cx = X(c.c), on = t != null && t >= c.t && t < c.t + ga, has = t == null || c.t + ga <= t, l = on ? 1 : has ? .62 : c === order ? .4 : .13, i = on ? NOW : ink, mid = (y + foot) / 2, rod = (a, b, u, v, m = 1, n = i) => pen.rod(a, b, u, v, wide, l * m, n);
        if (open && c.c === open.c && row.r >= open.r) { if (row.r === open.r) { const to = Math.min(h - STRIP - 20, at + x.pull.far); for (let v = y + 6; v < to; v += 9) pen.rod(cx - z * .28, v, cx + z * .28, v, 3, .5, ink); } continue; }
        if (c.ladder) { for (let v = y + 5; v < y + hz - 2; v += 10) pen.rod(cx - z * .28, v, cx + z * .28, v, 3, .22, ink); continue; }
        if (c.plays || on) pen.rod(cx, at, cx, at, 2 * r - 2, on ? 1 : has ? .16 : .05, i);
        if (c.under) { /* (its rod is crossed with the other one's, and drawn with it) */ }
        else if (c.kind === 'k') rod(cx, y, cx, foot); else if (c.kind === 'p') { rod(cx, y, cx, foot); rod(cx - z * .26, mid, cx + z * .26, mid); } else if (c.kind === 's') { const u = row.back ? 1 : -1, end = c.c + u < 0 || c.c + u >= G.W; /* (the one before was in another row) */ rod(cx + u * (end ? z / 2 - 3 : z - r), at, cx + u * (r + 2), at); }
        else if (c.kind === 'o') rod(cx, foot - 3, cx, foot - 3); else if (c.kind === 't') { rod(cx, y, cx, foot); rod(cx + z * .72, y, cx + 3, foot); }
        else { const u = c.to < c.c ? -1 : 1, two = row.cells.find(n => n.c === c.c + u), lit = two && t != null && t >= two.t && t < two.t + ga; if (two && !two.ladder && !(open && two.c === open.c)) rod(cx, y, cx + u * z, foot, .8, lit ? NOW : YARN[(row.yarn + 1) % 3]); rod(cx + u * z, y, cx, foot); } }
    });
  },
  foot(out, w, _h, x) { const q = x.chosen; strip(out, w, x, x.r.film.rows.flatMap(l => l.cells.filter(c => c.plays).map(c => ({ t: c.t, n: K().key(x.e, c.kind === 'p' ? 2 * x.r.film.mid - c.d : c.d, x.s.low), i: q && (q.kind === 'cast' ? c.c === q.c : c.c === q.c && l.r === q.r) ? 1 : 0 }))), q ? 1 : null); },
  mark: (w, h, x) => [JSON.stringify(x.chosen), x.r.from, x.t == null ? '' : Math.floor(x.t / x.r.film.gauge * 2), purl.grid(w, h, x).first].join(),
  over(g, w, h, x) {
    const { s, t } = x, G = purl.grid(w, h, x), { W, z, hz, x0 } = G, ga = x.r.film.gauge, is = (kind, c, r) => [x.hold ? x.hold.q : x.near, x.chosen].some(q => q && q.kind === kind && q.c === c && (kind === 'cast' || q.r === r));
    s.cast.forEach((d, c) => handle(g, x0 + (c + .5) * z, 25, d == null ? '·' : named(x, d), is('cast', c), Math.min(15, z / 2 - 2)));
    G.rows.forEach((row, k) => { const at = TOP + (k + .5) * hz - purl.lift(null, hz); for (const q of row.cells) { if (q.ladder || x.pull && x.chosen && x.chosen.kind === 'stitch' && x.chosen.c === q.c && row.r >= x.chosen.r) continue; const cx = x0 + (q.c + .5) * z, on = t != null && t >= q.t && t < q.t + ga; if (z >= 33 && hz >= 40) handle(g, cx, at, q.plays ? named(x, q.kind === 'p' ? 2 * x.r.film.mid - q.d : q.d) : '', is('stitch', q.c, row.r), q.plays ? 13 : 7, 0, on ? '#1a1206' : t != null && q.t > t ? '#9aa4bd' : SAYS); else dot(g, cx, at, 4, HAND()); }
      if (x0 > 34) { font(g, 12); g.fillStyle = '#a9b0b8'; g.textBaseline = 'middle'; g.textAlign = row.back ? 'left' : 'right'; g.fillText((row.back ? '← ' : '') + (row.r + 1) + (row.back ? '' : ' →'), row.back ? x0 + W * z + 8 : x0 - 8, at); } });
    const q = x.chosen, k = q && q.kind === 'stitch' ? G.rows.findIndex(l => l.r === q.r) : -1; if (x.pull && k >= 0) pull(g, x0 + (q.c + .5) * z, Math.min(h - STRIP - 14, TOP + (k + .5) * hz - purl.lift(null, hz) + Math.max(0, x.pull.far)), 'up', true);
  },
  at(p, w, h, x) { const G = purl.grid(w, h, x), c = Math.floor((p.x - G.x0) / G.z); if (c < 0 || c >= G.W) return null; if (p.y > h - STRIP) return null; if (p.y < TOP) return { kind: 'cast', c }; const row = G.rows[Math.floor((p.y - TOP) / G.hz)]; return row ? { kind: 'stitch', c, r: row.r } : null; },
};

// ================================================================ proof: lines on a green tube. The line that sounds is bright, the next is seen coming, and light runs down to each from the one it follows from
const WHY = { axiom: 'proof-axiom', corollary: 'proof-corollary', shown: 'proof-shown' }, GREEN = '#a6ffbf', SOFT = '#5fc47e';
const proof = {
  why: id => { const r = root.S88LabStore.get('proof').RULES.find(q => q[0] === id); return r ? root.S88L10n.fromKey(r[1]) : msg(WHY[id]); }, tip: id => { const r = root.S88LabStore.get('proof').RULES.find(q => q[0] === id); return r ? root.S88L10n.fromKey(r[2]) : ''; },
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
  light: (w, h) => ({ kind: 'raster', house: 'tube', h, o: { w, h, dot: 1.7 } }),
  put(pen, w, h, x) {
    const { t, r } = x, l = r.film.lines, { left } = proof.sizes(w), Y = k => proof.top(k, w, x), Z = k => proof.tall(k, w, x), mid = k => Y(k) + (k === x.chosen ? 22 : Z(k) / 2), base = l[0].line, now = t == null ? -1 : Math.floor(t / x.e.span), step = t == null ? -1 : t % x.e.span, pick = x.chosen == null ? -1 : x.chosen, end = w - 12;
    pen.keep('page', [w, h, pick, l.length].join(), () => { for (let k = 1; k < l.length; ++k) pen.line([left, Y(k), end, Y(k)], .1); l.forEach((_, k) => { const at = proof.spot({ s: 0, d: 0, l: 1 }, k, w, x); for (let i = 0; i < x.e.span; i += x.e.beat) { const px = at.a + i / x.e.span * (at.b - at.a); for (let y = at.y0; y <= at.y0 + at.tall; y += 6) pen.dot_(px, y, .22); } }); });
    const box = (k, level) => pen.line([left + 3, Y(k) + 3, end, Y(k) + 3, end, Y(k) + Z(k) - 3, left + 3, Y(k) + Z(k) - 3], level, { shut: true });
    l.forEach((q, k) => { const is = k === now, comes = t != null && k === (now + 1) % l.length, was = t != null && k < now, at = proof.spot({ s: 0, d: 0, l: 1 }, k, w, x);
      if (is) pen.area([left + 5, Y(k) + 5, end - 2, Y(k) + 5], Y(k) + Z(k) - 5, .1); if (k === pick) box(k, .6); else if (pick >= 0 && l[pick].on.includes(base + k)) box(k, .22);
      // (what it rests on: a line of light, which runs down it while the one before sounds)
      for (const on of q.on) { const j = on - base, hot = is || k === pick || j === pick, reach = Math.min(40, 13 + 7 * (k - j)), y0 = mid(j) + 7, y1 = mid(k) - 7, p = []; for (let i = 0; i <= 18; ++i) { const u = i / 18, v = 1 - u; p.push(left - 3 * (v ** 3 + u ** 3) - 3 * reach * (v * v * u + v * u * u), y0 * (v ** 3 + 3 * v * v * u) + y1 * (3 * v * u * u + u ** 3)); } pen.line(p, hot ? .75 : comes ? .4 : .2, { wide: hot ? 1.1 : .7 }); pen.line([left - 9, y1 - 4, left - 3, y1, left - 9, y1 + 4], hot ? .9 : comes ? .5 : .3); if (comes) { const i = Math.min(17, Math.floor(step / x.e.span * 18)); pen.line(p.slice(2 * i, 2 * i + 4), 1.6, { wide: 1.8 }); } }
      for (const n of q.notes) { const p = proof.spot(n, k, w, x), on = is && step >= n.s && step < n.s + n.l, level = on ? 1.5 : is ? (n.s < step ? .4 : .85) : comes ? .62 : k === pick ? .8 : was ? .26 : t == null ? .62 : .36, half = k === pick ? 4 : 2.6; for (let v = -half; v <= half; v += 1.7) pen.line([p.x + 1, p.y + v, p.x + p.w - 1, p.y + v], level); }
      if (is) { const px = at.a + step / x.e.span * (at.b - at.a); pen.line([px, Y(k) + 5, px, Y(k) + Z(k) - 5], .8); }
      pen.word(String(k + 1), left + 10, mid(k) + 6, is ? 1.2 : k === pick ? 1 : .55); });
  },
  mark: (_w, _h, x) => [x.chosen, x.r.from, x.t == null ? '' : Math.floor(x.t / x.e.span)].join(),
  over(g, w, h, x) {
    const { t, r } = x, l = r.film.lines, now = t == null ? -1 : Math.floor(t / x.e.span), Y = k => proof.top(k, w, x), hot = x.hold && x.hold.q && x.hold.q.kind === 'axiom' ? x.hold.q.i : x.near && x.near.kind === 'axiom' ? x.near.i : -1; g.textBaseline = 'middle'; g.textAlign = 'left';
    l.forEach((q, k) => { const open = k === x.chosen, z = proof.tall(k, w, x), mid = Y(k) + (open ? 22 : z / 2), { a, b } = proof.spot({ s: 0, d: 0, l: 1 }, k, w, x), word = proof.why(q.why) + (q.own ? ' *' : ''); font(g, 14, 600); g.fillStyle = k === now || open ? '#e4ffec' : GREEN;
      if (open) { g.fillText(word, a, mid); if (k && k < l.length - 1) { const at = a + g.measureText(word).width + 14, tip = proof.tip(q.why); font(g, 13, 500); g.fillStyle = SOFT; if (at + g.measureText(tip).width < w - 18) g.fillText(tip, at, mid); } } else if (w < 600) g.fillText(word, a, Y(k) + 13); else g.fillText(word, b + 18, mid); });
    const beads = proof.beads(w, x); g.strokeStyle = HAND(); g.lineWidth = 1.6; for (const p of beads) { const d = Math.hypot(p.x - p.bx, p.y - p.by) || 1, k = Math.max(0, d - 15) / d; g.beginPath(); g.moveTo(p.bx, p.by); g.lineTo(p.bx + (p.x - p.bx) * k, p.by + (p.y - p.by) * k); g.stroke(); } for (const p of beads) handle(g, p.x, p.y, named(x, l[0].notes[p.i].d), p.i === hot, 15);
  },
  at(p, w, h, x, held = false) { const l = x.r.film.lines, k = held ? 0 : l.findIndex((_, i) => p.y >= proof.top(i, w, x) && p.y < proof.top(i, w, x) + proof.tall(i, w, x)); if (k < 0) return null; const at = proof.spot({ s: 0, d: 0, l: 1 }, 0, w, x), { a, b } = at; if (k || x.chosen !== 0 || !held && (p.x < a - 24 || p.x > b + 24 || p.y < at.y0 - 28)) return { kind: 'line', k };
    const s = clamp(Math.floor((p.x - a) / (b - a) * x.e.span), 0, x.e.span - 1), d = clamp(Math.round(16 - (p.y - at.y0) / at.tall * 23), -7, 16); let i = -1, near = 24; for (const q of proof.beads(w, x)) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < near) { near = e; i = q.i; } } if (i < 0 && !held) i = l[0].notes.findIndex(q => { const b = proof.spot(q, 0, w, x); return p.x > b.x - 6 && p.x < b.x + b.w + 6 && Math.abs(p.y - b.y) < 11; }); /* (its bar is as good) */ return { kind: 'axiom', s, d, i }; },
};
root.S88UnrulyArt = { frogs, tide, purl, proof, footed, FOOT, STRIP };
})(typeof window !== 'undefined' ? window : globalThis);
