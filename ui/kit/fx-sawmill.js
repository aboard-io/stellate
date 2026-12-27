// SAWMILL'S PICTURE AND ITS SETTINGS (docs/SAWMILL.md; its sound: src/stellate88/Sawmill.cpp).
//
//   S88Sawmill.shape(face)     `picture sawmill`, for S88FxShapes.view. Above, the bar it holds, cut by the grid. Below, what
//                              it makes of it: a run of repeats, or the steps, each with the slice it plays
//   S88Sawmill.board(kit)      what stands under the picture: the button that is held, and one part's settings at a time
//   S88Sawmill.sizes(p, first, span)   how long each repeat is, as the engine has it (tests/sawmill.test.mjs)
//   S88Sawmill.ready(name, cut)        a ready pattern, a slice for each step
//
// The engine sends the bar's peaks and the places it is at (Sawmill.h, METERS). While it plays one canvas is drawn, and two
// lines are moved by a transform: nothing asks for layout.
(function (root) {
'use strict';
const msg = (id, args) => root.S88L10n.t(id, args), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// where the settings are (Sawmill.h)
const [PLAYS, HOLD, SIZE, CHANGE, AFTER, UNTIL, EVERY, OFFSET, LENGTH, CHANCE, VARY, SEED, PITCH, FILTER, FALL, STOP, PAN, GATE, TURN, HEARD, LEVEL, EDGE, FIND, LETGO, START, CUT, DICE, STEPS] = Array.from({ length: 28 }, (_, i) => i);
const MOST = 32, COUNT = STEPS + 4 * MOST, at = (step, q) => STEPS + 4 * step + q, READ = 3 + COUNT, PARTS = 128;
const SIZES = [1 / 6, .25, 1 / 3, .375, .5, 2 / 3, .75, 1, 4 / 3, 1.5, 2, 8 / 3, 3, 4, 16 / 3, 6, 8, 12, 16], EVERIES = [0, 4, 8, 12, 16, 24, 32, 64, 128, 256], LENGTHS = [2, 4, 6, 8, 12, 16, 32, 64], STARTS = [0, 1, 2, 4, 8, 16];
const pick = (v, many) => clamp(Math.round(v / 100 * (many - 1)), 0, many - 1), whole = (v, a, b) => a + pick(v, b - a + 1), place = (i, many) => Math.round(100 * i / (many - 1));
const slice = v => whole(v, -MOST, MOST), sliceAt = s => Math.round((s + MOST) / (2 * MOST) * 100), slicing = p => pick(p[PLAYS], 2) === 1;

// what is called a bar is a bar of the song's metre, in sixteenths. Beats and notes are what they are in any (Sawmill.cpp, size, every, length, offset, slices)
const barNow = () => root.S88Piece?.metre?.(root.S88?.song)?.bar || 16;
const sizesIn = bar => [...SIZES.slice(0, 18), bar], everyIn = bar => EVERIES.map((v, i) => (i === 4 || i > 5 ? v / 16 * bar : v)), lengthsIn = bar => LENGTHS.map((v, i) => (i > 4 ? v / 16 * bar : v));
/** how many pieces a bar is cut into, and how long each is @param {number[]} p @param {number} [bar] */
function cuts(p, bar = 16) { let len = 2 / (1 << pick(p[CUT], 3)); const n = () => Math.max(1, Math.ceil(bar / len - 1e-6)); while (n() > MOST) len *= 2; return { n: n(), len }; }

/** how long each repeat of a run is, in sixteenths (Sawmill.cpp, Sizes) @param {number[]} p @param {number} first @param {number} span how long all of it lasts @param {boolean} [held] a hand holds it: nothing is drawn out to end on its line @param {number} [bar] */
function sizes(p, first, span, held, bar = 16) {
  const change = pick(p[CHANGE], 5), after = whole(p[AFTER], 1, 8), until = sizesIn(bar)[pick(p[UNTIL], 19)], f = Math.pow(2, 0.5 / after), list = [];
  let len = first, stage = 0, left = after, sum = 0;
  while (sum < span - 1e-7 && list.length < 4096) {
    list.push(len); sum += len;
    if (change === 3) { if (len > until) len = Math.max(len / f, until); }
    else if (change === 4) { if (len < until) len = Math.min(len * f, until); }
    else if (change && --left <= 0) {
      if (change === 1) { if (len / 2 >= until - 1e-7) { len /= 2; ++stage; left = after * 2 ** stage; } else left = Infinity; }
      else if (len * 2 <= until + 1e-7) { len *= 2; left = after; } else left = Infinity;
    }
  }
  if (change > 2 && !held && list.length > 1) { const k = span / sum; return list.map(v => v * k); }
  if (sum > span) list[list.length - 1] -= sum - span; // (the last one is cut off by the end)
  return list;
}

// ================================================================== ready patterns: sixteen steps, made to fit the bar and its slices
const READY = {
  straight: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
  half: [1, 2, 3, 4, 3, 4, 3, 4, 5, 6, 7, 8, 7, 8, 15, 16],
  turned: [1, 2, 3, 4, 5, 6, 1, 2, 11, 4, 5, 6, 13, 14, 5, 16],
  double: [1, 2, 5, 6, 9, 10, 13, 14, 1, 2, 5, 6, 9, 10, 13, 14],
  stumble: [1, 1, 3, 4, 5, 5, 5, 8, 9, 10, 9, 10, 13, 13, 13, 13],
  pulled: [1, 2, 3, -5, 5, 6, 7, 8, 9, 10, 11, -13, 13, 14, 15, 16],
  back: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, -16, -15, -14, -13],
  gaps: [1, 0, 3, 0, 5, 6, 0, 8, 9, 0, 11, 0, 13, 14, 0, 0],
};
function ready(name, cut, len = 16 / cut) {
  // (as many sixteenths as the bar has: a slice that it does not have is the step's own)
  const many = Math.max(1, Math.round(cut * len)), l = Array.from({ length: many }, (_, i) => { const s = READY[name][i] ?? i + 1; return Math.abs(s) > many ? i + 1 : s; });
  if (len >= 2) return Array.from({ length: cut }, (_, i) => { const s = l[len * i] || l[len * i + 1] || 0; return Math.sign(s) * Math.ceil(Math.abs(s) / len); });
  return len === 1 ? l : l.flatMap(s => (s > 0 ? [2 * s - 1, 2 * s] : s < 0 ? [2 * s, 2 * s + 1] : [0, 0])).slice(0, cut);
}

// ================================================================== the picture
const f1 = v => (Math.round(v * 10) / 10).toString(), path = (c, d) => `<path class="${c}" d="${d}"/>`, box = (c, x, y, w, h) => `<rect class="${c}" x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(h)}" rx="3"/>`;
/** where a run stands: the bars that are drawn, in sixteenths, and the run in them. cut: where in the bar the piece is that a hand holds */
function run(p, bar = 16, cut = 0) {
  const every = p[HOLD] >= 50 ? 0 : everyIn(bar)[pick(p[EVERY], 10)], size = Math.min(bar, sizesIn(bar)[pick(p[SIZE], 19)]);
  if (!every) return { every, size, bar: 0, from: 0, cut, long: bar, wide: bar };
  const all = lengthsIn(bar)[pick(p[LENGTH], 8)], o = whole(p[OFFSET], 0, 63) * 4, offset = o < every ? o : Math.max(0, every - Math.max(4, all)), long = Math.min(all, every), at = Math.floor(offset / bar + 1e-7), from = offset - at * bar;
  return { every, size: Math.min(size, long), bar: at, from, cut: from, long, wide: Math.max(1, Math.ceil((from + long) / bar - 1e-7)) * bar };
}
/** the two halves of the picture in w by ht. per: how many slices a row has, so that each is as wide as a finger */
function plan(w, ht, p, bar = 16) {
  const { n: cut, len } = cuts(p, bar), gap = 14, foot = 2, on = slicing(p), most = w >= 700 ? 16 : 8, rows = on ? Math.ceil(cut / most) : 1, per = Math.ceil(cut / rows), each = (ht - gap - foot) / (2 * rows), top = on ? rows * each : (ht - gap - foot) * 0.46;
  const cell = (y0, i) => ({ x: (i % per) * w / per, y: y0 + Math.floor(i / per) * each, w: w / per, h: each });
  return { cut, len, bar, per, rows, on, w, top, low: top + gap, ht: ht - foot, h: on ? each : top, held: i => cell(0, i), step: i => cell(top + gap, i) };
}
let count = 0;
function shape(face) {
  const { sheet, small } = face, h = root.S88Plain?.h, peaks = new Float32Array(PARTS), grips = [];
  let W = 1, H = 1, g = null, key = '', still = '', rows = null, when = 0, part = -1, dirty = true, canvas = null, head = null, saw = null, held = [], steps = [], painted = '', bar = 16, cutAt = 0;
  const runs = p => run(p, bar, cutAt), settings = () => face.p(), put = (k, v, id) => face.put(k, v, id);
  /** what the engine says of it now, while it plays */
  function meter(word) {
    const row = word && face.place && root.S88.status?.mix?.insertNow?.find(r => r[0] === (face.place.t ?? (face.place.group < 0 ? -1 - root.S88.MAX_GROUPS : -1 - face.place.group)) && r[1] === face.place.slot && r.length >= READ + 16);
    if (row && row !== rows) { rows = row; when = performance.now(); hear(row); }
    return row && performance.now() - when < 250 ? row : null;
  }
  function hear(row) {
    const now = Math.round(row[READ + 6]); if (!(now >= 0 && now < PARTS)) return;
    const gone = part < 0 ? 8 : Math.min(8, (now - part + PARTS) % PARTS + 1);
    for (let i = 0; i < gone; ++i) peaks[(now - i + PARTS) % PARTS] = clamp(row[READ + 7 + i] || 0, 0, 1);
    part = now; dirty = true;
  }
  /** a thing that is held and goes from place to place along the bar. many: how many places the setting has. span: what one of them is in pixels, from a place */
  function grip(name, k, find) {
    const e = h('div', { class: 'sw-grip', role: 'slider', tabindex: 0, 'data-k': 'pic.' + face.id + '.' + name, 'data-song': face.id + '.p.' + k, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-orientation': 'horizontal' }, h('i'));
    const q = sheet.params[k], places = q.marks ? Object.keys(q.marks).map(Number).sort((a, b) => a - b) : null;
    e.onkeydown = ev => {
      const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key], v = settings()[k]; let to = null;
      if (ev.key === 'Delete' || ev.key === 'Backspace') to = q.def;
      else if (d && places) to = places[clamp(places.indexOf(near(places, v)) + d, 0, places.length - 1)];
      else if (d) to = place(clamp(whole(v, 0, 63) + d, 0, 63), 64);
      if (to == null) return;
      put(k, to, 'key.' + k); ev.preventDefault(); ev.stopPropagation(); face.done();
    };
    e.onpointerdown = ev => {
      if (ev.button) return;
      ev.preventDefault(); e.focus({ preventScroll: true });
      const id = 'sawmill.' + ++count, r = e.parentElement.getBoundingClientRect(), z = r.width / W || 1; let moved = false;
      const move = m => { if (!moved && Math.abs(m.clientX - ev.clientX) < 3) return; moved = true; const v = find((m.clientX - r.left) / z); if (v != null) put(k, v, id); e.dataset.read = face.value(k); };
      const over = () => { delete e.dataset.read; face.done(); };
      root.S88Hold.start(ev, { move, end: over, cancel: over });
    };
    grips.push([name, k, e]); return e;
  }
  const near = (l, v) => l.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  /** the length nearest to so many sixteenths, among those a list has */
  const nearest = (list, v) => list.reduce((a, x, i) => (Math.abs(Math.log(x / v)) < Math.abs(Math.log(list[a] / v)) ? i : a), 0);
  /** what is let go over: a step, or -1 */
  const stepUnder = (x, y) => { if (!g || y < g.low || y > g.ht || x < 0 || x >= g.w) return -1; const i = Math.floor((y - g.low) / g.h) * g.per + Math.floor(x / g.w * g.per); return i < g.cut ? i : -1; };
  /** drag a slice, or a step, to a step. over(i): put there; tap: pressed and let go where it was */
  function carried(e, over, tap) {
    e.onpointerdown = ev => {
      if (ev.button) return;
      ev.preventDefault(); e.focus({ preventScroll: true });
      const r = e.parentElement.getBoundingClientRect(), z = r.width / W || 1, i0 = e.firstChild; let to = -1, moved = false;
      const mark = i => { if (i === to) return; steps[to]?.removeAttribute('data-over'); steps[i]?.setAttribute('data-over', ''); to = i; };
      const move = m => {
        const dx = (m.clientX - ev.clientX) / z, dy = (m.clientY - ev.clientY) / z; if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true; e.setAttribute('data-held', ''); i0.style.transform = `translate(${f1(dx)}px,${f1(dy - (m.pointerType === 'touch' ? 40 : 0))}px) scale(1.3)`; mark(stepUnder((m.clientX - r.left) / z, (m.clientY - r.top) / z - (m.pointerType === 'touch' ? 40 : 0)));
      };
      const end = keep => { e.removeAttribute('data-held'); i0.style.transform = ''; const i = to; mark(-1); if (!keep) return; if (!moved) tap(); else if (i >= 0) over(i); };
      root.S88Hold.start(ev, { move, end: () => end(true), cancel: () => end(false) });
    };
  }
  const give = (i, s) => { put(at(i, 0), sliceAt(s), 'sawmill.' + ++count); face.choose(i); face.done(); };
  function mount(el) {
    canvas = document.createElement('canvas'); canvas.className = 'sw-wave'; canvas.setAttribute('aria-hidden', 'true'); el.append(canvas);
    if (small) return;
    saw = h('i', { class: 'sw-saw', 'aria-hidden': 'true' }); head = h('i', { class: 'sw-head', 'aria-hidden': 'true' }); el.append(head, saw);
    el.append(
      grip('size', SIZE, x => { const q = runs(settings()), long = x / W * bar - q.cut; return place(nearest(sizesIn(bar), clamp(long, 1 / 6, bar)), 19); }),
      grip('from', OFFSET, x => { const p = settings(), q = runs(p); if (!q.every) return null; const beat = clamp(Math.round((x / W * q.wide + q.bar * bar) / 4), 0, Math.min(64, Math.ceil(q.every / 4)) - 1); return place(beat, 64); }),
      grip('to', LENGTH, x => { const q = runs(settings()); return place(nearest(lengthsIn(bar), clamp(x / W * q.wide - q.from, 2, 4 * bar)), 8); }));
    for (let i = 0; i < MOST; ++i) {
      const a = h('button', { type: 'button', class: 'sw-slice', 'data-k': 'pic.' + face.id + '.slice' + (i + 1), 'aria-label': msg('sawmill-slice', { n: i + 1 }) }, h('b', null, i + 1));
      carried(a, to => give(to, i + 1), () => give(face.selected(), i + 1));
      a.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); give(face.selected(), i + 1); } };
      const b = h('div', { class: 'sw-step', role: 'slider', tabindex: 0, 'data-k': 'pic.' + face.id + '.step' + (i + 1), 'data-song': face.id + '.p.' + at(i, 0), 'aria-valuemin': -MOST, 'aria-valuemax': MOST, 'aria-label': msg('sawmill-step', { n: i + 1 }) }, h('b'));
      b.onfocus = () => face.choose(i);
      carried(b, to => { if (to === i) return; const p = settings(), id = 'sawmill.' + ++count; for (let q = 0; q < 4; ++q) put(at(to, q), p[at(i, q)], id); face.choose(to); face.done(); }, () => face.choose(i));
      b.onkeydown = ev => {
        const C = g.cut, v = slice(settings()[at(i, 0)]), s = v && Math.sign(v) * ((Math.abs(v) - 1) % C + 1), d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key];
        const to = d ? clamp(s + d, -C, C) : ev.key === '-' ? -s : ev.key === '0' ? 0 : ev.key === 'Delete' || ev.key === 'Backspace' ? i + 1 : null; if (to == null) return;
        put(at(i, 0), sliceAt(to), 'key.' + i); ev.preventDefault(); ev.stopPropagation(); face.done();
      };
      held.push(a); steps.push(b); el.append(a, b);
    }
  }
  /** the settings' own drawing: made again only when one of them moves */
  function draw(p) {
    const out = [], c = g.cut;
    if (g.on) {
      for (let i = 0; i < c; ++i) { const a = g.held(i), b = g.step(i), s = slice(p[at(i, 0)]); out.push(box('sw-box' + (i * g.len % 4 === 0 ? ' beat' : ''), a.x + 1, a.y + 1, a.w - 2, a.h - 2), box('sw-box' + (s ? '' : ' none') + (!small && face.selected() === i ? ' chosen' : ''), b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3)); }
      return out.join('');
    }
    const q = runs(p), list = sizes(p, q.size, q.long, !q.every, bar), X = v => v / q.wide * W, from = q.cut; let x = q.from;
    out.push(box('sw-box', 1, 1, W - 2, g.top - 2), box('sw-box', 1, g.low, W - 2, g.ht - g.low - 1));
    for (let i = 1, by = Math.ceil(bar / 32); i < bar; i += by) out.push(path(i % 4 ? 'fs-grid' : 'fs-floor', `M${f1(i / bar * W)} 2V${f1(g.top - 2)}`));
    for (let i = 4; i < q.wide; i += 4) out.push(path(i % bar ? 'fs-grid' : 'fs-floor', `M${f1(X(i))} ${f1(g.low)}V${f1(g.ht - 2)}`));
    const w = q.size / bar * W, left = from / bar * W, right = Math.min(W, left + w);
    out.push(box('sw-cut', left + 1, 2, right - left - 2, g.top - 4));
    // (from the piece to the run that it makes)
    out.push(path('sw-way', `M${f1(left)} ${f1(g.top)}H${f1(right)}L${f1(X(q.from + q.long))} ${f1(g.low)}H${f1(X(q.from))}Z`));
    for (const l of list) { const a = X(x), b = X(x + l); if (b - a > 1.5) out.push(box('sw-run', a + 0.5, g.low + 1, b - a - 1, g.ht - g.low - 3)); x += l; }
    return out.join('');
  }
  /** the waveforms, on the one canvas: the bar that is held, and what is made of it */
  function paint(p, live) {
    const z = Math.min(2, root.devicePixelRatio || 1), size = Math.round(W * z) + 'x' + Math.round(H * z);
    if (size !== painted) { painted = size; canvas.width = Math.round(W * z); canvas.height = Math.round(H * z); }
    const c = canvas.getContext('2d'); c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); c.fillStyle = root.getComputedStyle && !canvas.ink ? (canvas.ink = getComputedStyle(canvas).color) : canvas.ink;
    // a piece of the bar, from a to b in sixteenths, in a box. back: the end first. gate: how much of it is heard
    const wave = (a, b, x, y, w, ht, loud, back, gate, rate) => {
      const n = Math.max(1, Math.round((b - a) / bar * PARTS)), each = w / n / rate, mid = y + ht / 2, many = Math.min(Math.ceil(n * gate * rate), n);
      for (let i = 0; i < many; ++i) { const k = Math.floor((back ? b : a) * PARTS / bar + (back ? -1 - i : i)), v = peaks[((k % PARTS) + PARTS) % PARTS], t = Math.max(1, Math.sqrt(v) * loud * (ht - 8)); c.fillRect(x + i * each, mid - t / 2, Math.max(0.7, each - (each > 3 ? 1 : 0)), t); }
    };
    if (g.on) {
      const long = g.len;
      for (let i = 0; i < g.cut; ++i) {
        const a = g.held(i), b = g.step(i), s = slice(p[at(i, 0)]), m = (Math.abs(s) - 1) % g.cut, rate = Math.pow(2, (whole(p[at(i, 1)], -24, 24)) / 12);
        c.globalAlpha = 0.55; wave(i * long, (i + 1) * long, a.x + 3, a.y + 2, a.w - 6, a.h - 4, 1, false, 1, 1);
        if (s) { c.globalAlpha = 1; wave(m * long, (m + 1) * long, b.x + 4, b.y + 2, b.w - 8, b.h - 4, p[at(i, 2)] / 100, s < 0, (5 + 0.95 * p[at(i, 3)]) / 100, rate); }
      }
    } else {
      const q = runs(p), turn = pick(p[TURN], 3), st = whole(p[PITCH], -12, 12), fall = 12 * p[FALL] / 100, gate = (5 + 0.95 * p[GATE]) / 100, X = v => v / q.wide * W, from = live && live[READ + 2] === 1 ? live[READ + 4] * bar : q.cut; let x = q.from;
      c.globalAlpha = 0.55; wave(0, bar, 2, 2, W - 4, g.top - 4, 1, false, 1, 1); c.globalAlpha = 1;
      sizes(p, q.size, q.long, !q.every, bar).forEach((l, i) => { const w = X(l); if (w > 1) wave(from, from + l, X(x) + 1, g.low, w - 2, g.ht - g.low - 2, Math.pow(10, -Math.min(60, fall * i) / 20), i > 0 && (turn === 2 || turn === 1 && i % 2 === 1), gate, Math.pow(2, clamp(st * i, -24, 24) / 12)); x += l; });
    }
    c.globalAlpha = 1;
  }
  function stand(p) {
    const q = runs(p), on = g.on, X = v => v / q.wide * W; canvas.parentElement.dataset.cut = on ? g.cut : 0;
    const spots = on ? {} : { size: [Math.min(W, (q.cut + q.size) / bar * W), g.top / 2], ...(q.every && { from: [X(q.from), (g.low + g.ht) / 2], to: [X(q.from + q.long), (g.low + g.ht) / 2] }) };
    for (const [name, k, e] of grips) { const s = spots[name]; e.hidden = !s; if (!s) continue; e.style.left = f1(clamp(s[0], 6, W - 6)) + 'px'; e.style.top = f1(s[1]) + 'px'; e.setAttribute('aria-label', sheet.params[k].label); e.setAttribute('aria-valuenow', f1(p[k])); e.setAttribute('aria-valuetext', face.value(k)); }
    for (let i = 0; i < MOST; ++i) {
      const show = on && i < g.cut, a = held[i], b = steps[i]; a.hidden = b.hidden = !show; if (!show) continue;
      for (const [e, r] of [[a, g.held(i)], [b, g.step(i)]]) { e.style.left = f1(r.x) + 'px'; e.style.top = f1(r.y) + 'px'; e.style.width = f1(r.w) + 'px'; e.style.height = f1(r.h) + 'px'; }
      const s = slice(p[at(i, 0)]), n = (Math.abs(s) - 1) % g.cut + 1, st = whole(p[at(i, 1)], -24, 24), said = s ? (s < 0 ? '←' : '') + n : '·'; b.setAttribute('aria-valuemin', -g.cut); b.setAttribute('aria-valuemax', g.cut);
      if (b.firstChild.textContent !== said) b.firstChild.textContent = said;
      b.toggleAttribute('data-own', s > 0 && n === i + 1 && !st); b.setAttribute('aria-valuenow', s && Math.sign(s) * n); b.setAttribute('aria-valuetext', s ? msg(s < 0 ? 'sawmill-backwards' : 'sawmill-slice', { n }) : msg('sawmill-nothing')); b.setAttribute('aria-current', String(face.selected() === i));
    }
  }
  /** a line at a place in the bar, moved by a transform. low: among the steps */
  function line(e, phase, low) {
    if (phase == null || phase < 0) { if (!e.hidden) e.hidden = true; return; }
    const f = phase * bar / g.len, i = g.on ? Math.min(g.rows - 1, Math.floor(f / g.per)) : 0, x = g.on ? (f / g.per - i) * W : phase * W, y = (low ? g.low : 0) + i * g.h;
    if (e.hidden) e.hidden = false;
    e.style.transform = `translate3d(${f1(x)}px,${f1(y)}px,0) scaleY(${f1((low && !g.on ? g.ht - g.low : g.h) / 10)})`;
  }
  function look(w, ht, word) {
    const set = settings(), row = small ? null : meter(word), p = row ? set.map((v, i) => (face.modulated?.(i) && Math.abs(row[i + 3] - v) > 0.05 ? row[i + 3] : v)) : set;
    bar = barNow(); cutAt = row && p[HOLD] >= 50 && row[READ + 3] > 0 ? row[READ + 4] * bar : 0; // (what is held stands where it was cut)
    const k = w + ' ' + ht + ' ' + bar + ' ' + cutAt + ' ' + p.join() + (small ? '' : ' ' + face.selected()); W = w; H = ht;
    if (k !== key) { key = k; g = plan(w, ht, p, bar); still = draw(p); dirty = true; if (!small) stand(set); }
    if (dirty && canvas) { dirty = false; paint(p, row); }
    if (small) return { html: still, at: {}, word: 'settings', text: '' };
    const m = row && row.slice(READ);
    line(head, m ? m[0] : null, g.on || runs(p).wide === bar && m?.[2] === 1); line(saw, m ? (m[1] >= 0 ? m[1] : m[2] === 3 ? null : m[0]) : null, false);
    const q = runs(p), i = face.selected(); let text;
    if (p[HOLD] >= 50) text = msg('sawmill-by-hand'); else if (g.on) { const s = slice(set[at(i, 0)]); text = msg('sawmill-step', { n: i + 1 }) + ' · ' + (s ? msg(s < 0 ? 'sawmill-backwards' : 'sawmill-slice', { n: (Math.abs(s) - 1) % g.cut + 1 }) : msg('sawmill-nothing')); }
    else text = !q.every ? msg('sawmill-by-hand') : q.every <= bar ? face.value(EVERY) : q.wide > bar ? msg('sawmill-bars', { from: q.bar + 1, to: q.bar + Math.round(q.wide / bar), of: Math.round(q.every / bar) }) : msg('sawmill-bar', { n: q.bar + 1, of: Math.ceil(q.every / bar) });
    return { html: still, at: {}, word: row && word || 'settings', text };
  }
  return { mount, handles: [], look, hear() {}, kinds: [], meterRow: meter, reset() { rows = null; } };
}

// ================================================================== what stands under the picture
/** a setting that does something as the others stand */
function uses(k, p) {
  const by = slicing(p) ? 0 : EVERIES[pick(p[EVERY], 10)], change = pick(p[CHANGE], 5);
  if (k === AFTER || k === UNTIL) return change > 0;
  if (k === OFFSET || k === LENGTH || k === CHANCE || k === VARY) return by > 0;
  if (k === SEED) return by > 0 && (p[CHANCE] < 100 || p[VARY] > 0) || slicing(p) && p[DICE] > 0;
  return true;
}
/** kit: { ctx, sheet, h, control(k), shown (what is shown again when a setting moves) }. The parts of the face under the picture */
function board({ ctx, sheet, h, control, shown }) {
  const p = () => ctx.full(), wrap = k => { const e = control(k), show = e.show; if (k !== 'mix') { e.show = () => { e.hidden = !uses(k, p()); show(); }; e.show(); } shown.push(e); return e; };
  const host = ctx.host, group = n => sheet.groups[n];
  // ---- the button that is held. Let go in any way, it stops: also when the face goes away under the hand. It is played, not
  // edited, so Undo knows nothing of it. Found held already (a song that was kept so), the button lets go
  const now = h('button', { type: 'button', class: 'sw-now', 'data-k': host.id + '.p.' + HOLD, 'data-song': host.id + '.p.' + HOLD });
  let mine = false;
  const is = () => host.get()?.type === 'SAWMILL' && p()[HOLD] >= 50, set = on => { if (host.get()?.type === 'SAWMILL' && is() !== on) ctx.play(HOLD, on ? 100 : 0, on); };
  const press = () => { if (mine) return; if (is()) { set(false); return; } mine = true; ctx.watch(); set(true); }, let_ = () => { if (mine) { mine = false; set(false); } };
  now.onpointerdown = e => { if (e.button) return; e.preventDefault(); now.focus({ preventScroll: true }); now.setPointerCapture(e.pointerId); press(); };
  now.onpointerup = now.onpointercancel = now.onlostpointercapture = now.onblur = ctx.letGo = let_;
  now.onkeydown = e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) press(); };
  now.onkeyup = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); let_(); } };
  now.oncontextmenu = e => e.preventDefault();
  now.show = () => { const on = is(), said = on && !mine ? msg('sawmill-let-go') : sheet.params[HOLD].label; now.setAttribute('aria-pressed', String(on)); if (now.textContent !== said) now.textContent = said; };
  shown.push(now);
  // ---- ready patterns: one choice, one Undo
  const names = Object.keys(READY), ready_ = h('select', { class: 'pl-pick', 'data-k': host.id + '.ready', 'aria-label': msg('sawmill-ready'), onchange() {
    const name = names[ready_.selectedIndex - 1]; if (!name) return; const q = p().slice(), c = cuts(q, barNow()), l = ready(name, c.n, c.len);
    for (let i = 0; i < MOST; ++i) { q[at(i, 0)] = sliceAt(l[i] ?? i + 1); q[at(i, 1)] = 50; q[at(i, 2)] = q[at(i, 3)] = 100; }
    ctx.many(q, 'sawmill.' + ++count); host.paint(); ctx.refresh();
  } }, h('option', null, msg('sawmill-own')), names.map(n => h('option', null, msg('sawmill-ready-' + n))));
  const pickReady = h('div', { class: 'ff-c pick' }, h('div', { class: 'ff-hold' }, ready_), h('span', { class: 'ff-name still' }, msg('sawmill-ready')), h('div', { class: 'ff-by' }));
  pickReady.show = () => { const q = p(), C = cuts(q, barNow()); ready_.selectedIndex = names.findIndex(n => ready(n, C.n, C.len).every((s, i) => slice(q[at(i, 0)]) === s)) + 1; };
  // ---- one part at a time
  const PARTS_ = [['step', () => msg('sawmill-steps')], ['when', () => group(0).label], ['length', () => group(1).label], ['each', () => group(2).label], ['end', () => group(4).label]];
  const knobs = id_ => (id_ === 'step' ? [0, 1, 2, 3].map(q => at(ctx.selected ?? 0, q)) : id_ === 'when' ? group(0).knobs : id_ === 'length' ? [...(slicing(p()) ? [SIZE] : []), ...group(1).knobs, START, LETGO] : id_ === 'each' ? group(2).knobs : group(4).knobs.filter(k => k !== START && k !== LETGO));
  const has = id_ => id_ !== (slicing(p()) ? 'when' : 'step');
  const tabs = PARTS_.map(([id_, name]) => { const b = h('button', { type: 'button', 'data-k': host.id + '.part.' + id_, onclick: () => open(id_) }, name()); b.show = () => { b.hidden = !has(id_); }; return b; });
  const row = h('div', { class: 'ff-set fn-part' }), always = h('div', { class: 'ff-set fn-always' }, [CUT, SIZE, 'mix'].map(k => { const e = wrap(k); if (k !== 'mix') { const show = e.show; e.show = () => { show(); e.hidden = slicing(p()) !== (k === CUT); }; e.show(); } return e; })), plays = wrap(PLAYS), keep = shown.length;
  let part = '', made = '';
  // (a step's slice goes as far as the bar has slices, and a beat no further than it comes round)
  const slicesNow = () => cuts(p(), barNow()).n, beatsNow = () => clamp(Math.ceil(everyIn(barNow())[pick(p()[EVERY], 10)] / 4), 2, 64);
  ctx.within = k => {
    if (k === OFFSET) { const most = beatsNow() - 1; return { max: place(most, 64), see: v => Math.min(v, place(most, 64)) }; }
    if (k < STEPS || (k - STEPS) % 4) return null;
    const C = slicesNow(); return { min: sliceAt(-C), max: sliceAt(C), see: v => { const s = slice(v); return sliceAt(s && Math.sign(s) * ((Math.abs(s) - 1) % C + 1)); } };
  };
  function open(id_) {
    const key = id_ + (id_ === 'step' ? (ctx.selected ?? 0) + '.' + slicesNow() : id_ === 'when' ? beatsNow() : id_ === 'length' ? slicing(p()) : ''); if (key === made) return; made = key; part = id_;
    shown.splice(keep); tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(PARTS_[i][0] === id_)));
    row.replaceChildren(...knobs(id_).map(wrap), ...(id_ === 'step' ? [pickReady, ...[DICE, SEED].map(wrap)] : []));
    if (id_ === 'step') shown.push(pickReady);
    shown.push(follow, ...tabs); ctx.refresh();
  }
  const follow = { show() { open(has(part) ? part : slicing(p()) ? 'step' : 'when'); } }; // (the other way of playing: its own first part)
  ctx.choose = i => { if (i === ctx.selected) return; ctx.selected = i; if (slicing(p())) open('step'); ctx.refresh(); };
  ctx.selected ??= 0; open(slicing(p()) ? 'step' : 'when');
  return [h('div', { class: 'sw-first' }, plays, now), h('div', { class: 'fn-tabs' }, tabs), row, always];
}

root.S88Sawmill = { shape, board, sizes, ready, READY, uses, run, plan, cuts, slice, sliceAt };
if (typeof module !== 'undefined') module.exports = root.S88Sawmill;
})(typeof window !== 'undefined' ? window : globalThis);
