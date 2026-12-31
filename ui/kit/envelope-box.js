// AN ENVELOPE, wherever there is one: on its line, by its kind and its shape, and in a window where its kind is chosen and its points are
// moved, bent, added and taken away. Which kinds there are, and what each is made of: ui/os/core/envelope-kinds.js.
// Defines window.S88EnvelopeBox. A place is { t, pad, which }: a track, a pad of it or null, and 'layers' (the loudness of every layer
// that sounds), 'op0' to 'op3' (of one of them) or 'menv' (what Sweep opens the filter with, and free to move anything).
//   lend(g)               the page's helpers (ui/daw.js)
//   at(path)              the place that the controls at PATH ('tracks.1.patch.menv', or 'env' for all layers) are of, or null
//   strip(place, o)       its line: { label, color }. Its points are dragged there too
//   open(place)           its window
//   kind(place)           what says the kind and opens the window, for S88ShapeBox.headed() and line()
//   drawn(place)          is it made of points?   places(t, pad): the envelopes of a sound, [{ which, name }]
(function (root) {
'use strict';
const P = root.S88Plain, B = root.S88ShapeBox, CT = root.S88Controls, U = root.S88Units, { h } = P, msg = root.S88L10n.t, NS = 'http://www.w3.org/2000/svg';
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FALL = 77, LONGEST = 30000, FREE = { a: 5, d: 300, s: 0, r: 300 };
if (!P.envelopeEditor) return;
const editor = P.envelopeEditor;
const M = editor.model, D = editor.definitions;
let g = null, count = 0;
const lend = helpers => { g = helpers; }, gesture = () => 'envelope' + ++count, bpm = () => editor.song().bpm || 120;

// ================================================================== where an envelope is
const soundOf = q => { const t = editor.song().tracks[q.t]; return q.pad == null ? t?.patch : t?.kit?.[q.pad]; };
const sounding = p => M.layers(p).flatMap((o, k) => (o.type !== 'OFF' && o.level > 0 && o.env ? [k] : []));
/** the envelopes that a place is */
const those = q => (q.which === 'layers' ? sounding(soundOf(q)).map(k => ({ where: 'op', k })) : q.which === 'menv' ? [{ where: 'menv', k: 0 }] : [{ where: 'op', k: +q.which.slice(2) }]);
const rawAt = (q, x) => { const p = soundOf(q); return (x.where === 'menv' ? p?.menv : M.layers(p)[x.k]?.env) || (x.where === 'menv' ? FREE : null); };
/** the operator it is the loudness of, or none */
const opAt = (q, x) => (x && x.where === 'op' ? M.layers(soundOf(q))[x.k] : null);
const envAt = (q, x) => D.envShown(rawAt(q, x), opAt(q, x));
const kindAt = q => { const x = those(q)[0]; return D.envKind(x ? rawAt(q, x) : null, opAt(q, x)); };
/** the operator that decides which kinds there are: of all layers, the first that shapes its own notes */
const whose = q => { const l = those(q).map(x => opAt(q, x)); return l.find(D.envOwn) || l[0]; };
/** the one that is shown: of all layers, the first */
const envOf = q => { const x = those(q)[0]; return x ? envAt(q, x) : null; };
const layerName = (p, k, several, n) => { const name = root.S88SynthIcons.ofOp(M.layers(p)[k]).name; return several ? name + ' ' + (n + 1) : name; };
const places = (/** @type {number} */ t, /** @type {number|null} */ pad = null) => {
  const p = soundOf({ t, pad }), l = sounding(p);
  return [l.length > 1 && { which: 'layers', name: msg('envelope-all-layers') }, ...l.map((k, n) => ({ which: 'op' + k, name: l.length > 1 ? layerName(p, k, true, n) : msg('envelope-loudness') })), { which: 'menv', name: msg('envelope-free') }].filter(Boolean);
};
const at = path => {
  if (path === 'env') return g && sounding(soundOf({ t: g.U.t, pad: null })).length ? { t: g.U.t, pad: null, which: sounding(soundOf({ t: g.U.t, pad: null })).length > 1 ? 'layers' : 'op' + sounding(soundOf({ t: g.U.t, pad: null }))[0] } : null;
  const m = /^tracks\.(\d+)\.(?:patch|kit\.(\d+))\.(?:ops\.(\d+)\.env|(menv))$/.exec(path);
  return m ? { t: +m[1], pad: m[2] == null ? null : +m[2], which: m[4] || 'op' + m[3] } : null;
};
const drawn = q => !!envOf(q)?.pts?.length;
/** is this stage the instrument's own still? */
const itsOwn = (q, stage) => { const x = those(q)[0], o = opAt(q, x); return !!o && (kindAt(q) === 'NATURAL' || (stage === 'release' && D.envOwn(o) && !o.env.ring)); };
const hear = q => { if (!g.playing()) g.hearSoon(q.t, q.pad ?? undefined); };

// ================================================================== changing it
/** what NOW makes of the envelope MINE, when it made WAS of the first: the same change, not the same shape */
function follow(mine, was, now) {
  const next = { ...was, ...now }, a = D.envPoints(was), b = D.envPoints(next), m = D.envPoints(mine), longer = (x, from, to) => Math.round(clamp(from > 0 ? x * to / from : to, 0, LONGEST));
  if (D.envKind(mine) !== D.envKind(was) || m.length !== a.length || a.length !== b.length) return { pts: null, sus: null, ls: null, le: null, loop: null, inv: null, beats: null, ...next, over: undefined, ring: undefined };
  const out = { ...now };
  for (const k of ['a', 'd', 'r']) if (k in now) out[k] = longer(mine[k], was[k], now[k]);
  if ('s' in now) out.s = clamp(mine.s + now.s - was.s, 0, 100);
  if (now.pts) out.pts = m.map((p, i) => [longer(p[0], a[i][0], b[i][0]), clamp(p[1] + b[i][1] - a[i][1], 0, 100), b[i][2] === a[i][2] ? p[2] : b[i][2]]);
  return out;
}
/** CHANGE is fields for env.put, or a function that says them of an envelope. was: what each was when the hand took hold */
// (of all layers, the others follow the first; REST: what they follow, where it is not all of the change)
function put(q, change, merge, was = those(q).map(x => envAt(q, x)), rest = change) {
  const own = typeof change === 'function', o = { merge, at: { track: q.t, ...(q.pad != null && { pad: q.pad }) } };
  those(q).forEach((x, i) => editor.exec('env.put', { ...x, env: own ? change(was[i]) : i ? follow(was[i], was[0], rest) : change }, o));
}
const BARE = { pts: null, sus: null, ls: null, le: null, loop: null, inv: null, beats: null, over: null, ring: null };
/** each as it was kept */
const restore = (q, kept, merge) => those(q).forEach((x, i) => editor.exec('env.put', { ...x, env: { ...BARE, ...kept[i] } }, { merge, at: { track: q.t, ...(q.pad != null && { pad: q.pad }) } }));
/** point I of the envelope E at TIME and LEVEL with BEND (each only if it is given); I past the last is the release */
function moved(e, i, { time, level, bend }) {
  const p = D.envPoints(e);
  if (i >= p.length) return { r: Math.round(time) };
  if (!e.pts?.length) return i ? { ...(time != null && { d: Math.min(10000, Math.round(time)) }), ...(level != null && { s: Math.round(level) }) } : { a: Math.min(10000, Math.round(time)) };
  return { pts: p.map((x, j) => (j === i ? [Math.round(time ?? x[0]), Math.round(level ?? x[1]), Math.round(bend ?? x[2])] : x)) };
}
const shifted = (e, i, by) => { const f = v => (v == null || v < 0 ? v : by > 0 ? (v >= i ? v + 1 : v) : v === i ? -1 : v > i ? v - 1 : v), o = { sus: f(e.sus), ls: f(e.ls), le: f(e.le) }; return e.loop && e.loop !== 'NONE' && e.loop !== 'HOLD' && !(o.le > o.ls && o.ls >= 0) ? { ...o, loop: 'NONE' } : o; };
const without = (e, i) => ({ pts: D.envPoints(e).filter((_, j) => j !== i), ...shifted(e, i, -1) });
const withOne = (e, i, point, rest) => { const p = D.envPoints(e); if (rest) p[i] = rest; p.splice(i, 0, point); return { pts: p, ...shifted(e, i, 1) }; };
const HAS = { NATURAL: [1], ADSR: [1], DAHDSR: [3], AD: [], CURVE: [1] };
/** which points go up and down in this kind */
const lifts = (kind, i) => !HAS[kind] || HAS[kind].includes(i);

// ================================================================== the picture
/** time goes to the right, the more slowly the longer it is, or in beats. It begins again where the key goes up */
const ways = beats => (beats ? { to: t => t / 1000, from: x => x * 1000 } : { to: t => Math.cbrt(t / 1000), from: x => x ** 3 * 1000 });
function lay(e, span) {
  const pts = D.envPoints(e), gate = D.envGate(e), way = ways(e.beats), last = pts.at(-1)[1], xs = [], starts = [];
  let zero = 0, T = 0, off = -1;
  const hold = e.beats ? Math.max(0.25, pts.reduce((n, p) => n + p[0], 0) / 1000 * 0.14) : 0.3;
  pts.forEach((p, i) => { starts.push([zero, T]); T += p[0]; xs.push(zero + way.to(T)); if (i === gate) { off = xs[i] + hold; zero = off; T = 0; } });
  const r = e.beats ? (e.r || 0) * bpm() / 60 : e.r || 0, end = last > 0 ? zero + way.to(T + r) : -1, whole = Math.max(xs.at(-1), off, end) * 1.03;
  return { pts, gate, way, xs, starts, off, end, tail: [zero, T], span: span || Math.max(whole, e.beats ? 1 : 1.2) };
}
/** A KIND WITH STAGES has a handle for each, and none can hide another: from one to the next there is always room for a finger, and past
 *  that a stage is the wider the longer it is. ROOM: the pixels there are, of which a handle asks NEAR; DEEP: the longest there was when
 *  a hand took hold, so that the picture does not shrink from it. at: [{ i, stage, x, level, t, lift }], x from 0 to 1 */
const STEPS = { ADSR: ['attack', 'decay', 'sustain', 'release'], DAHDSR: ['delay', 'attack', 'hold', 'decay', 'sustain', 'release'], AD: ['attack', 'decay'] };
STEPS.NATURAL = STEPS.CURVE = STEPS.ADSR;
const long = (/** @type {number} */ t) => Math.cbrt(Math.max(0, t) / 1000), AT_ONCE = 30;
/** @param {number} room @param {number} near @param {number} edge */
function stages(e, kind, room, near, edge, deep = 0) {
  const pts = D.envPoints(e), names = STEPS[kind], w = Math.max(120, room - edge * 2), gap = Math.min(near, w * 0.94 / (names.length - 1)) / w, free = 1 - gap * (names.length - 1);
  let i = 0; const at = names.map(stage => { const release = stage === 'release', sustain = stage === 'sustain', p = pts[sustain ? i - 1 : i]; if (!sustain && !release) ++i; return { i: release ? pts.length : sustain ? i - 1 : i - 1, stage, t: release ? e.r || 0 : sustain ? 0 : p[0], level: release ? 0 : p[1], bend: release ? FALL : sustain ? 0 : p[2] }; });
  const all = at.reduce((n, s) => n + long(s.t), 0), span = Math.max(1.6, deep, all); let x = 0, level = 0;
  at.forEach((s, n) => { s.from = [x, level]; s.flat = n && s.stage !== 'sustain' ? gap * (1 - Math.min(1, s.t / AT_ONCE)) : 0; x += (n ? gap : 0) + free * long(s.t) / span; s.x = x; level = s.level; });
  const place = (/** @type {number} */ v) => (edge + v * w) / room;
  return { at, span, place, unit: Math.max(1, w * free / span) };
}
function stageLine(e, S) {
  const y = v => (e.inv ? 1 - v / 100 : v / 100), out = [[S.place(0), y(0)]];
  for (const s of S.at) { const [x0, v0] = s.from, x1 = s.x - s.flat, n = Math.abs(s.bend) < 1 || v0 === s.level ? 1 : 24; for (let i = 1; i <= n; ++i) out.push([S.place(x0 + (x1 - x0) * i / n), y(v0 + (s.level - v0) * D.envBend(i / n, s.bend))]); if (s.flat) out.push([S.place(s.x), y(s.level)]); }
  return out;
}
/** the line itself, through all its bends: [[x, y], ...], and where it only waits */
function line(e, L) {
  const y = v => (e.inv ? 1 - v / 100 : v / 100), out = [[0, y(0)]]; let x = 0, v = 0;
  const leg = (x1, v1, bend) => { const n = Math.abs(bend) < 1 ? 1 : 24, x0 = x, v0 = v; for (let i = 1; i <= n; ++i) out.push([(x0 + (x1 - x0) * i / n) / L.span, y(v0 + (v1 - v0) * D.envBend(i / n, bend))]); x = x1; v = v1; };
  L.pts.forEach((p, i) => { leg(L.xs[i], p[1], p[2]); if (i === L.gate) leg(L.off, p[1], 0); });
  if (L.end >= 0) { const y0 = out.at(-1)[1], x0 = x; for (let i = 1; i <= 24; ++i) out.push([(x0 + (L.end - x0) * i / 24) / L.span, y0 * (1 - D.envBend(i / 24, FALL))]); }
  return out;
}
const ticks = (e, L, grid) => {
  if (e.beats) { const step = L.span > 12 ? 4 : L.span > 5 ? 1 : grid && L.span * 1000 / grid < 24 ? grid / 1000 : 0.25, l = []; for (let n = 0; n * step < (L.off < 0 ? L.span : L.off); ++n) l.push([n * step / L.span, Number.isInteger(n * step) ? String(n * step) : '']); return l; }
  return [10, 100, 1000, 10000].map(t => [L.way.to(t) / L.span, U.ms(t)]).filter(([x]) => x < Math.min(0.96, L.off < 0 ? 1 : L.off / L.span));
};
/** o: { label, color, big, parts, open, flip() (its settings as lines, kept in it or laid out under it by a press on its name), picked() -> which, pick(i), grid() -> ms or thousandths of a beat to snap to, menu(el, i, place) } */
function plot(q, o) {
  const svg = document.createElementNS(NS, 'svg'), path = c => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); svg.append(p); return p; };
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
  const loop = path('loop'), area = path('a'), curve = path('l'), up = path('up'), way = h('span', { class: 'rg-shape' }, svg), say = h('output');
  const e = h('div', { class: 'rg-strip en-strip', role: 'group', 'aria-label': o.label, 'data-env': q.which },
    h('button', { type: 'button', class: 'rg-name', title: o.label, 'data-k': 'env:' + q.t + '.' + (q.pad ?? '') + q.which, ...(o.flip ? { 'aria-expanded': String(!!o.open), onclick: o.flip } : { 'aria-haspopup': 'dialog', onclick: () => open(q) }) }, o.flip && P.icon(o.open ? 'up' : 'down', 12), h('span', null, o.label)), way, say,
    o.parts && !o.open && h('span', { class: 'rg-in' }, Object.values(o.parts)));
  e.style.setProperty('--c', o.color || CT.HUES.time);
  // (its width, asked once: a wave that moves it draws it each frame)
  let wide = 0, span = 0, dots = [], rule = [];
  const n = (/** @type {number} */ v) => v.toFixed(2), now = () => envOf(q), kindNow = () => kindAt(q), grid = () => o.grid?.() || 0, staged = () => STEPS[kindNow()];
  const layout = (env, kind) => stages(env, kind, wide || (o.big ? 700 : 220), o.big ? 66 : 44, o.big ? 26 : 6, span);
  const time = (env, i) => { const p = D.envPoints(env); return i < p.length ? p[i][0] : env.r || 0; }, inWords = (env, t, r) => (env.beats && !r ? msg('envelope-beats', { value: U.number(t / 1000, { upTo: 2 }) }) : U.ms(t));
  const words = (/** @type {number} */ i) => { const env = now(), p = D.envPoints(env), kind = D.envKind(env); return i >= p.length ? inWords(env, env.r || 0, true) : inWords(env, p[i][0]) + (lifts(kind, i) ? ', ' + U.percent(p[i][1]) : ''); };
  const nameOf = (/** @type {number} */ i) => { const env = now(), l = D.envPoints(env), s = STAGES[D.envKind(env)]; return i >= l.length ? msg('envelope-release') : s ? s[i].map(k => msg('envelope-' + k)).join(', ') : msg('envelope-point', { index: i + 1 }); };
  const bendWords = (/** @type {number} */ i) => msg('envelope-bend-of', { name: nameOf(i) });
  /** its stages: a handle each, always all of them */
  const reach=P.reachLine(svg);
  /** @type {Record<string,number>|null} */ let live=null;
  /** @type {Record<string,number>|null} */ let hand=null;
  let lastReach='', drawnKind='';
  function drawStages(env, kind, frame=false) {
    const S = layout(env, kind), pts = stageLine(env, S), d = pts.map(([x, y], i) => (i ? 'L' : 'M') + n(x * 100) + ' ' + n(100 - y * 100)).join(''), y = v => (env.inv ? 1 - v / 100 : v / 100), want = [];
    curve.setAttribute('d', d); area.setAttribute('d', d + 'L' + n(pts.at(-1)[0] * 100) + ' 100L' + n(pts[0][0] * 100) + ' 100Z'); loop.setAttribute('d', '');
    const wait = S.at.find(s => s.stage === 'sustain'); up.setAttribute('d', wait ? 'M' + n(S.place(wait.x) * 100) + ' 0V100' : '');
    if(frame) {
      for(const [j,s] of S.at.entries()) {
        const x=S.place(s.x);
        dots[j]?.point.at(x,y(s.level));
        if(rule[j]) rule[j].style.transform='translateX('+((x-rule[j].start)*wide)+'px)';
      }
      for(const {q:w,point} of dots.slice(S.at.length)) {
        const s=S.at.find(a=>a.i===w.i && a.stage!=='sustain');
        if(s) point.at(S.place((s.from[0]+s.x-s.flat)/2),w.y);
      }
      return;
    }
    e.classList.toggle('own', kind === 'NATURAL');
    for (const s of S.at) want.push({ i: s.i, stage: s.stage, x: S.place(s.x), y: y(s.level) });
    if (o.big) { rule.forEach(x => x.remove()); rule = S.at.map(s => Object.assign(h('s', { class: 'stage', 'data-n': msg('envelope-' + s.stage), style: { left: S.place(s.x) * 100 + '%' } }),{start:S.place(s.x)})); way.prepend(...rule); }
    if (o.big && kind !== 'NATURAL' && kind !== 'ADSR') for (const s of S.at) if (s.i < D.envPoints(env).length && s.stage !== 'sustain' && s.level !== s.from[1]) {
      const end = s.x - s.flat, x = (s.from[0] + end) / 2; if ((end - s.from[0]) * (way.clientWidth || 700) > 40) want.push({ i: s.i, bend: true, x: S.place(x), y: y(s.from[1] + (s.level - s.from[1]) * D.envBend(0.5, s.bend)) });
    }
    set(want, 1, D.envPoints(env).length);
  }
  function draw() {
    const env = now(); if (!env) return;
    if(drawnKind!==kindNow()) {
      drawnKind=kindNow();
      live=hand=null; lastReach='';
    }
    // (a hand on an instrument's own makes another kind of it)
    const said = e.querySelector('.sb-kind'), word = kindName(kindNow()); if (said && said.firstChild.textContent !== word) { said.firstChild.textContent = word; said.title = msg('envelope-choose', { now: word }); said.setAttribute('aria-label', said.title); }
    if (staged()) return drawStages(hand||live||env, kindNow());
    e.classList.remove('own');
    drawFree(hand||live||env);
  }
  function drawFree(env,frame=false) {
    const L = lay(env, span), pts = line(env, L), d = pts.map(([x, y], i) => (i ? 'L' : 'M') + n(x * 100) + ' ' + n(100 - y * 100)).join(''), turning = env.loop === 'REPEAT' || env.loop === 'ALTERNATE';
    curve.setAttribute('d', d); area.setAttribute('d', d + 'L' + n(pts.at(-1)[0] * 100) + ' 100L0 100Z');
    up.setAttribute('d', L.off >= 0 ? 'M' + n(L.off / L.span * 100) + ' 0V100' : '');
    loop.setAttribute('d', turning && env.le > env.ls ? 'M' + n(L.xs[env.ls] / L.span * 100) + ' 0H' + n(L.xs[env.le] / L.span * 100) + 'V100H' + n(L.xs[env.ls] / L.span * 100) + 'Z' : '');
    if(frame) {
      // A free drawing can have a routed release. Its points keep their
      // times as the tail changes the scale of the horizontal axis.
      for(const {q:w,point} of dots)
        point.at((w.i===L.pts.length?L.end:w.x)/L.span,w.y);
      for(const mark of rule) mark.style.transform='translateX('+((mark.time/L.span-mark.start)*wide)+'px)';
      return;
    }
    if (o.big) {
      // (a word that would run into the last one is left out)
      const room = 62 / (way.clientWidth || 700); let said = -1; rule.forEach(x => x.remove());
      const key = L.off >= 0 ? L.off / L.span : 9;
      rule = ticks(env, L, grid()).map(([x, w]) => { const fits = w && x - said > room && key - x > room; if (fits) said = x; return h('s', { 'data-n': fits ? w : '', style: { left: x * 100 + '%' } }); });
      if (L.off >= 0) rule.push(h('s', { class: 'off', 'data-n': msg('envelope-key-up'), style: { left: key * 100 + '%' } }));
      // (which way it goes round)
      if (turning && env.le > env.ls) rule.push(h('u', { class: env.loop === 'ALTERNATE' ? 'both' : null, style: { left: L.xs[env.ls] / L.span * 100 + '%', width: (L.xs[env.le] - L.xs[env.ls]) / L.span * 100 + '%' } }));
      for(const mark of rule) {
        mark.start=parseFloat(mark.style.left)/100;
        mark.time=mark.start*L.span;
      }
      way.prepend(...rule);
    }
    const want = [], y = v => (env.inv ? 1 - v / 100 : v / 100);
    L.pts.forEach((p, i) => want.push({ i, x: L.xs[i], y: y(p[1]), sus: i === L.gate && !turning }));
    if (L.end >= 0) want.push({ i: L.pts.length, x: L.end, y: 0 });
    if (o.big) L.pts.forEach((p, i) => { const from = i ? L.pts[i - 1][1] : 0, x0 = i ? (i - 1 === L.gate ? L.off : L.xs[i - 1]) : 0; if (from === p[1]) return;
      const x = (x0 + L.xs[i]) / 2, at = y(from + (p[1] - from) * D.envBend(0.5, p[2]));
      // (a ring needs room beside the points at both ends, or a finger takes the wrong one)
      const wide = way.clientWidth || 700, high = way.clientHeight || 200, far = (px, v) => Math.hypot((x - px) / L.span * wide, (at - y(v)) * high);
      if (Math.min(far(x0, from), far(L.xs[i], p[1])) > 18) want.push({ i, bend: true, x, y: at });
    });
    // (on a line there is room for a few to take hold of)
    if (!o.big && want.length > 5) want.length = 0;
    set(want, L.span, L.pts.length);
  }
  function set(want, wide, count) {
    if (dots.length !== want.length || dots.some((x, i) => !!x.q.bend !== !!want[i].bend || x.q.stage !== want[i].stage)) { const had = dots.findIndex(x => x.el === document.activeElement); dots.forEach(x => x.point.remove()); dots = want.map(w => handle(w)); if (had >= 0 && dots.length) dots[Math.min(had, dots.length - 1)].el.focus({ preventScroll: true }); }
    dots.forEach((x, j) => { x.q = want[j]; const { el, q: w } = x; x.point.at(clamp(w.x / wide, 0, 1),w.y); el.classList.toggle('sus', !!w.sus || w.stage === 'sustain'); el.classList.toggle('on', !w.bend && !!o.picked && o.picked() === w.i && w.i < count); tell(x); });
  }
  function tell({ el, q: w }) {
    const env = now(), p = D.envPoints(env), label = w.bend ? bendWords(w.i) : w.stage ? msg('envelope-' + w.stage) : nameOf(w.i);
    const own = w.stage && itsOwn(q, w.stage), text = own ? kindName('NATURAL') : w.bend ? String(p[w.i][2]) : w.stage === 'sustain' ? U.percent(p[w.i][1]) : w.stage ? inWords(env, time(env, w.i), w.i >= p.length) : words(w.i);
    const [lo, hi, v] = w.bend ? [-100, 100, p[w.i][2]] : w.stage === 'sustain' ? [0, 100, p[w.i][1]] : [0, LONGEST, time(env, w.i)];
    for (const [k, x] of [['aria-label', label], ['aria-valuetext', text], ['aria-valuemin', lo], ['aria-valuemax', hi], ['aria-valuenow', v]]) el.setAttribute(k, x);
    return msg('envelope-says', { name: label, value: text });
  }
  /** T, snapped: the point lies on the grid, and not only its leg */
  const snapped = (L, i, t, free) => { const step = free ? 0 : grid(); if (!step) return t; const T = i < L.pts.length ? L.starts[i][1] : 0; return Math.max(0, Math.round((T + t) / step) * step - T); };
  const prefix=['tracks',q.t,...(q.pad==null?['patch']:['kit',q.pad]),...(q.which==='menv'?['menv']:['ops',those(q)[0]?.k,'env'])];
  const address=(/** @type {string} */ k)=>q.which==='layers'?'tracks.'+q.t+'.env:'+k:prefix.concat(k).join('.');
  const routes=Object.fromEntries(['a','d','s','r'].map(k=>[k,{dataset:{song:address(k)}}]));
  function handle(w) {
    const el = h('i', { role: 'slider', tabindex: 0, class: w.bend ? 'bend' : null, 'data-point': w.stage === 'sustain' ? 'sustain' : (w.bend ? 'bend' : '') + w.i, 'data-stage': w.stage || null, 'data-k': o.big ? 'env.' + (w.bend ? 'bend' : w.stage === 'sustain' ? w.stage : 'point') + w.i : null }), me = { el, q: w };
    // (what a wave or a controller dropped on it moves: a setting of the song, where it is one)
    const part = w.stage && !now().pts?.length && o.parts?.[w.stage[0]];
    const tail=!w.bend && w.i===D.envPoints(now()).length;
    if(tail || w.stage && !now().pts?.length) {
      const place=address(tail?'r':w.stage[0]);
      el.dataset.song=place;
      if(!o.big) el.dataset.k='shape.'+place;
      if(w.stage==='decay') el.dataset.songY=address('s');
      if(w.stage==='sustain') el.dataset.axis='y';
    }
    // (its name and its value while a pointer rests on it, or it has the focus)
    const says = on => { if (P.dragging) return; e.classList.toggle('saying', on); say.textContent = on ? tell(me) : ''; };
    el.addEventListener('pointerenter', ev => { if (ev.pointerType !== 'touch') says(true); }); el.addEventListener('pointerleave', () => says(false)); el.addEventListener('blur', () => says(false));
    const begin = (/** @type {PointerEvent} */ ev,ring=false) => {
      if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true });
      const id = gesture(), stage = me.q.stage, i = me.q.i, was = those(q).map(x => envAt(q, x)), raw = those(q).map(x => rawAt(q, x)), e0 = was[0], L = lay(e0), kind = kindNow(), box = way.getBoundingClientRect(), from = { x: ev.clientX, y: ev.clientY }, p = L.pts[i], tall = live?Math.max(1,box.height):Math.max(110, box.height);
      const start=(!ring && live)||e0;
      const tailMotion=tail && live;
      hand=live && (!e0.pts?.length || tail)?{...start}:null;
      live=null;
      if (!me.q.bend) o.pick?.(i); const S = STEPS[kind] && layout(start, kind); span = S ? S.span : tailMotion ? lay(start).span : L.span * (i >= L.pts.length - 1 || L.gate === i ? 1.25 : 1); let sank = null;
      const move = (/** @type {PointerEvent} */ to) => {
        const k = to.shiftKey ? 0.2 : 1, dx = (to.clientX - from.x) / Math.max(40, box.width) * span * k, dy = (from.y - to.clientY) / tall * 100 * k * (e0.inv ? -1 : 1);
        if(tailMotion && !stage && hand) {
          const pos=lay(start,span);
          const [zero,T]=pos.tail;
          const t=pos.way.from(Math.max(0,pos.end+dx-zero))-T;
          const r=clamp(t*(start.beats?60/bpm():1),0,LONGEST);
          hand.r=r;
          put(q,{r:Math.round(clamp(e0.r+r-start.r,0,LONGEST))},id,was);
        }
        else if (me.q.bend) { const rise = p[1] >= (i ? L.pts[i - 1][1] : 0); put(q, moved(e0, i, { bend: clamp(Math.round(p[2] + dy * 2 * (rise ? 1 : -1)), -100, 100) }), id, was); }
        else if (stage) {
          const by = (to.clientX - from.x) * k, sustain = stage === 'sustain', r = stage === 'release', change = {};
          if(hand) {
            const key=stage[0], gap=stage==='release'?LONGEST:10000;
            if(!sustain) {
              const distance=by/S.unit;
              hand[key]=Math.round(1000*clamp(long(start[key])+distance,0,long(gap))**3);
              change[key]=Math.round(1000*clamp(long(e0[key])+distance,0,long(gap))**3);
            }
            if(lifts(kind,i) && !r) {
              hand.s=clamp(Math.round(start.s+dy),0,100);
              change.s=clamp(Math.round(e0.s+dy),0,100);
            }
            if(by||dy) put(q,change,id,was);
            else restore(q,raw,id);
            draw(); say.textContent=tell(me); return;
          }
          if (!sustain) { const c = long(r ? e0.r || 0 : p[0]) + by / S.unit, t = clamp(c, 0, long(LONGEST)) ** 3 * 1000; Object.assign(change, by ? moved(e0, i, { time: clamp(r ? t : snapped(L, i, t, to.altKey), 0, e0.pts?.length || r ? LONGEST : 10000) }) : {}); }
          // (an instrument with notes of its own is full, and a longer fall is not heard until there is somewhere to fall to: half, for a hand that begins to the side)
          const timed = { ...change };
          if (sank == null && Math.hypot(by, dy) > 3) sank = stage === 'decay' && D.envOwn(opAt(q, those(q)[0])) && p[1] === 100 && Math.abs(by) > Math.abs(dy);
          if (lifts(kind, i) && !r && (dy || sank && by)) { let v = clamp((sank ? 50 : p[1]) + dy, 0, 100); if (grid() && !to.altKey) v = Math.round(v / 5) * 5; const more = moved(change.pts ? { ...e0, ...change } : e0, i, { level: v }); Object.assign(change, more); }
          if (Object.keys(change).length) put(q, change, id, was, sank ? timed : change); else restore(q, raw, id);
        }
        else {
          const [zero, T] = i < L.pts.length ? L.starts[i] : L.tail, x = (i < L.pts.length ? L.xs[i] : L.end) + dx, r = i >= L.pts.length;
          let t = Math.max(0, L.way.from(Math.max(0, x - zero)) - T); if (r && e0.beats) t = t * 60 / bpm();
          // (of a drawing the point after it stays where it is)
          const next = !HAS[kind] && kind !== 'ADSR' && i + 1 < L.pts.length && i !== L.gate ? L.pts[i + 1][0] : null, room = next == null ? LONGEST : p[0] + next;
          t = clamp(r ? t : snapped(L, i, t, to.altKey), 0, Math.min(room, kind === 'ADSR' && !r ? 10000 : LONGEST));
          let level = r || !lifts(kind, i) ? null : clamp(p[1] + dy, 0, 100); if (level != null && grid() && !to.altKey) level = Math.round(level / 5) * 5;
          const change = moved(e0, i, { time: t, level }); if (next != null) change.pts[i + 1] = [Math.round(room - t), L.pts[i + 1][1], L.pts[i + 1][2]];
          put(q, change, id, was);
        }
        draw(); say.textContent = tell(me);
      };
      const end = () => { hand=live=null; P.dragging = false; span = 0; e.classList.remove('turning'); say.textContent = ''; draw(); hear(q); o.done?.(); if (!o.big) g.paint(); };
      if (!root.S88Hold.start(ev, { move, end, cancel: end })) { hand=null; span = 0; return; }
      P.dragging = true; e.classList.add('turning'); draw(); say.textContent = tell(me);
    };
    root.S88Hold.over(el, begin, () => { if (!me.q.bend) { o.pick?.(me.q.i); draw(); o.done?.(); } });
    if (o.menu) { root.S88Hold.rests(el, () => { if (!me.q.bend) o.pick?.(me.q.i); draw(); o.menu(el, me.q.i, me.q.bend); }); el.addEventListener('contextmenu', ev => ev.stopPropagation()); }
    el.addEventListener('focus', () => { if (!me.q.bend && !P.dragging && o.picked && o.picked() !== me.q.i) { o.pick(me.q.i); draw(); o.done?.(); } });
    el.addEventListener('dblclick', ev => { ev.stopPropagation(); if (me.q.bend) { put(q, moved(now(), me.q.i, { bend: 0 })); draw(); hear(q); } else if (part?.back) { part.back(); draw(); } else if (o.remove) o.remove(me.q.i); });
    if (part) { el.back = part.back; el.open = o.open || !o.flip ? null : o.flip; }
    el.addEventListener('keydown', ev => {
      const i = me.q.i, env = now(), p = D.envPoints(env)[i], kind = kindNow(), stage = me.q.stage, dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key], far = ev.shiftKey ? 5 : 1;
      if (o.remove && (ev.key === 'Delete' || ev.key === 'Backspace') && !me.q.bend) { ev.preventDefault(); ev.stopPropagation(); return o.remove(i); }
      if (o.menu && (ev.key === 'ContextMenu' || ev.key === 'F10' && ev.shiftKey || ev.key === 'Enter')) { ev.preventDefault(); ev.stopPropagation(); return o.menu(el, i, me.q.bend); }
      if (!dir) return; ev.preventDefault(); ev.stopPropagation();
      if (me.q.bend) put(q, moved(env, i, { bend: clamp(p[2] + (dir[0] || dir[1]) * 4 * far, -100, 100) }), 'key:bend' + i);
      else if (dir[0] && stage !== 'sustain') { const t = time(env, i), step = i < D.envPoints(env).length && grid() || Math.max(1, t * 0.04); put(q, moved(env, i, { time: clamp(t + dir[0] * step * far, 0, LONGEST) }), 'key:time' + (stage || i)); }
      else if (dir[1] && p && lifts(kind, i)) put(q, moved(env, i, { level: clamp(p[1] + dir[1] * far, 0, 100) }), 'key:level' + i);
      draw(); say.textContent = tell(me); hear(q); o.done?.();
    });
    me.point=P.pin(way,el,begin);
    return me;
  }
  // ---- on the line between the points: a press and a drag bend it, a double click puts a point there, and so does the menu
  if (o.big) {
    const where = ev => { const r = way.getBoundingClientRect(), L = lay(now()), x = clamp((ev.clientX - r.left) / r.width, 0, 1) * L.span, v = clamp(1 - (ev.clientY - r.top) / r.height, 0, 1) * 100, i = L.xs.findIndex((a, j) => x < a && (j - 1 !== L.gate || x > L.off)); return { L, x, v: Math.round(now().inv ? 100 - v : v), i: i < 0 ? L.pts.length : i }; };
    e.addAt = ev => {
      const { L, x, v, i } = where(ev), env = now(); if (L.pts.length >= M.MSEG_MAX || !env.pts?.length || L.gate >= 0 && i === L.gate + 1 && x < L.off || L.gate === L.pts.length - 1 && i > L.gate) return false;
      const [zero, T] = L.starts[i] || L.tail, t = Math.round(snapped(L, Math.min(i, L.pts.length - 1), Math.max(0, L.way.from(Math.max(0, x - zero)) - T), false)), next = L.pts[i];
      put(q, withOne(env, i, [t, v, 0], next && [Math.max(0, next[0] - t), next[1], next[2]]), gesture()); o.pick(i); draw(); hear(q); o.done?.(); return true;
    };
    way.addEventListener('dblclick', ev => { if (ev.target.closest('i, .rg-ring')) return; ev.preventDefault(); e.addAt(ev); });
    let last = null; way.addEventListener('pointerdown', ev => { last = ev; }, true);
    root.S88Hold.rests(way, () => { if (last && !last.target.closest('i, .rg-ring')) o.menuAt(way, last); }); way.addEventListener('contextmenu', ev => ev.stopPropagation());
  }
  // (what else moves its settings is seen here too, and so is a wave that moves one: ui/mod-live.js)
  if (o.parts) {
    let due = 0; for (const p of Object.values(o.parts)) { p.onShape=true; const was = p.shown; p.shown = live => { was?.(live); if (!due && !e.classList.contains('turning')) due = requestAnimationFrame(() => { due = 0; draw(); }); }; }
  }
  // A stage is a route destination. Individual points of a drawn envelope
  // have no such address. The large editor has no underlying range controls.
  const env=now();
  if(env && (!env.pts?.length || D.envPoints(env).at(-1)[1]>0)) {
    e.parts=env.pts?.length?{r:routes.r}:routes;
    e.ghost=(values,far)=>{
      const env=now(), kind=kindNow();
      if(env && kind!==drawnKind) draw();
      if(hand) return;
      if(!env) return;
      /** @param {string} k @param {number} v */
      const limited=(k,v)=>clamp(v,0,k==='s'?100:k==='r'?LONGEST:10000);
      live=values?{...env}:null;
      if(live) for(const [k,v] of Object.entries(values)) live[k]=limited(k,v);
      const key=JSON.stringify([env,far,wide]);
      if(key!==lastReach) {
        lastReach=key;
        const lines=[];
        if(!STEPS[kind]) {
          const home=lay(env);
          const ends=far?.r?.map(r=>lay({...env,r:limited('r',r)}));
          for(const {point,q:w} of dots) {
            if(!ends || w.i!==home.pts.length) {point.clear();continue;}
            point.home(home.end/home.span,0);
            for(const l of ends) lines.push([l.end/l.span,0]);
          }
        } else {
          const base=layout(env,kind);
          for(const [j,s] of base.at.entries()) {
            const point=dots[j]?.point;
            if(!point) continue;
            const axes=(s.stage==='delay'?[]:s.stage==='decay'?['d','s']:[s.stage[0]]).filter(k=>far?.[k]);
            if(!axes.length) {point.clear(); continue;}
            const at=L=>[L.place(L.at[j].x),env.inv?1-L.at[j].level/100:L.at[j].level/100];
            point.home(...at(base));
            for(const k of axes) for(const v of far[k]) lines.push(at(layout({...env,[k]:limited(k,v)},kind)));
          }
        }
        reach(lines);
      }
      if(STEPS[kind]) drawStages(live||env,kind,true);
      else drawFree(live||env,true);
    };
  }
  e.redraw = draw; e.rise = v => { e.style.setProperty('--rise', v); e.classList.toggle('tall', v >= 2); return e; };
  wide=way.clientWidth; draw();
  // (its words and rings go by its width, which it has once it stands on the page)
  if (root.ResizeObserver) { let stood = false; const ro = new ResizeObserver(() => { if (e.isConnected) { stood = true; wide = way.clientWidth; draw(); } else if (stood) ro.disconnect(); }); ro.observe(way); } // (one that has gone is let go)
  return e;
}
/** what each point of a kind is called */
const STAGES = { ADSR: [['attack'], ['decay', 'sustain']], DAHDSR: [['delay'], ['attack'], ['hold'], ['decay', 'sustain']], AD: [['attack'], ['decay']], CURVE: [['attack'], ['decay', 'sustain']] };

const kindName = k => msg('envelope-kind-' + k.toLowerCase());
const kind = q => ({ word: kindName(kindAt(q)), label: msg('envelope-choose', { now: kindName(kindAt(q)) }), id: 'envkind:' + q.t + '.' + (q.pad ?? '') + q.which, open: () => open(q) });
/** (its name and its kind have the first line, and the shape the second; it takes more where there is room) */
const strip = (q, o = {}) => { const e = B.headed(plot(q, { label: msg('envelope-title'), ...o }), kind(q)); e.units = 2; e.grows = true; return e.rise(2); };

// ================================================================== the window
const small = e => { const L = lay(e); return line(e, L); };
const POSE = { a: 60, d: 260, s: 55, r: 300 };
let shapes = null;
const kinds = op => [{ id: 'kinds', name: msg('envelope-kinds'), items: D.envKinds(op).map(k => ({ id: k, name: kindName(k), about: msg('envelope-about-' + k.toLowerCase()), points: small(k === 'NATURAL' ? { r: 0, pts: [[4, 100, 0], [1100, 0, 60]], sus: -1 } : k === 'DRAWN' ? { r: 200, pts: [[40, 90, 0], [120, 30, 50], [160, 75, -30], [200, 40, 40]], sus: 3 } : k === 'DAHDSR' ? { r: 300, pts: [[60, 0, 0], [80, 100, 0], [260, 100, 0], [500, 50, FALL]], sus: 3 } : k === 'CURVE' ? { r: 300, pts: [[160, 100, -60], [400, 45, 90]], sus: 1 } : { ...POSE, ...clean(D.envAs(POSE, k)) }) })) }];
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
const starts = () => (shapes ||= [{ id: 'starts', name: msg('envelope-starts'), items: Object.entries(editor.shapes).map(([k, e]) => ({ id: k, name: msg('envelope-start-' + k), about: msg('envelope-start-about-' + k), points: small(e) })) }]);
const LOOPS = ['NONE', 'REPEAT', 'ALTERNATE', 'HOLD'], GRIDS = { beats: [0, 1000, 500, 1000 / 3, 250, 500 / 3, 125], ms: [0, 10, 50, 100] };
const snap = { beats: 250, ms: 0 };

function open(q0) {
  let q = q0, picked = 0, shelf = null, shelfOf = ''; const mark = gesture(), kept = new Map(), all = () => places(q.t, q.pad), title = soundOf(q);
  const back = document.activeElement?.closest?.('[data-k]')?.dataset.k;
  const env = () => envOf(q), change = (c, id) => { put(q, c, id || gesture()); hear(q); }, box = () => B.now;
  const choose = kindNow => {
    const from = kindAt(q), key = k => q.which + ':' + k; if (from === kindNow) return hear(q);
    kept.set(key(from), those(q).map(x => rawAt(q, x))); const had = kept.get(key(kindNow));
    // (a kind that was left has what it was left with)
    if (had) restore(q, had, mark);
    else editor.exec('env.kind', { ...(q.which === 'layers' ? { where: 'layers' } : those(q)[0]), kind: kindNow }, { merge: mark, at: { track: q.t, ...(q.pad != null && { pad: q.pad }) } });
    picked = 0; hear(q); g.paint();
  };
  const start = name => { const e = editor.shapes[name]; picked = 0; put(q, () => ({ pts: null, sus: null, ls: null, le: null, loop: null, inv: null, beats: null, ...JSON.parse(JSON.stringify(e)) }), mark); hear(q); g.paint(); };
  const startNow = () => { const e = env(); return Object.entries(editor.shapes).find(([, x]) => JSON.stringify(x.pts) === JSON.stringify(e?.pts))?.[0]; };
  const remove = i => { const e = env(); if (!e.pts || i >= e.pts.length || e.pts.length < 2) return; change(e2 => without(e2, Math.min(i, e2.pts.length - 1))); picked = Math.max(0, Math.min(i, e.pts.length - 2)); box()?.show(); };
  const addAfter = i => { const e = env(), p = D.envPoints(e), next = p[i + 1], t = next ? Math.round(next[0] / 2) : e.beats ? 500 : 150; change(withOne(e, i + 1, [t, next ? Math.round((p[i][1] + next[1]) / 2) : Math.round(p[i][1] / 2), 0], next && [next[0] - t, next[1], next[2]])); picked = i + 1; box()?.show(); };
  const loopTo = (e, k, i) => { const other = k === 'ls' ? 'le' : 'ls', o = { [k]: i, [other]: e[other] ?? -1, loop: !e.loop || e.loop === 'NONE' || e.loop === 'HOLD' ? 'REPEAT' : e.loop }; if (o.ls < 0) o.ls = 0; if (o.le < 0) o.le = e.pts.length - 1; if (o.le <= o.ls) { if (k === 'ls') o.le = e.pts.length - 1; else o.ls = 0; } return o.le > o.ls ? o : {}; };
  const marks = (i, e) => { const turning = e.loop === 'REPEAT' || e.loop === 'ALTERNATE', n = e.pts.length; return [
    { id: 'sus', label: msg('envelope-wait-here'), on: !turning && e.sus === i, go: () => change(e.sus === i && !turning ? { sus: -1 } : { sus: i, loop: 'NONE', ls: -1, le: -1 }) },
    { id: 'ls', label: msg('envelope-loop-from'), on: turning && e.ls === i, off: i >= n - 1, go: () => change(turning && e.ls === i ? { loop: 'NONE', ls: -1, le: -1 } : loopTo(e, 'ls', i)) },
    { id: 'le', label: msg('envelope-loop-to'), on: turning && e.le === i, off: i < 1, go: () => change(turning && e.le === i ? { loop: 'NONE', ls: -1, le: -1 } : loopTo(e, 'le', i)) }]; };
  const menu = (el, i, bend) => { const e = env(), pts = e.pts?.length, then = f => () => { f(); box()?.show(); };
    if (!pts || i >= pts) return;
    P.menu(el, [{ head: msg('envelope-point', { index: i + 1 }) }, ...marks(i, e).map(m => ({ ...m, on: m.on || null, go: then(m.go) })), '-', { label: msg('envelope-straight'), off: !e.pts[i][2], go: then(() => change(moved(e, i, { bend: 0 }))) }, !bend && { label: msg('envelope-add'), off: pts >= M.MSEG_MAX, go: () => addAfter(i) }, !bend && { label: msg('envelope-remove'), bad: true, off: pts < 2, go: () => remove(i) }].filter(Boolean), { label: msg('envelope-point', { index: i + 1 }) }); };
  const toggle = (label, id, on, go) => h('div', { class: 'fld' }, h('button', { type: 'button', class: 'sw', role: 'switch', 'data-k': 'env.' + id, 'aria-checked': String(!!on), 'aria-label': label, onclick: go }, h('i')), h('b', null, label));
  const wide = e => { e.classList.add('sb-whole'); return e; }, list = (label, id, names, now, go) => h('label', { class: 'fld' }, h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': 'env.' + id, onchange: e => go(e.target.selectedIndex) }, names.map((n, i) => h('option', { selected: i === now }, n))), h('b', null, label));
  B.window({ id: 'envelope', title: msg('envelope-title'), note: q.pad == null ? g.nice(title?.name && title.name !== 'INIT' ? title.name : editor.song().tracks[q.t].name) : g.padsOf(editor.song().tracks[q.t])[q.pad], color: CT.HUES.time, back, wide: true, gone: () => !env(),
    draw(body, me) {
      const e = env(), kindNow = kindAt(q), pts = D.envPoints(e), free = !HAS[kindNow] && kindNow !== 'ADSR', n = pts.length; picked = clamp(picked, 0, free ? n - 1 : n);
      const big = plot(q, { label: msg('envelope-title'), big: true, picked: free ? () => picked : null, pick: i => { picked = Math.min(i, n - 1); }, grid: () => (e.pts?.length ? snap[env().beats ? 'beats' : 'ms'] : 0), done: () => me.show(), ...(free && { menu, remove, menuAt: (el, ev) => P.menu({ getBoundingClientRect: () => ({ left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY }), isConnected: true, focus() {} }, [{ label: msg('envelope-add-here'), off: n >= M.MSEG_MAX, go: () => big.addAt(ev) }], { label: msg('envelope-title') }) }), ...(!free && { menuAt() {} }) });
      // ---- its settings. A time is turned as a cube, so that a short one can be set
      const was = those(q).map(x => envAt(q, x)), path = i => ['envelope', q.which, i].join('.');
      const setting = (key, label, value, make, o = {}) => { const time = o.time, top = o.max || LONGEST, to = v => (time ? Math.cbrt(clamp(v / top, 0, 1)) * 100 : v), from = v => (time ? Math.round((v / 100) ** 3 * top) : v);
        const c = CT.control({ id: path(key), k: key, label, hue: 'time', color: CT.HUES.time, min: time ? 0 : o.min ?? 0, max: 100, value: to(value()), mid: o.mid, def: o.def, format: v => (o.stage && itsOwn(q, o.stage) ? kindName('NATURAL') : time ? (o.beats ? msg('envelope-beats', { value: U.number(from(v) / 1000, { upTo: 2 }) }) : U.ms(from(v))) : o.min < 0 ? U.number(v, { upTo: 0 }) : U.percent(v)), set: (v, id) => { put(q, make(from(v)), id, was); big.redraw(); }, done: () => { hear(q); me.show(); } }); c.stand?.(false); return c; };
      const time = (i, label) => setting(label + i, msg('envelope-' + label), () => pts[i][0], v => moved(e, i, { time: v }), { time: true, stage: label, max: e.pts?.length ? LONGEST : 10000, beats: e.beats }), level = (i, label) => setting(label + i, msg('envelope-' + label), () => pts[i][1], v => moved(e, i, { level: v }), { stage: label }), bend = (i, label) => setting('bend' + i, msg(label), () => pts[i][2], v => moved(e, i, { bend: v }), { min: -100, mid: true, def: 0 });
      const release = D.envGate(e) === n - 1 || pts[n - 1][1] > 0 ? setting('release', msg('envelope-release'), () => e.r ?? 300, v => ({ r: v }), { time: true, stage: 'release' }) : null, pile = l => h('div', { class: 'rg-pile sb-pile' }, l.filter(Boolean));
      const four = () => [time(0, 'attack'), time(1, 'decay'), level(1, 'sustain'), release], own = { NATURAL: four, ADSR: four, DAHDSR: () => [time(0, 'delay'), time(1, 'attack'), time(2, 'hold'), time(3, 'decay'), level(3, 'sustain'), release],
        AD: () => [time(0, 'attack'), time(1, 'decay'), bend(0, 'envelope-attack-bend'), bend(1, 'envelope-decay-bend')], CURVE: () => [time(0, 'attack'), time(1, 'decay'), level(1, 'sustain'), release, bend(0, 'envelope-attack-bend'), bend(1, 'envelope-decay-bend')] }[kindNow];
      const step = d => h('button', { type: 'button', class: 'pl-b en-step', 'data-k': 'env.step' + (d < 0 ? 'before' : 'after'), 'aria-label': msg(d < 0 ? 'envelope-point-before' : 'envelope-point-after'), disabled: picked + d < 0 || picked + d >= n, onclick: () => { picked += d; me.show(); } }, P.icon(d < 0 ? 'back1' : 'fwd', 14));
      const act = (label, id, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'env.' + id, 'aria-pressed': o.on == null ? null : String(!!o.on), disabled: o.off, onclick: () => { go(); me.show(); } }, label);
      const point = free && [h('div', { class: 'en-which' }, step(-1), h('h4', { 'aria-live': 'polite' }, msg('envelope-point-of', { index: picked + 1, count: n })), step(1)), pile([time(picked, 'time'), level(picked, 'level'), wide(bend(picked, 'envelope-bend'))]),
        h('div', { class: 'en-acts' }, marks(picked, e).map(m => act(m.label, m.id, m.go, m)), act(msg('envelope-add'), 'add', () => addAfter(picked), { off: n >= M.MSEG_MAX }), act(msg('envelope-remove'), 'remove', () => remove(picked), { off: n < 2 }))];
      const G = e.beats ? 'beats' : 'ms', gridName = v => (!v ? msg('envelope-grid-off') : e.beats ? { 1000: '1/4', 500: '1/8', 250: '1/16', 125: '1/32' }[v] || (v > 200 ? '1/8T' : '1/16T') : U.ms(v));
      const whole = e.pts?.length ? pile([free && release && wide(release), free && wide(list(msg('envelope-loop'), 'loop', LOOPS.map(l => msg('envelope-loop-' + l.toLowerCase())), Math.max(0, LOOPS.indexOf(e.loop || 'NONE')), i => { const L = LOOPS[i]; change(L === 'REPEAT' || L === 'ALTERNATE' ? { ...loopTo({ ...e, loop: L }, 'ls', Math.max(0, e.ls ?? 0)), loop: L } : { loop: L, ls: -1, le: -1, ...(L === 'NONE' && !(e.sus >= 0) && { sus: e.le >= 0 ? e.le : -1 }) }); })),
        toggle(msg('envelope-in-beats'), 'beats', e.beats, () => change(x => D.envInBeats(x, !e.beats, bpm()))), list(msg('envelope-grid'), 'grid', GRIDS[G].map(gridName), Math.max(0, GRIDS[G].indexOf(snap[G])), i => { snap[G] = GRIDS[G][i]; me.show(); }), wide(toggle(msg('envelope-upside-down'), 'inv', e.inv, () => change({ inv: e.inv ? null : 1 })))]) : null;
      const which = all(), side = h('div', { class: 'sb-side' },
        which.length > 1 && h('div', { class: 'en-places', role: 'group', 'aria-label': msg('envelope-which') }, which.map(w => h('button', { type: 'button', class: w.which === 'layers' ? 'sb-whole' : null, 'aria-pressed': String(w.which === q.which), 'data-k': 'envplace.' + w.which, onclick: () => { q = { ...q, which: w.which }; picked = 0; me.show(); } }, h('b', null, w.name), h('small', null, kindName(kindAt({ ...q, which: w.which })))))),
        q.which === 'menv' && !(soundOf(q).fenv || soundOf(q).fenv2 || (soundOf(q).mod || []).some(r => M.MOD_SRCS[r?.src] === 'MOD ENV' && r.amt)) && h('p', { class: 'sb-say' }, msg('envelope-free-idle')),
        own && pile(own()), point, whole);
      const can = D.envKinds(whose(q)).join();
      if (!shelf || shelfOf !== can) { shelfOf = can; shelf = B.tiles({ id: 'envelopekind', label: msg('envelope-kinds'), groups: kinds(whose(q)), now: () => kindAt(q), pick: choose }); shelf.more = B.tiles({ id: 'envelopestart', label: msg('envelope-starts'), groups: starts(), now: startNow, pick: start }); body.replaceChildren(side, h('div', { class: 'en-main' }, h('div', { class: 'sb-big' }, big), h('div', { class: 'en-shelf' }, shelf, shelf.more))); }
      else { body.firstChild.replaceWith(side); body.querySelector('.sb-big').replaceChildren(big); shelf.show(); shelf.more.show(); }
    } });
}
root.S88EnvelopeBox = { lend, at, strip, open, kind, drawn, places, get ready() { return !!g; } };
})(typeof window !== 'undefined' ? window : globalThis);
