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
// `picture dip` is a contract, and so are the kinds that are made of parts (their head says what each asks).
// `picture dip`: The effect calls its settings DEPTH, LENGTH, EVERY, and where it has them BEND, HOLD,
// AHEAD, ON, PATTERN and LOWS. `picture loudness` asks for THRESHOLD, and takes RATIO, ATTACK and RELEASE.
(function (root) {
'use strict';
const msg = (id, args) => (root.S88L10n ? root.S88L10n.t(id, args) : id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const db = v => 20 * Math.log10(Math.max(1e-6, v));
const f1 = v => (Math.round(v * 10) / 10).toString();

// ================================================================== a setting's own units
/** a setting's value as it really is, from where its knob stands (0 to 100) */
const real = (q, v) => (q.scale === 'signedHz' ? Math.sign(v-50)*(2**(Math.abs(v-50)*.22)-1)
  : q.scale === 'exp' ? q.low * Math.pow(q.high / q.low, v / 100) : q.scale === 'switch' ? +(v >= 50)
  : q.scale === 'choice' ? q.low + Math.round(v / 100 * (q.high - q.low)) : q.low + v / 100 * (q.high - q.low));
/** where its knob stands, for a value */
const knobAt = (q, r) => clamp(q.scale === 'signedHz' ? 50+Math.sign(r)*Math.log2(1+Math.abs(r))/.22
  : q.scale === 'exp' ? 100 * Math.log(Math.max(1e-9, r) / q.low) / Math.log(q.high / q.low)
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

/** static compressor transfer curve in dB: soft 6 dB knee, auto-makeup at -12.6 dBFS (unless ducked), and parallel mix */
function compOut(sheet, p, v, mix = 100, duck = false) {
  const by = id => sheet.params.find(x => x.id === id), T = by('THRESHOLD'), R = by('RATIO');
  const t = T ? real(T, p[T.k] ?? T.def) : -24, ratio = R ? real(R, p[R.k] ?? R.def) : 4;
  const s = 1 - 1 / ratio;
  const cut = x => { const o = x - t; return o <= -3 ? 0 : o >= 3 ? -s * o : -s * (o + 3) * (o + 3) / 12; };
  const gr = cut(v), mk = duck ? 0 : -cut(-12.6), w = clamp(mix, 0, 100) / 100;
  const g = 1 + w * (Math.pow(10, (gr + mk) / 20) - 1);
  return v + db(Math.max(1e-6, g));
}

// ================================================================== what the engine says while it plays
/** the taps a picture asks for. `on` is called with (kind, what came). It says 'live', 'test' (a stand-in) or ''. The
 *  engine measures a few things at a time: `refused` is when it had no room for this one, to ask again later */
function taps(face, kinds, on) {
  const M = root.S88 || {}, stops = [], fresh = new Map(), start = performance.now();
  let refused = 0, active = true, input = -Infinity, key = -Infinity, clip = -Infinity, peak = -120;
  const stop = () => { active = false; fresh.clear(); for (const f of stops.splice(0)) f(); };
  // Hits are events, never a clock. A gap between hits is normal. A refused subscription
  // or one missing continuous stream invalidates the whole reading.
  const streams = kinds.filter(k => k !== 'hits');
  if (typeof M.watch === 'function' && face.place) for (const kind of kinds) {
    try {
      const release = M.watch(face.place, kind, d => {
        if (!active) return;
        if (!d.live) { fresh.delete(kind); return; }
        const time = performance.now();
        if (kind === 'level') {
          if (!d.in?.length || d.in.length !== d.out?.length) { fresh.delete(kind); return; }
          peak = Math.max(...d.in);
          if (peak > -90) input = time;
          if (d.key?.some(v => v > -90)) key = time;
          if (d.out.some(v => v >= 0)) clip = time;
        }
        if ((kind === 'gain' && !d.gr?.length) || (kind === 'pitch' && (!d.heard?.length || d.heard.length !== d.given?.length)) ||
            (kind === 'spectrum' && (!d.in?.length || !d.out?.length))) { fresh.delete(kind); return; }
        fresh.set(kind, time);
        on(kind, d);
      }, { hz: 30 });
      if (typeof release === 'function') stops.push(release);
      else throw new Error('watch');
    } catch { refused = performance.now() || 1; stop(); break; }
  }
  const word = () => active && streams.length && streams.every(k => performance.now() - (fresh.get(k) ?? -Infinity) < 200)
    ? (M.watch.fake ? 'test' : 'live') : '';
  function alerts(test) {
    const time = performance.now(), out = [];
    if (!word()) return refused || time - start > 300 ? [msg(test ? 'fxface-unavailable' : 'fxface-missing')] : [];
    if (!fresh.has('level')) return [];
    if (time - clip < 1200) out.push(msg('fxface-clipping'));
    if (face.needsKey?.() && M.transport?.playing && time - Math.max(start, key) > 1500) out.push(msg('fxface-no-trigger'));
    if (!face.small && face.sheet.picture.kind === 'loudness') {
      if (time - Math.max(start, input) > 600) out.push(msg('fxface-no-input'));
      else if (peak > -90) out.push(msg('fxface-input', { level: f1(peak) }));
    }
    return out;
  }
  return { refused, stop, word, alerts };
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

/** the levels of a small picture: a bar each, named, at its right. LEVELS: in dB, or null when nothing is measured */
const METERS = 58;
function meters(w, ht, levels) {
  const tall = ht - 24;
  return [msg('fxface-in'), msg('fxface-out')].map((name, i) => {
    const x = w - METERS + 6 + i * 28, full = levels ? tall * clamp(1 + levels[i] / 60, 0, 1) : 0;
    return draw('rect', { class: 'fs-meter', x, y: 4, width: 20, height: tall, rx: 4 }) +
      (full > 0.5 ? draw('rect', { class: i ? 'fs-meter-out' : 'fs-meter-in', x, y: f1(4 + tall - full), width: 20, height: f1(full), rx: 4 }) : '') +
      words(x + 10, ht - 5, name, 'text-anchor="middle"');
  }).join('');
}

/** face: { id, sheet, place, small, p(), bpm(), mix(), ghost(k) the reach of what moves a setting or null, unit(more)
 *  for the test engine, probe(kind, p) its own program run on a test (or null), key() the song's { root, tones }, put(k, value, dragId), done(), value(k, v) in words, say(word, text) } */
function view(face) {
  const P = root.S88Plain, { h } = P, kind = face.sheet.picture.kind, made = face.sheet.lab ? root.S88Labs.shape(face) : SHAPES[kind](face);
  const art = h('div', { class: 'fs-art', 'aria-hidden': 'true' });
  const el = h('div', { class: 'fs fs-' + kind + ' fam-' + (face.sheet.family || 'none') + (face.small ? ' fs-small' : '') + (made.two ? ' fs-two' : '') }, art);
  let w = 0, ht = 0, was = '', tap = null, visible = !root.IntersectionObserver, ended = false, trigger = '';
  let levels = null, frozen = '', idle = '';
  const release = () => {
    if (tap) { tap.stop(); made.reset?.(); idle = ''; }
    tap = levels = null;
  };
  const visibility = () => {
    if (doc.hidden || !visible) { made.stop?.(); release(); track.pause?.(); } else show(true);
  };
  const doc = root.document;
  const io = root.IntersectionObserver && new root.IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    visibility();
  });
  io?.observe(el);
  doc.addEventListener('visibilitychange', visibility);
  // each handle is a slider of its own, so a keyboard has one for every setting
  const grips = face.small ? [] : made.handles.map(n => {
    const q = face.sheet.params[n.k], e = h('div', { class: 'fs-grip', 'data-k': 'pic.' + face.id + '.' + q.id + (n.role.endsWith('.side') ? '.side' : n.role==='low' || n.role==='high' ? '.'+n.role : ''), 'data-song': face.id + '.p.' + n.k });
    if (n.part!=null) {
      e.addEventListener('pointerdown',()=>face.choose(n.part));
      e.addEventListener('focus',()=>face.choose(n.part));
    }
    e.append(h('i'));
    if (n.bind) n.bind(e, el, show);
    else P.valued(e, { label: n.label || q.label, value: face.p()[n.k], min: 0, max: 100, def: q.def, format: v => face.value(n.k, v),
      set: (v, id) => { face.put(n.k, v, id); show(); }, done: face.done,
      at: (ev, from) => { const r = el.getBoundingClientRect(), z = r.width / el.offsetWidth || 1;
        return n.drag((ev.clientX - from.x) / z * (ev.shiftKey ? 0.2 : 1), (ev.clientY - from.y) / z * (ev.shiftKey ? 0.2 : 1), from.v); } }, () => {});
    el.append(e);
    return { ...n, e };
  });
  function show(force = false) {
    if (ended || !visible || doc.hidden || !el.isConnected || w < 24 || ht < 24) { release(); return; }
    if (still.matches) {
      const key = JSON.stringify([w, ht, face.p(), face.mix(), face.bpm(), face.key(), face.trigger()]);
      if (!force && key === frozen) return;
      frozen = key;
    } else frozen = '';
    const measuring = !!face.place && !still.matches && face.measuring(), route = face.trigger().join('.');
    if (!measuring || trigger !== route || (tap?.refused && performance.now() - tap.refused > 1000)) release();
    trigger = route;
    if (!tap && measuring) {
      const kinds = face.small ? ['level'] : [...new Set([...face.sheet.live.filter(k => made.kinds.includes(k)), 'level'])];
      tap = taps(face, kinds, (kind, d) => {
        if (face.small) levels = [Math.max(...d.in), Math.max(...d.out)];
        else made.hear(kind, d);
      });
    }
    const word = tap?.word() || '';
    // The shared clock still polls stopped faces. Leave a settled picture
    // alone until a reading, a setting or the state of the taps changes.
    const alerts = tap?.alerts(word === 'test') || [];
    if (made.kinds.includes('spectrum')) {
      const moving = !face.small && made.moving(word);
      const key = moving ? '' : JSON.stringify([w, ht, word, levels, alerts, face.p(),
        face.mix(), face.bpm(), route, face.selected?.(), face.other?.(), face.cleared?.(),
        !face.small && made.meterRow?.(word)]);
      if (!force && key && key === idle) return;
      idle = key;
    }
    // (a small one is always the shape of the settings, still, with how loud it is before and after at its side)
    const side = face.small && w >= 120 ? METERS : 0, now = made.look(w - side, ht, face.small ? '' : word, track);
    if (face.small) now.word = !word ? 'settings' : word === 'live' && levels && Math.max(...levels) < -60 ? 'settings' : word;
    if (side) now.html += meters(w, ht, word && levels);
    if (now.html !== was) { was = now.html; art.innerHTML = `<svg xmlns="${NS}" width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}">${now.html}</svg>`; }
    for (const g of grips) {
      const at = now.at[g.role + g.k];
      g.e.hidden = !at; if (!at) continue;
      g.e.style.left = f1(clamp(at[0], 14, w - 14)) + 'px'; g.e.style.top = f1(clamp(at[1], 14, ht - 14)) + 'px';
      if (g.bind) { g.e.sees(); continue; }
      const v = face.p()[g.k]; if (g.v !== v) { g.v = v; g.e.sees(v, P.dragging); }
    }
    el.dataset.word = now.word;
    face.say?.(now.word, now.text, now.side, alerts);
  }
  made.mount?.(el);
  const ro = new ResizeObserver(() => { w = el.clientWidth; ht = el.clientHeight; was = ''; show(); });
  ro.observe(el);
  const track = root.S88FxPictures ? root.S88FxPictures.track({ el, show, id: 'face.' + face.id, end() {
    ended = true; made.stop?.(); ro.disconnect(); io?.disconnect(); doc.removeEventListener('visibilitychange', visibility); release();
  } }) : { see: () => null, close() {} };
  el.close = () => { track.close(); };
  el.show = () => show(true);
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
    if (kind === 'level') return;
    if (got.at < clock - 0.5) { ring = []; hits = []; } // (it was started again, or went round)
    clock = got.at;
    if (ring.length > 20000) ring.splice(0, ring.length - 20000);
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
    if (d.hits && (!hits.length || clock - hits[hits.length - 1][0] > Math.max(8, 4 * d.beats))) word = '';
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
  return { handles, hear, look, kinds: ['gain', 'hits'], reset() { ring = []; hits = []; clock = -1e9; } };
}

// ================================================================== the last bars of loudness, and the curve beside them
function loudShape(face) {
  const { sheet } = face, by = id => sheet.params.find(q => q.id === id), T = by('THRESHOLD'), R = by('RATIO'), LOW = -60, MADE = 60;
  const pic = sheet.picture.handles.map(q => ({ k: q.k, role: q.role })), side = (sheet.beside?.handles || []).map(q => ({ k: q.k, role: q.role + '.side' }));
  const handles = pic.concat(side), BARS = 2, val = (q, more = {}) => real(q, more[q.k] ?? face.p()[q.k] ?? q.def);
  let main = 1, H = 1, box = 1, curveWidth = 1;
  for (const n of handles) n.drag = (dx, dy, v) => {
    const q = sheet.params[n.k];
    if (n.role === 'across.side') return knobAt(q, real(q, v) + dx / curveWidth * -LOW);
    if (n.k === T?.k) return knobAt(q, real(q, v) - dy / H * -LOW);
    if (n.role === 'up.side') {
      const p0 = face.p().slice(); p0[n.k] = v;
      const mix = face.mix(), duck = !!face.duck?.(), yWant = clamp(compOut(sheet, p0, 0, mix, duck) - dy / box * (-LOW), LOW, 0);
      let lo = 0, hi = 100;
      for (let i = 0; i < 16; ++i) { const mid = (lo + hi) / 2; p0[n.k] = mid; if (compOut(sheet, p0, 0, mix, duck) > yWant) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    }
    return v + dx / Math.max(1, main * 0.32) * 100; // (a time is felt by its ratio, so its handle runs along its scale)
  };
  // ---- the ring of what was heard: [place, in, out, reduction]
  let ring = [], clock = 0;
  const reds = [];
  function hear(kind, got) {
    if (got.at < clock - 0.5) { ring = []; reds.length = 0; }
    clock = Math.max(got.at, got.at < clock - 0.5 ? 0 : clock); const s = STEP(face.bpm()), span = 16 * BARS;
    if (kind === 'gain' && got.gr) for (let i = 0; i < got.gr.length; ++i) reds.push([got.at - (got.gr.length - 1 - i) * s, got.gr[i]]);
    if (kind === 'level') for (let i = 0; i < got.in.length; ++i) ring.push([got.at - (got.in.length - 1 - i) * s, got.in[i], got.out[i]]);
    for (const list of [ring, reds]) {
      let first = Math.max(0, list.length - 32000);
      while (first < list.length && list[first][0] < clock - span) ++first;
      if (first) list.splice(0, first);
    }
  }
  /** the points of a ring at the width it is drawn: the loudest of each three pixels */
  const thin = (list, i, x, most) => { const o = []; let c = null; for (const q of list) { const a = Math.round(x(q[0]) / 3); if (a !== c) { c = a; o.push([a * 3, q[i]]); } else if (most ? q[i] > o[o.length - 1][1] : q[i] < o[o.length - 1][1]) o[o.length - 1][1] = q[i]; } return o; };
  function look(w, ht, word, track) {
    const small = face.small, foot = small ? 4 : AXIS, top = small ? 6 : 12, left = small ? 4 : 40, gap = 34;
    const two = !small && sheet.beside && w > 520, stack = !small && sheet.beside && !two;
    H = ht - top - foot; box = two ? Math.min(H, w * 0.32) : stack ? Math.min(150, ht * 0.4) : 0;
    if (stack) H = ht - top - foot - box - gap - 6;
    main = two ? w - left - box - gap - 16 : w - left - (small ? 4 : 16);
    const X = f => left + f * main, Y = v => top + clamp(v / LOW, 0, 1) * H, out = [], at = {}, t = T ? val(T) : null;
    const u = face.unit({ view: 'loudness' }), live = word === 'live' || word === 'test', d = live || face.duck?.() ? null : track.see(u);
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
      if (g.length) {
        // A time handle always lands on a measured reduction. Keep the two grips apart.
        const a = by('ATTACK'), z = by('RELEASE'), y = x => hang(g.reduce((m, q) => Math.abs(q[0] - x) < Math.abs(m[0] - x) ? q : m)[1]);
        const x = q => X(0.06 + (q === z ? 0.43 : 0) + (face.p()[q.k] ?? q.def) * 0.32 / 100);
        for (const q of [a, z]) if (q) at[pic.find(n => n.k === q.k)?.role + q.k] = [x(q), y(x(q))];
      }
    }
    if ((two || stack) && T && R) {
      const x0 = two ? w - 16 - box : left, y0 = two ? top + (H - box) / 2 : ht - foot - box, wide = two ? box : Math.min(w - left - 16, box * 1.6), px = v => x0 + (1 - v / LOW) * wide, py = v => y0 + clamp(v / LOW, 0, 1) * box;
      const pNow = face.p(), mix = face.mix(), duck = !!face.duck?.(), knee = v => compOut(sheet, pNow, v, mix, duck), vs = Array.from({ length: 61 }, (_, i) => LOW + i);
      out.push(draw('path', { class: 'fs-floor', d: `M${f1(x0)} ${f1(y0)}V${f1(y0 + box)}H${f1(x0 + wide)}` }), draw('path', { class: 'fs-in', d: `M${f1(px(LOW))} ${f1(py(LOW))}L${f1(px(0))} ${f1(py(0))}` }));
      out.push(draw('path', { class: 'fs-does', d: line(vs.map(v => [px(v), py(knee(v))])) + `L${f1(px(0))} ${f1(py(0))}Z` }), draw('path', { class: 'fs-out', d: line(vs.map(v => [px(v), py(knee(v))])) }), draw('path', { class: 'fs-limit', d: `M${f1(px(t))} ${f1(y0)}V${f1(y0 + box)}` }));
      const last = live && ring[ring.length - 1]; if (last && last[1] > LOW) out.push(draw('circle', { class: 'fs-ball', cx: f1(px(last[1])), cy: f1(py(last[2])), r: 5 }));
      for (const v of [-60, -30, 0]) {
        const x = px(v), y = py(v);
        out.push(draw('path', { class: 'fs-grid', d: 'M' + x + ' ' + (y0 + box) + 'v4M' + x0 + ' ' + y + 'h-4' }));
        out.push(words(x0 - 6, y + 4, String(v), 'text-anchor="end"'));
        if (v !== -30) out.push(words(x, y0 + box + 17, String(v), 'text-anchor="' + (v ? 'start' : 'end') + '"'));
      }
      out.push(words(px(-30), y0 + box + 17, msg('fxface-in-db'), 'text-anchor="middle"'), words(x0 + 6, y0 + 12, msg('fxface-out-db')));
      curveWidth = wide;
      // The knee is centred on Threshold. Keep its grip away from the ratio grip at the top right.
      const kx = px(t), ky = py(knee(t)), ry = py(knee(0));
      if (Math.hypot(px(0) - kx, ry - ky) >= 44) at['across.side' + T.k] = [kx, ky];
      at['up.side' + R.k] = [px(0), ry];
    }
    const text = !g.length ? '' : most > -0.1 ? msg('fxface-nothing-loud-enough') : msg('fxface-loud', { level: f1(-most), attack: T && by('ATTACK') ? face.value(by('ATTACK').k) : '', release: by('RELEASE') ? face.value(by('RELEASE').k) : '' });
    return { html: out.join(''), at, text, side: (two || stack) ? 'settings' : '', word: word || (d ? 'test' : 'settings') };
  }
  return { handles, hear, look, kinds: ['level', 'gain'], reset() { ring = []; reds.length = clock = 0; } };
}
// ================================================================== a picture made of parts
// One part is one drawing in a box of its own, with its handles. A picture is one part, or two side by side (one over the
// other on a phone): the first by the `picture` line, the second by `beside`. What each asks of an effect:
//   curve      nothing: the effect's own program is run (S88Effect.probe). One without a program is measured (fx-measure.js)
//   harmonics  the same. A handle `across` stands at its setting's own place, in Hz
//   filter     CUTOFF in Hz, EMPHASIS 0 to 10. If it has them CONTOUR in octaves. A ladder of four stages
//   contour    ATTACK, DECAY in seconds, SUSTAIN in %. If it has them LET_GO, and LOUD_ATTACK, LOUD_DECAY, LOUD_SUSTAIN
//   notes      SPEED in ms, AMOUNT and EASE in %, ROOT and SCALE by the tables of PITCH FIX
/** the setting that puts something d pixels from where it is. It never runs faster than a knob would, where a drawing is too
 *  tight for a finger. place(v) is where the thing stands @param {(v: number) => number} place @param {number} v @param {number} d */
function chase(place, v, d) {
  if (!d) return v;
  const way = Math.sign(place(Math.min(100, v + 5)) - place(Math.max(0, v - 5))) * Math.sign(d);
  if (!way) return v;
  const want = place(v) + d, far = clamp(v + way * Math.abs(d) * 0.7, 0, 100), short = x => (place(x) - want) * Math.sign(d) < 0;
  if (short(far)) return far;
  let a = v, b = far;
  while (Math.abs(b - a) > 0.4) { const m = (a + b) / 2; if (short(m)) a = m; else b = m; }
  return b;
}
const LOWHZ = 20, HIGHHZ = 20000;
/** the pitch of a part's box: hertz to pixels, an octave as wide as the next */
const alongHz = box => f => box.x + Math.log(clamp(f, LOWHZ, HIGHHZ) / LOWHZ) / Math.log(HIGHHZ / LOWHZ) * box.w;
const hzWord = f => (f >= 1000 ? f1(f / 1000) + ' kHz' : Math.round(f) + ' Hz');
/** the grid of a part in hertz, with its words under it */
function gridHz(box, X, small) {
  const out = [];
  for (const f of [100, 1000, 10000]) {
    out.push(draw('path', { class: 'fs-grid', d: `M${f1(X(f))} ${box.y}V${f1(box.y + box.h)}` }));
    if (!small) out.push(words(X(f), box.y + box.h + 17, hzWord(f), 'text-anchor="middle"'));
  }
  return out;
}
/** WHAT IS HEARD, AS AN EYE CAN FOLLOW IT: short notes would make a spectrum jump up and vanish many times a second. It rises over a few
 *  frames and sinks slowly until it is below the floor of this particular picture. */
const RISE = 70, FALL = 420;
function followed(floor = -90) {
  const low = -96;
  let to = null, now = null, at = 0, came = 0, moving = false;
  return {
    hear(list) {
      if (!list.some(v => v > floor)) {
        if (to) { to = null; moving = true; }
        return;
      }
      came = performance.now();
      if (now?.length !== list.length) {
        now = Array(list.length).fill(low);
        at = came;
      }
      // Tap buffers are reused. Keep our own target, even between frames.
      if (!to || to.length !== list.length) to = Array(list.length);
      for (let i = 0; i < list.length; ++i) {
        const v = Math.max(low, list[i]);
        if (to[i] !== v) moving = true;
        to[i] = v;
      }
    },
    moving: () => moving || !!to && performance.now() - came > 200,
    /** Freeze armed in silence waits for the first sound. */
    see(freeze = false) {
      if (!now) return null;
      const time = performance.now(), dt = clamp(time - at, 0, 100);
      at = time;
      if (time - came > 200) to = null;
      if (freeze && to && !now.some(v => v > floor)) now = to.slice();
      const up = 1 - Math.exp(-dt / RISE), down = 1 - Math.exp(-dt / FALL);
      moving = false;
      for (let i = 0; i < now.length; ++i) {
        const goal = to ? to[i] : low, diff = goal - now[i];
        if (Math.abs(diff) < .01) now[i] = goal;
        else {
          moving = true;
          now[i] += diff * (diff > 0 ? up : down);
        }
      }
      if (!to && !now.some(v => v > floor)) { now = null; moving = false; }
      return now;
    },
    end() { now = to = null; moving = false; }
  };
}
/** a spectrum from the engine (96 bands from 20 Hz to 20 kHz) as points */
const bands = (list, X, Y) => Array.from(list, (v, i) => [X(LOWHZ * Math.pow(1000, (i + 0.5) / list.length)), Y(v)]);
const under = (pts, y) => (pts.length ? line(pts) + `L${f1(pts[pts.length - 1][0])} ${f1(y)}L${f1(pts[0][0])} ${f1(y)}Z` : 'M0 0');
const byId = face => id => face.sheet.params.find(q => q.id === id);
const partHandles = lay => lay.handles.map(q => ({ k: q.k, role: q.role }));

// ---- what comes in against what goes out
/** where the curve has bent 1 dB off its first slope, on the upper half: 0 to 1, or null */
function bendOf(d) {
  const mid = d.x.length >> 1, slope = (d.y[mid + 1] - d.y[mid - 1]) / (d.x[mid + 1] - d.x[mid - 1]);
  for (let i = mid + 1; i < d.x.length; ++i) if (d.y[i] < slope * d.x[i] * 0.891) return d.x[i];
  return null;
}
/** the input at which the upper half has come to most of its height: where a finger takes hold of the bend */
function shoulderOf(d) {
  const mid = d.x.length >> 1, y0 = d.y[mid], up = d.y.slice(mid).reduce((a, b) => Math.max(a, b - y0), 1e-6) * 0.72;
  for (let i = mid + 1; i < d.x.length; ++i) {
    const a = d.y[i - 1] - y0, b = d.y[i] - y0;
    if (b >= up) { const f = (up - a) / Math.max(1e-9, b - a); return [d.x[i - 1] + f * (d.x[i] - d.x[i - 1]), y0 + up]; }
  }
  return [1, d.y[d.y.length - 1]];
}
function curvePart(face, lay) {
  const handles = partHandles(lay);
  let X = x => x, Y = y => y, loud = -120, fall = 0, shown = -60;
  const level = () => Math.max(-60, loud);
  const at = more => { const p = face.p().slice(); for (const [k, v] of Object.entries(more || {})) p[+k] = Math.round(v); return face.probe('transfer', p); };
  for (const n of handles) n.drag = (dx, dy, v) => (n.role === 'across' ? chase(q => X(shoulderOf(at({ [n.k]: q }))[0]), v, dx)
    : chase(q => { const d = at({ [n.k]: q }); return Y(d.y[d.y.length - 1]); }, v, dy));
  function hear(kind, got) {
    if (kind !== 'level' || !got.in.length) return;
    let top = -120; for (const v of got.in) top = Math.max(top, v);
    const time = performance.now(), secs = Math.min(1, (time - fall) / 1000); fall = time;
    loud = Math.max(top, loud - 24 * secs); // (the loudest of the last moment, falling as a meter does)
  }
  function look(box, word, track) {
    shown = level();
    const out = [], spots = {}, small = face.small, d = at() || track.see(face.unit({ view: 'transfer' }));
    if (!d) return { html: out, at: spots, text: '', word: 'settings' };
    const tall = d.y.reduce((a, v) => Math.max(a, Math.abs(v)), 0), top = [1, 1.5, 2, 3].find(v => v >= tall) || 3;
    X = x => box.x + (x + 1) / 2 * box.w; Y = y => box.y + (1 - clamp(y / top, -1, 1)) / 2 * box.h;
    out.push(draw('path', { class: 'fs-floor', d: `M${box.x} ${f1(Y(0))}H${f1(box.x + box.w)}M${f1(X(0))} ${box.y}V${f1(box.y + box.h)}` }));
    if (!small) for (const s of [-1, 1]) out.push(draw('path', { class: 'fs-grid', d: `M${f1(X(s * 0.251))} ${box.y}V${f1(box.y + box.h)}` }));
    out.push(draw('path', { class: 'fs-in', d: line([[X(-1), Y(-1)], [X(1), Y(1)]]) }));
    const pts = d.x.map((x, i) => [X(x), Y(d.y[i])]), live = (word === 'live' || word === 'test') && loud > -60; // (in silence it shows its settings)
    out.push(draw('path', { class: 'fs-does', d: line(pts) + line([[X(1), Y(1)], [X(-1), Y(-1)]]).replace('M', 'L') + 'Z' }));
    if (!small) for (const n of handles) {
      const reach = face.ghost(n.k); if (!reach) continue;
      const [a, b] = reach.map(v => at({ [n.k]: v })); if (!a) continue;
      out.push(draw('path', { class: 'fs-reach', d: line(a.x.map((x, i) => [X(x), Y(a.y[i])])) + line(b.x.map((x, i) => [X(x), Y(b.y[i])]).reverse()).replace('M', 'L') + 'Z' }));
    }
    if (live) { // (the part of the curve the sound is on now)
      const a = Math.min(1, Math.pow(10, loud / 20)), read = x => { const f = clamp((x + 1) / 2 * (d.x.length - 1), 0, d.x.length - 1.001), i = Math.floor(f); return d.y[i] + (f - i) * (d.y[i + 1] - d.y[i]); };
      const on = [[-a, read(-a)], ...d.x.map((x, i) => [x, d.y[i]]).filter(q => Math.abs(q[0]) < a), [a, read(a)]];
      out.push(draw('path', { class: 'fs-rule', d: line(pts) }), draw('path', { class: 'fs-out fat', d: line(on.map(q => [X(q[0]), Y(q[1])])) }));
      if (!small) for (const x of [-a, a]) out.push(draw('circle', { class: 'fs-ball', cx: f1(X(x)), cy: f1(Y(read(x))), r: 5 }));
    } else out.push(draw('path', { class: 'fs-out', d: line(pts) }));
    if (!small) {
      out.push(words(X(1), Y(0) + 16, msg('fxface-in-db'), 'text-anchor="end"'), words(X(0) + 7, box.y + 11, msg('fxface-out-db')));
      out.push(words(X(0.251) , box.y + box.h + 17, '−12 dB', 'text-anchor="middle"'), words(X(1), box.y + box.h + 17, '0 dB', 'text-anchor="end"'));
    }
    for (const n of handles) { const q = n.role === 'across' ? shoulderOf(d) : [1, d.y[d.y.length - 1]]; spots[n.role + n.k] = [X(q[0]), Y(q[1])]; }
    const bend = bendOf(d), end = d.y[d.y.length - 1], low = -d.y[0], odd = Math.abs(end - low) > 0.04 * Math.max(end, low);
    const text = bend == null ? msg('fxface-curve-straight') : msg(odd ? 'fxface-curve-lopsided' : 'fxface-curve', { level: '−' + Math.round(-db(bend)) });
    return { html: out, at: spots, text, word: live ? word : d.sr ? 'test' : 'settings' };
  }
  return { handles, hear, look, kinds: ['level'],
    moving: word => word && level() !== shown, reset() { loud = -120; } };
}

// ---- what it adds over one low note, or over the sound as it plays
function harmonicsPart(face, lay) {
  const handles = partHandles(lay), LOW = -72;
  let X = x => x, wide = 1;
  const cameNow = followed(LOW), gaveNow = followed(LOW);
  for (const n of handles) n.drag = (dx, dy, v) => { const q = face.sheet.params[n.k]; return knobAt(q, clamp(real(q, v) * Math.pow(1000, dx / wide), q.low, q.high)); };
  function hear(kind, got) {
    if (kind !== 'spectrum') return;
    cameNow.hear(got.in); gaveNow.hear(got.out);
  }
  function look(box, word, track) {
    const came = cameNow.see(), gave = gaveNow.see(), out = [], spots = {}, live = gave?.some(v => v > LOW), small = face.small;
    X = alongHz(box); wide = box.w; const Y = v => box.y + clamp(v / LOW, 0, 1) * box.h, foot = box.y + box.h;
    const d = live ? null : face.probe('harmonics', face.p()) || track.see(face.unit({ view: 'harmonics' }));
    out.push(...gridHz(box, X, small), draw('path', { class: 'fs-floor', d: `M${box.x} ${f1(foot)}H${f1(box.x + box.w)}` }));
    if (!small) for (const v of [-24, -48]) out.push(draw('path', { class: 'fs-grid', d: `M${f1(box.x)} ${f1(Y(v))}H${f1(box.x + box.w)}` }), words(box.x - 5, Y(v) + 4, '−' + -v, 'text-anchor="end"'));
    if (live) {
      const a = bands(came || [], X, Y), b = bands(gave, X, Y);
      out.push(draw('path', { class: 'fs-does', d: under(b, foot) }), draw('path', { class: 'fs-came', d: under(a, foot) }), draw('path', { class: 'fs-out thin', d: line(b) }));
      out.push(words(box.x, box.y + 11, msg('fxface-what-it-adds')));
    } else if (d) {
      const stems = d.db.map((v, i) => [X(d.base * (i + 1)), Y(v)]).filter(q => q[1] < foot - 0.5);
      out.push(draw('path', { class: 'fs-stem', d: stems.map(q => `M${f1(q[0])} ${f1(foot)}V${f1(q[1])}`).join('') }));
      out.push(draw('path', { class: 'fs-stem was', d: `M${f1(X(d.base) - 4)} ${f1(foot)}V${f1(Y(d.came))}` }));
      out.push(words(box.x, box.y + 11, msg('fxface-one-low-note', { hz: hzWord(d.base) })));
    }
    for (const n of handles) {
      const q = face.sheet.params[n.k], x = X(real(q, face.p()[n.k] ?? q.def));
      out.push(draw('path', { class: 'fs-limit', d: `M${f1(x)} ${f1(box.y + 18)}V${f1(foot)}` })); spots[n.role + n.k] = [x, box.y + box.h * 0.3];
    }
    return { html: out, at: spots, text: '', word: live ? word || 'settings' : d && !d.sr ? 'test' : 'settings' };
  }
  return { handles, hear, look, kinds: ['spectrum'],
    moving: () => cameNow.moving() || gaveNow.moving(),
    reset() { cameNow.end(); gaveNow.end(); } };
}

// ---- a filter of four stages that sings, and how far a note opens it
/** the round trip of a ladder, by how far its resonance is turned: it sings by itself from 4, which is 7.1 on its dial */
const ladderLoop = e => 4.24 * Math.pow(Math.max(1e-4, e / 7.5), 1.2);
/** how loud a ladder lets a frequency through, in dB @param {number} f @param {number} cut in Hz @param {number} loop */
function ladder(f, cut, loop) {
  // four stages of one pole, the last leaning on what it plays into, and a loop that lets go of the very lowest
  const x = f / cut, lean = 25 / cut;
  let re = 1, im = 0;
  for (let i = 0; i < 4; ++i) { const a = 1 + (i === 3 ? lean : 0), m = a * a + x * x, r = (re * a + im * x) / m; im = (im * a - re * x) / m; re = r; }
  const low = f / 15, m = 1 + low * low, hr = low * low / m, hi = low / m; // (the loop's own high-pass, at 15 Hz)
  const br = 1 + loop * (re * hr - im * hi), bi = loop * (re * hi + im * hr);
  return 10 * Math.log10(Math.max(1e-12, (re * re + im * im) / Math.max(1e-6, br * br + bi * bi)));
}
function filterPart(face, lay) {
  const handles = partHandles(lay), by = byId(face), C = by('CUTOFF'), E = by('EMPHASIS'), O = by('CONTOUR'), TOP = 24, LOW = -48;
  const val = (q, more) => (q ? real(q, more?.[q.k] ?? face.p()[q.k] ?? q.def) : 0);
  const make = more => { const cut = val(C, more), open = Math.min(32000, cut * Math.pow(2, val(O, more))); return { cut, open, loop: ladderLoop(val(E, more)) }; };
  let X = x => x, Y = y => y;
  const coming = followed(-84);
  const peak = more => { const d = make(more); return ladder(d.cut, d.cut, d.loop); }; // (right at the cutoff, on the curve)
  for (const n of handles) n.drag = (dx, dy, v) => (n.k === C.k ? chase(q => X(make({ [n.k]: q }).cut), v, dx)
    : n.k === O?.k ? chase(q => X(make({ [n.k]: q }).open), v, dx) : chase(q => Y(peak({ [n.k]: q })), v, dy));
  function hear(kind, got) { if (kind === 'spectrum') coming.hear(got.in); }
  function look(box, word) {
    const heard = coming.see(), out = [], spots = {}, small = face.small, d = make(), foot = box.y + box.h, N = 160;
    X = alongHz(box); Y = v => box.y + clamp((TOP - v) / (TOP - LOW), 0, 1) * box.h;
    out.push(...gridHz(box, X, small));
    if (!small) for (const v of [12, 0, -12, -24, -36]) out.push(draw('path', { class: 'fs-grid', d: `M${box.x} ${f1(Y(v))}H${f1(box.x + box.w)}` }), words(box.x - 7, Y(v) + 4, v > 0 ? '+' + v : v ? '−' + -v : '0 dB', 'text-anchor="end"'));
    out.push(draw('path', { class: 'fs-floor', d: `M${box.x} ${f1(foot)}H${f1(box.x + box.w)}` }));
    const hz = Array.from({ length: N }, (_, i) => LOWHZ * Math.pow(1000, i / (N - 1))).concat(d.cut * 0.97, d.open * 0.97).filter(f => f <= HIGHHZ).sort((a, b) => a - b);
    const shape = (cut, loop) => hz.map(f => [X(f), Y(ladder(f, cut, loop))]);
    if (heard) out.push(draw('path', { class: 'fs-came', d: under(bands(heard, X, v => box.y + clamp(v / -84, 0, 1) * box.h), foot) }));
    const shut = shape(d.cut, d.loop);
    if (d.open > d.cut * 1.02) { const wide = shape(d.open, d.loop); out.push(draw('path', { class: 'fs-does', d: line(shut) + line(wide.slice().reverse()).replace('M', 'L') + 'Z' }), draw('path', { class: 'fs-rule', d: line(wide) })); }
    if (!small) for (const n of handles) {
      const reach = face.ghost(n.k); if (!reach) continue; const [a, b] = reach.map(v => make({ [n.k]: v }));
      out.push(draw('path', { class: 'fs-reach', d: line(shape(a.cut, a.loop)) + line(shape(b.cut, b.loop).reverse()).replace('M', 'L') + 'Z' }));
    }
    out.push(draw('path', { class: 'fs-out', d: line(shut) }));
    for (const n of handles) spots[n.role + n.k] = n.k === C.k ? [X(d.cut), Y(-30)] : n.k === O?.k ? [X(d.open), Y(-12)] : [X(d.cut), Y(peak())];
    if (!small) {
      const line2 = (x, y) => draw('path', { class: 'fs-limit', d: `M${f1(x)} ${f1(y)}V${f1(foot)}` });
      out.push(line2(X(d.cut), Y(-30)));
      if (O && d.open > d.cut * 1.3) out.push(words(clamp(X(d.open), box.x + 60, box.x + box.w - 4), Y(-12) - 24, msg('fxface-as-a-note-starts'), 'text-anchor="end"'));
    }
    const sings = d.loop >= 4, text = sings ? msg('fxface-filter-sings', { hz: hzWord(d.cut) }) : O && d.open > d.cut * 1.02 ? msg('fxface-filter-opens', { hz: hzWord(d.cut), open: hzWord(Math.min(d.open, HIGHHZ)) }) : msg('fxface-filter', { hz: hzWord(d.cut) });
    return { html: out, at: spots, text, word: 'settings' };
  }
  return { handles, hear, look, kinds: ['spectrum'],
    moving: coming.moving, reset: coming.end };
}

// ---- what a note does over its own time: up, back to where it holds, and away once the key is let go
/** how far up a contour is, t seconds after the key went down. It climbs as a capacitor charges, aiming past the top
 *  @param {number} t @param {{ attack: number, decay: number, sustain: number }} c @param {number} [over] */
function contourAt(t, c, over = 1.8) {
  if (t < c.attack) return over * (1 - Math.exp(-t / c.attack * Math.log(over / (over - 1))));
  return c.sustain + (1 - c.sustain) * Math.exp(-(t - c.attack) * 3 / c.decay);
}
function contourPart(face, lay) {
  const handles = partHandles(lay), by = byId(face), val = (q, more) => (q ? real(q, more?.[q.k] ?? face.p()[q.k] ?? q.def) : 0), FAST = 0.012, LONG = 40, HELD = 0.76;
  const make = (names, more) => { const [a, d, s] = names.map(by); return a && d && s ? { attack: val(a, more), decay: val(d, more), sustain: val(s, more) / 100 } : null; };
  const MAIN = ['ATTACK', 'DECAY', 'SUSTAIN'], LOUD = ['LOUD_ATTACK', 'LOUD_DECAY', 'LOUD_SUSTAIN'], along = t => Math.log(1 + t / FAST) / Math.log(1 + LONG / FAST);
  let X = t => t, Y = v => v;
  for (const n of handles) { const q = face.sheet.params[n.k]; n.drag = (dx, dy, v) => (q.id === 'SUSTAIN' ? chase(z => Y(real(q, z) / 100), v, dy) : chase(z => { const c = make(MAIN, { [n.k]: z }); return X(q.id === 'ATTACK' ? c.attack : c.attack + c.decay); }, v, dx)); }
  function look(box) {
    const out = [], spots = {}, small = face.small, c = make(MAIN), l = make(LOUD), foot = box.y + box.h, held = box.w * HELD, G = by('LET_GO'), slow = !G || val(G) >= 0.5;
    X = t => box.x + clamp(along(t), 0, 1) * held; Y = v => foot - clamp(v, 0, 1) * (box.h - 16);
    const up = box.x + held, away = t => up + along(t) / along(LONG) * (box.w - held);
    for (const [t, s] of [[0.01, '10 ms'], [0.1, '100 ms'], [1, '1 s'], [10, '10 s']]) { out.push(draw('path', { class: 'fs-grid', d: `M${f1(X(t))} ${box.y}V${f1(foot)}` })); if (!small && (box.w > 260 || t !== 0.01)) out.push(words(X(t), foot + 17, s, 'text-anchor="middle"')); }
    out.push(draw('path', { class: 'fs-floor', d: `M${box.x} ${f1(foot)}H${f1(box.x + box.w)}` }), draw('path', { class: 'fs-beat', d: `M${f1(up)} ${box.y + 16}V${f1(foot)}` }));
    const N = 90, shape = (q, over) => { const on = [], off = [], end = contourAt(LONG, q, over); for (let i = 0; i <= N; ++i) { const t = FAST * (Math.exp(i / N * Math.log(1 + LONG / FAST)) - 1); on.push([X(t), Y(contourAt(t, q, over))]); off.push([away(t), Y(end * Math.exp(-t / (slow ? q.decay / 3 : 0.015)))]); } on.push([X(q.attack), Y(1)]); on.sort((a, b) => a[0] - b[0]); return on.concat(off); };
    const pts = shape(c, 1.8);
    if (l) out.push(draw('path', { class: 'fs-in', d: line(shape(l, 1.43)) }));
    out.push(draw('path', { class: 'fs-does', d: under(pts, foot) }), draw('path', { class: 'fs-out', d: line(pts) }));
    if (l && !small) { const y = Y(contourAt(3, l, 1.43)); out.push(words(X(3), y < box.y + 24 ? y + 16 : y - 8, msg('fxface-loudness'), 'text-anchor="middle"')); }
    if (!small) out.push(words(box.x + held / 2, box.y + 11, msg('fxface-key-down'), 'text-anchor="middle"'), words(box.x + box.w, box.y + 11, msg('fxface-let-go'), 'text-anchor="end"'));
    for (const n of handles) { const id = face.sheet.params[n.k].id; spots[n.role + n.k] = id === 'ATTACK' ? [X(c.attack), Y(1)] : id === 'DECAY' ? [X(c.attack + c.decay), Y(contourAt(c.attack + c.decay, c))] : [up - 14, Y(contourAt(LONG, c))]; }
    return { html: out, at: spots, text: '', word: 'settings' };
  }
  return { handles, hear() {}, look, kinds: [] };
}

// ---- pitch over time, against the notes it may have
/** the notes of each choice of SCALE, as twelve bits from the key. The first is the song's own */
const TONES = [0, 4095, 0xab5, 0x5ad, 0x295, 0x4a9];
const FRAME = 0.005; // (it decides two hundred times a second)
/** a phrase sung by nobody, near A3: four notes of the scale, each a good part of a semitone off, one with a vibrato.
 *  One number a frame, 0 where there is no voice @param {(note: number) => boolean} may */
function sungPhrase(may) {
  const notes = []; for (let k = 55; notes.length < 4; ++k) if (may(k)) notes.push(k);
  const plan = [[0.1, 0.95, notes[1] - 0.42], [0.95, 1.95, notes[2] + 0.4], [1.95, 2.6, notes[0] + 0.45], [2.75, 3.5, notes[3] - 0.4]], out = [];
  for (let i = 0; i < 3.6 / FRAME; ++i) {
    const t = i * FRAME, k = plan.findIndex(q => t >= q[0] && t < q[1]); if (k < 0) { out.push(0); continue; }
    const [from, , note] = plan[k], was = k && plan[k - 1][1] === from ? plan[k - 1][2] : note, slide = Math.min(1, (t - from) / 0.07);
    const turn = k === 1 ? 0.35 * Math.min(1, Math.max(0, t - from - 0.3) / 0.2) * Math.sin(2 * Math.PI * 5.5 * t) : 0;
    out.push(was + (note - was) * slide * slide * (3 - 2 * slide) + turn);
  }
  return out;
}
/** what comes out for what was sung, frame by frame, by the rule of the engine (Fix::aim in src/stellate88/Pitch.cpp)
 *  @param {number[]} sung @param {(note: number) => boolean} may @param {{ speed: number, amount: number, ease: number }} s ms, and 0 to 1 */
function tuned(sung, may, s) {
  let held = 0, pull = 0, slow = 0, target = -1, lost = 0;
  const quick = s.speed > 0 ? 1 - Math.exp(-5 / s.speed) : 1;
  return sung.map(note => {
    if (!note) { if (++lost > 6) { held = pull = 0; target = -1; } return 0; }
    lost = 0; if (target < 0) slow = note;
    held = Math.min(1, held + 0.025); slow += 0.04 * (note - slow);
    const aim = note + held * s.ease * (slow - note); let best = 200, found = -1;
    for (let k = 0; k < 128; ++k) { if (!may(k)) continue; const far = Math.abs(k - aim) - (k === target ? 0.15 : 0); if (far < best) { best = far; found = k; } }
    target = found;
    const move = found < 0 || Math.abs(found - aim) < 0.012 ? 0 : clamp(found - aim, -12, 24);
    pull += quick * (move * s.amount - pull);
    return note + pull;
  });
}
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
function notesPart(face, lay) {
  const handles = partHandles(lay), by = byId(face), SECS = 4;
  const val = (id, more, none = 0) => { const q = by(id); return q ? real(q, more?.[q.k] ?? face.p()[q.k] ?? q.def) : none; };
  const set = more => ({ speed: val('SPEED', more), amount: val('AMOUNT', more, 100) / 100, ease: val('EASE', more) / 100 });
  /** which notes it may move the voice to. null: those another track plays */
  function allowed() {
    const p = face.p(), at = id => { const q = by(id); return q ? Math.round(p[q.k] ?? q.def) : 0; }, song = face.key();
    if (at('FOLLOW') > 0) return null;
    const root = at('ROOT') ? at('ROOT') - 1 : song.root, tones = TONES[at('SCALE')] || song.tones;
    return k => !!(tones >> (((k - root) % 12 + 12) % 12) & 1);
  }
  let X = x => x, Y = y => y, was = '', sung = [];
  const drawnBy = (may, more) => { const key = Array.from({ length: 12 }, (_, k) => +may(k)).join(''); if (key !== was) { was = key; sung = sungPhrase(may); } return tuned(sung, may, set(more)); };
  // the handles: SPEED where the second note has come most of the way, AMOUNT on the first note once it is held
  const SECOND = 0.95, ON = 0.7;
  for (const n of handles) { const q = face.sheet.params[n.k]; n.drag = (dx, dy, v) => (n.role === 'across' ? chase(z => X(SECOND + 0.07 + real(q, z) / 1000), v, dx)
    : chase(z => Y(drawnBy(allowed() || (() => true), { [n.k]: z })[Math.round(ON / FRAME)]), v, dy)); }
  // ---- what is heard: [place in the song, the note heard, the note given]
  let ring = [], clock = 0, low = 0;
  function hear(kind, got) {
    if (kind !== 'pitch') return;
    if (got.at < clock - 0.5) ring = [];
    clock = got.at; const s = STEP(face.bpm()), n = got.heard.length, span = SECS * face.bpm() / 15;
    for (let i = 0; i < n; i += 4) ring.push([got.at - (n - 1 - i) * s, got.heard[i], got.given[i]]);
    while (ring.length > 32000 || ring.length && ring[0][0] < clock - span) ring.shift();
  }
  /** the voice as it is heard. With the song stopped and nobody singing, the settings are shown */
  function look(box, word, track) {
    const out = [], spots = {}, small = face.small, live = (word === 'live' || word === 'test') && (ring.some(q => q[1]) || (ring.length > 0 && !!root.S88App?.playing?.())), may = allowed(), foot = box.y + box.h;
    let a, b, secs = 3.6;
    if (live) { const sec = 15 / face.bpm(); secs = SECS; a = ring.map(q => [SECS - (clock - q[0]) * sec, q[1]]); b = ring.map(q => [SECS - (clock - q[0]) * sec, q[2]]); }
    else { const came = may || (() => true), gave = drawnBy(came); a = sung.map((v, i) => [i * FRAME, v]); b = may ? gave.map((v, i) => [i * FRAME, v]) : []; }
    const test = live || !may ? null : track.see(face.unit({ view: 'notes', phrase: sung }));
    if (test) b = test.given.map((v, i) => [i * test.step, v]);
    // the reach of the picture: whole octaves would leave the lines flat, so it stands on what was sung, and moves only when it must
    const on = (live ? a.concat(b) : a).map(q => q[1]).filter(Boolean), least = Math.min(...on), most = Math.max(...on), tall = Math.max(live ? 9 : 7, Math.ceil(most - least) + 2.5);
    if (on.length && (!low || !live || least < low + 0.5 || most > low + tall - 0.5)) low = (least + most) / 2 - tall / 2;
    X = t => box.x + t / secs * box.w; Y = v => foot - clamp((v - low) / tall, 0, 1) * box.h;
    for (let k = Math.ceil(low); k <= low + tall; ++k) {
      if (may && !may(k)) continue;
      out.push(draw('path', { class: may ? 'fs-note' : 'fs-grid', d: `M${box.x} ${f1(Y(k))}H${f1(box.x + box.w)}` }));
      if (!small && box.h / tall > 9) out.push(words(box.x - 8, Y(k) + 4, NAMES[k % 12] + (Math.floor(k / 12) - 1), 'text-anchor="end"'));
    }
    /** a line, broken where there was no voice */
    const runs = list => { const o = []; let run = null; for (const [t, v] of list) { if (!v) { run = null; continue; } if (!run) o.push(run = []); run.push([X(t), Y(v)]); } return o.map(line).join('') || 'M0 0'; };
    out.push(draw('path', { class: 'fs-in', d: runs(a) }));
    if (!small && !live && may) for (const n of handles) { const reach = face.ghost(n.k); if (reach) { const [p, q] = reach.map(v => drawnBy(may, { [n.k]: v })), at = []; p.forEach((v, i) => { if (v && q[i]) at.push(`M${f1(X(i * FRAME))} ${f1(Y(v))}V${f1(Y(q[i]))}`); }); out.push(draw('path', { class: 'fs-between', d: at.join('') || 'M0 0' })); } }
    if (b.length) out.push(draw('path', { class: 'fs-out', d: runs(b) }));
    if (!small) {
      const foots = live ? [[0, msg('fxface-seconds-ago', { count: SECS }), 'start'], [secs, msg('fxface-now'), 'end']] : [[0, '0 s', 'start'], [1, '1 s', 'middle'], [2, '2 s', 'middle'], [3, '3 s', 'middle']];
      for (const [t, s, how] of foots) out.push(words(X(t), foot + 17, s, `text-anchor="${how}"`));
      if (may && !live) { const gave = drawnBy(may); for (const n of handles) { const t = n.role === 'across' ? SECOND + 0.07 + val('SPEED') / 1000 : ON; spots[n.role + n.k] = [X(t), Y(gave[Math.min(gave.length - 1, Math.round(t / FRAME))])]; } }
      if (live) for (const n of handles) { // (how much, on what is given now; how fast, as a length of time along the foot)
        if (n.role !== 'across') { const now = ring[ring.length - 1][2] || ring.reduce((v, q) => q[2] || v, 0); spots[n.role + n.k] = [box.x + box.w - 6, now ? Y(now) : box.y + box.h / 2]; continue; }
        const x0 = X(SECOND + 0.07), x1 = X(SECOND + 0.07 + real(face.sheet.params[n.k], face.p()[n.k]) / 1000);
        out.push(draw('path', { class: 'fs-limit', d: `M${f1(x0)} ${f1(foot - 30)}V${f1(foot - 14)}M${f1(x0)} ${f1(foot - 22)}H${f1(x1)}` }), words(x0 - 18, foot - 18, face.sheet.params[n.k].label, 'text-anchor="end"')); spots[n.role + n.k] = [x1, foot - 22];
      }
    }
    let far = 0; if (live) for (const q of ring) { if (q[1]) far = Math.max(far, Math.abs(q[2] - q[1])); } else if (may) drawnBy(may).forEach((v, i) => { if (v) far = Math.max(far, Math.abs(v - sung[i])); });
    const time = face.value(by('SPEED')?.k), text = !may ? msg('fxface-follows-notes') : live && !ring.some(q => q[1]) ? msg('fxface-hears-no-note') : far < 0.02 ? msg('fxface-leaves-notes') : msg(set().speed > 0 ? 'fxface-tunes' : 'fxface-tunes-at-once', { cents: String(Math.round(far * 100)), time });
    return { html: out, at: spots, text, word: live ? word : test ? 'test' : 'settings' };
  }
  return { handles, hear, look, kinds: ['pitch'], reset() { ring = []; low = clock = 0; } };
}

const PARTS = { curve: curvePart, harmonics: harmonicsPart, filter: filterPart, contour: contourPart, notes: notesPart };
/** a picture of one part, or of two */
const parted = kind => face => {
  const { sheet, small } = face, a = PARTS[kind](face, sheet.picture), other = !small && sheet.beside && PARTS[sheet.beside.kind];
  const b = other ? other(face, sheet.beside) : null, sides = b ? b.handles.map(n => ({ ...n, role: n.role + '.side' })) : [];

  function look(w, ht, word, track) {
    const left = small ? 4 : 44, right = small ? 4 : 18, top = small ? 6 : 12, foot = small ? 4 : AXIS, gap = 40, row = b && w > 520;
    const H = b && !row ? (ht - top - 2 * foot - 22) : ht - top - foot;
    const one = row ? { x: left, y: top, w: (w - left - right - gap) * 0.56, h: H } : { x: left, y: top, w: w - left - right, h: b ? H * 0.58 : H };
    const two = row ? { x: left + one.w + gap, y: top, w: (w - left - right - gap) * 0.44, h: H } : { x: left, y: top + one.h + foot + 22, w: one.w, h: H * 0.42 };
    const p = a.look(one, word, track), q = b && b.look(two, word, track), at = { ...p.at };
    if (q) for (const [k, v] of Object.entries(q.at)) { const n = b.handles.find(z => z.role + z.k === k); at[n.role + '.side' + n.k] = v; }
    return { html: p.html.concat(q ? q.html : []).join(''), at, text: p.text, word: p.word, side: q?.word };
  }
  return { two: !!b, moving: word => a.moving?.(word) || b?.moving?.(word),
    reset() { a.reset?.(); b?.reset?.(); }, handles: a.handles.concat(sides), hear: (kind, d) => { a.hear(kind, d); b?.hear(kind, d); }, look, kinds: a.kinds.concat(b ? b.kinds : []) };
};
const rootPair = (wr, d) => {
  const wc = Math.min(wr, Math.PI), dc = d + Math.max(0, wr - Math.PI) * .5;
  const r = wc * Math.sqrt(Math.abs(dc * dc - 1)), e = Math.exp(-wc * dc);
  const a = -2 * e * (dc <= 1 ? Math.cos(r) : Math.cosh(r)), b2 = e * e;
  return {
    a, b2, at: (ct, st) => [(1 + b2) * ct + a, (1 - b2) * st],
    power: c => ((1 + b2) * c + a) ** 2 + (1 - b2) ** 2 * (1 - c * c)
  };
};

function correction(err) {
  err[10] += .62 * (err[9] - err[10]);
  const lo = Math.min(...err), hi = Math.max(...err), h = [], c = [];
  if (hi - lo < .001) h.push(Math.exp((lo + hi) * .5));
  else {
    err[0] *= .5;
    err[10] *= .5;
    for (let i = 0; i <= 10; i++) {
      const sum = err.reduce((s, v, j) => s + v * Math.cos(i * j * Math.PI / 10), 0);
      c.push(sum * (i && i < 10 ? .2 : .1));
      h.push(i ? h.reduce((s, v, j) => s + (i - j) * c[i - j] * v / i, 0) : Math.exp(c[0]));
    }
  }
  return h;
}

// The same normalized frequency grid as the engine. Make only the rows
// needed for this picture and reuse them as the band moves.
const cutRows = new Map(), cutIntervals = 64;
function cutRow(kind, index) {
  const key = kind * (cutIntervals + 1) + index;
  if (cutRows.has(key)) return cutRows.get(key);
  const w = Math.max(.0001, Math.PI * index / cutIntervals);
  const count = 2 ** ((kind - 3) % 3);
  const poles = Array.from({ length: count }, (_, i) => {
    const p = rootPair(w, Math.cos(Math.PI * (2 * i + 1) / (4 * count)));
    const dc = 1 + p.a + p.b2, ny = 1 - p.a + p.b2, g = Math.sqrt(dc / ny);
    return { r: g / w, k: 2 * (1 - p.b2) / (ny * g), dc, power: p.power };
  });
  const h = correction(Array.from({ length: 11 }, (_, j) => {
    if (!j) return 0;
    const t = Math.PI * j / 10, c = Math.cos(t);
    const power = poles.reduce((v, p) => v * p.power(c) / p.dc ** 2, 1);
    const z = kind < 6 ? (t * t / (2 - 2 * c)) ** (2 * count) : 1;
    return .5 * Math.log(power * z / (1 + (t / w) ** (4 * count)));
  }));
  const row = { poles, h };
  cutRows.set(key, row);
  return row;
}

// The digital transfer of one band, including phase for parallel Mix.
// The same sampled roots and causal correction as SurgicalEq.cpp.
function surgicalBand(p, b, sr, move = 0) {
  const k = 10 * b, shape = Math.round((p[k + 3] ?? 0) * .06);
  const kind = shape === 3 || shape === 4
    ? (shape === 3 ? 3 : 6) + Math.round((p[92 + b] ?? 0) / 50)
    : shape < 3 ? shape : shape + 4;
  const bypass = p[80 + b] >= 50;
  const gain = ((p[k + 1] ?? 50) - 50) * .36 + (bypass ? 0 : move);
  let hz = 20 * 900 ** ((p[k] ?? 6 + 12 * b) / 100);
  let q = .35 * (20 / .35) ** ((p[k + 2] ?? 30) / 100);
  const channel = Math.round((p[k + 4] ?? 0) / 25);
  if (kind >= 3 && kind <= 8)
    hz = clamp(hz * 2 ** ((kind < 6 ? -gain : gain) / 12), 20, 18000);
  if (kind === 9) q = clamp(q * 2 ** (gain / 12), .1, 80);
  hz = Math.min(hz, sr * .49);
  if (bypass) return { hz, channel, active: false, response: () => [1, 0] };
  const w = 2 * Math.PI * hz / sr;
  const div = (x, y, a, c) => {
    const d = a * a + c * c;
    return [(x * a + y * c) / d, (y * a - x * c) / d];
  };
  const mul = ([x, y], [a, c]) => [x * a - y * c, x * c + y * a];
  const sections = [];
  let matched, h;
  if ((!kind || kind === 1 || kind === 2 || kind === 10) && gain) {
    let pole, zero, ideal;
    if (!kind) {
      const A = 10 ** (gain / 40);
      pole = rootPair(w, .5 / (q * A));
      zero = rootPair(w, .5 * A / q);
      ideal = x => {
        const d = (1 - x * x) ** 2;
        return (d + (x * A / q) ** 2) / (d + (x / (A * q)) ** 2);
      };
    } else {
      const a = 10 ** (gain / (kind === 10 ? 20 : 40)), dk = 1 / Math.min(q, 1.5);
      const sa = Math.sqrt(a), v = kind === 10 ? 1 / a : 1;
      pole = rootPair(kind === 1 ? w / sa : w * sa, dk * .5);
      zero = rootPair(kind === 1 ? w * sa : w / sa, dk * .5);
      ideal = x => {
        const x2 = x * x;
        return kind === 1
          ? ((a * a - a * x2) ** 2 + (dk * a * sa * x) ** 2)
            / ((1 - a * x2) ** 2 + (dk * sa * x) ** 2)
          : v * v * ((1 - a * x2) ** 2 + (dk * sa * x) ** 2)
            / ((1 - x2 / a) ** 2 + (dk * x / sa) ** 2);
      };
    }
    const err = Array.from({ length: 11 }, (_, i) => {
      const t = Math.PI * i / 10, x = t / w, c = Math.cos(t);
      return .5 * Math.log(ideal(x) * pole.power(c) / zero.power(c));
    });
    h = correction(err);
    matched = (ct, st) => div(...zero.at(ct, st), ...pole.at(ct, st));
  } else if (kind >= 3 && kind <= 8) {
    const index = w * (cutIntervals / Math.PI), j = Math.floor(index);
    const a = cutRow(kind, j), b = cutRow(kind, j + 1);
    const lerp = (x, y) => x + (index - j) * (y - x);
    h = Array.from({ length: Math.max(a.h.length, b.h.length) },
      (_, i) => lerp(a.h[i] ?? 0, b.h[i] ?? 0));
    a.poles.forEach((p, i) => {
      const r = lerp(p.r, b.poles[i].r), g = w * r, k = lerp(p.k, b.poles[i].k);
      const m = kind < 6 ? 4 * r * r : g * g;
      sections.push([g, k, m, (kind < 6 ? 0 : 2 * g) - k * m, (kind < 6 ? 0 : 1) - m]);
    });
  } else if (kind === 9) sections.push([Math.tan(w / 2), 1 / q, 1, -1 / q, 0]);
  const response = (t, ct = Math.cos(t), st = Math.sin(t)) => {
    let z = matched ? matched(ct, st) : [1, 0];
    if (h) {
      let x = h[h.length - 1], y = 0;
      for (let j = h.length - 2; j >= 0; j--) {
        const nx = x * ct + y * st + h[j];
        y = y * ct - x * st;
        x = nx;
      }
      z = mul(z, [x, y]);
    }
    if (ct === -1) return sections.reduce((v, section) => mul(v, [section[2], 0]), z);
    const th = st / (1 + ct);
    for (const [g, d, m, u, v] of sections) {
      const r = th / g;
      const [x, y] = div(v, r * u, 1 - r * r, d * r);
      z = mul(z, [x + m, y]);
    }
    return z;
  };
  return { hz, channel, response, active: !!(matched || sections.length) };
}

// Display the selected component. A change of basis between successive
// filters rotates both complex channels, preserving phase through the chain.
function surgicalCurve(filters, channel, mix, sr, trim = 50) {
  const dry = 1 - mix / 100;
  const wet = mix / 100 * 10 ** ((trim - 50) * .36 / 20);
  const active = filters.filter(b => b.active);
  const read = (t, ct, st, side) => {
    let l = side ? 0 : 1, r = side ? 1 : 0, a = 0, b = 0;
    let ms = channel === 1 || channel === 2;
    const rotate = () => {
      [l, r] = [(l + r) * Math.SQRT1_2, (l - r) * Math.SQRT1_2];
      [a, b] = [(a + b) * Math.SQRT1_2, (a - b) * Math.SQRT1_2];
      ms = !ms;
    };
    for (const band of active) {
      const ch = band.channel;
      if (ch && (ch < 3) !== ms) rotate();
      const [x, y] = band.response(t, ct, st);
      if (!ch || ch % 2) [l, a] = [x * l - y * a, x * a + y * l];
      if (!(ch % 2)) [r, b] = [x * r - y * b, x * b + y * r];
    }
    if (ms !== (channel === 1 || channel === 2)) rotate();
    return (l * wet + (side ? 0 : dry)) ** 2 + (a * wet) ** 2
      + (r * wet + (side ? dry : 0)) ** 2 + (b * wet) ** 2;
  };
  return hz => {
    const t = 2 * Math.PI * hz / sr, ct = Math.cos(t), st = Math.sin(t);
    return db(Math.sqrt(channel ? read(t, ct, st, !(channel % 2))
      : (read(t, ct, st, false) + read(t, ct, st, true)) / 2));
  };
}

// The detector reads dBFS on the spectrum axis. Its threshold is independent
// of the gain axis, including when the moving band shifts a cut or a notch.
function surgicalMeter(x, y, right, level, threshold, range, band) {
  const at = x + (x > right - 35 ? -22 : 22);
  const tick = y(threshold);
  const caption = msg('surgical-range', {
    n: band, arrow: range < 0 ? '↓' : '↑', db: f1(Math.abs(range))
  });
  const parts = [
    draw('path', { class: 'eq-rail', d: line([[at, y(-90)], [at, y(0)]]) }),
    words(clamp(at, 94, right - 58), 12, caption, 'text-anchor="middle"')
  ];
  if (Number.isFinite(level)) {
    parts.push(draw('path', { class: 'eq-level', d: line([[at, y(-90)], [at, y(level)]]) }));
  }
  parts.push(draw('path', { class: 'eq-threshold', d: line([[at - 8, tick], [at + 8, tick]]) }));
  return parts.join('');
}

const gainScale = p => 3 * 2 ** Math.round((p[91] ?? 67) * .03);

function surgicalShape(face) {
  let other, release, source = -1, drag, last, held;
  let lastRow, rowTime;
  let frozen, peaks, cleared, waitForPeak = false;
  const cameNow = followed(), gaveNow = followed(), otherNow = followed();
  // Tap buffers are reused. A frozen frame and a peak trace must own their samples.
  function hear(kind, data) {
    if (kind !== 'spectrum') return;
    cameNow.hear(data.in);
    gaveNow.hear(data.out);
    if (waitForPeak) specDirty = true;
    waitForPeak = false;
  }
  let fresh = -Infinity, retry = 0, specDirty = true, specKey = '', specHtml = '';
  const grips = [], { h } = root.S88Plain;
  const stop = () => {
    clearTimeout(held);
    face.solo(-1);
    drag = null;
  };
  const reset = () => {
    release?.();
    source = -1;
    release = other = frozen = peaks = null;
    waitForPeak = false;
    for (const q of [cameNow, gaveNow, otherNow]) q.end();
    specDirty = true;
    stop();
  };
  function moving() {
    if (source >= 0 && (!release && performance.now() >= retry ||
        other && performance.now() - fresh >= 200)) return true;
    return !frozen && (specDirty || cameNow.moving() || gaveNow.moving() || otherNow.moving());
  }
  const overlay = t => {
    if (source === t && (t < 0 || release || performance.now() < retry)) return;
    release?.();
    fresh = -Infinity;
    retry = performance.now() + 1000;
    source = t;
    release = other = null;
    otherNow.end();
    specDirty = true;
    if (t < 0) return;
    try {
      release = root.S88.watch({ t }, 'spectrum', d => {
        if (source !== t) return;
        other = d.live && d.out?.length ? d.out : null;
        fresh = performance.now();
        if (other) otherNow.hear(other);
      }, { hz: 30 });
    } catch { other = null; }
  };
  function mount(el) {
    if (face.small) return;
    for (let b = 0; b < 8; b++) for (let axis = 0; axis < 3; axis++) {
      const k = 10 * b + axis, q = face.sheet.params[k];
      const e = h('div', { class: 'fs-grip eq-point eq-axis-' + axis, role: 'slider',
        tabindex: 0, 'data-k': 'pic.' + face.id + '.' + q.id, 'data-song': face.id + '.p.' + k,
        ...(axis !== 2 && { 'data-song-y': face.id + '.p.' + (k + 1) }),
        'aria-label': q.label, 'aria-valuemin': 0, 'aria-valuemax': 100,
        'aria-description': msg('surgical-keys'),
        'aria-keyshortcuts': 'Space Delete' }, h('i'));
      el.append(e);
      grips.push(e);
      const change = (j, v, id) => face.put(j, clamp(v, 0, 100), id);
      const flatten = () => {
        const id = 'flat' + performance.now();
        if (axis === 2) change(k, q.def, id);
        else for (const j of [1, 3, 6]) change(10 * b + j, j === 3 ? 0 : 50, id);
        face.done();
      };
      e.onfocus = () => face.choose(b);
      e.onkeydown = ev => {
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1,
          PageUp: 10, PageDown: -10 }[ev.key];
        if (ev.key === 'Delete' || ev.key === 'Backspace') flatten();
        else if (ev.key === ' ') face.solo(b);
        else if (d || ev.key === 'Home' || ev.key === 'End') {
          const v = d ? face.p()[k] + d * (ev.shiftKey ? .1 : 1) : ev.key === 'Home' ? 0 : 100;
          change(k, v, 'key.' + e.dataset.k);
          face.done();
        } else return;
        ev.stopPropagation();
        ev.preventDefault();
      };
      e.onkeyup = ev => { if (ev.key === ' ') face.solo(-1); };
      e.onblur = () => face.solo(-1);
      e.oncontextmenu = ev => ev.preventDefault();
      e.onwheel = ev => {
        ev.preventDefault();
        face.choose(b);
        const j = b * 10 + 2;
        change(j, face.p()[j] - Math.sign(ev.deltaY) * 2, 'width.' + j);
        face.done();
      };
      e.onpointerdown = ev => {
        if (drag || ev.button) return;
        ev.preventDefault();
        e.setPointerCapture(ev.pointerId);
        e.focus({ preventScroll: true });
        const start = performance.now(), id = 'eq.' + start, p = face.p();
        const r = el.getBoundingClientRect(), z = r.width / el.offsetWidth || 1;
        const spanW = Math.max(1, el.offsetWidth - 64);
        const spanH = Math.max(1, el.offsetHeight - 58);
        drag = { start, e, pointer: ev.pointerId };
        held = setTimeout(() => {
          if (drag && axis !== 2) { drag.solo = true; face.solo(b); }
        }, 400);
        e.onpointermove = m => {
          if (drag?.pointer !== m.pointerId) return;
          const dx = (m.clientX - ev.clientX) / z, dy = (m.clientY - ev.clientY) / z;
          if (!drag.moved && Math.hypot(dx, dy) < 3) return;
          clearTimeout(held);
          drag.moved = true;
          const scale = m.shiftKey ? .2 : 1;
          if (axis === 2) change(k, p[k] - dy * scale, id);
          else {
            change(k, p[k] + dx * 100 * scale / spanW, id);
            const perPixel = 2 * gainScale(p) / (.36 * spanH);
            change(k + 1, p[k + 1] - dy * perPixel * scale, id);
          }
          e.dataset.read = axis === 2 ? face.value(k) : face.value(k) + ' · ' + face.value(k + 1);
        };
        e.onpointerup = m => {
          if (drag?.pointer !== m.pointerId) return;
          if (!drag.moved && !drag.solo) {
            if (last?.e === e && start - last.start < 350) { flatten(); last = null; }
            else last = drag;
          } else last = null;
          stop();
          face.done();
        };
        e.onlostpointercapture = e.onpointercancel = stop;
      };
    }
  }
  let signature = '', curve = '', positions, baseKey = '', baseFilters = null;
  function meterRow(word) {
    const row = word && insertRow(face.place, 3 + face.sheet.params.length + 16);
    if (row && row !== lastRow) {
      lastRow = row;
      rowTime = performance.now();
    }
    return row && performance.now() - rowTime < 200 ? row : null;
  }
  function look(w, ht, word) {
    const small = face.small, selected = face.selected(), k = selected * 10;
    const row = meterRow(word), settings = face.p(), sr = RATE();
    const mix = row && face.modulated?.('mix') ? row[2] : face.mix();
    // Only pull parameter values from the engine meter where a route or lane
    // is moving them, so live edits never snap back to a stale meter row.
    const p = row ? settings.map((v, i) =>
      face.modulated?.(i) && Math.abs(row[i + 3] - v) > .05001 ? row[i + 3] : v) : settings;
    const meters = 3 + settings.length;
    const motion = row ? row.slice(meters, meters + 8).map((v, i) => p[80 + i] >= 50 ? 0 : v) : [];
    const left = small ? 2 : 32, right = w - left;
    const top = small ? 2 : 22, bottom = ht - (small ? 2 : 36);
    const X = f => left + (right - left) * Math.log(f / 20) / Math.log(900);
    const zoom = gainScale(p);
    const Y = v => bottom - (bottom - top) * clamp(.5 + v / (2 * zoom), 0, 1);
    const levelY = v => top + (bottom - top) * clamp(-v / 90, 0, 1);
    const spec = d => bands(d, X, levelY);
    const range = (p[k + 6] - 50) * .36;
    const dynamic = !small && range && p[80 + selected] < 50;
    if (!small) {
      // The level tap can lapse before either spectrum has sunk.
      overlay(still.matches || face.measuring?.() === false ? -1 : face.other());
      if (other && performance.now() - fresh >= 200) other = null;
      const freeze = p[89] >= 50, hold = p[90] >= 50;
      if (moving()) specDirty = true;
      const clear = face.cleared?.();
      if (!hold || cleared !== clear) {
        if (peaks) specDirty = true;
        waitForPeak = hold && cleared != null;
        peaks = null;
        cleared = clear;
      }
      if (!freeze && frozen) { frozen = null; specDirty = true; }
      let frame = frozen;
      if (!frame) {
        const input = cameNow.see(freeze), output = gaveNow.see(freeze);
        const beside = otherNow.see(freeze);
        // Hold the highest point actually drawn, even before the level tap starts.
        if (hold && output && !waitForPeak) {
          if (peaks?.length !== output.length) peaks = output.slice();
          else for (let i = 0; i < output.length; ++i) peaks[i] = Math.max(peaks[i], output[i]);
        }
        frame = { in: input, out: output, other: beside, source };
        if (freeze && (input || output)) frozen = frame;
      }
      const overlap = source === frame.source && frame.other;
      const sk = `${w}|${ht}|${!!frame.in}|${!!frame.out}|${!!overlap}|${!!peaks}|${!!dynamic}`;
      if (specDirty || sk !== specKey) {
        specDirty = false;
        specKey = sk;
        const out = [];
        if (frame.in) out.push(draw('path', { class: 'fs-came', d: under(spec(frame.in), bottom) }));
        if (frame.out) out.push(draw('path', { class: 'fs-does strong', d: under(spec(frame.out), bottom) }));
        if (overlap) out.push(draw('path', { class: 'eq-overlap', d: under(spec(overlap), bottom) }));
        if (peaks) out.push(draw('path', { class: 'eq-peak', d: line(spec(peaks)) }));
        if (frame.in || frame.out || overlap || peaks || dynamic) {
          out.push(words(w - 1, 11, 'dBFS', 'text-anchor="end"'));
          for (const v of [0, -45, -90])
            out.push(words(right + 3, top + (bottom - top) * v / -90 + 4, v));
        }
        specHtml = out.join('');
      }
    } else specHtml = '';
    const reach = small ? null : face.ghost(k + 1);
    const key = JSON.stringify([p, settings, sr, selected, mix, motion, w, ht, reach]);
    const changed = key !== signature;
    if (changed) {
      signature = key;
      const shape = [], indices = Array.from({ length: 8 }, (_, i) => i);
      const filters = indices.map(i => surgicalBand(p, i, sr, motion[i]));
      const component = filters[selected].channel;
      const response = surgicalCurve(filters, component, mix, sr, p[88]);
      if (!small) {
        for (const v of [zoom, zoom / 2, 0, -zoom / 2, -zoom]) {
          shape.push(words(left - 5, Y(v) + 4, v, 'text-anchor="end"'),
            draw('path', { class: v ? 'fs-grid' : 'fs-floor', d: line([[left, Y(v)], [right, Y(v)]]) }));
        }
        shape.push(words(2, 10, 'dB'));
        for (const f of [20, 100, 1000, 10000, 18000]) {
          if (w < 510 && f === 10000) continue;
          const label = f === 18000 ? '18 kHz' : f >= 1000 ? f / 1000 + 'k' : f;
          shape.push(words(X(f), ht - 5, label, 'text-anchor="middle"'),
            draw('path', { class: 'fs-grid', d: line([[X(f), top], [X(f), bottom]]) }));
        }
      }
      const steps = Math.min(Math.ceil(w), 280);
      const hz = Array.from({ length: steps + 1 }, (_, i) => 20 * 900 ** (i / steps));
      for (const b of filters) if (b.active)
        for (let i = -8; i <= 8; i++) hz.push(clamp(b.hz * (1 + i * .004), 20, 18000));
      hz.sort((a, b) => a - b);
      const audible = hz.filter(f => f <= sr / 2);
      const trace = fn => audible.map(f => [X(f), Y(fn(f))]);
      const pts = trace(response);
      if (motion.some(Boolean) || p.some((v, j) => v !== settings[j])) {
        const bk = JSON.stringify([settings, sr]);
        if (bk !== baseKey) {
          baseKey = bk;
          baseFilters = indices.map(i => surgicalBand(settings, i, sr));
        }
        const base = surgicalCurve(baseFilters, component, face.mix(), sr, settings[88]);
        const before = trace(base);
        shape.push(draw('path', { class: 'fs-does', d: line(pts.concat(before.reverse())) + 'Z' }),
          draw('path', { class: 'fs-limit', d: line(before) }));
      }
      positions = filters.map((b, i) => {
        const x = X(b.hz), y = Y(response(b.hz));
        if (!small && i === selected && p[80 + i] < 50) {
          const range = (settings[k + 6] - 50) * .36;
          const extent = reach || [settings[k + 1], settings[k + 1] + range / .36];
          const ends = extent.map(v => {
            const next = filters.slice();
            next[i] = surgicalBand(settings, i, sr, (v - settings[k + 1]) * .36);
            return [X(next[i].hz), Y(surgicalCurve(next, component, mix, sr, p[88])(next[i].hz))];
          });
          if (range || reach) shape.push(draw('path', { class: 'fs-limit', d: line(ends) }));
        }
        return [x, y, b.channel];
      });
      shape.push(draw('path', { class: 'fs-out', d: line(pts) }));
      curve = shape.join('');
    }
    if (changed) grips.forEach((e, j) => {
      const i = Math.floor(j / 3), axis = j % 3, idx = i * 10 + axis;
      const [x, y, ch] = positions[i];
      const active = selected === i;
      e.dataset.selected = String(active);
      e.dataset.channel = ch;
      e.dataset.bypass = String(p[80 + i] >= 50);
      e.style.left = clamp(x, 22, w - 22) + 'px';
      e.style.top = (axis === 2 ? y + (y > ht / 2 ? -45 : 45) : y) + 'px';
      const mark = axis === 2 ? 'Q' : ['', 'M', 'S', 'L', 'R'][ch] + (i + 1);
      if (e.firstChild.textContent !== mark) e.firstChild.textContent = mark;
      e.setAttribute('aria-valuenow', settings[idx]);
      e.setAttribute('aria-valuetext', face.value(idx) + ' · ' + face.value(i * 10 + 4)
        + (p[80 + i] >= 50 ? ' · ' + msg('surgical-bypassed') : ''));
    });
    const info = frozen ? msg('surgical-frozen') : word ? msg('surgical-spectrum') : msg('surgical-hold');
    const peakLabel = peaks ? msg('surgical-peak') : '';
    let meter = '', amount = '';
    if (dynamic) {
      const level = row && mix > 0 && row[2] > 0 ? row[meters + 8 + selected] : null;
      const threshold = p[k + 5] * .6 - 60;
      meter = surgicalMeter(positions[selected][0], levelY, right, level, threshold, range, selected + 1);
      amount = msg('surgical-threshold', { n: selected + 1, db: f1(threshold), range: f1(range) });
      if (Number.isFinite(level)) {
        amount += ' · ' + msg('surgical-movement', { level: f1(level), db: f1(motion[selected]) });
      } else if (word && mix > 0) amount += ' · ' + msg('surgical-no-meter');
    }
    const wait = word && source >= 0 && !other ? msg('surgical-wait') : '';
    const measured = !frozen || (dynamic && row && mix > 0);
    return { html: specHtml + curve + meter, at: {}, word: measured && word || 'settings',
      text: [face.value(k + 4), info, peakLabel, amount, wait].filter(Boolean).join(' · ') };
  }
  return { mount, reset, stop, moving, meterRow, handles: [], look, hear, kinds: ['spectrum'] };
}


const SHAPES = { mortar: face => root.S88Mortar.shape(face), sawmill: face => root.S88Sawmill.shape(face), camshaft: face => root.S88Camshaft.shape(face), furnace: face => root.S88Furnace.shape(face), surgical: surgicalShape, dip: dipShape, loudness: loudShape, ...Object.fromEntries(Object.keys(PARTS).map(k => [k, parted(k)])) };

// The tap and the status row describe the same place. Buses count
// backwards from -1, with Master immediately after the last bus.
function insertRow(place, length = 0) {
  if (!place) return;
  const bus = place.bus ?? place.group;
  const id = place.t ?? (bus < 0 ? -1 - root.S88.MAX_BUSES : -1 - bus);
  return root.S88.status?.mix?.insertNow?.find(r => r[0] === id && r[1] === place.slot && r.length >= length);
}
const api = { rate: RATE, insertRow, surgicalBand, surgicalCurve, ladder, ladderLoop, contourAt, sungPhrase, tuned, TONES, FRAME, bendOf, chase, dip, dipGain, dipDown, compOut, real, knobAt, markAt, beatsOf, view, taps, SHAPES };
root.S88FxShapes = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
