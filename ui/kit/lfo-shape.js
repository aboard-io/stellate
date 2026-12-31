// @needs S88Plain.lfo
// AN LFO, LARGE: two turns of it on the left of its card, with what can be taken hold of, and under them what a note gets of it from its
// start. What moves is blue. Defines window.S88LfoShape:
//   plot(o)      the picture: { el, redraw() }. o: what it is told and what it tells
//     name       what the LFO is called          song     its place in the song, 'tracks.5.patch.lfo.0', for what is dropped on a handle
//     lfo()      its settings now                 run(id, args, merge)   a command of ui/os/app/mod.js (without its k)
//     bpm()      the tempo                        done()   a hand let go: the page may be drawn again
//     live(now)  { phase, value } while it runs, or null
//     morph()    what of its settings something else moves now (a cube's point), or null: the shape is drawn so too
//   span(l, bpm) the seconds of a turn;  rate(l, seconds, bpm) the setting that turns so: { div } where it keeps the song's time, or { rate }
//   tile(shape)  a shape as a small picture
// The handles: a point of the shape and the ring that bends the line into it; on the rail below where a note starts, the middle of the
// turn and its end (its speed); on the rail above how rounded it is; at the right edge its depth; and under a note the wait and the fade
// in. The shape itself is drawn whole, and over it what is given of it: less deep, rounded.
(function (root) {
'use strict';
const W = root, P = W.S88Plain, H = W.S88Hold, Units = W.S88Units;
const msg = W.S88L10n.t, { h } = P, NS = 'http://www.w3.org/2000/svg';
/** @type {(v:number, a:number, b:number) => number} */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RANDOM = [6, 7, 12], LONGEST = 5000;
/** the middle of the turn, as a share of it, and a place in the shape as a place in the turn, there and back */
/** @type {(l:Lfo) => number} */
const middle = l => 0.5 + (l.skew || 0) / 200 * 0.98;
/** @type {(l:Lfo, s:number) => number} */
const inTurn = (l, s) => { const c = middle(l); return s < 0.5 ? s * 2 * c : c + (s - 0.5) * 2 * (1 - c); };
/** @type {(l:Lfo, p:number) => number} */
const inShape = (l, p) => { const c = middle(l); return p < c ? p / c * 0.5 : 0.5 + (p - c) / (1 - c) * 0.5; };
function use(/** @type {NonNullable<S88PlainApi['lfo']>} */ math) { P.lfo = math; }
function host() {
  if (!P.lfo) throw Error('Missing LFO functions');
  return P.lfo;
}
const BEATS = () => host().model._internal.LFO_DIV_BEATS;
/** @type {(rate:number) => number} */
const hzOf = rate => 0.02 * 2 ** (rate / 127 * 12);
/** @type {(l:Lfo, bpm:number) => number} */
const span = (l, bpm) => l.div ? BEATS()[l.div] * 60 / bpm : 1 / hzOf(clamp(l.rate, Math.min(0, l.rate), 127));
/** @param {Lfo} l @param {number} seconds @param {number} bpm */
function rate(l, seconds, bpm) {
  if (!l.div) return { rate: Math.round(clamp(Math.log2(1 / seconds / 0.02) / 12 * 127, host().model.LFO_RATE_LOW, 127) * 10) / 10 };
  const far = (/** @type {number} */ i) => Math.abs(Math.log(BEATS()[i] * 60 / bpm / seconds));
  return { div: BEATS().reduce((best, _, i) => (i && far(i) < far(best) ? i : best), 1) };
}
/** @type {(l:Lfo, bpm:number) => string} */
const speed = (l, bpm) => l.div ? host().model.LFO_DIVS[l.div].toLowerCase().replace(/\bt$/, 'T') : hz(1 / span(l, bpm));
/** @type {(n:number) => string} */
const hz = n => (n < 0.1 ? Units.seconds(1 / n, { places: 0 }) : msg('unit-hz', { value: Units.number(n, { upTo: n < 1 ? 2 : n < 20 ? 1 : 0 }) }));

/** @type {(v:number) => string} */
const n2 = v => v.toFixed(2);
/** a line through numbers from 0 to 1, evenly from X0 to X1, in a picture of 100 by 100 */
/** @type {(ys:number[], x0?:number, x1?:number) => string} */
const lineOf = (ys, x0 = 0, x1 = 1) => ys.map((y, i) => (i ? 'L' : 'M') + n2((x0 + (x1 - x0) * i / (ys.length - 1)) * 100) + ' ' + n2(100 - y * 100)).join('');
function svg(/** @type {string[]} */ ...classes) {
  const s = document.createElementNS(NS, 'svg'), paths = classes.map(c => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); s.append(p); return p; });
  s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
  return [s, ...paths];
}
/** @param {Lfo} l @param {number[]} [trace] */
function tile(l, trace) {
  const [s, p] = svg('l');
  const turns = RANDOM.includes(l.shape) ? 5 : 1;
  const path = trace || host().model.lfoPicture(l, turns, 60).map(v => 0.5 + v * 0.42);
  p?.setAttribute('d', lineOf(path));
  return s;
}

function plot(o) {
  const { model: M, points } = host();
  const [pic, area, whole, line, zero, veil, turn] = svg('a', 'whole', 'l', 'zero', 'veil', 'turn'), [below, fill, note] = svg('a', 'l');
  const way = h('div', { class: 'rg-shape lf-way' }, pic), dot = W.S88Frames.alone(h('u', { class: 'run fly' })), hint = h('u', { class: 'hint' }), end = h('b', { class: 'lf-end' }), say = h('output');
  const under = h('div', { class: 'rg-shape lf-note' }, below), long = h('b', { class: 'lf-end' });
  const el = h('div', { class: 'lf-pic', role: 'group', 'aria-label': o.name }, way, under, say);
  if (o.compact) { under.remove(); end.hidden = true; }
  way.append(hint, dot, end);
  // (its line as it is now, and its dot, go by themselves: ui/kit/frames.js)
  const pen = o.live && W.S88Frames.pen(pic), ghost = points => pen(points.length ? [{ points, color: '#1c1e21', width: 1.5, alpha: 0.75 }] : []); under.append(long); dot.hidden = hint.hidden = true;
  /** where a press puts another point */
  const adds = on => { hint.hidden = !on; way.classList.toggle('adds', on); };
  const now = () => o.lfo(), bpm = () => o.bpm() || 120;
  // (while an end is held the picture keeps its scale, and the end goes with the hand)
  let kept = 0, noted = 0;
  const seconds = () => kept || 2 * span(now(), bpm()), cycle = () => o.trace ? 1 : span(now(), bpm()) / seconds();
  /** how long the note below is: the wait, the way in and then some of it as it goes on */
  const noteFor = () => { if (noted) return noted; const l = now(), s = ((l.wait || 0) + (l.delay || 0)) / 1000, want = Math.max(1, s * 1.4, Math.min(4, 2 * span(l, bpm()))); return [1, 2, 3, 4, 6, 8, 12, 16].find(x => x >= want) || 20; };
  const stands = () => (!o.trace && !steps() ? points(now()) || [] : []), steps = () => { const l = now(); return l.shape === 11 && !l.pts?.length && l.steps?.length || 0; };
  const drops = k => o.song + '.' + k;

  // ================================================================== what can be taken hold of
  /** @type {any[]} */ let dots = [];
  /** the handles there are now: { id, cls, x, y (0 to 1), box, label, text, k, now, lo, hi, step, sets(value, value of the other way), move } */
  function wanted() {
    const l = now(), c = cycle(), T = noteFor(), out = [], half = l.uni ? 0 : 0.5, deep = (l.depth ?? 100) / 100, put = (id, key) => v => o.run(id, { value: v }, key);
    const one = (id, cls, x, y, at) => out.push({ id, cls, x, y, box: way, ...at });
    if (!RANDOM.includes(l.shape) && l.shape !== 13) {
      const pts = stands();
      pts.forEach((q, i) => one('point' + i, 'pt', inTurn(l, q[0] / 1000) * c, q[1] / 200 + 0.5, { point: i, label: msg('lfo-point', { index: i + 1 }), text: Units.percent(q[1]), now: q[1], lo: -100, hi: 100, y1: true, x1: true, from: q,
        move: (dx, dy, id, q0, free) => { const at = inShape(l, clamp(inTurn(l, q0[0] / 1000) + dx / c, 0, 1)) * 1000; let y = clamp(q0[1] + dy * 200, -100, 100); if (!free && Math.abs(y) < 4) y = 0; o.run('lfo.point', { i, at: Math.round(at), level: Math.round(y) }, id); },
        key: (dx, dy, id) => { o.run('lfo.point', { i, at: q[0] + dx * 10, level: q[1] + dy }, id); }, back: () => remove(i) }));
      if (pts.length > 1) pts.forEach((q, i) => {
        const p = pts[(i + pts.length - 1) % pts.length], a = i ? p[0] : p[0] - 1000, mid = (a + q[0]) / 2 / 1000, x = inTurn(l, (mid + 1) % 1) * c, y = M.lfoPoints(pts, (mid + 1) % 1) / 2 + 0.5;
        // (a ring stands where there is room for it beside the points)
        const wide = (way.clientWidth || 600) * c, high = way.clientHeight || 160;
        if (p[1] === q[1] || q[0] - a < 10 || Math.hypot((q[0] - a) / 2000 * wide, (q[1] - p[1]) / 400 * high) < 24) return;
        const up = q[1] > p[1] ? 1 : -1;
        one('bend' + i, 'bend', x, y, { bend: i, label: msg('lfo-bend', { index: i + 1 }), text: Units.number(q[2]), now: q[2], lo: -100, hi: 100, y1: true, from: q[2],
          move: (dx, dy, id, b) => o.run('lfo.point', { i, bend: Math.round(clamp(b + dy * 300 * up, -100, 100)) }, id), key: (dx, dy, id) => o.run('lfo.point', { i, bend: q[2] + (dx || dy) * 4 }, id), back: () => o.run('lfo.point', { i, bend: 0 }) });
      });
    }
    /** @type {(id:string, cls:string, x:number, y:number, key:string, label:string, v:number,
     * lo:number, hi:number, text:string, by:number, more:object) => void} */
    const set = (id, cls, x, y, key, label, v, lo, hi, text, by, more) => one(id, cls, x, y, { song: drops(key), label, text, now: v, lo, hi, from: v, key: (dx, dy, m) => put('lfo.' + key, m)(clamp(v + (dx || dy) * by, lo, hi)), back: () => put('lfo.' + key)(0), ...more });
    /** @param {string} key
     * @param {{lo:number, hi:number, to:(dx:number, dy:number, value:number) => number}} f
     */
    const drag = (key, f) => ({ move: (dx, dy, id, v0) => { const { lo, hi } = f, w = clamp(Math.round(f.to(dx, dy, v0)), lo, hi); if (w !== (now()[key] ?? 0)) put('lfo.' + key, id)(w); } });
    set('phase', 'flag', (l.phase || 0) / 360 * c, 0, 'phase', msg('lfo-phase'), l.phase || 0, 0, 360, Units.degrees(l.phase || 0), 5, drag('phase', { lo: 0, hi: 360, to: (dx, dy, v) => v + dx / c * 360 }));
    set('skew', 'mid', middle(l) * c, 0, 'skew', msg('lfo-skew'), l.skew || 0, -100, 100, Units.number(l.skew || 0), 2, drag('skew', { lo: -100, hi: 100, to: (dx, dy, v) => v + dx / c * 200 / 0.98 }));
    // (the end of the first turn: further away is slower. In the song's time it goes from one length to the next)
    one('rate', 'end', Math.min(1, c), 0, { song: l.div ? '' : drops('rate'), label: msg('lfo-rate'), text: speed(l, bpm()), now: l.div || l.rate, lo: l.div ? 1 : M.LFO_RATE_LOW, hi: l.div ? BEATS().length - 1 : 127, from: span(l, bpm()),
      move: (dx, dy, id, s) => { const q = rate(l, Math.max(0.01, s + dx * seconds()), bpm()), [k, v] = Object.entries(q)[0]; if (now()[k] !== v) o.run(k === 'div' ? 'lfo.sync' : 'lfo.rate', { value: v }, id); },
      key: (dx, dy, id) => { if (l.div) { const by = BEATS().map((b, i) => [b, i]).slice(1).sort((a, b) => a[0] - b[0]).map(q => q[1]), at = by.indexOf(l.div) + Math.sign(dx || -dy); if (by[at]) o.run('lfo.sync', { value: by[at] }, id); } else o.run('lfo.rate', { value: clamp(l.rate + (dy || -dx), M.LFO_RATE_LOW, 127) }, id); } });
    set('smooth', 'top', c + (l.glide || 0) / 100 * Math.min(0.42, 0.94 - c), 1, 'glide', msg('lfo-smooth'), l.glide || 0, 0, 100, Units.percent(l.glide || 0), 2, drag('glide', { lo: 0, hi: 100, to: (dx, dy, v) => v + dx / Math.min(0.42, 0.94 - c) * 100 }));
    set('depth', 'deep', 1, half + (1 - half) * deep, 'depth', msg('lfo-depth'), l.depth ?? 100, 0, 100, Units.percent(l.depth ?? 100), 1, { ...drag('depth', { lo: 0, hi: 100, to: (dx, dy, v) => v + dy / (1 - half) * 100 }), back: () => o.run('lfo.depth', { value: 100 }) });
    const ms = (id, key, at, v, y, label) => set(id, id, at / 1000 / T, y, key, label, v, 0, LONGEST, Units.ms(v), 20, { ...drag(key, { lo: 0, hi: LONGEST, to: (dx, dy, v0) => Math.round((v0 + dx * T * 1000) / 10) * 10 }), box: under });
    ms('wait', 'wait', l.wait || 0, l.wait || 0, 0, msg('lfo-wait'));
    ms('fade', 'delay', (l.wait || 0) + (l.delay || 0), l.delay || 0, 1, msg('lfo-fade'));
    return out;
  }
  function remove(i) { if (stands().length > 1) { o.run('lfo.pointRemove', { i }); after(); } }
  function add(x, y) {
    const l = now(), c = cycle(); if (!stands().length || stands().length >= M.LFO_POINTS_MAX) return;
    o.run('lfo.pointAdd', { at: Math.round(inShape(l, x / c % 1) * 1000), level: Math.round(clamp(y, 0, 1) * 200 - 100) }); after();
  }
  const after = () => { draw(); o.done?.(); };
  let last = null, count = 0, frames = 0, trail = /** @type {number[][]} */ ([]);
  const gesture = () => 'lfo' + performance.now() + '.' + ++count;
  function handle(q) {
    const e = h('i', { role: 'slider', tabindex: 0 }), me = { e, q };
    const tell = () => { say.textContent = me.q.label + ' ' + me.q.text; };
    const begin = ev => {
      if (ev.button) return;
      ev.preventDefault(); ev.stopPropagation(); e.focus({ preventScroll: true });
      const id = gesture(), start = me.q, box = start.box.getBoundingClientRect(), from = { x: ev.clientX, y: ev.clientY };
      if (start.id === 'rate') kept = seconds();
      if (start.box === under) noted = noteFor();
      const move = to => { const k = to.shiftKey ? 0.2 : 1; start.move((to.clientX - from.x) / Math.max(40, box.width) * k, (from.y - to.clientY) / Math.max(40, box.height) * k, id, start.from, to.altKey); draw(); tell(); };
      const end = () => { P.dragging = false; kept = noted = 0; el.classList.remove('turning'); say.textContent = ''; after(); };
      if (!H.start(ev, { move, end, cancel: end })) { kept = noted = 0; return; }
      P.dragging = true; el.classList.add('turning'); tell();
    };
    // (a finger that comes down on one of these means it: the page is scrolled beside them)
    e.addEventListener('pointerdown', begin);
    // (what it is and where it stands is said as soon as a hand or the keys are on it)
    for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) { e.addEventListener(on, tell); e.addEventListener(off, () => { if (!el.classList.contains('turning')) say.textContent = ''; }); }
    if (/^(point|bend)/.test(q.id)) H.rests(e, () => menu(e, me.q));
    e.addEventListener('dblclick', ev => { ev.stopPropagation(); ev.preventDefault(); if (me.q.back) { me.q.back(); after(); } });
    e.addEventListener('keydown', ev => {
      if (me.q.point != null && (ev.key === 'Delete' || ev.key === 'Backspace')) { ev.preventDefault(); ev.stopPropagation(); return remove(me.q.point); }
      const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key], far = ev.shiftKey ? 5 : 1;
      if (!d) return;
      ev.preventDefault(); ev.stopPropagation(); me.q.key(d[0] * far, d[1] * far, 'key:' + o.song + me.q.id); after();
    });
    return me;
  }
  function menu(e, q) {
    const i = q.point ?? q.bend;
    P.menu(e, [{ label: msg('lfo-straight'), off: !stands()[i]?.[2], go: () => { o.run('lfo.point', { i, bend: 0 }); after(); } }, q.point != null && { label: msg('lfo-remove-point'), off: stands().length < 2, go: () => remove(i) }].filter(Boolean), { label: q.label });
  }

  // ================================================================== the picture
  /** what is given of a level of the shape, 0 to 1 up the picture */
  const given = (l, v) => { const deep = (l.depth ?? 100) / 100; return l.uni ? deep * (v + 1) / 2 : 0.5 + deep * v / 2; };
  /** a line's height between two of its numbers. A jump stays one */
  const between = (list, x) => { const i = Math.min(list.length - 1, Math.floor(x)), a = list[i], b = list[Math.min(list.length - 1, i + 1)]; return Math.abs(b - a) > 0.4 ? a : a + (b - a) * (x - i); };
  function draw() {
    const l = now(), c = Math.min(1, cycle()), turns = 1 / cycle(), N = 480, deep = (l.depth ?? 100) / 100, free = { ...l, phase: 0 }, chance = RANDOM.includes(l.shape);
    const goes = o.trace ? o.trace(N) : M.lfoPicture(free, Math.max(turns, 1), N).map(v => given(l, v));
    // (one turn, and it stays where it was when that was over)
    if (l.once) { const at = Math.max(0, Math.round(c * ((l.phase || 0) / 360 || 1) * N) - 2); const v = chance || l.glide ? goes[at] : given(l, M.lfoShapeAt(l.shape, (l.phase || 360) % 360 / 360 || 0.9999, free)); for (let i = Math.ceil(c * N); i <= N; ++i) goes[i] = v; }
    line.setAttribute('d', lineOf(goes));
    const foot = l.uni ? 100 : 50; area.setAttribute('d', lineOf(goes) + `L100 ${foot}L0 ${foot}Z`); zero.setAttribute('d', `M0 ${foot}H100`); veil.setAttribute('d', c < 1 ? `M${n2(c * 100)} -10H110V110H${n2(c * 100)}Z` : ''); turn.setAttribute('d', c < 1 ? `M${n2(c * 100)} 0V100` : '');
    // (the shape as it was drawn, wherever what is given is less)
    const other = deep < 1 || (l.glide > 0 && !steps() && l.shape !== 12);
    whole.setAttribute('d', !chance && other ? lineOf(Array.from({ length: 241 }, (_, i) => 0.5 + M.lfoShapeAt(l.shape, Math.min(0.99999, i / 240) || 0.00001, { ...free, glide: steps() ? l.glide : 0 }) / 2), 0, c) : '');
    end.textContent = speed(l, bpm()); end.style.left = c * 100 + '%';
    // ---- what a note gets: the wait, the way in, and then as it goes on
    if (!o.compact) {
      const T = noteFor(), per = span(l, bpm()), first = (l.phase || 0) / 360, most = Math.min(400, Math.ceil(T / per + first) + 1), fine = Math.max(24, Math.min(96, Math.round(6000 / most))), all = M.lfoPicture(free, most, most * fine), n = Math.min(2400, Math.max(480, Math.round(T / per * 24)));
      const heard = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * T - (l.wait || 0) / 1000; if (t < 0) return l.uni ? 0 : 0.5; const p = Math.min(l.once ? 0.999 : Infinity, t / per) + first, v = between(all, (l.once ? p % 1 : p) * fine), f = l.delay ? Math.min(1, t * 1000 / l.delay) : 1; return l.uni ? f * deep * (v + 1) / 2 : 0.5 + f * deep * v / 2; });
      note.setAttribute('d', lineOf(heard)); fill.setAttribute('d', lineOf(heard) + `L100 ${foot}L0 ${foot}Z`); long.textContent = Units.seconds(T, { places: 0 });
    }
    // ---- the handles
    const list = o.handles ? o.handles(wanted(), way) : wanted();
    // (each stays what it is while others come and go: a finger that has one is heard through it)
    const gone = dots.filter(d => !list.some(q => q.id === d.q.id)), lost = gone.some(d => d.e === document.activeElement);
    gone.forEach(d => d.e.remove());
    dots = list.map(q => { const d = dots.find(x => x.q.id === q.id) || handle(q); if (!d.e.isConnected && d.e.parentElement !== q.box) q.box.append(d.e); return d; });
    if (lost) dots[0]?.e.focus({ preventScroll: true });
    dots.forEach((d, i) => {
      const q = d.q = list[i], { e } = d;
      if (e.className !== q.cls) e.className = q.cls;
      e.style.left = n2(q.x * 100) + '%'; e.style.bottom = n2(q.y * 100) + '%';
      e.dataset.k = 'lfoh.' + q.id; if (q.song) e.dataset.song = q.song; else delete e.dataset.song;
      for (const [k, v] of [['aria-label', q.label], ['aria-valuetext', q.text], ['aria-valuemin', q.lo], ['aria-valuemax', q.hi], ['aria-valuenow', q.now]]) e.setAttribute(k, v);
    });
    way.classList.toggle('steps', !!steps()); way.classList.toggle('chance', chance);
  }
  // ---- steps are drawn across, as with a pen. A line gets another point where it is pressed twice, or where a finger rests
  const at = ev => { const r = way.getBoundingClientRect(); return [clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1), clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1)]; };
  // (a mouse that is near the line sees the point that it would get there, and takes it along: one press)
  /** where on the shape a hand is, if it is on the line of the first turn: [place, level] */
  const onLine = ev => { const l = now(), c = cycle(); if (ev.pointerType === 'touch' || ev.target.closest?.('i') || !stands().length || stands().length >= M.LFO_POINTS_MAX) return null;
    const [x, y] = at(ev); if (x >= c) return null; const s = inShape(l, x / c), v = M.lfoPoints(stands(), s) / 2 + 0.5; return Math.abs(v - y) * way.getBoundingClientRect().height < 12 ? [s, v, x] : null; };
  way.addEventListener('pointermove', ev => { const p = P.dragging ? null : onLine(ev); adds(!!p); if (p) { hint.style.left = n2(p[2] * 100) + '%'; hint.style.bottom = n2(p[1] * 100) + '%'; } });
  way.addEventListener('pointerleave', () => adds(false));
  way.addEventListener('pointerdown', ev => {
    last = ev; const p = !ev.button && onLine(ev); if (!p) return;
    ev.preventDefault();
    const id = gesture(), from = [ev.clientX, ev.clientY]; let mine = null, first = null;
    const done = () => { P.dragging = false; el.classList.remove('turning'); say.textContent = ''; if (mine != null) after(); };
    if (!H.start(ev, { cancel: done, end: done, move: to => {
      // (nothing until the hand goes: a press alone changes nothing)
      if (mine == null) {
        if (Math.hypot(to.clientX - from[0], to.clientY - from[1]) < 3) return;
        const place = Math.round(p[0] * 1000); adds(false); el.classList.add('turning');
        o.run('lfo.pointAdd', { at: place, level: Math.round(p[1] * 200 - 100) }, id); draw(); mine = stands().findIndex(q => q[0] === place); first = stands()[mine];
      }
      const r = way.getBoundingClientRect(), q = dots.find(d => d.q.id === 'point' + mine)?.q; if (!q || !first) return;
      q.move((to.clientX - from[0]) / r.width, (from[1] - to.clientY) / r.height, id, first, to.altKey); draw(); say.textContent = q.label + ' ' + dots.find(d => d.q.id === 'point' + mine).q.text;
    } })) return;
    P.dragging = true;
  });
  way.addEventListener('dblclick', ev => { if (ev.target.closest('i') || steps()) return; ev.preventDefault(); add(...at(ev)); });
  H.rests(way, () => { if (!last || last.target.closest('i') || steps() || !stands().length) return; const p = at(last), { clientX: x, clientY: y } = last;
    P.menu({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0 }) }, [{ label: msg('lfo-add-point'), off: stands().length >= M.LFO_POINTS_MAX, go: () => add(...p) }], { label: msg('lfo-add-point') }); });
  H.over(way, ev => {
    const n = steps(); if (!n || ev.button || ev.target.closest?.('i')) return;
    ev.preventDefault(); const id = gesture(); let was = null;
    const put = e => { const [x, y] = at(e), l = now(), i = Math.min(n - 1, Math.floor(inShape(l, x / cycle() % 1) * n)), v = Math.round(y * 200 - 100), from = was ? was[0] : i;
      // (a hand that goes fast misses none)
      for (let k = Math.min(from, i); k <= Math.max(from, i); ++k) o.run('lfo.step', { i: k, value: from === i ? v : Math.round(was[1] + (v - was[1]) * (k - from) / (i - from)) }, id);
      was = [i, v]; draw(); };
    if (!H.start(ev, { move: put, end: after, cancel: after })) return;
    P.dragging = true; put(ev);
  });
  draw();
  // (rings go by the room there is, which is known once it stands on the page)
  if (W.ResizeObserver) new W.ResizeObserver(() => el.isConnected && draw()).observe(way);
  if (o.live) W.S88Frames?.modLive?.each(el, time => {
    const x = time == null ? null : o.live(time); dot.hidden = !x; if (!x) { trail = []; ghost([]); return; }
    if (RANDOM.includes(now().shape)) {
      // (no two turns of chance are alike: what it does is drawn as it does it, over what it is like)
      if (trail.length && x.phase < trail[trail.length - 1][0]) trail = [];
      // (no more points than there are places to see)
      if (trail.length && x.phase - trail[trail.length - 1][0] < 1 / 300) trail[trail.length - 1][1] = x.value; else trail.push([x.phase, x.value]);
      const l = now(), c = Math.min(1, cycle()), up = v => 100 - (l.uni ? v * 100 : 50 + v * 50);
      ghost(trail.map(([p, v]) => [p * c * 100, up(v)]));
    }
    const l = now(), q = ++frames % 2 || RANDOM.includes(l.shape) ? null : o.morph?.() || {}; dot.style.transform = W.S88Frames.over(x.phase * Math.min(1, cycle()), l.uni ? x.value : 0.5 + x.value * 0.5);
    // (every other frame is enough for a line)
    if (q) ghost(Object.keys(q).length ? M.lfoPicture({ ...l, ...q, phase: 0 }, 1, 96).map((v, i, all) => [i / (all.length - 1) * Math.min(1, cycle()) * 100, 100 - given(l, v) * 100]) : []);
  });
  return { el, redraw: draw };
}
W.S88LfoShape = { use, plot, tile, span, rate, speed, hz };
})(typeof window !== 'undefined' ? window : globalThis);
