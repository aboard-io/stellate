// THE SHAPES ON A FACE (docs/PLUGIN-STANDARD.md, 4 and 5): the picture of a dip and the picture of loudness, with
// handles, for the face of a built-in effect (ui/kit/fx-face.js). Each says which of three things it shows:
//   Live      what the engine that plays says it is doing (M.watch)
//   Test      what the effect did to a known sound, in an engine of its own (ui/kit/fx-measure.js)
//   Settings  a drawing of the settings, by the rule below. tests/fx-face.test.mjs holds it to the engine
//
//   S88FxShapes.dip(sheet, p, bpm, mix)   the numbers of a dip, from the settings that make it
//   S88FxShapes.dipGain(d, x)             what the sound is multiplied by, x notes after the beat
//   S88FxShapes.view(face)                the picture as an element. face: see fx-face.js
//
// `picture dip` is a contract. The effect calls its settings DEPTH, LENGTH, EVERY, and where it has them BEND, HOLD,
// AHEAD, ON, PATTERN and LOWS. `picture loudness` asks for THRESHOLD, and takes RATIO, ATTACK and RELEASE.
(function (root) {
'use strict';
const msg = (id, args) => (root.S88L10n ? root.S88L10n.t(id, args) : id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const db = v => 20 * Math.log10(Math.max(1e-6, v));
const f1 = v => (Math.round(v * 10) / 10).toString();

// ================================================================== a setting's own units
/** a setting's value as it really is, from where its knob stands (0 to 100) */
const real = (q, v) => (q.scale === 'exp' ? q.low * Math.pow(q.high / q.low, v / 100) : q.scale === 'switch' ? +(v >= 50)
  : q.scale === 'choice' ? q.low + Math.round(v / 100 * (q.high - q.low)) : q.low + v / 100 * (q.high - q.low));
/** where its knob stands, for a value */
const knobAt = (q, r) => clamp(q.scale === 'exp' ? 100 * Math.log(Math.max(1e-9, r) / q.low) / Math.log(q.high / q.low)
  : 100 * (r - q.low) / (q.high - q.low), 0, 100);
/** the word a choice stands on */
const markAt = (q, v) => {
  const n = Object.keys(q.marks || {}).map(Number);
  if (!n.length) return '';
  return q.marks[n.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))];
};
/** how many beats a note's word is: 1/4 is one, 1/8 dot three quarters */
function beatsOf(word) {
  const bars = /^(\d+) bars?$/.exec(word), part = /^(\d+)\/(\d+)( dot| trip)?$/.exec(word);
  if (bars) return 4 * bars[1];
  if (!part) return 1;
  return 4 * part[1] / part[2] * (part[3] === ' dot' ? 1.5 : part[3] === ' trip' ? 2 / 3 : 1);
}

// ================================================================== the dip, by the same rule as pump.spl
/** @param {any} sheet @param {number[]} p @param {number} bpm @param {number} [mix] 0 to 100 */
function dip(sheet, p, bpm, mix = 100) {
  const q = id => sheet.params.find(x => x.id === id), at = x => p[x.k] ?? x.def;
  const num = (id, none) => { const x = q(id); return x ? real(x, at(x)) : none; };
  const every = q('EVERY'), beats = every ? beatsOf(markAt(every, at(every))) : 1, note = beats * 60 / bpm;
  const ahead = num('AHEAD', 5) / 1000 / note, fall = Math.min(ahead, 0.5);
  const back = num('LENGTH', 75) / 100, pattern = num('PATTERN', 0);
  return { beats, note, fall, back, length: back * (1 - fall), hold: num('HOLD', 0) / 100, bend: num('BEND', 0),
    curve: Math.pow(2, num('BEND', 0) * 0.04), depth: num('DEPTH', 0) / 100 * mix / 100, mix: mix / 100,
    hits: num('ON', 0) > 0, pattern, lows: num('LOWS', 0) > 0 };
}
/** how far down it is, 0 to 1 */
function dipDown(d, x) {
  if (x < -d.fall) return 0;
  if (x < 0) { const u = (x + d.fall) / d.fall; return u * u * (3 - 2 * u); }
  if (!d.hits && d.pattern !== 1 && x > 1 - d.fall) return dipDown(d, x - 1);
  const part = clamp((x / d.length - d.hold) / (1 - d.hold), 0, 1);
  return 1 - part / (part + (1 - part) * d.curve);
}
const dipGain = (d, x) => 1 - dipDown(d, x) * d.depth;

/** static compressor transfer curve in dB: soft 6 dB knee, auto-makeup at -18 dBFS (unless ducked), and parallel mix */
function compOut(sheet, p, v, mix = 100, duck = false) {
  const by = id => sheet.params.find(x => x.id === id), T = by('THRESHOLD'), R = by('RATIO');
  const t = T ? real(T, p[T.k] ?? T.def) : -24, ratio = R ? real(R, p[R.k] ?? R.def) : 4;
  const s = 1 - 1 / ratio;
  const cut = x => { const o = x - t; return o <= -3 ? 0 : o >= 3 ? -s * o : -s * (o + 3) * (o + 3) / 12; };
  const gr = cut(v), mk = duck ? 0 : -cut(-18), w = clamp(mix, 0, 100) / 100;
  const g = 1 + w * (Math.pow(10, (gr + mk) / 20) - 1);
  return v + db(Math.max(1e-6, g));
}

// ================================================================== what the engine says while it plays
/** the taps a picture asks for. `on` is called with (kind, what came). It says 'live', 'test' (a stand-in) or ''. The
 *  engine measures a few things at a time: `refused` is when it had no room for this one, to ask again later */
function taps(face, kinds, on) {
  const M = root.S88 || {}, stops = [];
  let seen = 0, refused = 0;
  if (typeof M.watch !== 'function' || !face.place) return { word: () => '', refused: 0, stop() {} };
  for (const kind of kinds) {
    try {
      const stop = M.watch(face.place, kind, d => { if (d.live) { seen = performance.now(); on(kind, d); } }, { hz: 30 });
      if (typeof stop === 'function') stops.push(stop);
    } catch { refused = performance.now(); }
  }
  return { refused, stop() { for (const f of stops.splice(0)) f(); },
    word: () => (performance.now() - seen < 300 ? (/** @type {any} */ (M.watch).fake ? 'test' : 'live') : '') };
}
const RATE = () => { const f = root.S88 && root.S88.sampleRate; return (typeof f === 'function' ? f() : 0) || 48000; };
/** how long one point of a tap is, in sixteenths */
const STEP = bpm => 64 / RATE() * bpm / 15;

// ================================================================== the picture, whichever it is
const still = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const NS = 'http://www.w3.org/2000/svg';
const draw = (tag, attrs) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
const line = pts => pts.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('');
const words = (x, y, t, more = '') => `<text x="${f1(x)}" y="${f1(y)}" ${more}>${String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;

/** face: { id, sheet, place, small, p(), bpm(), mix(), ghost(k) the reach of what moves a setting or null, unit(more)
 *  for the test engine, put(k, value, dragId), done(), value(k, v) in words, say(word, text) } */
function view(face) {
  const P = root.S88Plain, { h } = P, kind = face.sheet.picture.kind, made = SHAPES[kind](face);
  const art = h('div', { class: 'fs-art', 'aria-hidden': 'true' });
  const el = h('div', { class: 'fs fs-' + kind + ' fam-' + (face.sheet.family || 'none') + (face.small ? ' fs-small' : '') }, art);
  let w = 0, ht = 0, was = '', tap = null, drawnAt = 0;
  // each handle is a slider of its own, so a keyboard has one for every setting
  const grips = face.small ? [] : made.handles.map(n => {
    const q = face.sheet.params[n.k], e = h('div', { class: 'fs-grip', 'data-k': 'pic.' + face.id + '.' + q.id });
    e.append(h('i'));
    P.valued(e, { label: q.label, value: face.p()[n.k], min: 0, max: 100, def: q.def, format: v => face.value(n.k, v),
      set: (v, id) => { face.put(n.k, v, id); show(); }, done: face.done,
      at: (ev, from) => { const r = el.getBoundingClientRect(), z = r.width / el.offsetWidth || 1;
        return n.drag((ev.clientX - from.x) / z * (ev.shiftKey ? 0.2 : 1), (ev.clientY - from.y) / z * (ev.shiftKey ? 0.2 : 1), from.v); } }, () => {});
    el.append(e);
    return { ...n, e };
  });
  function show() {
    if (w < 24 || ht < 24) return;
    if (tap?.refused && performance.now() - tap.refused > 1000) { tap.stop(); tap = null; }
    if (!tap) tap = taps(face, face.sheet.live.filter(k => made.kinds.includes(k)), made.hear);
    const word = tap.word(), time = performance.now();
    if (word && still.matches && time - drawnAt < 700) return; // (a person who asked for less motion: a figure now and then)
    drawnAt = time;
    const now = made.look(w, ht, word, track);
    if (now.html !== was) { was = now.html; art.innerHTML = `<svg xmlns="${NS}" width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}">${now.html}</svg>`; }
    for (const g of grips) {
      const at = now.at[g.role + g.k];
      g.e.hidden = !at; if (!at) continue;
      g.e.style.left = f1(clamp(at[0], 14, w - 14)) + 'px'; g.e.style.top = f1(clamp(at[1], 14, ht - 14)) + 'px';
      const v = face.p()[g.k]; if (g.v !== v) { g.v = v; g.e.sees(v, P.dragging); }
    }
    el.dataset.word = now.word;
    face.say?.(now.word, now.text);
  }
  const ro = new ResizeObserver(() => { w = el.clientWidth; ht = el.clientHeight; was = ''; show(); });
  ro.observe(el);
  const track = root.S88FxPictures ? root.S88FxPictures.track({ el, show, end() { ro.disconnect(); tap?.stop(); tap = null; } }) : { see: () => null, close() {} };
  el.close = () => { track.close(); };
  el.show = show;
  return el;
}

// ================================================================== one dip on its beat
const AXIS = 24;
function dipShape(face) {
  const { sheet } = face, k = id => sheet.params.find(q => q.id === id)?.k;
  const handles = sheet.picture.handles.map(q => ({ k: q.k, role: q.role })), FROM = -0.12, WIDE = 1.18, N = 260;
  const now = (over = {}) => { const p = face.p().slice(); for (const [i, v] of Object.entries(over)) p[+i] = v; return dip(sheet, p, face.bpm(), face.mix()); };
  let W = 1, H = 1, X = x => x, Y = y => y;
  for (const n of handles) n.drag = (dx, dy, v) => {
    const d = now({ [n.k]: v }), q = sheet.params[n.k];
    if (n.role === 'up') return knobAt(q, clamp(d.depth / Math.max(0.01, d.mix) + dy / H, 0, 1) * 100);
    if (n.role === 'across') return knobAt(q, clamp(d.back + dx / W * WIDE / (1 - d.fall), 0, 1) * 100);
    if (d.depth < 0.02) return v; // (nothing to bend)
    const y = clamp(d.curve / (1 + d.curve) * d.depth + dy / H, d.depth * 0.02, d.depth * 0.98) / d.depth;
    return knobAt(q, Math.log2(y / (1 - y)) / 0.04);
  };
  // ---- what is heard: the gains and the hits, each at its place in the song (in sixteenths)
  let ring = [], hits = [], clock = -1e9;
  function hear(kind, got) {
    if (got.at < clock - 0.5) { ring = []; hits = []; } // (it was started again, or went round)
    clock = got.at;
    if (kind === 'hits') hits = hits.concat(got.hits.map(q => [q.at, q.level])).slice(-24);
    if (kind !== 'gain' || !got.gr) return;
    const step = STEP(face.bpm()), n = got.gr.length;
    for (let i = 0; i < n; ++i) ring.push([got.at - (n - 1 - i) * step, Math.pow(10, got.gr[i] / 20)]);
  }
  /** where the note that is heard began, and the one before it */
  function starts(d) {
    const long = 4 * d.beats;
    if (!d.hits) { const n = Math.floor(clock / long); return [n * long, (n - 1) * long]; }
    return hits.length ? [hits[hits.length - 1][0], hits.length > 1 ? hits[hits.length - 2][0] : -1e9] : [];
  }
  /** the measured line: this note as far as it has come, and past there the one before */
  function heard(d, live) {
    const long = 4 * d.beats, [here, before] = starts(d), cols = new Array(N).fill(null); if (here == null) return cols;
    const shift = live ? d.fall * long : 0; // (live dip reaches bottom AHEAD after the beat's clock)
    const keep = Math.min(before === -1e9 ? here : before, here) - long * 0.2; while (ring.length > 20000 || (ring.length && ring[0][0] < keep)) ring.shift();
    const now = (clock - shift - here) / long, put = (x, g) => { const c = Math.round((x - FROM) / WIDE * (N - 1)); if (c >= 0 && c < N) cols[c] = cols[c] == null ? g : Math.min(cols[c], g); };
    for (const [p, g] of ring) { const x = (p - shift - here) / long, y = (p - shift - before) / long; if (x >= FROM) put(x, g); if (y > now && y <= FROM + WIDE) put(y, g); }
    return cols;
  }
  const secs = s => (s < 0.9995 ? Math.round(s * 1000) + ' ms' : f1(s) + ' s');
  function look(w, ht, word, track) {
    const small = face.small, foot = small ? 4 : AXIS, top = small ? 6 : 26, left = small ? 4 : 16, right = small ? 4 : 16;
    W = w - left - right; H = ht - top - foot; X = x => left + (x - FROM) / WIDE * W; Y = g => top + (1 - g) * H;
    const d = now(), out = [], at = {}, xs = Array.from({ length: N }, (_, i) => FROM + WIDE * i / (N - 1)), gain = xs.map(x => dipGain(d, x));
    // the grid: quarters of the note, and the beat itself
    for (let i = 1; i < 4; ++i) out.push(draw('path', { class: 'fs-grid', d: `M${f1(X(i / 4))} ${top}V${top + H}` }));
    out.push(draw('path', { class: 'fs-floor', d: `M${left} ${f1(Y(0))}H${w - right}` }));
    if (!small) for (const [g, t] of [[0.501, '−6 dB'], [0.251, '−12 dB']]) out.push(draw('path', { class: 'fs-grid', d: `M${f1(X(0))} ${f1(Y(g))}H${w - right}` }), words(X(0) - 8, Y(g) + 4, t, 'text-anchor="end"'));
    // what came in, what goes out, and between them what it does
    const shape = line(xs.map((x, i) => [X(x), Y(gain[i])]));
    out.push(draw('path', { class: 'fs-does', d: `${shape}L${f1(X(FROM + WIDE))} ${f1(Y(1))}L${f1(X(FROM))} ${f1(Y(1))}Z` }));
    // how far something may move it
    if (!small) for (const n of handles) {
      const reach = face.ghost(n.k); if (!reach) continue;
      const a = now({ [n.k]: reach[0] }), b = now({ [n.k]: reach[1] });
      out.push(draw('path', { class: 'fs-reach', d: line(xs.map(x => [X(x), Y(dipGain(a, x))])) + line(xs.slice().reverse().map(x => [X(x), Y(dipGain(b, x))])).replace('M', 'L') + 'Z' }));
    }
    const u = face.unit({ view: 'dip', turn: d.beats, hears: d.hits, odd: d.pattern > 1, depth: k('DEPTH') }), test = small || word ? null : track.see(u);
    if (word === 'live' || word === 'test') {
      const cols = heard(d, word === 'live'), far = Math.max(3, N / WIDE * STEP(face.bpm()) / 4 / d.beats * 1.6), runs = []; let run = null;
      cols.forEach((g, c) => { if (g == null) return; if (!run || c - run.c > far) runs.push(run = { c, pts: [] }); run.c = c; run.pts.push([X(xs[c]), Y(clamp(g, 0, 1))]); });
      out.push(draw('path', { class: 'fs-in', d: `M${left} ${f1(Y(1))}H${w - right}` }), draw('path', { class: 'fs-rule', d: shape }));
      const long = 4 * d.beats, [here, before] = starts(d);
      for (const [t, level] of hits) {
        const x = [(t - here) / long, (t - before) / long].find(v => v >= FROM && v <= FROM + WIDE); if (x == null) continue;
        out.push(draw('path', { class: 'fs-hit', d: `M${f1(X(x))} ${f1(Y(0))}V${f1(Y(clamp((db(level) + 48) / 48, 0.05, 1) * 0.5))}` }));
      }
      for (const r of runs) out.push(draw('path', { class: 'fs-out', d: line(r.pts) }));
    } else {
      out.push(draw('path', { class: 'fs-in', d: `M${left} ${f1(Y(1))}H${w - right}` }));
      out.push(draw('path', { class: 'fs-out', d: test ? line(test.gain.map((g, i) => [X(test.from + test.wide * i / (test.gain.length - 1)), Y(clamp(g, 0, 1))]).filter(q => q[0] >= left && q[0] <= w - right)) : shape }));
    }
    out.push(draw('path', { class: 'fs-beat', d: `M${f1(X(0))} ${top - (small ? 4 : 8)}V${top + H}` }));
    if (!small) {
      const say = [[0, d.hits ? msg('fxface-the-hit') : msg('fxface-the-beat')], [0.5, secs(d.note / 2)], [1, d.hits ? secs(d.note) : msg('fxface-next-at', { time: secs(d.note) })]];
      for (const [x, t] of say) out.push(words(clamp(X(x), left, w - right), ht - 7, t, `text-anchor="${x === 1 ? 'end' : x ? 'middle' : 'start'}"`));
      out.push(words(w - right, top - 9, msg('fxface-as-it-came-in'), 'text-anchor="end"'));
      if (d.depth < 0.9) out.push(words(w - right, Y(0) - 6, msg('fxface-silent'), 'text-anchor="end"'));
    }
    const mid = (d.hold + (1 - d.hold) / 2) * d.length, bottom = d.hold ? Math.min(d.hold * d.length * 0.5, 0.2) : 0;
    for (const n of handles) at[n.role + n.k] = n.role === 'up' ? [X(bottom), Y(1 - d.depth)] : n.role === 'across' ? [X(d.length), Y(1)] : [X(mid), Y(dipGain(d, mid))];
    const deep = d.depth > 0.995 ? msg('fxface-turns-it-off') : msg('fxface-turns-down', { level: f1(-db(1 - d.depth)) });
    const text = d.depth < 0.005 ? msg('fxface-does-nothing') : msg(d.lows ? 'fxface-dip-lows' : 'fxface-dip', { deep, time: secs(d.length * d.note) });
    return { html: out.join(''), at, text, word: word || (test ? 'test' : 'settings') };
  }
  return { handles, hear, look, kinds: ['gain', 'hits'] };
}

// ================================================================== the last bars of loudness, and the curve beside them
function loudShape(face) {
  const { sheet } = face, by = id => sheet.params.find(q => q.id === id), T = by('THRESHOLD'), R = by('RATIO'), LOW = -60, MADE = 60;
  const pic = sheet.picture.handles.map(q => ({ k: q.k, role: q.role })), side = (sheet.beside?.handles || []).map(q => ({ k: q.k, role: q.role + '.side' }));
  const handles = pic.concat(side), BARS = 2, val = (q, more = {}) => real(q, more[q.k] ?? face.p()[q.k] ?? q.def);
  let main = 1, H = 1, box = 1;
  for (const n of handles) n.drag = (dx, dy, v) => {
    const q = sheet.params[n.k];
    if (n.k === T?.k) return knobAt(q, real(q, v) - dy / H * -LOW);
    if (n.role === 'up.side') {
      const p0 = face.p().slice(); p0[n.k] = v;
      const mix = face.mix(), duck = !!face.duck?.(), yWant = clamp(compOut(sheet, p0, 0, mix, duck) - dy / box * (-LOW), LOW, 0);
      let lo = 0, hi = 100;
      for (let i = 0; i < 16; ++i) { const mid = (lo + hi) / 2; p0[n.k] = mid; if (compOut(sheet, p0, 0, mix, duck) > yWant) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    }
    return v + dx / Math.max(120, main * 0.45) * 100; // (a time is felt by its ratio, so its handle runs along its scale)
  };
  // ---- the ring of what was heard: [place, in, out, reduction]
  let ring = [], clock = 0;
  const reds = [];
  function hear(kind, got) {
    if (got.at < clock - 0.5) { ring = []; reds.length = 0; }
    clock = Math.max(got.at, got.at < clock - 0.5 ? 0 : clock); const s = STEP(face.bpm()), span = 16 * BARS;
    if (kind === 'gain' && got.gr) for (let i = 0; i < got.gr.length; ++i) reds.push([got.at - (got.gr.length - 1 - i) * s, got.gr[i]]);
    if (kind === 'level') for (let i = 0; i < got.in.length; ++i) ring.push([got.at - (got.in.length - 1 - i) * s, got.in[i], got.out[i]]);
    while (ring.length && ring[0][0] < clock - span) ring.shift();
    while (reds.length && reds[0][0] < clock - span) reds.shift();
  }
  /** the points of a ring at the width it is drawn: the loudest of each three pixels */
  const thin = (list, i, x, most) => { const o = []; let c = -1; for (const q of list) { const a = Math.round(x(q[0]) / 3); if (a !== c) { c = a; o.push([a * 3, q[i]]); } else if (most ? q[i] > o[o.length - 1][1] : q[i] < o[o.length - 1][1]) o[o.length - 1][1] = q[i]; } return o; };
  function look(w, ht, word, track) {
    const small = face.small, foot = small ? 4 : AXIS, top = small ? 6 : 12, left = small ? 4 : 40, gap = 34;
    const two = !small && sheet.beside && w > 520, stack = !small && sheet.beside && !two;
    H = ht - top - foot; box = two ? Math.min(H, w * 0.32) : stack ? Math.min(150, ht * 0.4) : 0;
    if (stack) H = ht - top - foot - box - gap - 6;
    main = two ? w - left - box - gap - 16 : w - left - (small ? 4 : 16);
    const X = f => left + f * main, Y = v => top + clamp(v / LOW, 0, 1) * H, out = [], at = {}, t = T ? val(T) : null;
    const u = face.unit({ view: 'loudness' }), live = word === 'live' || word === 'test', d = track.see(u) || (face.lastTest ?? null); if (d) face.lastTest = d;
    if (!small) for (const v of [0, -20, -40, -60]) { out.push(draw('path', { class: 'fs-grid', d: `M${left} ${f1(Y(v))}H${f1(left + main)}` })); out.push(words(left - 7, Y(v) + 4, v ? '−' + -v : '0 dB', 'text-anchor="end"')); }
    let a = [], b = [], g = [];
    if (live) { const x = p => X(1 - (clock - p) / (16 * BARS)); a = thin(ring, 1, x, true); b = thin(ring, 2, x, true); g = thin(reds, 1, x, false); }
    else if (d) { const x = i => X(i / (d.before.length - 1)); a = d.before.map((v, i) => [x(i), v]); b = d.after.map((v, i) => [x(i), v]); g = d.gr.map((v, i) => [x(i), v]); }
    const area = (pts, y0) => pts.length ? line(pts) + `L${f1(pts[pts.length - 1][0])} ${f1(y0)}L${f1(pts[0][0])} ${f1(y0)}Z` : 'M0 0', hang = v => top + clamp(-v / MADE, 0, 1) * H;
    out.push(draw('path', { class: 'fs-came', d: area(a.map(q => [q[0], Y(q[1])]), Y(LOW)) }));
    if (b.length) out.push(draw('path', { class: 'fs-out thin', d: line(b.map(q => [q[0], Y(q[1])])) }));
    if (g.length) out.push(draw('path', { class: 'fs-does strong', d: area(g.map(q => [q[0], hang(q[1])]), top) }));
    if (!small && b.length) out.push(words(left + 8, Y(LOW) - 8, msg('fxface-as-it-came-in')), words(left + main - 4, top + 14, msg('fxface-turned-down'), 'text-anchor="end"'));
    const most = g.reduce((m, q) => Math.min(m, q[1]), 0);
    if (T && !small) {
      const reach = face.ghost(T.k); if (reach) { const y0 = Y(val(T, { [T.k]: reach[1] })), y1 = Y(val(T, { [T.k]: reach[0] })); out.push(draw('rect', { class: 'fs-reach', x: left, y: f1(y0), width: f1(main), height: f1(y1 - y0) })); }
      out.push(draw('path', { class: 'fs-limit', d: `M${left} ${f1(Y(t))}H${f1(left + main)}` }));
      at['up' + T.k] = [left + main - 14, Y(t)];
    }
    if (!small) {
      const foots = live ? [[0, msg('fxface-bars-ago', { count: BARS }), 'start'], [1, msg('fxface-now'), 'end']] : [[0, msg('fxface-beat', { index: 1 }), 'start'], ...[1, 2, 3].map(i => [i / 4, String(i + 1), 'start'])];
      for (const [x, s, how] of foots) out.push(words(X(x), top + H + 17, s, `text-anchor="${how}"`));
      if (!live && d) { // (the slope of the first hit: how soon it is down, how long it takes to come back)
        const low = g.slice(0, 50).reduce((m, q, i) => (q[1] < g[m][1] ? i : m), 0), ms = x => x / 1000 / d.secs * main, A = by('ATTACK'), Z = by('RELEASE');
        const xa = X(0) + Math.max(12, ms(A ? val(A) : 0)), xr = xa + Math.max(34, ms(Z ? val(Z) : 0)), near = x => g.reduce((m, q) => (Math.abs(q[0] - x) < Math.abs(m[0] - x) ? q : m), g[low]);
        if (A) at[pic.find(n => n.k === A.k)?.role + A.k] = [xa, hang(near(xa)[1])];
        if (Z) at[pic.find(n => n.k === Z.k)?.role + Z.k] = [Math.min(xr, X(1)), hang(near(xr)[1])];
      }
    }
    if ((two || stack) && T && R) {
      const x0 = two ? w - 16 - box : left, y0 = two ? top + (H - box) / 2 : ht - foot - box, wide = two ? box : Math.min(w - left - 16, box * 1.6), px = v => x0 + (1 - v / LOW) * wide, py = v => y0 + clamp(v / LOW, 0, 1) * box;
      const pNow = face.p(), mix = face.mix(), duck = !!face.duck?.(), knee = v => compOut(sheet, pNow, v, mix, duck), vs = Array.from({ length: 61 }, (_, i) => LOW + i);
      out.push(draw('path', { class: 'fs-floor', d: `M${f1(x0)} ${f1(y0)}V${f1(y0 + box)}H${f1(x0 + wide)}` }), draw('path', { class: 'fs-in', d: `M${f1(px(LOW))} ${f1(py(LOW))}L${f1(px(0))} ${f1(py(0))}` }));
      out.push(draw('path', { class: 'fs-does', d: line(vs.map(v => [px(v), py(knee(v))])) + `L${f1(px(0))} ${f1(py(0))}Z` }), draw('path', { class: 'fs-out', d: line(vs.map(v => [px(v), py(knee(v))])) }), draw('path', { class: 'fs-limit', d: `M${f1(px(t))} ${f1(y0)}V${f1(y0 + box)}` }));
      const last = live && ring[ring.length - 1]; if (last && last[1] > LOW) out.push(draw('circle', { class: 'fs-ball', cx: f1(px(last[1])), cy: f1(py(last[2])), r: 5 }));
      out.push(words(x0, y0 + box + 17, msg('fxface-in-db')), words(x0 + 6, y0 + 12, msg('fxface-out-db')));
      at['up.side' + R.k] = [px(0), py(knee(0))];
    }
    const text = !g.length ? '' : most > -0.1 ? msg('fxface-nothing-loud-enough') : msg('fxface-loud', { level: f1(-most), attack: T && by('ATTACK') ? face.value(by('ATTACK').k) : '', release: by('RELEASE') ? face.value(by('RELEASE').k) : '' });
    return { html: out.join(''), at, text, word: word || (d ? 'test' : 'settings') };
  }
  return { handles, hear, look, kinds: ['level', 'gain'] };
}
const SHAPES = { dip: dipShape, loudness: loudShape };

const api = { dip, dipGain, dipDown, compOut, real, knobAt, markAt, beatsOf, view, taps, SHAPES };
root.S88FxShapes = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
