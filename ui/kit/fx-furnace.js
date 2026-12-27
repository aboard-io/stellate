// FURNACE'S PICTURE AND ITS SETTINGS (docs/FURNACE.md; its sound: src/stellate88/Furnace.cpp).
//
//   S88Furnace.shape(face)     `picture furnace`, for S88FxShapes.view: the curves, in to out, standing as they are joined,
//                              and the loop. The whole of a curve is held: up is how hard, sideways how lopsided
//   S88Furnace.board(kit)      what stands under the picture: how they are joined, and one part's settings at a time
//   S88Furnace.curve(kind, db, lean, x), numbers(p), whole(p)   the engine's own sums, held to it by tests/furnace.test.mjs
//
// The engine sends the least and the most that reach each curve (Furnace.h, METERS). They are drawn on the curve while it plays.
(function (root) {
'use strict';
const msg = (id, args) => root.S88L10n.t(id, args), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// where the settings are (Furnace.h)
const DRIVE = 0, JOIN = 4, ORDER = 5, BALANCE = 6, LOW = 7, HIGH = 8, FEED = 42, CLOCK = 43, MS = 44, LENGTH = 45, NOTE = 46, FLIP = 49, OUTPUT = 65, CLIP = 66, EVEN = 67;
const [ON, CURVE, AMOUNT, LEAN, LEVEL, FILTER, WHERE, FREQ, RES, MORPH, BELL] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], at = (i, q) => 9 + 11 * i + q;
const READ = 3 + 100; // (a row of insertNow: track, slot, mix, room for a hundred settings, then what it measures)
const ONE = 0, ROW = 1, SIDE = 2, BANDS = 3, MIDSIDE = 4, ROUND = 5, LATE = 6, SEATS = [1, 3, 3, 3, 2, 2, 2];
const ORDERS = ['012', '021', '102', '120', '201', '210'], pick = (v, many) => clamp(Math.round(v / 100 * (many - 1)), 0, many - 1);
const gain = d => Math.pow(10, d / 20), lin = (v, a, b) => a + (b - a) * v / 100, exp = (v, a, b) => a * Math.pow(b / a, v / 100);
const seats = p => [...ORDERS[pick(p[ORDER], 6)]].slice(0, SEATS[pick(p[JOIN], 7)]).map(Number);

// ================================================================== the curves (Furnace.cpp has each, and why)
const knee = x => x / Math.sqrt(1 + x * x), fold = x => { const t = (x + 1) / 4, u = t - Math.floor(t); return u < 0.5 ? 4 * u - 1 : 3 - 4 * u; };
const WIDE = 4, N = 1024;
let broken = null;
function pane() {
  if (broken) return broken;
  const y = broken = new Float32Array(N + 1); let r = 0x9E3779B9, from = 0, to = 0, low = 0, high = 0, a = 0, b = 0;
  const die = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return (r >>> 8) / (1 << 24); };
  for (let i = 0; i <= N; ++i) {
    if (i >= b) {
      a = b; from = -WIDE + 2 * WIDE * a / N;
      b = a + 3 + Math.floor(die() * die() * 48); to = -WIDE + 2 * WIDE * b / N;
      low = high + (die() - 0.5) * 0.5; low = knee(from) * 0.6 + low * 0.4;
      high = knee(to) + (die() - 0.5) * 0.9;
    }
    y[i] = low + (high - low) * (-WIDE + 2 * WIDE * i / N - from) / (to - from);
  }
  return y;
}
const glass = x => { const y = pane(), p = clamp((x + WIDE) * N / (2 * WIDE), 0, N), i = Math.min(Math.floor(p), N - 1); return y[i] + (y[i + 1] - y[i]) * (p - i); };
/** a curve as an amount sets it: the gain into it, the bend, and how much noise follows it */
function made(kind, db) {
  const far = db / 48, full = Math.min(1, db / 18), all = f => ({ g: gain(db), f, noise: 0 });
  switch (kind) {
    case 1: return all(Math.tanh);
    case 2: return all(x => { x += 0.25; const u = x > 0 ? x : x / 0.55; return x / Math.sqrt(1 + u * u); });
    case 3: return all(knee);
    case 4: return all(x => clamp(x, -1, 1));
    case 5: return all(fold);
    case 6: return all(x => knee(x) * (x > 0 ? 1 : 1 - full));
    case 7: return all(x => knee(x) * (x > 0 ? 1 : 1 - 2 * full));
    case 8: return all(x => { const C = 0.8090169943749475, u = clamp(x / (5 * C), -1, 1) * C, t = u * u; return u * (5 + t * (16 * t - 20)); });
    case 9: { const q = Math.pow(2, -9 + 8.5 * Math.min(1, far)); return { g: gain(db * 0.4), f: x => Math.floor(clamp(x, -1, 1) / q + 0.5) * q, noise: 0 }; }
    case 11: { const r = Math.min(1, db / 30); return { g: gain(db * 0.7), f: x => (1 - r) * knee(x) + r * glass(x), noise: 0 }; }
    case 12: { const r = Math.min(1, db / 30); return { g: gain(db * 0.7), f: x => { let y = knee(x), k = 3, h = 0.5; for (let i = 0; i < 4; ++i, k *= 3, h /= 2) y += r * h * fold(k * x); return y; }, noise: 0 }; }
  }
  const soft = x => { x = clamp(x, -3, 3); return x * (27 + x * x) / (27 + 9 * x * x); };
  return kind === 10 ? { g: gain(db * 0.5), f: soft, noise: far * 1.2 } : all(soft);
}
const LEANS = 0.8;
/** out for in, its rest taken away @param {number} kind @param {number} db @param {number} lean -1 to 1 @param {number} x */
function curve(kind, db, lean, x) { const c = made(kind, db), b = lean * LEANS; return c.f(x * c.g + b) - c.f(b); }

// how loud music is how often, and what a curve takes off it (Furnace.cpp, stage)
const LOUD = [0.026, 0.069, 0.115, 0.163, 0.215, 0.273, 0.339, 0.413, 0.499, 0.597, 0.712, 0.856, 1.051, 1.308, 1.702, 2.830], USUAL = 0.1;
/** each stage that sounds, in the order they stand: { i, on, kind, f(x) with its level, comp } */
function numbers(p) {
  const join = pick(p[JOIN], 7), even = p[EVEN] / 100, D0 = gain(lin(p[DRIVE], -12, 36)), usual = LOUD.map(v => v * USUAL * (join === BANDS ? 0.55 : 1));
  let from = usual.concat(usual.map(v => -v)), first = true;
  const list = seats(p).map((i, seat) => {
    const q = p.slice(at(i, 0), at(i + 1, 0)), on = q[ON] >= 50, kind = pick(q[CURVE], 13), db = lin(q[AMOUNT], 0, 48), lean = lin(q[LEAN], -1, 1) * LEANS;
    if (!on) return { i, on, kind, db, driven: 1, f: x => x };
    const row = join === ROW, back = (join === ROUND || join === LATE) && seat === 1, driven = (row && !first) || back ? 1 : D0;
    if (!row || first) from = usual.concat(usual.map(v => -v)).map(v => v * (join === MIDSIDE && seat ? 0.35 : 1));
    first = false;
    const c = made(kind, db), rest = c.f(lean), out = from.map(v => c.f(v * driven * c.g + lean) - rest), mean = out.reduce((a, b) => a + b) / 32;
    const was = from.reduce((a, b) => a + b * b, 0) / 32, is = Math.max(1e-9, out.reduce((a, b) => a + b * b, 0) / 32 - mean * mean);
    const comp = Math.min(16, Math.pow(Math.sqrt(was / is) / (c.noise ? Math.sqrt(1 + 0.35 * c.noise * c.noise) : 1), even)), g = comp * gain(lin(q[LEVEL], -24, 24));
    from = out.map(v => (v - mean) * g);
    return { i, on, kind, db, driven, comp, f: x => (c.f(x * driven * c.g + lean) - rest) * g };
  });
  return { join, D0, even, list };
}
const safe = x => { const a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * knee((a - 0.7) / 0.25)); };
/** the whole of it, in to out: one line, or one for each part of the sound that goes its own way (bands, middle and sides) */
function whole(p) {
  const { join, D0, even, list } = numbers(p), b = lin(p[BALANCE], -1, 1), og = gain(lin(p[OUTPUT], -24, 24)), end = x => (p[CLIP] >= 50 ? safe(x * og) : clamp(x * og, -4, 4));
  const bare = x => x * D0 * Math.pow(D0, -even), one = s => (s.on ? s.f : bare), on = list.filter(s => s.on);
  if (join === ROW) return [on.length ? x => end(on.reduce((v, s) => s.f(v), x)) : x => end(bare(x))];
  if (join === SIDE) {
    if (!on.length) return [x => end(bare(x))];
    const last = b > 0 ? on.length - 1 : 0;
    return [x => end(on.reduce((v, s, k) => v + s.f(x) * ((1 - Math.abs(b)) / on.length + (k === last ? Math.abs(b) : 0)), 0))];
  }
  if (join === BANDS) return list.map((s, k) => x => end(one(s)(x) * gain(12 * b * (k - 1))));
  if (join === MIDSIDE) return list.map((s, k) => x => end(one(s)(x) * gain(k ? 12 * Math.min(0, b) : -12 * Math.max(0, b))));
  if (join === LATE) return list.map((s, k) => x => end(one(s)(x) * Math.min(1, k ? 1 + b : 1 - b)));
  return [x => end(one(list[0])(x))];
}
/** how a stage's filter hears each frequency, for its small picture (dB) */
function response(q, hz) {
  const kind = pick(q[FILTER], 10), f0 = exp(q[FREQ], 30, 18000), r = q[RES] / 100, m = q[MORPH] / 100, Q = 0.5 * Math.pow(32, r), w = hz / f0; let k = 1 / Q, n0 = 0, n1 = 0, n2 = 0;
  if (kind === 7) { const fb = 0.3 + 0.67 * r; return 20 * Math.log10((1 - 0.7 * fb) / Math.hypot(1 - fb * Math.cos(2 * Math.PI * w), fb * Math.sin(2 * Math.PI * w))); }
  if (kind === 8) return hz < f0 / 2 ? 0 : -40;
  if (kind === 9) return 0;
  switch (kind) {
    case 1: n2 = 1; break; case 2: n1 = k; break; case 3: n0 = 1; n1 = -k; n2 = -1; break; case 4: n0 = 1; n1 = -k; break;
    case 5: { const A = gain(lin(q[BELL], -18, 18) / 2); k = 1 / (Q * A); n0 = 1; n1 = k * (A * A - 1); break; }
    case 6: { const a = Math.max(0, 1 - 2 * m), c = Math.max(0, 2 * m - 1), b = 1 - a - c; n2 = a - c; n1 = b * k - c * k; n0 = c; }
  }
  // n0 + (n1 s + n2) / (s^2 + k s + 1), at s = jw
  const re = 1 - w * w, im = k * w, d = re * re + im * im, a = n2, b = n1 * w; return 20 * Math.log10(Math.max(1e-3, Math.hypot(n0 + (a * re + b * im) / d, (b * re - a * im) / d)));
}

// ================================================================== the picture
const f1 = v => (Math.round(v * 10) / 10).toString(), line = pts => pts.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('');
const path = (c, d) => `<path class="${c}" d="${d}"/>`, text = (x, y, t, a = 'middle') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${a}">${String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
const LOG = v => Math.log(v / 20) / Math.log(1000); // (20 Hz to 20 kHz, 0 to 1)
/** where everything stands in w by ht: the boxes, the loop, the crossovers' axis, the whole */
function plan(w, ht, p, small) {
  const join = pick(p[JOIN], 7), who = seats(p), n = who.length;
  if (small) { const gap = 6, bw = (w - gap * (n - 1)) / n; return { join, who, boxes: who.map((i, k) => ({ i, x: k * (bw + gap), y: 2, w: bw, h: ht - 4 })) }; }
  const slim = w < 560, gap = slim ? 18 : 30, edge = slim ? 14 : 24, side = slim ? 0 : clamp(w * 0.2, 130, 190), lane = slim ? 96 : 66;
  const top = join === BANDS ? 56 : join === SIDE || join === MIDSIDE ? 18 : join === ROUND || join === LATE ? 14 : 2, room = w - 2 * edge - (side ? side + 12 : 0), foot = join === SIDE || join === BANDS || join === MIDSIDE ? 16 : 4;
  const bw = (room - gap * (n - 1)) / n, wide = Math.min(bw, slim ? 400 : 430), left = edge + (room - wide * n - gap * (n - 1)) / 2;
  const boxes = who.map((i, k) => ({ i, x: left + k * (wide + gap), y: top, w: wide, h: ht - lane - top - foot })), out = edge + room, bottom = ht - lane;
  const all = slim ? { x: join === LATE ? 2 : w - 92, y: ht - 90, w: 90, h: 88 } : { x: w - side, y: top, w: side, h: Math.min(side, ht - lane - top) };
  return { join, who, boxes, slim, gap, edge, top, lane, out, in: edge, mid: top + (ht - lane - top - foot) / 2 + 18, bottom, foot: ht - lane - foot, all, loop: { from: join === LATE ? boxes[1].x - gap / 2 : edge, to: slim && join !== LATE ? w - 118 : out, y: ht - lane + 8, h: lane - 16 } };
}
const HEAD = 44, STRIP = 46;
/** the parts of one box: its name, its curve, its filter */
function parts(b, p, small) {
  if (small) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const q = p.slice(at(b.i, 0), at(b.i + 1, 0)), has = pick(q[FILTER], 10) > 0, after = q[WHERE] >= 50, strip = has ? STRIP : 0;
  return { x: b.x, y: b.y + HEAD + (after ? strip : 0), w: b.w, h: b.h - HEAD - strip, strip: has && { x: b.x, y: after ? b.y + HEAD : b.y + b.h - STRIP, w: b.w, h: STRIP }, after };
}
let count = 0;
function shape(face) {
  const { sheet, small } = face, P = root.S88Plain, h = P?.h, grips = [], heads = [];
  let W = 1, H = 1, rows = null, when = 0, key = '', still = '', boxes = [], plan_ = null;
  const settings = () => face.p(), put = (k, v, id) => { const q = sheet.params[k], marks = q.marks && Object.keys(q.marks).map(Number); v = clamp(v, 0, 100); face.put(k, marks ? marks.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)) : v, id); };
  /** what the engine says of it now, while it plays */
  function meter(word) {
    const row = word && face.place && root.S88.status?.mix?.insertNow?.find(r => r[0] === (face.place.t ?? (face.place.group < 0 ? -1 - root.S88.MAX_GROUPS : -1 - face.place.group)) && r[1] === face.place.slot && r.length >= READ + 16);
    if (row && row !== rows) { rows = row; when = performance.now(); }
    return row && performance.now() - when < 250 ? row : null;
  }
  /** a thing that is held. UP and ACROSS: the settings that the two ways move, each a slider of its own for the keys. part: what it chooses */
  function grip(cls, part, up, across, span) {
    const made = [up, across].filter(k => k != null).map((k, n) => {
      const now = typeof k === 'function' ? k : () => k;
      const e = h('div', { class: 'fn-grip ' + cls + (n ? ' second' : ''), role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-orientation': k === across ? 'horizontal' : 'vertical' }, h('i'));
      e.now = now;
      e.onfocus = () => face.choose(part);
      e.onkeydown = ev => {
        const j = now(), d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key], q = sheet.params[j]; if (j == null) return;
        const steps = q.marks && Object.keys(q.marks).map(Number).sort((a, b) => a - b), v = settings()[j];
        if (ev.key === 'Delete' || ev.key === 'Backspace') put(j, q.def, 'key.' + j);
        else if (ev.key === 'Home' || ev.key === 'End') put(j, ev.key === 'Home' ? 0 : 100, 'key.' + j);
        else if (d && steps) put(j, steps[clamp(steps.indexOf(steps.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))) + Math.sign(d), 0, steps.length - 1)], 'key.' + j);
        else if (d) put(j, v + d * (ev.shiftKey ? 0.1 : 1), 'key.' + j); else return;
        ev.preventDefault(); ev.stopPropagation(); face.done();
      };
      return e;
    }), e = made[0], ku = up == null ? null : made[0].now, ka = across == null ? null : made[made.length - 1].now;
    let last = 0;
    e.oncontextmenu = ev => ev.preventDefault();
    e.onpointerdown = ev => {
      if (ev.button) return;
      ev.preventDefault(); e.setPointerCapture(ev.pointerId); face.choose(part); e.focus({ preventScroll: true });
      const id = 'furnace.' + ++count, u = ku?.(), a = ka?.(), from = settings().slice(), z = e.getBoundingClientRect().width / e.offsetWidth || 1; let moved = false;
      e.onpointermove = m => {
        const dx = (m.clientX - ev.clientX) / z, dy = (m.clientY - ev.clientY) / z, [sx, sy] = span(), fine = m.shiftKey ? 0.2 : 1;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        moved = true;
        if (u != null) put(u, from[u] - dy / sy * 100 * fine, id);
        if (a != null) put(a, from[a] + dx / sx * 100 * fine, id);
        e.dataset.read = [u, a].filter(k => k != null).map(k => face.value(k)).join(' · ');
      };
      const end = () => { e.onpointermove = e.onpointerup = e.onpointercancel = null; delete e.dataset.read; face.done(); };
      e.onpointerup = () => { // (twice, quickly: back to where they start)
        if (!moved && performance.now() - last < 350) for (const k of [u, a]) if (k != null) put(k, sheet.params[k].def, id);
        last = moved ? 0 : performance.now(); end();
      };
      e.onpointercancel = end;
    };
    return made;
  }
  function mount(el) {
    if (small) return;
    const add = (name, l) => { l.forEach((e, n) => { const k = e.now(); e.dataset.k = 'pic.' + face.id + '.' + name + (n ? '.across' : ''); if (k != null) e.dataset.song = face.id + '.p.' + k; el.append(e); }); grips.push({ name, l }); };
    for (let i = 0; i < 3; ++i) {
      const box = () => boxes.find(b => b.i === i) || { w: 200, h: 200 }, head = h('button', { type: 'button', class: 'fn-head', 'data-k': 'pic.' + face.id + '.stage' + (i + 1), 'aria-description': msg('furnace-move') }, h('b', null, i + 1), h('span'));
      const seat = to => { const p = settings(), who = [...ORDERS[pick(p[ORDER], 6)]].map(Number), was = who.indexOf(i); if (to === was || to < 0 || to >= SEATS[pick(p[JOIN], 7)]) return; who.splice(was, 1); who.splice(to, 0, i); put(ORDER, ORDERS.indexOf(who.join('')) * 20, 'order.' + count); };
      head.onfocus = () => face.choose(i); head.onclick = () => face.choose(i);
      head.onkeydown = ev => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!d) return; ev.preventDefault(); ++count; seat(seats(settings()).indexOf(i) + d); face.done(); };
      head.onpointerdown = ev => {
        if (ev.button) return;
        const from = ev.clientX, z = head.getBoundingClientRect().width / head.offsetWidth || 1; let moved = false; ++count; head.setPointerCapture(ev.pointerId);
        head.onpointermove = m => {
          const dx = (m.clientX - from) / z; if (!moved && Math.abs(dx) < 6) return; moved = true; head.toggleAttribute('data-held', true);
          const r = el.getBoundingClientRect(), x = (m.clientX - r.left) / z; seat(boxes.reduce((a, b, k) => (Math.abs(b.x + b.w / 2 - x) < Math.abs(boxes[a].x + boxes[a].w / 2 - x) ? k : a), 0));
        };
        head.onpointerup = head.onpointercancel = () => { head.onpointermove = null; head.removeAttribute('data-held'); if (moved) face.done(); };
      };
      heads.push(head); el.append(head);
      add('curve' + (i + 1), grip('fn-pad', i, at(i, AMOUNT), at(i, LEAN), () => { const q = parts(box(), settings()); return [Math.max(40, q.w - 44), Math.max(40, q.h - 44)]; }));
      add('filter' + (i + 1), grip('fn-dot', i, at(i, RES), at(i, FREQ), () => [Math.max(40, box().w - 44), 120]));
    }
    add('loop', grip('fn-dot', 'loop', FEED, () => [MS, LENGTH, NOTE][pick(settings()[CLOCK], 4)], () => [Math.max(60, plan_.loop.to - plan_.loop.from - 48), 90]));
    add('low', grip('fn-dot', 'joined', null, LOW, () => { const d = (LOG(1000) - LOG(60)) * (plan_.out - plan_.in); return [d, 1]; }));
    add('high', grip('fn-dot', 'joined', null, HIGH, () => { const d = (LOG(12000) - LOG(1000)) * (plan_.out - plan_.in); return [d, 1]; }));
  }
  /** one curve in its box: x and y -1 to 1 */
  const STEPS = 160, inside = (q, x, y) => [q.x + q.w * (0.5 + x / 2), q.y + q.h * (0.5 - clamp(y, -1.05, 1.05) / 2.1)];
  const trace = (q, f, from = -1, to = 1) => { const n = Math.max(2, Math.round(STEPS * (to - from) / 2)); return line(Array.from({ length: n + 1 }, (_, i) => { const x = from + (to - from) * i / n; return inside(q, x, f(x)); })); };
  /** the settings' own drawing, made again only when one of them moves */
  function draw(w, ht, p) {
    const g = plan_ = plan(w, ht, p, small), out = []; boxes = g.boxes;
    if (!small) out.push(...wires(g, p));
    for (const b of g.boxes) {
      const q = parts(b, p, small), s = p.slice(at(b.i, 0), at(b.i + 1, 0)), on = s[ON] >= 50, kind = pick(s[CURVE], 13), db = lin(s[AMOUNT], 0, 48), lean = lin(s[LEAN], -1, 1), c = made(kind, db), rest = c.f(lean * LEANS), f = on ? x => c.f(x * c.g + lean * LEANS) - rest : x => x;
      if (!small) out.push(`<rect class="fn-box${face.selected() === b.i ? ' chosen' : ''}" x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" rx="6"/>`);
      out.push(path('fs-floor', line([inside(q, -1, 0), inside(q, 1, 0)]) + line([inside(q, 0, -1), inside(q, 0, 1)])));
      out.push(path('fs-in', trace(q, x => x)));
      out.push(path('fs-does', trace(q, f) + line([inside(q, 1, 1), inside(q, -1, -1)]).replace('M', 'L') + 'Z'));
      out.push(path('fs-out' + (on ? '' : ' off'), trace(q, f)));
      const reach = !small && face.ghost(at(b.i, AMOUNT)); if (reach) for (const v of reach) { const r = made(kind, lin(v, 0, 48)), z = r.f(lean * LEANS); out.push(path('fs-limit', trace(q, x => r.f(x * r.g + lean * LEANS) - z))); }
      if (q.strip) {
        const t = q.strip, X_ = v => t.x + 6 + (t.w - 12) * v, Y_ = d => t.y + t.h * clamp(0.42 - d / 60, 0.08, 0.96), pts = Array.from({ length: 97 }, (_, i) => [X_(i / 96), Y_(response(s, 20 * Math.pow(1000, i / 96)))]);
        out.push(path('fs-floor', q.after ? `M${f1(t.x)} ${f1(t.y + t.h)}h${f1(t.w)}` : `M${f1(t.x)} ${f1(t.y)}h${f1(t.w)}`), path('fs-does', line(pts) + `L${f1(X_(1))} ${f1(t.y + t.h - 1)}L${f1(X_(0))} ${f1(t.y + t.h - 1)}Z`), path('fs-out thin', line(pts)));
      }
    }
    if (g.all) {
      const q = { x: g.all.x + 6, y: g.all.y + 6, w: g.all.w - 12, h: g.all.h - 24 };
      out.push(`<rect class="fn-box" x="${f1(g.all.x)}" y="${f1(g.all.y)}" width="${f1(g.all.w)}" height="${f1(g.all.h)}" rx="6"/>`, path('fs-floor', line([inside(q, -1, 0), inside(q, 1, 0)]) + line([inside(q, 0, -1), inside(q, 0, 1)])), path('fs-in', trace(q, x => x)));
      whole(p).forEach((f, k) => out.push(path('fs-out ' + ['', 'thin', 'thin second'][k], trace(q, f))));
      out.push(text(g.all.x + g.all.w / 2, g.all.y + g.all.h - 6, msg('furnace-whole')));
    }
    return out.join('');
  }
  /** the way the sound goes between the boxes, and round them */
  function wires(g, p) {
    const out = [], { join, boxes: b, mid, in: A, out: Z, loop } = g, fd = p[FEED] / 100 * 1.5, live = fd > 0 || join === LATE, y = loopY(g, p), go = d => out.push(path('fn-wire', d)), tip = (x, yy, d) => out.push(`<path class="fn-tip" d="M${f1(x)} ${f1(yy)}l${-5 * d} -4v8z"/>`), last = b[b.length - 1];
    if (join === ONE || join === ROW) { go(`M2 ${f1(mid)}H${f1(b[0].x)}`); tip(b[0].x, mid, 1); for (let i = 1; i < b.length; ++i) { go(`M${f1(b[i - 1].x + b[i - 1].w)} ${f1(mid)}H${f1(b[i].x)}`); tip(b[i].x, mid, 1); } go(`M${f1(last.x + last.w)} ${f1(mid)}H${f1(Z + (g.slim ? 12 : 12))}`); }
    else if (join === ROUND || join === LATE) {
      const up = g.top - 8; go(`M2 ${f1(mid)}H${f1(b[0].x)}`); tip(b[0].x, mid, 1);
      go(`M${f1(b[0].x + b[0].w)} ${f1(mid - 26)}h${f1(g.gap / 3)}V${f1(up)}H${f1(Z)}V${f1(mid)}h12`);
      if (join === ROUND) { out.push(path(live ? 'fn-loop' : 'fs-limit', `M${f1(Z)} ${f1(mid)}H${f1(last.x + last.w)}M${f1(last.x)} ${f1(mid + 26)}h${f1(-g.gap / 2)}V${f1(y)}H${f1(A - 6)}V${f1(mid)}`)); tip(last.x + last.w, mid, -1); }
      else { go(`M${f1(last.x + last.w)} ${f1(mid)}H${f1(Z)}`); out.push(path('fn-loop', `M${f1(b[0].x + b[0].w)} ${f1(mid)}H${f1(last.x)}`)); tip(last.x, mid, 1); out.push(path(fd > 0 ? 'fn-loop' : 'fs-limit', `M${f1(Z - 2)} ${f1(mid)}V${f1(y)}H${f1(last.x - g.gap / 2)}V${f1(mid)}`)); }
    } else {
      const up = join === BANDS ? 34 : 8, down = g.foot + 8;
      go(`M2 ${f1(up)}H${f1(join === BANDS ? Z : last.x + last.w / 2)}`);
      const x = v => A + (Z - A) * LOG(v), cuts = [A, x(exp(p[LOW], 60, 1000)), x(exp(p[HIGH], 1000, 12000)), Z];
      b.forEach((q, k) => {
        const c = q.x + q.w / 2;
        if (join === BANDS) out.push(path('fs-does' + (k === 1 ? ' strong' : ''), `M${f1(cuts[k])} ${up}H${f1(cuts[k + 1])}L${f1(q.x + q.w - 8)} ${f1(q.y)}H${f1(q.x + 8)}Z`)); else { go(`M${f1(c)} ${up}V${f1(q.y)}`); }
        go(`M${f1(c)} ${f1(q.y + q.h)}V${f1(down)}`);
      });
      if (join === BANDS) for (const [v, t] of [[100, '100 Hz'], [1000, '1 kHz'], [10000, '10 kHz']]) out.push(path('fs-grid', `M${f1(x(v))} ${up - 14}V${up}`), text(x(v), 11, t));
      go(`M${f1(b[0].x + b[0].w / 2)} ${f1(down)}H${f1(Z)}V${f1(mid)}h12`);
    }
    if (join !== ROUND && join !== LATE) out.push(path(live ? 'fn-loop' : 'fs-limit', `M${f1(Z)} ${f1(join === ONE || join === ROW ? mid : g.foot + 8)}V${f1(y)}H${f1(A - 6)}V${f1(join === BANDS ? 34 : join === SIDE || join === MIDSIDE ? 8 : mid)}`));
    return out;
  }
  /** the length, and what it comes out as where the tempo makes it longer than the loop holds */
  const lengthSaid = () => { const name = face.value(LENGTH), heard = root.S88.heldTime?.('FURNACE', name.toUpperCase(), face.bpm()); return !heard || heard === name.toUpperCase() ? name : msg('fx-time-held', { time: name, heard: heard.toLowerCase().replace(/ t$/, ' T') }); };
  const loopY = (g, p) => g.loop.y + g.loop.h - 12 - (g.loop.h - 24) * p[FEED] / 100;
  function place(p, w) {
    const g = plan_, sel = face.selected(), dots = {};
    for (const b of g.boxes) {
      const q = parts(b, p), s = p.slice(at(b.i, 0), at(b.i + 1, 0));
      dots['curve' + (b.i + 1)] = { pad: q, x: q.x + 22 + (q.w - 44) * s[LEAN] / 100, y: q.y + q.h - 22 - (q.h - 44) * s[AMOUNT] / 100 };
      if (q.strip) dots['filter' + (b.i + 1)] = { x: q.strip.x + clamp(6 + (q.strip.w - 12) * LOG(exp(s[FREQ], 30, 18000)), 22, q.strip.w - 22), y: q.strip.y + q.strip.h - 14 - (q.strip.h - 28) * s[RES] / 100 };
      const head = heads[b.i]; head.style.left = f1(b.x) + 'px'; head.style.top = f1(b.y) + 'px'; head.style.width = f1(b.w) + 'px';
    }
    const time = [MS, LENGTH, NOTE][pick(p[CLOCK], 4)], a = g.loop.from + 24, z = g.loop.to - 24;
    dots.loop = { x: time == null ? (a + z) / 2 : a + (z - a) * p[time] / 100, y: loopY(g, p) };
    if (g.join === BANDS) { const x = v => g.in + (g.out - g.in) * LOG(v); dots.low = { x: x(exp(p[LOW], 60, 1000)), y: 34 }; dots.high = { x: x(exp(p[HIGH], 1000, 12000)), y: 34 }; }
    heads.forEach((e, i) => { const s = p.slice(at(i, 0), at(i + 1, 0)), name = face.value(at(i, CURVE)); e.hidden = !g.who.includes(i); e.dataset.on = String(s[ON] >= 50); e.setAttribute('aria-pressed', String(sel === i)); if (e.lastChild.textContent !== name) { e.lastChild.textContent = name; e.setAttribute('aria-label', msg('furnace-stage', { n: i + 1, curve: name })); } });
    for (const { name, l } of grips) {
      const d = dots[name];
      l.forEach(e => {
        const k = e.now(); e.hidden = !d || k == null; if (e.hidden) return;
        if (d.pad) { e.style.left = f1(d.pad.x) + 'px'; e.style.top = f1(d.pad.y) + 'px'; e.style.width = f1(d.pad.w) + 'px'; e.style.height = f1(d.pad.h) + 'px'; e.firstChild.style.left = f1(d.x - d.pad.x) + 'px'; e.firstChild.style.top = f1(d.y - d.pad.y) + 'px'; }
        else { e.style.left = f1(clamp(d.x, 22, w - 22)) + 'px'; e.style.top = f1(d.y) + 'px'; }
        const q = sheet.params[k]; e.dataset.song = face.id + '.p.' + k; e.setAttribute('aria-label', q.label); e.setAttribute('aria-valuenow', f1(p[k])); e.setAttribute('aria-valuetext', face.value(k));
      });
    }
  }
  function look(w, ht, word) {
    const set = settings(), row = small ? null : meter(word), p = row ? set.map((v, i) => (face.modulated?.(i) && Math.abs(row[i + 3] - v) > 0.05 ? row[i + 3] : v)) : set;
    const k = JSON.stringify([w, ht, p, small ? 0 : face.selected(), small ? 0 : [0, 1, 2].map(i => face.ghost(at(i, AMOUNT)))]); W = w; H = ht;
    if (k !== key) { key = k; still = draw(w, ht, p); if (!small) place(set, w); }
    if (small) return { html: still, at: {}, word: 'settings', text: '' };
    const out = [], say = [];
    const time = [MS, LENGTH, NOTE][pick(p[CLOCK], 4)], near = p[FEED] > 0 || plan_.join === LATE, g = plan_;
    if (near) { const d = loopY(g, p), x = g.loop.from + 24; const said = face.value(FEED) + ' · ' + (time == null ? face.value(CLOCK) : time === LENGTH ? lengthSaid() : face.value(time)) + (p[FLIP] >= 50 ? ' · −' : ''); const dot = time == null ? (g.loop.from + g.loop.to) / 2 : x + (g.loop.to - 24 - x) * p[time] / 100, right = dot > w / 2; out.push(text(dot + (right ? -26 : 26), d - 8, said, right ? 'end' : 'start')); }
    if (row) {
      const m = row.slice(READ);
      for (const b of g.boxes) {
        const q = parts(b, p), s = p.slice(at(b.i, 0), at(b.i + 1, 0)), lo = clamp(m[4 * b.i], -1, 1), hi = clamp(m[4 * b.i + 1], -1, 1); if (s[ON] < 50 || hi - lo < 0.002) continue;
        const kind = pick(s[CURVE], 13), c = made(kind, lin(s[AMOUNT], 0, 48)), b0 = lin(s[LEAN], -1, 1) * LEANS, rest = c.f(b0), f = x => c.f(x * c.g + b0) - rest;
        out.push(path('fn-now', trace(q, f, lo, hi)), path('fs-stem', `M${f1(q.x + q.w - 3)} ${f1(inside(q, 0, m[4 * b.i + 2])[1])}V${f1(inside(q, 0, m[4 * b.i + 3])[1])}`));
        for (const x of [lo, hi]) { const [a, d] = inside(q, x, f(x)); out.push(`<circle class="fs-ball" cx="${f1(a)}" cy="${f1(d)}" r="4"/>`); }
      }
      if (near && m[12] > 0.003) { const d = loopY(g, p); out.push(path('fn-hot', `M${f1(g.loop.from)} ${f1(d)}H${f1(g.loop.from + (g.loop.to - g.loop.from) * clamp(1 + Math.log10(m[12]) / 2, 0, 1))}`)); }
      if (m[14] < -0.1) say.push(msg('furnace-held', { db: f1(-m[14]) }));
    }
    const sel = face.selected(); if (Number.isInteger(sel)) say.unshift(face.value(at(sel, CURVE)), face.value(at(sel, AMOUNT))); else if (sel === 'loop') say.unshift(face.value(FEED));
    return { html: still + out.join(''), at: {}, word: row && word || 'settings', text: say.join(' · ') };
  }
  return { mount, handles: [], look, hear() {}, kinds: [], meterRow: meter, reset() { rows = null; } };
}

// ================================================================== what stands under the picture
const NONE = 0, MORPHING = 6, COMB = 7;
/** a setting that does something as the others stand */
function uses(k, p) {
  const join = pick(p[JOIN], 7);
  if (k === BALANCE) return join === SIDE || join === BANDS || join === MIDSIDE || join === LATE;
  if (k === LOW || k === HIGH) return join === BANDS;
  if (k === MS || k === LENGTH || k === NOTE) return k - MS === pick(p[CLOCK], 4);
  if (k < 9 || k >= FEED) return true;
  const i = Math.floor((k - 9) / 11), q = (k - 9) % 11, f = pick(p[at(i, FILTER)], 10);
  return q <= FILTER || f !== NONE && (q === MORPH ? f === MORPHING || f === COMB : q === BELL ? f === 5 : true);
}
/** kit: { ctx, sheet, h, control(k), shown (what is shown again when a setting moves), hears() }. The parts of the face under the picture */
function board({ ctx, sheet, h, control, shown, hears }) {
  const p = () => ctx.full(), wrap = k => { const e = control(k), show = e.show; if (k !== 'mix') { e.show = () => { e.hidden = !uses(k, p()); show(); }; e.show(); } shown.push(e); return e; };
  const PARTS = [['tone', msg('fxface-in')], [0, '1'], [1, '2'], [2, '3'], ['loop', sheet.groups[5].label], ['follow', sheet.groups[6].label], ['end', msg('fxface-out')]];
  const knobs = id => (id === 'tone' ? [1, 2, 3, LOW, HIGH, ORDER] : id === 'loop' ? [FEED, ...sheet.groups[5].knobs] : id === 'follow' ? sheet.groups[6].knobs : id === 'end' ? [...sheet.groups[7].knobs, OUTPUT] : sheet.groups[2 + id].knobs);
  const tabs = PARTS.map(([id, name]) => { const b = h('button', { type: 'button', 'data-k': ctx.host.id + '.part.' + id, onclick: () => ctx.choose(id) }, name); if (Number.isInteger(id)) { b.setAttribute('aria-label', sheet.groups[2 + id].label); b.show = () => { b.hidden = !seats(p()).includes(id); if (b.hidden && ctx.selected === id) ctx.choose(seats(p())[0]); }; } return b; });
  const row = h('div', { class: 'ff-set fn-part' }), always = h('div', { class: 'ff-set fn-always' }, [JOIN, DRIVE, BALANCE, 'mix'].map(wrap)), keep = shown.length;
  ctx.choose = id => {
    if (id === 'joined') id = ctx.selected ?? 0; // (a crossover: its settings stay where they are)
    if (id === ctx.selected) return;
    ctx.selected = id; shown.splice(keep);
    PARTS.forEach(([q], i) => tabs[i].setAttribute('aria-pressed', String(q === id)));
    const key = id === 'follow' || id === 'end' ? hears() : null; if (key) shown.push(key);
    row.replaceChildren(...knobs(id).map(wrap), ...(key ? [key] : []));
    for (const b of tabs) if (b.show) shown.push(b);
    ctx.refresh();
  };
  ctx.choose(seats(p())[0]);
  return { tabs: h('div', { class: 'fn-tabs' }, tabs), display: always, row };
}

root.S88Furnace = { shape, board, curve, numbers, whole, response, uses, seats, plan };
if (typeof module !== 'undefined') module.exports = root.S88Furnace;
})(typeof window !== 'undefined' ? window : globalThis);
