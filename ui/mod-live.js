// WHAT MOVES A SOUND, SEEN MOVING. An LFO runs in its chip and on its line, and what it moves has a second mark: where the setting is at
// this moment, on a band that says how far it can be taken. What the hand set stays as it is.
//
// Where the numbers come from. While a note of a track sounds, the engine says some thirty times a second where each LFO of its newest
// voice is and what it gives (M.status.lfoNow), where the filter and the cube are read, and what the effects have. Between two of those the
// marks go evenly from one to the other, so they are one report late. While nothing sounds there is no voice to ask, and the LFOs go
// on from where they were by the page's clock, at their own speed. The pads of a kit always go by the page's clock: the engine does not say
// which pad its newest voice is. The envelopes, how hard and the like are of one note and are not told; their band is drawn, not where they are.
//
// One frame loop has all of it, only for what is in sight. It stops when the page is hidden, and after a while with no hand on the page and no
// sound. Where less movement is asked for it never runs: each band has a still mark at its far end.
// Defines window.S88ModLive:
//   start(g)                          with the page's helpers
//   lfo(t, pad, i)                    { phase, value } now
//   each(el, go)                      go(now) every frame while EL is in sight
//   moved(place)                      what moves a place in the song: { read(), far(): [low, high], now(time) }, or null
//   light(src)                        what a source moves is lit
//   cube(at), cubeFar(at)             where the wave cube of a layer is read, and how far each of its ways can be taken
(function () {
'use strict';
const W = window, M = W.S88, A = W.S88App, O = W.S88Ops, V = W.S88Movers, { h } = W.S88Plain;
/** the engine says where things are some thirty times a second, so no more is drawn than that. Each picture costs the browser more to
 *  paint than it costs to reckon, and a hand on the page is to have that time (a finger's moves come a frame at a time) */
const BEAT = 30;
const REST = 30000, LATE = 250; // ms: with nothing to see it for, the page rests; and a report older than this is no report
const still = W.matchMedia('(prefers-reduced-motion: reduce)');
let g = null, marks = [], due = 0, last = 0, hand = 0, dirty = true, was = '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f;

// ======================================================================= the four LFOs of each sound
/** two reports, the newer last: { st, at } */
let older = null, newer = null;
function hear(now) {
  const s = M.status;
  // (what is read here is kept as it was: a member that changes later is another object, ui/status.js)
  if (s && s !== newer?.of) { older = newer; newer = { of: s, at: now, st: { pool: s.pool, lfoNow: s.lfoNow, filtPos: s.filtPos, mix: { insertNow: s.mix?.insertNow } } }; }
}
/** the engine is telling: one that has gone to sleep leaves its last report behind */
const tells = now => !!newer && now - newer.at < LATE;
/** a track has a voice that sounds. (A report keeps what the last voice had, after it) */
const alive = (st, t) => st.pool?.[t] > 0;
/** what a report says, between it and the one before. read(status): numbers, or null */
function between(now, read) {
  if (!tells(now)) return null;
  const b = read(newer.st), a = older && read(older.st);
  if (!b) return null;
  const f = a ? clamp((now - newer.at) / clamp(newer.at - older.at, 16, 100), 0, 1) : 1;
  return { a: a || b, b, f, gap: a ? newer.at - older.at : 0 };
}
// (chance has no shape of its own: what it gave last is kept, so many times a turn, to be drawn)
const RANDOM = new Set([6, 7, 12]), HISTORY = 24, OFTEN = 8;
/** by sound, "t.pad": what each LFO does now */
const sounds = new Map();
const lfoOf = (p, i) => p?.lfo?.[i] || M.DEFAULTS.lfo;
function speed(l) {
  const bpm = Number(M.song.bpm) || 120;
  return l.div ? bpm / 60 / M._internal.LFO_DIV_BEATS[l.div] : 0.02 * 2 ** (clamp(l.rate, Math.min(0, l.rate), 127) / 127 * 12);
}
/** what an LFO's shape gives at a place in its turn, from -1 to 1. held: the two throws a random one goes between */
function shape(l, p, held) {
  const s = l.shape | 0, [a, b] = held, slow = (l.glide || 0) / 100;
  if (s === 6) return b;
  if (s === 7) return mix(a, b, p * p * (3 - 2 * p));
  if (s === 12) return slow > 0 && p < slow ? mix(a, b, p / slow) : b;
  return M.lfoShapeAt(s, p || 0.0001, l) || 0;
}
/** the LFOs of a sound at NOW, once a frame */
function sound(t, pad, now) {
  const key = t + '.' + pad, p = V.sound({ t, pad });
  let s = sounds.get(key);
  // (another track that has come to this place has not been where this one was)
  const name = M.song.tracks[t]?.name;
  if (!s || s.name !== name) sounds.set(key, s = { name, at: now, l: [0, 1, 2, 3].map(() => ({ phase: 0, value: 0, held: [0.4, -0.5], past: new Array(HISTORY).fill(0), step: 0 })) });
  const routes = M.song.tracks[t]?.mode === 4 ? null : p?.mod;
  if (s.at === now && s.made && routes === s.routes) return s.l;
  if (!s.made || routes !== s.routes) {
    s.routes = routes;
    s.used = V.LFOS.map(src => routes?.some(r => V.uses(r, src)));
  }
  const dt = clamp(now - s.at, 0, 200) / 1000, told = pad < 0 && between(now, st => alive(st, t) && st.lfoNow?.[t]);
  s.at = now; s.made = true;
  s.l.forEach((x, i) => {
    if (!s.used[i]) return;
    const l = lfoOf(p, i), hz = speed(l);
    // (one that moves nothing is not run by the engine)
    if (told) {
      const { a, b, f, gap } = told, step = ((b[i][0] - a[i][0]) % 1 + 1) % 1, on = hz * gap / 1000 % 1;
      // (a note has begun it again: it is there at once)
      const even = Math.min(Math.abs(step - on), 1 - Math.abs(step - on)) < 0.12;
      x.phase = even ? (a[i][0] + step * f) % 1 : b[i][0];
      x.value = even && Math.abs(b[i][1] - a[i][1]) < 0.7 ? mix(a[i][1], b[i][1], f) : b[i][1];
    } else {
      const to = x.phase + hz * dt;
      if (to >= 1) x.held = [x.held[1], Math.random() * 2 - 1];
      x.phase = to % 1;
      const y = shape(l, x.phase, x.held);
      x.value = (l.uni ? (y + 1) / 2 : y) * (l.depth ?? 100) / 100;
    }
    if (!RANDOM.has(l.shape) || Math.floor(x.phase * OFTEN) === x.step) return;
    x.step = Math.floor(x.phase * OFTEN);
    x.past.shift(); x.past.push(x.value);
  });
  return s.l;
}

// ======================================================================= what a setting is now
/** the sum of what its routes say, 1 for one at its full amount. Null: nothing here knows any of them */
function moving(to, routes, now) {
  let x = 0, known = false;
  const l = sound(to.t, to.pad, now);
  const say = src => { const i = V.lfo(src); return i >= 0 ? l[i].value : M.MOD_SRCS[src] === 'MOD WHEEL' ? M.modWheel || 0 : null; };
  for (const r of routes) {
    const v = say(r.src);
    if (v == null) continue;
    known = true;
    x += v * r.amt / 100 * (r.via ? say(r.via) ?? 1 : 1);
  }
  return known ? x : null;
}
/** what the engine itself says a setting is, while it does: the filter's, and an effect's */
function told(to, now) {
  if (to.pad >= 0) return null;
  const f = { CUTOFF: 0, RESONANCE: 1 }[to.id], fx = /^INSERT (\d+) (?:P(\d+)|MIX)$/.exec(to.id);
  if (f == null && !fx) return null;
  const x = between(now, st => !alive(st, to.t) ? null : f != null ? st.filtPos?.[to.t]
    : st.mix?.insertNow?.find(r => r[0] === to.t && r[1] === fx[1] - 1)), i = f ?? (fx[2] ? +fx[2] + 2 : 2);
  return x && Number.isFinite(x.b[i]) ? mix(x.a[i] ?? x.b[i], x.b[i], x.f) : null;
}
const reach = to => A.reachOf(V.sound(to), to.id);
/** a setting that something moves: { to, routes, far(): [low, high], now(time) } as numbers of the song, or null */
function moved(place) {
  const to = place && V.at(place, g.U);
  if (!to) return null;
  const r = reach(to);
  if (!r.routes.length) return null;
  // (one knob for all the layers shows the first)
  const all = /^(?:tracks\.\d+\.env:([adsr])|pad\.len)$/.exec(place), p = V.sound(to), first = all && M.layers(p).findIndex(o => o.env && o.type !== 'OFF' && o.level > 0);
  const path = all ? ['tracks', to.t, ...(to.pad >= 0 ? ['kit', to.pad] : ['patch']), 'ops', Math.max(0, first), 'env', all[1] || 'd'] : place.split('.').map((/** @type {string} */ k) => isNaN(+k) ? k : +k), rack = /^RACK (\d+)$/.exec(to.id);
  const read = () => rack ? p.rack?.[rack[1] - 1] ?? 50 : O.get(M.song, path) ?? W.S88Schema.at(path)?.def ?? 0;
  return { to, routes: r.routes, read,
    far: (v = read()) => [r.lo, r.hi].map(x => A.movedTo(to.id, v, x)),
    now(time) {
      const real = told(to, time), x = real == null ? moving(to, r.routes, time) : 0;
      return real ?? (x == null ? null : A.movedTo(to.id, read(), x));
    } };
}

// ======================================================================= the marks
const place = e => e.dataset.song || e.dataset.k || '';
/** where a number of the song stands along a bar. (Most loudnesses go by a fader's law: which this one does, it shows itself) */
function along(e, v0) {
  const T = W.S88DawTracks, off = v => Math.abs(e.shareOf(v) - e.share);
  return T.isLevel(place(e)) && off(T.toUp(v0)) <= off(v0) ? v => e.shareOf(T.toUp(v)) : e.shareOf;
}
/** a bar: a band along its edge, and a mark that goes along it */
function bar(e) {
  const way = e.querySelector('.rg-way'), m = way && moved(place(e));
  // (a bar of an effect's sheet draws its own: ui/kit/fx-face.js)
  if (!m || !e.shareOf || way.querySelector('.ff-reach')) return null;
  const far = h('s', { class: 'mv-far' }), now = W.S88Frames.alone(h('s', { class: 'mv-now' })), up = () => e.classList.contains('up');
  way.append(far, now);
  const share = along(e, m.read());
  /** @type {number[]|undefined} */ let range;
  let at = null, shown = '', stood = null;
  return { e, m, off() { e.modulated?.(null); far.remove(); now.remove(); }, draw(time) {
    const v = m.read(), stands = up();
    if (v !== at) {
      at = v;
      const [a, b] = range = m.far(v).map(share);
      far.style.setProperty('--a', a.toFixed(4)); far.style.setProperty('--b', b.toFixed(4));
    }
    const x = time == null ? m.far(v)[1] : m.now(time), n = x == null ? '' : (share(x) * 100).toFixed(1);
    e.modulated?.(n ? +n/100 : null, range);
    if (now.hidden !== (n === '')) now.hidden = n === '';
    if (n !== shown || stands !== stood) { shown = n; stood = stands; if (n) now.style.transform = stands ? `translateY(-${n}%)` : `translateX(${n}%)`; }
  } };
}
/** a shape one line high: the line it has now, and a dot for each handle that is moved */
function strip(e) {
  if (!e.parts || !e.ghost) return null;
  const own = Object.entries(e.parts).map(([k, p]) => [k, p, moved(place(p))]).filter(q => q[2]);
  if (!own.length) return null;
  // (the first is drawn at once)
  let turn = 1;
  return { e, m: own[0][2], off() { e.ghost(null); }, draw(time) {
    // (a line of sixty points is drawn every other frame)
    if (time != null && ++turn % 2) return;
    const far = {}, now = {};
    for (const [k, p, m] of own) {
      far[k] = m.far().map(p.shareOf);
      const v = time == null ? m.far()[1] : m.now(time);
      if (v != null) now[k] = p.shareOf(v);
    }
    e.ghost(now, far);
  } };
}
/** a handle of an effect's picture: a ring that opens and closes with what moves it (the picture has its reach already) */
function grip(e) {
  const m = moved(place(e)) || moved(e.dataset.songY);
  if (!m) return null;
  const ring = W.S88Frames.alone(h('s', { class: 'mv-ring' })), most = Math.max(0.01, ...m.routes.map(r => Math.abs(r.amt) / 100));
  e.append(ring);
  return { e, m, off() { ring.remove(); }, draw(time) {
    const x = time == null ? most : moving(m.to, m.routes, time) ?? 0;
    ring.style.transform = `scale(${(1.25 + clamp(x / most, -1, 1) * 0.3).toFixed(3)})`;
  } };
}
const KINDS = [['.rg[role=slider]', bar], ['.rg-strip', strip], ['.fs-grip, .fxp > u', grip]];
const seen = new WeakMap(), io = new IntersectionObserver(list => { for (const q of list) seen.set(q.target, q.isIntersecting); if (list.some(q => q.isIntersecting)) wake(); });
/** what is on the page now and is moved by something, each with its mark */
function scan() {
  dirty = false;
  for (const m of marks) { m.off(); io.unobserve(m.e); }
  marks = [];
  if (!g || !M.song) return;
  for (const [sel, make] of KINDS) for (const e of document.querySelectorAll(sel)) {
    // (the settings of a shape that is one line are not shown)
    if (e.closest('.rg-in, .mv-quiet')) continue;
    const m = make(e);
    if (m) { marks.push(m); io.observe(m.e); }
  }
  // (at once, so that no mark is seen to jump)
  const now = still.matches ? null : last || performance.now();
  if (now != null) hear(now);
  for (const m of marks) m.draw(now);
}

/** The page has other controls than it had? These lists are the browser's own and always as the page is, so it is told by comparing them,
 *  while the page is awake: nobody watches the document. Called too as the page is made again, so that its marks are there before it is seen */
const LISTS = ['rg', 'rg-strip', 'fs-grip', 'fxp'].map(c => document.getElementsByClassName(c)), had = LISTS.map(() => /** @type {Element[]} */ ([]));
function renewed() {
  if (!g || !M.song) return;
  let other = false;
  LISTS.forEach((now, i) => {
    const was = had[i], n = now.length;
    let same = was.length === n;
    for (let k = 0; same && k < n; ++k) same = now[k] === was[k];
    if (!same) { had[i] = [...now]; other = true; }
  });
  if (other) { scan(); wake(); }
}

// ======================================================================= the one loop
/** the next, a beat after the last: by a timer, for a frame that is asked for is put on the screen whatever is in it */
const later = () => { W.clearTimeout(waits); waits = W.setTimeout(() => { waits = 0; due ||= requestAnimationFrame(frame); }, BEAT - 4); };
let waits = 0;
const each = new Map(), were = new WeakSet(), spent = { ms: 0, n: 0 };
const sounding = now => tells(now) && (M.status.transport?.playing || M.status.pool?.some(n => n > 0));
function frame(now) {
  due = 0;
  // (one that was asked for sooner is in place of the one that waits)
  W.clearTimeout(waits); waits = 0;
  const from = performance.now(), anew = dirty;
  if (still.matches) return rested();
  last = now;
  if (anew) scan();
  hear(now);
  if (sounding(now)) hand = now;
  let visible = false;
  for (const [e, go] of each) if (!e.isConnected) { each.delete(e); io.unobserve(e); } else if (were.add(e) && seen.get(e)) { visible = true; go(now); }
  for (const m of marks) if (m.e.isConnected && seen.get(m.e)) { visible = true; if (!anew) m.draw(now); }
  spent.ms += performance.now() - from; spent.n++;
  // (a look over the page may have asked for the next one already)
  if (!due && !still.matches && !document.hidden && now - hand < REST && visible) later();
}
/** the page is asked for less movement: nothing waits, and each says how far it can go. What is no more on the page is let go here too */
function rested() {
  W.clearTimeout(waits); W.cancelAnimationFrame(due); waits = due = 0;
  if (dirty) scan();
  // (one that has not been on the page yet is only on its way there)
  for (const [e, go] of each) if (e.isConnected || !were.has(e)) { if (e.isConnected) were.add(e); go(null); } else { each.delete(e); io.unobserve(e); }
}
/** there is something to see: a hand, a sound, another page */
function wake() {
  if (still.matches) return rested();
  if (due || waits && !dirty || document.hidden || !dirty && !each.size && !marks.length) return;
  due = requestAnimationFrame(frame);
}
/** the routes and the LFOs of every sound: when they are others, so are the marks */
const written = () => JSON.stringify(M.song.tracks.map(tr => tr.mode === 4 ? null : (tr.mode === 3 ? tr.kit : [tr.patch])?.map(p => p?.mod?.some(r => r?.amt) ? [p.mod, p.lfo] : 0)));
function start(page) {
  g = page;
  const stir = () => { hand = performance.now(); wake(); };
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) W.addEventListener(e, stir, { capture: true, passive: true });
  document.addEventListener('visibilitychange', stir);
  still.addEventListener('change', () => { dirty = true; wake(); });
  W.S88Frames.each(renewed);
  W.S88Doc.listeners.push((why, ops, recorded, more) => {
    if (more?.played) return;
    const now = written();
    if (now !== was) { was = now; dirty = true; }
    stir();
  });
  // (what the engine plays by itself wakes it too: a clip that is started from a controller)
  const told = () => { if (due || waits) return; const now = performance.now(); hear(now); if (sounding(now)) stir(); };
  M.statusTo.add(told); W.addEventListener('pagehide', () => M.statusTo.delete(told));
  stir();
}
/** the page is asked for less movement, or rests */
const rests = () => still.matches || performance.now() - hand > REST;
const KEYS = ['pos', 'posY', 'posZ'];
W.S88ModLive = {
  start, wake, renewed, RANDOM, spent, moved,
  get still() { return still.matches; },
  lfo: (t, pad, i, now) => sound(t, pad, now)[i],
  each(e, go) {
    if (!go) { each.delete(e); io.unobserve(e); return; }
    each.set(e, go); io.observe(e); wake();
  },
  /** what a source of the chosen sound moves is lit, or nothing is */
  light(src) { for (const m of marks) m.e.classList.toggle('mvlit', src != null && !!m.m && m.m.to.t === g.U.t && m.m.routes.some(r => V.uses(r, src))); },
  /** what is marked now, for a test: [{ e, id }] */
  get marks() { return marks.map(m => ({ e: m.e, id: m.m?.to.id })); },
  cube(at) {
    if (still.matches || !g) return null;
    const [, t, of, what, k] = at, voice = of === 'patch' && tells(performance.now()) && alive(M.status, t) && (what === 'lfo' ? M.status.lfoPos : M.cubePos)?.[t]?.[k];
    const own = KEYS.map(q => O.get(M.song, [...at, q]) ?? 0), m = KEYS.map(q => moved([...at, q].join('.')));
    if (!voice && (rests() || !m.some(Boolean))) return null;
    const now = due || waits ? last : performance.now();
    // (a set that stands still on one of its frames is played as a plain oscillator, and then the engine says only where it was set)
    return m.map((q, i) => (voice && !(q && Math.abs(voice[i] - own[i]) < 0.01) ? voice[i] : clamp(q?.now(now) ?? own[i], 0, 127)));
  },
  cubeFar: at => g ? KEYS.map(q => moved([...at, q].join('.'))?.far().map(v => clamp(v, 0, 127)) || null) : [],
};
const frames = Reflect.get(W, 'S88Frames');
if (frames) frames.modLive = Reflect.get(W, 'S88ModLive');
})();
