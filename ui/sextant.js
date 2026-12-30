// THE SEXTANT's face (docs/SEXTANT.md): six discs that touch, on a panel of gas between crossed wires (ui/kit/display.js, docs/DISPLAYS.md): a dot glows or it does not. A disc
// that stands on the floor is heard, and its rim is a whole line; one that leans on another bends it, and its rim is dotted. Push them together and pull them apart, and
// the algorithm is what touches what. A disc is as big as it is loud, its rim is the wave it gives, it glows as loud as it is now, and it has as many lobes as its ratio: one
// that is out of tune with the key does not close. Beside them, what that makes: the partials, those between the harmonics hollow, and how loud and how
// bright the sound is as it goes, with handles on the envelopes that do it. The light is one canvas and what a hand takes is another over it.
// Under them what one asks of a sound in words, or what the chosen disc is set to. Every pull is a move of the numbers, and for a moment it says which.
// On a phone (HOST.small) the discs and both graphs are one screen, and what is asked is under them.
// It is a module's panel (ui/kit/classics/sextant.js), and with HOST.plain the page of all its settings, as wide as the screen.
// What is blue is moved by dragging it. The pictures are worked out from the numbers (ui/os/core/sextant-voice.js), as the engine works out the sound.
// Defines window.S88SextantFace { make() -> { mount(element, host), see(ms), stop() }, picture(canvas, state, w, h): the discs at rest }.
(function (/** @type {any} */ root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), TAU = Math.PI * 2, OPS = 6, OL = 16, L = 4;
const C = { ink: '#ffb98a', soft: '#d98a5c' }, DP = () => root.S88Display, DOT = 2;
const X = () => root.S88Sextant, V = () => root.S88SextantVoice, FONT = '600 14px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
const KEY = s => { const p = X().PRESETS.find(q => q.id === s.preset), f = p ? p.family : s.from ? s.from.family : ''; return X().HOME[f] || 60; };

// ---------------------------------------------------------------- where the discs stand
const FOOT = 30, FINGER = 44, thin = w => w < 500; // (the floor is so high; and on a phone a disc is never less than a finger)
const level = (s, i) => s.fm[V().AT(i) + OL], radius = (s, i) => 25 + 27 * (level(s, i) / 99) ** 1.6;
/** the lowest numbered that I bends and that is nearer the floor: the one it leans on; the others are held by a strut */
const leans = s => {
  const A = X().alg(s), row = Array(OPS).fill(-1), on = Array(OPS).fill(-1); let now = X().carriers(s); now.forEach(i => { row[i] = 0; });
  for (let k = 1; now.length; ++k) { const next = []; for (const t of now) for (let i = 0; i < OPS; ++i) if (A.mods[t] >> i & 1 && row[i] < 0) { row[i] = k; on[i] = t; next.push(i); } now = next; }
  return { A, row, on };
};
/** a place for each on W by H: it stands on the floor or on what it leans on, and pushes the others aside. The same numbers, the same picture */
function stand(s, w, h) {
  // (as large as they can be in it)
  const little = thin(w), least = little ? .3 : .9, by = little ? .05 : .15, clear = S => !little || S.p.every((p, i) => S.p.every((q, j) => j >= i || Math.hypot(p.x - q.x, p.y - q.y) > S.r[i] + S.r[j] - 5));
  for (let k = 1.75; ; k -= by) { const S = placed(s, w, h, k); if (k < least || clear(S) && S.wide <= w - 12 && S.p.every((p, i) => p.y - S.r[i] > (little ? 4 : 16) && (S.on[i] < 0 || Math.abs(Math.hypot(p.x - S.p[S.on[i]].x, p.y - S.p[S.on[i]].y) - S.r[i] - S.r[S.on[i]]) < 8))) return S; }
}
function placed(s, w, h, big) {
  const { A, row, on } = leans(s), r = Array.from({ length: OPS }, (_, i) => Math.max(thin(w) ? FINGER / 2 + 1 : 0, radius(s, i) * big)), gap = thin(w) ? 9 : 26, idle = row.map((v, i) => v < 0 ? i : -1).filter(i => i >= 0), floor = h - FOOT, p = r.map(() => ({ x: 0, y: 0 })), kids = i => on.flatMap((t, k) => (t === i ? [k] : []));
  const wide = i => Math.max(2 * r[i] + gap, kids(i).reduce((a, k) => a + wide(k), 0)), feet = X().carriers(s), total = feet.reduce((a, i) => a + wide(i), 0) + idle.reduce((a, i) => a + 2 * r[i] + gap, 0), slack = Math.max(0, (w - 24 - total) / (feet.length + idle.length + 1)); let x = 12 + slack;
  const put = (i, left) => { const k = kids(i), own = wide(i); p[i].x = left + own / 2; let at = left + (own - k.reduce((a, q) => a + wide(q), 0)) / 2; for (const q of k) { put(q, at); at += wide(q); } }; for (const i of feet) { put(i, x); x += wide(i) + slack; } for (const i of idle) { p[i].x = x + r[i] + gap / 2; x += 2 * r[i] + gap + slack; }
  const order = row.map((_, i) => i).sort((a, b) => row[a] - row[b]);
  for (let n = 0; n < 60; ++n) {
    for (const i of order) { p[i].x = clamp(p[i].x, r[i] + 6, w - r[i] - 6); if (on[i] < 0) { p[i].y = floor - r[i]; continue; } const t = on[i], d = r[i] + r[t] - 2, off = clamp(p[i].x - p[t].x, -d * .86, d * .86); p[i].x = p[t].x + off; p[i].y = p[t].y - Math.sqrt(d * d - off * off); }
    for (let i = 0; i < OPS; ++i) for (let j = 0; j < i; ++j) { if (on[i] === j || on[j] === i) continue; const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, d = Math.hypot(dx, dy), need = r[i] + r[j] + (thin(w) ? 3 : 10); if (d < need) { const push = (need - d) * .5 * (dx >= 0 ? 1 : -1); p[i].x += push; p[j].x -= push; } }
  }
  return { p, r, A, row, on, floor, idle, wide: total };
}
/** the wave each gives, once round for once of the key's: 240 heights from -1 to 1 */
const rims = (s, g, key) => { const n = 240, w = V().waves(s, g, { key, cycles: 1, n, late: true }), hz = V().hzOf(key); return w.ops.map((o, i) => { const top = Math.max(.001, ...o.map(Math.abs)), r = V().ratio(s.fm, i, hz); return { h: Float32Array.from(o, v => v / top), shut: Math.abs(r - Math.round(r)) < .012, ratio: r }; }); };
/** how loud each is at its loudest, for the picture at rest */
const tops = c => c.g.map(l => Math.max(...l));

/** one disc, in light. AT its place, R its size, RIM its wave, HOT 0 to 1: how loud it is now, GRIP: it is held */
function disc(pen, at, r, rim, part, { heard, chosen, hot = 0, grip = false, fb = 0, ratio = '' }) {
  const deep = clamp(r * .16, 3, 9); if (part === 'fill') { fill(); return; }
  const m = rim.h.length, k_ = r > 40 ? 1 : 2, l = [], on = heard ? 1.15 : 1; for (let k = 0; k <= m - (rim.shut ? 0 : 1); k += k_) { const a = k / m * TAU - Math.PI / 2, q = r - deep + rim.h[k % m] * deep; l.push(at.x + Math.cos(a) * q, at.y + Math.sin(a) * q); }
  function fill() { const lit = Math.max(hot * .78, grip ? .34 : chosen ? .24 : 0); if (lit > .02) { const half = (q, y, put) => { for (const s of [1, -1]) { const arc = []; for (let i = 0; i <= 24; ++i) { const a = Math.PI * i / 24; arc.push(at.x - Math.cos(a) * q, y - s * Math.sin(a) * q); } put(arc, y); } }; half(Math.max(4, r - 1.6 * deep - 3), at.y, (a, y) => pen.area(a, y, .12 + lit * .8)); half(Math.min(36, r * .66), at.y + (r > 32 ? 8 : -3), (a, y) => pen.cut(a, y)); } // (dark in the middle, where its number and its ratio are)
  }
  if (heard) { pen.line(l, on); pen.line(l.map((v, i) => (i & 1 ? at.y : at.x) + (v - (i & 1 ? at.y : at.x)) * (1 - 2 / r)), on); } else dotted(pen, l, on);
  if (fb) { const a = []; for (let i = 0; i <= 20; ++i) { const q = Math.PI * (.75 + 1.5 * i / 20); a.push(at.x + r * .74 + 10 * Math.cos(q), at.y - r * .74 + 10 * Math.sin(q)); } pen.line(a, .5 + fb * .09); }
  if (r > 32 && /^[\d. A-Za-z]+$/.test(ratio)) pen.word(ratio, at.x, at.y + 27, 1, { at: 'middle' });
}
/** a line of dots with gaps between them: every third cell along it */
function dotted(pen, l, level, every = 3 * DOT) { let left = 0; for (let i = 0; i + 3 < l.length; i += 2) { const x = l[i + 2] - l[i], y = l[i + 3] - l[i + 1], d = Math.hypot(x, y); while (left < d) { const u = left / d; pen.dot_((Math.floor((l[i] + x * u) / DOT) + .5) * DOT, (Math.floor((l[i + 1] + y * u) / DOT) + .5) * DOT, 1.1 * level, DOT * .55); left += every; } left -= d; } }
const ratioWord = (s, i) => { const t = root.S88Fm.freq('FM6', s.fm, i + 1); return / Hz$/.test(t) ? t.replace(' ', '\u2009') : String(+t); };
/** the floor, what holds what, and the discs. O: { places, held: the one in the hand, near: those it touches, chosen, hot: how loud each is now, rims } */
function discs(pen, s, w, h, S, o = {}) {
  const P = o.places || S.p, y = S.floor + FOOT / 2;
  const draw = (i, part) => disc(pen, P[i], S.r[i], o.rims[i], part, { heard: !!(S.A.out >> i & 1), chosen: o.chosen === i, hot: o.hot ? o.hot[i] : 0, grip: o.held === i, fb: S.A.fb[1] === i + 1 ? s.fm[135] : 0, ratio: ratioWord(s, i).replace(/\u2009/g, ' ') });
  for (let i = 0; i < OPS; ++i) if (i !== o.held) draw(i, 'fill');
  if (o.key) pen.keep('still', o.key, rest); else rest(); // (what is the same from one picture to the next is worked out once)
  function rest() { for (const d of [1, 3]) pen.line([DOT, S.floor + d, w - DOT, S.floor + d], 1); pen.line([14, y - 4, 19, y - 4, 26, y - 10, 26, y + 10, 19, y + 4, 14, y + 4], .9, { shut: true }); for (const q of [6, 11]) { const a = []; for (let i = 0; i <= 8; ++i) a.push(27 + q * Math.cos(-.8 + .2 * i), y + q * Math.sin(-.8 + .2 * i)); pen.line(a, .9); } // (what stands on it goes to the loudspeaker)
  for (let t = 0; t < OPS; ++t) for (let i = 0; i < OPS; ++i) if (S.A.mods[t] >> i & 1 && i !== o.held && t !== o.held) { const a = P[i], b = P[t], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, far = d > S.r[i] + S.r[t] + 6; if (!far && S.on[i] === t) continue; const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, back = S.row[i] <= S.row[t], at = [b.x - ux * (S.r[t] + 1), b.y - uy * (S.r[t] + 1)], from = [a.x + ux * S.r[i], a.y + uy * S.r[i]]; if (back) pen.line([...from, ...at], 1); else dotted(pen, [...from, ...at], 1, 2 * DOT); for (const q of [-1, 1]) pen.line([at[0], at[1], at[0] - ux * 9 - uy * 6 * q, at[1] - uy * 9 + ux * 6 * q], 1); }
    for (let i = 0; i < OPS; ++i) if (i !== o.held) draw(i, 'rim'); }
  if (o.held != null) { for (const t of o.near || []) for (const by of [5, 8]) { const a = []; for (let i = 0; i < 60; ++i) a.push(P[t].x + (S.r[t] + by) * Math.cos(TAU * i / 60), P[t].y + (S.r[t] + by) * Math.sin(TAU * i / 60)); pen.line(a, 1, { shut: true }); } if (o.near && !o.near.length) pen.area([P[o.held].x - 34, S.floor - 8, P[o.held].x + 34, S.floor - 8], S.floor, 1); draw(o.held, 'fill'); draw(o.held, 'rim'); }
}
/** what a hand takes: a ring in the one blue with its number in it, and full light while it is held, chosen or under the pointer */
function ring(g, x, y, n, lit, r = 13) {
  const blue = root.getComputedStyle(root.document.documentElement).getPropertyValue('--blue').trim() || '#3a63cc'; g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = blue; const round = q => { g.beginPath(); g.arc(0, 0, q, 0, TAU); }; if (lit) { g.globalAlpha = .22; round(r * 1.6); g.fill(); g.globalAlpha = 1; round(r); g.fill(); g.strokeStyle = g.fillStyle = '#fff'; } g.lineWidth = 1.8; round(r); g.stroke(); g.font = '700 15px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 0, .5); g.restore();
}
const heardWord = (g, S) => { g.fillStyle = C.soft; g.font = FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(msg('sextant-heard'), 46, S.floor + FOOT / 2 + 1); };

// ---------------------------------------------------------------- the page
function make() {
let page = null; const self = { mount, stop, pause: () => page?.pause(), see: t => page && page.see(t), get page() { return page; } };
function stop() { if (!page) return; const p = page; page = null; p.off(); }
function mount(el, host) {
  const small = !!host.small || !!host.plain && root.innerWidth < 700, HOME = 'loud'; if (page && page.small === small && (page.box.isConnected === false || host.move)) { page.move(el, host); return; } stop();
  const P = root.S88Plain, { h } = P, plain = !!host.plain, Store = root.S88LabStore, calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let { rack, hand } = host, s = rack.st(), chosen = null, view = HOME, drag = null, playing = null, places = null, last = 0, lines = { at: 0, key: '' };
  const family = () => { const p = X().PRESETS.find(q => q.id === s.preset); return p ? p.family : s.from ? s.from.family : wanted; }; let wanted = 'keys';
  const line = h('p', { class: 'sx-line', role: 'status' }), top = h('div', { class: 'sx-top' }), plate = h('canvas', { class: 'sx-plate', role: 'application', tabindex: 0, 'data-k': 'plate', 'aria-label': msg('sextant-plate'), 'aria-description': msg('sextant-plate-help') }), strip = h('div', { class: 'sx-op' }), below = h('div');
  const spec = h('canvas', { class: 'sx-spec', role: 'img', 'aria-label': msg('sextant-partials') }), env = h('canvas', { class: 'sx-env', role: 'application', tabindex: 0, 'data-k': 'env', 'aria-label': msg('sextant-envelopes'), 'aria-description': msg('sextant-envelopes-help') }), tabs = h('div', { class: 'sx-tabs' }), moves = h('div', { class: 'sx-moves', role: 'group', 'aria-label': msg('sextant-ask') });
  /** the glass that canvas C lies on: a panel of gas in its housing, made for the size it has. LIGHT(c, key, moving, draw) */
  const lights = new Map(), pane = c => h('div', { class: 'sx-pic' }, h('div', { class: 'sx-light', 'aria-hidden': 'true' }), c), light = (c, key, moving, draw) => { const w = c.offsetWidth, hh = c.offsetHeight; let q = lights.get(c); if (!q || q.w !== w || q.h !== hh) { if (q) q.d.pause(); const at = [0, 0, w, hh], el = c.previousSibling; el.innerHTML = DP().screen(at) + DP().shine(at, 'is-flat') + DP().house('window', at); q = { w, h: hh, d: DP().view(el.firstChild, 'plasma', { w, h: hh, dot: DOT }) }; lights.set(c, q); } q.d.tick(key, moving, draw, !!drag); };
  const box = h('div', { class: 'pl sx' + (plain ? ' sx-page' : '') + (small ? ' is-small' : '') }, top, h('div', { class: 'sx-left' }, pane(plate), line), h('div', { class: 'sx-right' }, pane(spec), tabs, pane(env)), h('div', { class: 'sx-foot' }, moves, strip, below)); el.append(box);
  let quiet = 0; /** what was done, over the picture for a moment */
  const say = t => { line.textContent = t || ''; line.classList.toggle('is-on', !!(t && t.trim())); clearTimeout(quiet); quiet = setTimeout(() => line.classList.remove('is-on'), 2600); };

  // ---------------------------------------------------------------- doing things
  const fresh = () => { s = rack.st(); sums = null; };
  const does = (act, args, label) => { const was = Store.clone(s), ok = rack.run(act, args, label); fresh(); if (ok) say(X().told(was, s)); else say(root.S88App.rackError); paint(); return ok; };
  const set = (o, label) => { const was = Store.clone(s); rack.set(o, label); fresh(); say(X().told(was, s)); paint(); };
  /** the copy the hand holds is IS now: the engine hears it under the key that is down */
  const pull = (is, was) => { for (const k in s) delete s[k]; Object.assign(s, is); sums = null; say(X().told(was, s) || ' '); rack.push(s, true); const out = strip.querySelector('output'); if (out && chosen != null) out.textContent = msg('sextant-ratio', { value: ratioWord(s, chosen) }); };
  /** Escape or a second finger: as it was before the hand (ui/kit/hold.js) */
  const back = was => { drag = null; const is = rack.st(); if (was && JSON.stringify(is) !== JSON.stringify(was)) rack.push(Store.clone(was), true); settle(); if (playing) off(); };
  const settle = () => { rack.done(); fresh(); paint(); };
  // a key that the page holds itself, to hear what was done: while the song runs, the song is heard instead
  const runs = () => !!(root.S88 && root.S88.playing), SHORT = /keys|bells|plucks|drums/; let timer = 0;
  const off = () => { clearTimeout(timer); timer = 0; if (playing && !playing.own) { hand.off(); playing.up = root.performance.now(); } };
  /** somebody else plays it, the keys or the song: the same picture, from when it began to be heard */
  const others = t => { const is = host.sounds && host.sounds(); if (is && !playing) playing = { at: t, key: KEY(s), up: 0, own: true }; else if (!is && playing && playing.own && !playing.up) playing.up = t; };
  const on = () => { if (runs()) return; off(); const key = KEY(s); hand.note(key, 100); playing = { at: root.performance.now(), key, up: 0 }; }, hear = (ms = 900) => { on(); timer = setTimeout(off, ms); };
  let struck = 0; /** under a pull: one that dies away is struck again as it changes */
  const under = () => { const t = root.performance.now(); if (SHORT.test(family()) && t - struck > 420) { struck = t; on(); } };

  // ---------------------------------------------------------------- what the pictures are drawn from
  let sums = null, serial = 0;
  const work = () => { if (sums) return sums; const key = KEY(s), hold = holds(), T = hold * 1.5, c = V().curves(s, { key, secs: T, hold, n: 180, early: true }), b = V().bright(s, { key, secs: T, hold, n: 72, early: true }), peak = tops(c), at = b.loud.indexOf(Math.max(...b.loud)), gains = c.g.map(l => l[Math.round(at / b.n * c.n)]), late = c.g.map(l => l[Math.round(c.n * .75)]);
    sums = { id: ++serial, key, hold, T, c, b, peak, rims: rims(s, peak.map(v => Math.max(v, .001)), key), now: V().spectrum(V().waves(s, gains, { key }).out, 16), late: V().spectrum(V().waves(s, late, { key }).out, 16), stages: new Map(), S: null }; return sums; };
  /** how long a key is held in the picture: until what is heard has come to rest, half a second to six */
  const holds = () => { const l = X().carriers(s).map(i => { const t = times(i); return t[2] > 20 && s.fm[V().AT(i) + L + 2] === 0 ? Math.min(6, t[1] + 1.2) : t[2]; }); return clamp(Math.max(...l) * 1.15, .6, 6); };
  const times = i => V().times(s, i, { key: KEY(s) });
  const one = () => typeof view === 'number', both = () => [['loud', X().carriers(s)], ['bright', X().benders(s)]], drawn = () => (one() ? [[String(view + 1), [view]]] : both()), group = () => (one() ? drawn() : both().filter(q => q[0] === view)), lead = l => l.reduce((a, i) => (level(s, i) > level(s, a) ? i : a), l[0]);

  // ---------------------------------------------------------------- the discs
  const fit = c => { const r = c.parentElement ? c.getBoundingClientRect() : { width: 0 }, w = c.offsetWidth || 1, hh = c.offsetHeight || 1, z = clamp((root.devicePixelRatio || 1) * (r.width / w || 1), 1, 3), W = Math.round(w * z), H = Math.round(hh * z); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.setTransform(W / w, 0, 0, H / hh, 0, 0); return { g, w, h: hh }; };
  const hot = now => { if (!playing) return null; const q = work(), t = (now - playing.at) / 1000, up = playing.up ? (playing.up - playing.at) / 1000 : Infinity, a = Math.min(t, up, q.hold) + (t > up ? t - up : 0), at = clamp(t > up ? q.hold + (t - up) : a, 0, q.T), k = Math.round(Math.sqrt(at / q.T) * q.c.n); if (t > up && t - up > q.hold * .5) { playing = null; return null; } return { at, k, l: q.c.g.map((l, i) => clamp(l[k] / (q.peak[i] || 1), 0, 1) ** .6) }; };
  function drawPlate(now) {
    const { g, w, h: hh } = fit(plate), q = work(), S = q.S && q.S.w === w && q.S.h === hh ? q.S : q.S = Object.assign(stand(s, w, hh), { w, h: hh }); if (!places || calm.matches) places = S.p.map(p => ({ ...p })); let still = true;
    S.p.forEach((p, i) => { if (drag && drag.op === i) { places[i] = { x: drag.x, y: drag.y }; return; } const k = calm.matches ? 1 : .24, dx = p.x - places[i].x, dy = p.y - places[i].y; if (Math.abs(dx) + Math.abs(dy) > .4) { places[i].x += dx * k; places[i].y += dy * k; still = false; } else places[i] = { ...p }; });
    const x = hot(now); const o = { places, rims: q.rims, chosen, held: drag && drag.moved ? drag.op : null, near: drag && drag.near, hot: x && x.l, key: still && !(drag && drag.moved) ? q.id + ' ' + chosen : '' }; light(plate, [seen, chosen, drag && drag.x, drag && drag.y].join(), !!x || !still || !!(drag && drag.moved), pen => discs(pen, s, w, hh, S, o));
    g.clearRect(0, 0, w, hh); heardWord(g, S); places.forEach((p, i) => ring(g, p.x, p.y - 3, i + 1, chosen === i || o.held === i || under_ === i)); return still && !x;
  }
  /** what the disc in the hand touches: it bends those, and with none it falls to the floor */
  const touching = d => { const S = work().S, r = S.r[d.op]; return S.p.map((p, i) => i).filter(i => i !== d.op && Math.hypot(places[i].x - d.x, places[i].y - d.y) < r + S.r[i] - 4); };
  const at = (c, ev) => { const r = c.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * c.offsetWidth, y: (ev.clientY - r.top) / r.height * c.offsetHeight }; };
  const over = p => { let best = null, d = Infinity; if (places) places.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < Math.max(26, work().S.r[i]) && e < d) { d = e; best = i; } }); return best; };
  /** disc I put down touching NEAR: the acts that make it so */
  const lay = (i, near) => { const A = X().alg(s), acts = []; for (let t = 0; t < OPS; ++t) if (t !== i && !!(A.mods[t] >> i & 1) !== near.includes(t)) acts.push(['bend', { from: i + 1, to: t + 1, on: near.includes(t) ? 1 : 0 }]); const heard = !!(A.out >> i & 1); if (!near.length && !heard) acts.push(['hear', { op: i + 1, on: 1 }]); if (near.length && heard) acts.push(['hear', { op: i + 1, on: 0 }]); return acts; };
  const drop = (i, near) => { const acts = lay(i, near); if (!acts.length) return; const was = Store.clone(s); let is = was; for (const [a, b] of acts) { const r = Store.change('sextant', is, a, b); if (r.no) { say(r.no); return; } is = r.state; } rack.set({ acts }, msg('sextant-do-bend')); fresh(); say(near.length ? msg('sextant-leans', { op: i + 1, on: near.map(t => t + 1).join(', ') }) + ' ' + X().told(was, s) : msg('sextant-stands', { op: i + 1 }) + ' ' + X().told(was, s)); paint(); hear(); };
  plate.addEventListener('pointerdown', ev => { if (ev.button || drag) return; const p = at(plate, ev), i = over(p); if (i == null) { choose(null); return; } ev.preventDefault(); ev.stopPropagation(); if (!root.S88Hold.start(ev, { move: pullDisc, end: letGo, cancel: () => back() })) return; plate.focus({ preventScroll: true }); plate.setPointerCapture(ev.pointerId); drag = { op: i, x: places[i].x, y: places[i].y, dx: places[i].x - p.x, dy: places[i].y - p.y, from: p, moved: false, near: null, id: ev.pointerId }; });
  let under_ = /** @type {any} */ (null); const under1 = i => { if (i === under_) return; under_ = i; plate.style.cursor = i == null ? '' : 'grab'; lines.key = ''; }; plate.addEventListener('pointermove', ev => { if (!drag && ev.pointerType !== 'touch') under1(over(at(plate, ev))); }); plate.addEventListener('pointerleave', () => { if (!drag) under1(null); });
  const pullDisc = ev => { const p = at(plate, ev); if (!drag.moved && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 7) return; if (!drag.moved) { drag.moved = true; P.dragging = true; } { const r = work().S.r[drag.op] + 3; drag.x = clamp(p.x + drag.dx, r, plate.offsetWidth - r); drag.y = clamp(p.y + drag.dy, r, plate.offsetHeight - r); } drag.near = touching(drag); say(drag.near.length ? msg('sextant-leans', { op: drag.op + 1, on: drag.near.map(t => t + 1).join(', ') }) : msg('sextant-stands', { op: drag.op + 1 })); };
  const letGo = () => { const d = drag; drag = null; if (!d.moved) choose(d.op, true); else drop(d.op, d.near || []); };
  plate.addEventListener('keydown', ev => { const n = +ev.key; if (n >= 1 && n <= OPS) { ev.preventDefault(); ev.stopPropagation(); if (ev.shiftKey || ev.altKey) return; choose(n - 1); return; } const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); choose(((chosen ?? (d > 0 ? -1 : 0)) + d + OPS) % OPS); } });
  const choose = (i, tap = false) => { if (i === chosen && tap && view === i) i = null; chosen = i; view = i == null ? HOME : i; paintOp(); paintTabs(); };

  // ---------------------------------------------------------------- what it makes: partials, and envelopes
  let had = { at: -1e9, id: 0, l: /** @type {any[]} */ ([]) }; /** (ten times a second is as often as a bar can be read, and on a phone five) */
  const partials = (live, now) => { const q = work(); if (now - had.at > (small ? 180 : 95) || had.id !== q.id || now < had.at) had = { at: now, id: q.id, l: V().spectrum(V().waves(s, q.c.g.map(l => l[live.k]), { key: q.key }).out, 16) }; return had.l; };
  function drawSpec(now) {
    const { g, w, h: hh } = fit(spec), q = work(), lo = Math.log2(.42), hi = Math.log2(38), x = at => 14 + (Math.log2(at) - lo) / (hi - lo) * (w - 28), y = a => 32 + clamp(-20 * Math.log10(a / .5 + 1e-9) / 60, 0, 1) * (hh - 60), foot = hh - 24;
    let h1 = 0, between = 0; const live = playing && hot(now), list = live ? partials(live, now) : q.now, near = p => Math.abs(p.at - Math.round(p.at)) < .06; for (const p of list) if (near(p)) ++h1; else ++between;
    // (a harmonic is a solid bar; one between them is two thin lines, and so stands out without another colour; how it is later is every other dot behind)
    light(spec, seen + had.at, !!live, pen => { pen.keep('grid', w, () => { const said = thin(w) ? [1, 2, 4, 8, 16, 32] : [1, 2, 3, 4, 6, 8, 16, 32]; for (let k = 1; k <= 32; ++k) { const big = said.includes(k), X0 = (Math.floor(x(k) / DOT) + .5) * DOT; for (let y0 = 33; y0 < foot; y0 += big ? 8 : 16) pen.dot_(X0, y0, .8, DOT * .55); if (big) pen.word(String(k), x(k), hh - 5, .9, { at: 'middle' }); } });
      for (const [l, soft] of [[live ? [] : q.late, true], [list, false]]) for (const p of l) { const X0 = Math.round(x(p.at) / DOT) * DOT, Y = y(p.amp); if (Y >= foot - 2 || X0 > w - 8) continue; if (soft) pen.area([X0 - 6, Y, X0 + 6, Y], foot, .30); else if (near(p)) pen.area([X0 - 4, Y, X0 + 4, Y], foot, 1); else for (const by of [-3, 3]) pen.line([X0 + by, foot, X0 + by, Y], 1); } });
    g.clearRect(0, 0, w, hh); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = FONT; g.fillStyle = C.ink; const a = msg('sextant-in-tune', { n: h1 }); g.fillText(a, 12, 20); if (between) { g.fillStyle = C.soft; g.fillText(msg('sextant-between', { n: between }), 12 + g.measureText(a).width + 18, 20); }
  }
  /** the time across: the attack has as much room as the rest */
  const across = w => { const T = work().hold * 1.5; return { x: t => 14 + Math.sqrt(clamp(t / T, 0, 1)) * (w - 28), t: x => clamp((x - 14) / (w - 28), 0, 1) ** 2 * T }; };
  /** the handles: of each group, the ends of its four stages, on its curve. @returns {{ what: string, op: number, k: number, x: number, y: number, t: number }[]} */
  function handles(w, hh) { const q = work(), as = [view, w, hh].join(); if (!q.hands || q.hands.as !== as) q.hands = { as, l: stood(w, hh) }; return q.hands.l.map(p => ({ ...p })); }
  function stood(w, hh) { const q = work(), X0 = across(w), out = []; for (const [what, l] of group()) { if (!l.length) continue; const op = lead(l), t = times(op), ends = [t[0], t[1], t[2], q.hold + t[3]]; ends.forEach((e, k) => { const at = clamp(k < 3 ? Math.min(e, q.hold) : e, 0, q.hold * 1.5); out.push({ what, op, k, t: at, tx: X0.x(at), x: X0.x(at), y: 0 }); }); } // (those that would be nearer than a finger is wide stand aside along the curve)
    out.sort((a, b) => a.x - b.x || a.k - b.k); const least = small ? FINGER + 2 : 37, y = q => { q.y = Math.max(14, yOf(q.what, X0.t(q.x), hh) - 20); }; /* (over its curve, not on it) */ out.forEach(y);
    for (let n = 0; n < 60; ++n) { let done = true; for (let j = 1; j < out.length; ++j) for (let i = 0; i < j; ++i) { const a = out[i], b = out[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d >= least - .5) continue; done = false; const by = Math.max(1, (least - d) * .55); a.x = clamp(a.x - by, 16, w - 16); b.x = clamp(b.x + by, 16, w - 16); y(a); y(b); } if (done) break; } return out; }
  /** room under a graph: a handle that lies on its floor is clear of what is written there */
  const FOOTING = 38;
  const curveOf = what => { const q = work(); return what === 'bright' ? q.b.bright : what === 'loud' ? q.b.loud : q.c.g[+what - 1]; };
  const yAt = (what, v, hh) => { const a = 26, b = hh - FOOTING; return what === 'bright' ? b - Math.sqrt(clamp(Math.log2(Math.max(1, v)) / 4.6, 0, 1)) * (b - a) : b - clamp(1 + 20 * Math.log10(v / (what === 'loud' ? .6 : 2) + 1e-9) / 60, 0, 1) * (b - a); };
  const yOf = (what, t, hh) => { const c = curveOf(what), k = Math.sqrt(clamp(t / work().T, 0, 1)) * (c.length - 1), a = Math.floor(k), b = Math.min(c.length - 1, a + 1); return yAt(what, c[a] + (c[b] - c[a]) * (k - a), hh); };
  function drawEnv(now) {
    const { g, w, h: hh } = fit(env), q = work(), X0 = across(w), T = q.hold * 1.5, up = X0.x(q.hold), live = hot(now), group_ = group(); g.clearRect(0, 0, w, hh);
    light(env, seen + view + (drag && drag.env), !!live || !!drag, pen => { pen.keep('still', q.id + ' ' + view, () => { pen.area([up, 4, w - 2, 4], hh - FOOTING, .17); for (let y0 = 5; y0 < hh - FOOTING + 6; y0 += 4) pen.dot_((Math.floor(up / DOT) + .5) * DOT, y0, .9, DOT * .55); for (const d of [0, 2]) pen.line([14, hh - FOOTING + d, w - 14, hh - FOOTING + d], d ? 0 : .8);
      for (const [what, l] of drawn()) { if (!l.length) continue; const bright = what === 'bright' || one() && !X().heard(s, view), on = group_.some(q_ => q_[0] === what), c = []; for (let px = 14; px <= w - 14; px += 3) c.push(px, yOf(what, X0.t(px), hh)); if (!bright && on) pen.area(c, hh - FOOTING, .36); if (bright || !on) dotted(pen, c, 1, on ? 2 * DOT : 5 * DOT); else { pen.line(c, 1.1); pen.line(c.map((v, i) => (i & 1 ? v + DOT : v)), 1.1); } } });
      if (live) pen.area([X0.x(live.at) - 2, 22, X0.x(live.at) + 2, 22], hh - FOOTING, 1); });
    g.font = '600 12.5px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = C.soft; let far = 12; for (const t of [.01, .03, .1, .3, 1, 2, 4, 8]) if (t < T * .94 && Math.abs(X0.x(t) - up) > 52 && X0.x(t) - far > 46) { far = X0.x(t); g.fillText(t < 1 ? msg('unit-ms', { value: root.S88Units.number(t * 1000) }) : msg('unit-seconds', { value: root.S88Units.number(t, { upTo: 2 }) }), X0.x(t), hh - 8); } g.fillText(msg('sextant-key-up'), clamp(up, 40, w - 40), hh - 8);
    g.textAlign = 'left'; g.font = FONT; let x = 12; if (one()) for (const [what] of drawn()) { g.fillStyle = C.ink; const t = what === 'bright' ? msg('sextant-brightness') : what === 'loud' ? msg('sextant-loudness') : msg('sextant-op-n', { op: what }); g.fillText(t, x, 18); x += g.measureText(t).width + 18; }
    const list = handles(w, hh), where = list.map(p => p.x.toFixed() + ',' + p.y.toFixed()).join(' '); if (env.dataset.at !== where) env.dataset.at = where;
    for (const p of list) { const held = drag && drag.env && drag.what === p.what && drag.k === p.k; if (held && drag.hand) { g.beginPath(); g.moveTo(p.x, p.y); [p.x, p.y] = drag.hand; g.lineTo(p.x, p.y); g.setLineDash([2, 5]); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke(); g.setLineDash([]); } /* (under the hand while it is held: a level and a rate go in steps of their own) */ ring(g, p.x, p.y, p.k + 1, held || grip && grip.what === p.what && grip.k === p.k && root.document.activeElement === env, 11); }
  }
  let grip = null;
  /** stage K of operator OP lasting T seconds: its rate, as near as there is one */
  const rateFor = (base, op, k, t) => { const at = V().AT(op) + k, z = Store.clone(base); let best = z.fm[at], off = Infinity; for (let r = 0; r <= 99; ++r) { z.fm[at] = r; const q = V().times(z, op, { key: KEY(base) }), d = Math.abs(Math.log((k === 3 ? q[3] : q[k] - (k ? q[k - 1] : 0)) + .002) - Math.log(Math.max(0, t) + .002)); if (d < off) { off = d; best = r; } } return best; };
  const stageWord = k => msg(['sextant-op-r1', 'sextant-op-r2', 'sextant-op-r3', 'sextant-op-r4'][k]);
  env.addEventListener('pointerdown', ev => { if (ev.button || drag) return; const p = at(env, ev); let best = null, d = 30; for (const q of handles(env.offsetWidth, env.offsetHeight)) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < d) { d = e; best = q; } } if (!best) return; ev.preventDefault(); ev.stopPropagation(); const was = Store.clone(s); if (!root.S88Hold.start(ev, { move: pullStage, end: envUp, cancel: () => back(was) })) return; env.focus({ preventScroll: true }); env.setPointerCapture(ev.pointerId); const t = times(best.op); grip = best; drag = { env: true, id: ev.pointerId, ...best, from: p, base: Store.clone(s), start: best.k === 3 ? work().hold : best.k ? t[best.k - 1] : 0, X0: across(env.offsetWidth) }; on(); });
  const pullStage = ev => { const p = at(env, ev), d = drag, b = d.base; d.hand = [clamp(d.x + p.x - d.from.x, 14, env.offsetWidth - 14), clamp(d.y + p.y - d.from.y, 14, env.offsetHeight - 14)]; const now = b.fm[V().AT(d.op) + d.k], rate = Math.abs(p.x - d.from.x) < 3 ? 0 : rateFor(b, d.op, d.k, d.X0.t(d.tx + p.x - d.from.x) - d.start) - now, up = Math.round((d.from.y - p.y) / (env.offsetHeight - 26 - FOOTING) * (d.what === 'bright' ? 99 : 80)), r = Store.change('sextant', b, 'shape', { what: d.what, stage: d.k + 1, rate, level: up }); if (r.no) return; pull(Store.clone(r.state), b); under(); };
  const envUp = () => { drag = null; settle(); if (playing) { clearTimeout(timer); timer = setTimeout(off, 500); } };
  env.addEventListener('keydown', ev => { const list = handles(env.offsetWidth, env.offsetHeight); if (!list.length) return; const n = +ev.key; if (n >= 1 && n <= 4) { ev.preventDefault(); ev.stopPropagation(); const same = list.filter(q => q.k === n - 1); grip = same[(same.findIndex(q => grip && q.what === grip.what && grip.k === n - 1) + 1) % same.length]; say(stageWord(n - 1)); return; } const d = { ArrowRight: ['rate', -1], ArrowLeft: ['rate', 1], ArrowUp: ['level', 1], ArrowDown: ['level', -1] }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); if (!grip) grip = list[0]; does('shape', { what: grip.what, stage: grip.k + 1, [d[0]]: d[1] * (ev.shiftKey ? 10 : 2) }, msg('sextant-do-shape')); hear(600); });

  // ---------------------------------------------------------------- the top, the operator in hand, the moves
  const btn = (k, label, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), 'data-k': k, title: o.tip || null, 'aria-label': o.say || null, 'aria-pressed': o.on == null ? null : String(!!o.on), onclick: go }, label);
  const another = f => { const seed = Math.floor(Math.random() * 9999) + 1; wanted = f; const was = s; if (does('make', { family: f, seed }, msg('sextant-do-make'))) { chosen = null; view = HOME; paint(); hear(SHORT.test(f) ? 900 : 1600); } return was; };
  /** a slider of the browser's own under a finger: TAKE when it is taken, END when it is let go, BACK when it is taken back, REST when the finger is up. Gives whether it has been taken back, and the finger is still down */
  const gripped = (e, { take, end, back, rest }) => {
    let dead = false; e.addEventListener('pointerdown', ev => { if (ev.button) return; ev.stopPropagation(); dead = !root.S88Hold.start(ev, { end, cancel: () => { dead = true; back(); } }); if (!dead) take(); });
    for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => { dead = false; rest(); }); return () => dead; };
  // how loud the high keys are against the low ones: not one of the voice's own numbers but its module's, and it stays where it is put
  const tilt = host.keys && (() => {
    const e = h('input', { type: 'range', min: -100, max: 100, step: 1, 'data-k': 'keys', 'aria-label': msg('sextant-keys'), title: msg('sextant-keys-tip'), 'aria-valuetext': '' }); let base = null, stroke = 0;
    const see = () => { const v = Math.round(host.keys.get()); if (+e.value !== v) e.value = String(v); e.setAttribute('aria-valuetext', v ? msg(v > 0 ? 'sextant-keys-high' : 'sextant-keys-low', { n: Math.abs(v) }) : msg('sextant-keys-even')); };
    const put = v => { host.keys.set(v, stroke); see(); say(e.getAttribute('aria-valuetext')); };
    const end = () => { base = null; drag = null; if (playing) { clearTimeout(timer); timer = setTimeout(off, 500); } };
    const dead = gripped(e, { take: () => { base = host.keys.get(); ++stroke; drag = { id: -1, move: true }; }, end, back: () => { end(); see(); }, rest: see });
    e.addEventListener('input', () => { if (dead()) { see(); return; } if (base == null) ++stroke; put(+e.value); }); e.addEventListener('dblclick', () => { ++stroke; put(0); });
    see(); const el = h('label', { class: 'sx-move sx-keys' }, h('span', null, msg('sextant-keys-lows')), e, h('span', null, msg('sextant-keys-highs'))); return Object.assign(el, { see });
  })();
  function paintTop() {
    const f = family(), known = X().PRESETS.some(p => p.id === s.preset), pick = h('select', { class: 'pl-pick', 'data-k': 'use', 'aria-label': msg('sextant-do-use'), onchange: ev => { ev.stopPropagation(); if (!ev.target.value) return; chosen = null; view = HOME; if (does('use', { value: ev.target.value }, msg('sextant-do-use'))) { hear(SHORT.test(family()) ? 900 : 1600); } } }, !known && h('option', { value: '', selected: true }, X().nameOf(s)), X().FAMILIES.map(q => h('optgroup', { label: root.S88L10n.fromKey(q.say) }, X().PRESETS.filter(p => p.family === q.id).map(p => h('option', { value: p.id, selected: p.id === s.preset }, p.name)))));
    const kinds = h('div', { class: 'sx-kinds', role: 'group', 'aria-label': msg('sextant-kind') }, X().FAMILIES.map(q => btn('kind-' + q.id, root.S88L10n.fromKey(q.say), () => another(q.id), { on: q.id === f, tip: msg('sextant-make-kind', { family: root.S88L10n.fromKey(q.say) }) }))), was = root.document.activeElement?.dataset?.k, inside = top.contains(root.document.activeElement);
    top.replaceChildren(pick, btn('new', msg('sextant-do-make'), () => another(family()), { cls: 'sx-new', tip: msg('sextant-do-make-tip') }), ...(small ? [] : [tilt, kinds])); if (small) below.replaceChildren(...[tilt, kinds].filter(Boolean)); if (inside && was) top.querySelector(`[data-k="${root.CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  const paintTabs = () => { const whole = (v, t) => btn('view-' + v, msg(t), () => { chosen = null; view = v; paintOp(); paintTabs(); }, { on: view === v });
    tabs.replaceChildren(whole('loud', 'sextant-loudness'), whole('bright', 'sextant-brightness'), ...(small && chosen == null ? [] : Array.from({ length: OPS }, (_, i) => i).filter(i => !small || i === chosen).map(i => btn('view-' + (i + 1), small ? msg('sextant-op-n', { op: i + 1 }) : String(i + 1), () => choose(i), { on: view === i, say: msg('sextant-op-n', { op: i + 1 }) })))); };
  const NEAT = [.5, .71, 1, 1.41, 1.5, 2, 2.4, 2.76, 3, 3.5, 4, 5, 5.4, 6, 6.27, 7, 8, 8.93, 9, 10, 11, 11.34, 12, 13.34, 14, 16, 18, 21, 25, 31];
  function paintOp() {
    const i = chosen; strip.hidden = i == null; moves.hidden = i != null; if (i == null) { strip.replaceChildren(); return; }
    const was = root.document.activeElement?.dataset?.k, inside = strip.contains(root.document.activeElement), r = V().ratio(s.fm, i), go = d => () => { const l = d > 0 ? NEAT.find(q => q > r * 1.012) : [...NEAT].reverse().find(q => q < r / 1.012); if (l) { does('ratio', { op: i + 1, value: l }, msg('sextant-do-ratio')); hear(700); } };
    const range = k => { const x = X().setting(s, 'op' + (i + 1) + '.' + k); return P.range({ id: 'op' + (i + 1) + '.' + k, label: k === 'level' ? msg(X().heard(s, i) ? 'sextant-loudness' : 'sextant-brightness') : x.short, value: Store.at(s, x.path), min: x.lo, max: x.hi, step: 1, def: x.def, format: x.show, set: v => { const b = drag && drag.set ? drag.base : Store.clone(s); if (!drag) { drag = { set: true, base: b, id: -1 }; on(); } const is = Store.change('sextant', s, 'set', { control: 'op' + (i + 1) + '.' + k, value: v }).state; pull(Store.clone(is), b); under(); }, done: () => { drag = null; settle(); if (playing) { clearTimeout(timer); timer = setTimeout(off, 400); } } }); };
    strip.replaceChildren(h('div', { class: 'sx-ophead' }, h('b', null, msg('sextant-op-n', { op: i + 1 })), btn('hear', msg('sextant-heard'), () => { does('hear', { op: i + 1 }, msg('sextant-do-hear')); hear(700); }, { on: X().heard(s, i), tip: msg('sextant-do-hear-tip') }), h('span', { class: 'sx-ratio' }, btn('ratio-down', '−', go(-1), { say: msg('sextant-ratio-down') }), h('output', null, msg('sextant-ratio', { value: ratioWord(s, i) })), btn('ratio-up', '+', go(1), { say: msg('sextant-ratio-up') }))), h('div', { class: 'sx-oprow' }, ['level', 'touch', 'detune', 'rates'].map(range)));
    if (inside && was) strip.querySelector(`[data-k="${root.CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  moves.append(...X().MOVES.map(m => {
    const e = h('input', { type: 'range', min: -100, max: 100, step: 1, value: 0, 'data-k': 'move-' + m.id, 'aria-label': root.S88L10n.fromKey(m.less) + ', ' + root.S88L10n.fromKey(m.more), title: root.S88L10n.fromKey(m.say) }); let base = null, by = 0;
    const rest = () => { e.value = '0'; e.style.setProperty('--at', '0'); };
    const start = () => { if (base) return; base = Store.clone(s); drag = { id: -1, move: true }; on(); }, input = () => { if (dead()) { rest(); return; } start(); by = +e.value / 100; e.style.setProperty('--at', String(by)); pull(X().moved(base, m.id, by), base); under(); };
    const end = () => { if (!base) return; base = null; drag = null; settle(); rest(); if (playing) { clearTimeout(timer); timer = setTimeout(off, 700); } };
    const dead = gripped(e, { take: start, end, back: () => { const was = base; base = null; rest(); back(was); }, rest }); e.addEventListener('input', input);
    e.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); does('move', { what: m.id, by: d * (ev.shiftKey ? .5 : .15) }, root.S88L10n.fromKey(d > 0 ? m.more : m.less)); hear(700); }); 
    return h('label', { class: 'sx-move' }, h('span', null, root.S88L10n.fromKey(m.less)), e, h('span', null, root.S88L10n.fromKey(m.more))); }));
  const paint = () => { paintTop(); paintTabs(); paintOp(); seen = JSON.stringify(s); };
  let seen = ''; paint();
  // (on a phone, while it sounds: one picture at a time, those that can be seen, each as often as it changes to the eye)
  const turns = [{ c: plate, draw: drawPlate, each: 55, at: 0, on: true }, { c: spec, draw: drawSpec, each: 190, at: 0, on: true }, { c: env, draw: drawEnv, each: 110, at: 0, on: true }], looks = small && root.IntersectionObserver ? new root.IntersectionObserver(l => { for (const e of l) { const q = turns.find(q => q.c === e.target); if (q) q.on = e.isIntersecting; } }) : null; if (looks) for (const q of turns) looks.observe(q.c);
  const inTurn = t => { let q = null, late = 0; for (const x of turns) { const by = (t - x.at) / x.each; if (x.on && by >= 1 && by > late) { q = x; late = by; } } if (q) { q.at = t; q.draw(t); } else hot(t); if (!playing) lines.key = ''; }; /* (it has stopped: all of them once more, as they are at rest) */
  const pause = () => {
    for (const q of lights.values()) q.d.pause();
    lines.key = '';
  };
  const hidden = () => { if (root.document.hidden) pause(); };
  root.document.addEventListener('visibilitychange', hidden);
  page = { box, small, pause, get state() { return s; }, times,
    /** the rack drew its case again: the same page goes on in it */
    move(to, next) { rack = next.rack; hand = next.hand; to.append(box); fresh(); lines.key = ''; },
    off() {
      root.document.removeEventListener('visibilitychange', hidden);
      off(); looks?.disconnect(); clearTimeout(quiet);
      pause(); lights.clear(); box.remove();
    },
    see(t) { others(t); if (tilt && !drag) tilt.see(); if (!drag && !P.dragging) { const is = rack.st(); if (is !== s) { s = is; sums = null; if (JSON.stringify(s) !== seen) paint(); } } const key = JSON.stringify([seen, view, chosen, plate.offsetWidth, env.offsetWidth, plate.getBoundingClientRect().width, grip && grip.what + grip.k]);
      let busy = !!drag || !!playing || key !== lines.key || t - lines.at < 700;
      for (const { d } of lights.values()) if (d.visible() && d.dirty) busy = true;
      if (!busy) return;
      if (key !== lines.key) lines = { at: t, key }; last = t; if (!plate.offsetWidth) return; if (small && playing && !drag && !P.dragging && t - lines.at >= 700) { inTurn(t); return; } drawPlate(t); drawSpec(t); drawEnv(t); } };
}
return self;
}
/** the discs at rest, for a picture of the instrument */
function picture(c, s, w, hh) {
  c.width = w; c.height = hh; const g = c.getContext('2d'), key = KEY(s), S = stand(s, w, hh), rim = rims(s, tops(V().curves(s, { key, n: 40 })).map(v => Math.max(v, .001)), key), glass = root.document.createElement('canvas'); glass.width = w; glass.height = hh; const d = DP().make('plasma', glass, { w, h: hh, dot: DOT }); if (!d) return; d.still = true;
  for (let i = 0; i < 2; ++i) d.show(pen => discs(pen, s, w, hh, S, { rims: rim })); g.drawImage(glass, 0, 0, w, hh); d.off(); heardWord(g, S); S.p.forEach((p, i) => ring(g, p.x, p.y - 3, i + 1, false));
}
root.S88SextantFace = { make, picture, stand };
})(typeof window !== 'undefined' ? window : globalThis);
