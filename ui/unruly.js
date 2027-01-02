// THE ROOM OF THE FOUR UNRULY SEQUENCERS (docs/UNRULY.md): one page, four machines. The picture is the machine, light on a display (ui/unruly-art.js); a hand moves
// what is in it while it plays, and the track that is chosen plays it in place of its own patterns until it is kept. Nothing is written
// before that. Every act is a command (ui/os/app/unruly.js), so what a hand does here a script can do.
// Defines window.S88Unruly { mount(element, id, host), stop(), page }.
(function (/** @type {any} */ root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NOTE = { frogs: 'frogs-frog', tide: 'tide-rock' };
/** @type {Record<string, string>} */
const ABOUT_TITLE = { frogs: 'frogs-title', tide: 'tide-title', purl: 'purl-title', proof: 'proof-title' };
/** @type {Record<string, string>} */
const ABOUT_HELP = { frogs: 'frogs-help', tide: 'tide-help', purl: 'purl-help', proof: 'proof-help' };
/** @type {Record<string, string>} */
const ABOUT_PIC = { frogs: 'frogs-picture', tide: 'tide-picture', purl: 'purl-picture', proof: 'proof-picture' };
const THING = { frogs: 'frog', tide: 'rock' }, LIST = { frogs: 'frogs', tide: 'rocks' };
let page = null;
function stop() { if (!page) return; const p = page; page = null; p.off(); }

function mount(el, id, host) {
  if (page && page.id === id && el.contains(page.box)) return; stop();
  const { S88Display: D, S88: M, S88App: A, S88C: C, S88Plain: P, S88LabStore: Store, S88SeqKit: K } = root, { h } = P, U = A.unruly, Arts = root.S88UnrulyArt, Art = Arts[id], lab = Store.get(id), calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  let s, t = (n => (n >= 0 && M.song.tracks[n].mode !== 3 ? n : [M.song.tracks.findIndex(q => q.mode === 0), M.song.tracks.findIndex((q, i) => q.mode !== 3 && U.track(i) >= 0), n, U.track()].find(i => i >= 0) ?? -1))(U.track(host?.selectedTrack?.())), // (a kit when it is asked for)
    chosen = id === 'proof' ? 0 : null, hold = null, pulled = null, goes = true, to = '', heard = false, half = 0, drawn = '', frame = 0;
  const lp = Store.page(id, { moved: x => { s = x; if (!hold) paint(); drawn = ''; M.commit?.(); } }); s = lp.now();
  const track = () => M.song.tracks[t], env = () => U.env(t), playing = () => A.playing(), say = x => { line.textContent = x; }; let quiet = 0;
  /** said over the picture for a moment: what cannot be, and what was kept. All else is seen in the picture, and is said for who listens to the page */
  const tellAll = x => { say(x); line.classList.add('is-on'); clearTimeout(quiet); quiet = setTimeout(() => line.classList.remove('is-on'), 3200); };
  const run = (act, args = {}) => { const why = C.whyNot(id + '.' + act, args), ok = lp.run(act, args); if (ok === false) tellAll(why || msg('unruly-silent')); return ok !== false; };

  // ---------------------------------------------------------------- heard: in place of the track's own patterns, while the song runs
  /** a track that rests in the scene that plays is started, and rests again when another is chosen or the room is left */
  let woke = -1, soon = 0; const rest = () => { if (woke >= 0 && playing()) M.queuePattern?.(woke, -1); woke = -1; };
  const listen = () => { if (playing()) soon = 0; const want = (playing() || performance.now() < soon) && t >= 0; if (want && playing() && heard && woke !== t && M.playSteps[t] < 0 && M.transport.mode === 'PATTERN' && M.transport.posSteps > 1) { woke = t; M.queuePattern?.(t, track().cur ?? 0); } if (want === heard && (!want || U.holds(id))) return; if (want && !heard) half = 0; heard = want; if (want) U.listen(id, t, { half: () => (goes ? half : null), to: () => to }); else { woke = -1; U.listen(); } M.flush?.(); };
  // (what is heard is put in place before the scene starts, so that the track is in it)
  const go = () => { if (playing()) { C.exec('transport.stop', {}); return; } soon = performance.now() + 2000; listen(); C.exec('transport.loop', {}); };
  const again = () => { if (heard) { U.listen(id, t, { half: () => (goes ? half : null), to: () => to }); M.flush?.(); } };
  /** where it is: the bars that are heard, and the step of them */
  function now() {
    const e = env(), step = heard && playing() ? M.playSteps[t] : -1; if (!(step >= 0)) return { r: K.play(id, e), t: null, e };
    if (!goes) return { r: K.play(id, e), t: step % K.play(id, e).len, e }; const H = U.halfOf(id, e) * e.span, x = Math.floor(step / H) % 2; if (x !== half % 2) { ++half; M.commit?.(); }
    const inside = step % H, b = Math.floor(inside / e.span), { r, at } = U.barAt(id, e, half * U.halfOf(id, e) + b); return { r, t: at * e.span + inside % e.span, e };
  }
  /** a note by itself, to hear what a thing is: while the song is still */
  const sound = note => { if (playing() || t < 0) return; const e = env(), n = K.key(e, note, s.low); host.playNote(t, e.pads ? 36 + n : n, 300, s.loud); };

  // ---------------------------------------------------------------- the picture
  const cvs = h('canvas', { class: 'un-pic', tabindex: 0, role: 'application', 'data-k': 'picture', 'aria-label': msg((Object.hasOwn(ABOUT_PIC, id) && ABOUT_PIC[id]) || 'frogs-picture'), 'aria-description': msg((Object.hasOwn(ABOUT_HELP, id) && ABOUT_HELP[id]) || 'frogs-help') }), line = h('p', { class: 'un-line', role: 'status' }), top = h('div', { class: 'un-top' }), rest_ = h('div', { class: 'un-top un-rest' }), open = h('div', { class: 'un-open', hidden: true }), hand = h('div', { class: 'un-hand' }), sets = h('div', { class: 'un-sets' });
  const stage = h('div', { class: 'un-stage' }, cvs, open, line), box = h('section', { class: 'pl un', 'data-machine': id, 'aria-label': msg((Object.hasOwn(ABOUT_TITLE, id) && ABOUT_TITLE[id]) || 'frogs-title') }, top, rest_, stage, hand, h('h3', null, msg('unruly-settings')), sets); el.replaceChildren(box);
  const look = () => { const n = now(); return { s, r: n.r, t: n.t, e: n.e, chosen, hold, near, pull: pulled, name: k => (n.e.pads ? String(k + 1) : M.noteName(k)), calm: calm.matches }; };
  // the lights: the picture's display and the notes' own under it, in one housing. Another size is another display, and the last one stays until it is lit
  let lamps = /** @type {any} */ (null), turn = 0, over_ = '', near = null; const dark = l => { if (l) { l.main.pause(); l.foot?.pause(); } };
  function lights(w, H, x) {
    const key = w + ' ' + H; if (lamps && lamps.key === key) return lamps; const want = Art.light(w, H, x), P0 = cvs.offsetLeft, at = [P0, P0, w, H], low = [P0, P0 + H - Arts.FOOT, w, Arts.FOOT], node = h('div', { class: 'un-glass', 'aria-hidden': 'true' }), old = lamps;
    node.innerHTML = D.house(want.house, at) + D.screen([P0, P0, w, want.h]) + (Art.foot ? `<i class="un-gap" style="left:${P0}px;top:${P0 + want.h}px;width:${w}px;height:${H - want.h}px"></i>` + D.screen(low) : '') + D.shine(at, 'is-flat'); if (old) { dark(old); old.last?.node.remove(); old.last = null; } stage.prepend(node); const [a, b] = node.querySelectorAll('canvas'); lamps = { key, node, last: old, main: D.view(a, want.kind, want.o), foot: b ? D.view(b, 'grid', Arts.footed(w).o) : null }; return lamps;
  }
  function draw() {
    const w = cvs.clientWidth; if (!w || t < 0) return; const x = look(), H = Math.round(Art.height(w, x)), z = Math.min(2, root.devicePixelRatio || 1); if (!drawn) { ++turn; drawn = '1'; }
    if (cvs.width !== Math.round(w * z) || cvs.height !== Math.round(H * z)) { cvs.width = Math.round(w * z); cvs.height = Math.round(H * z); cvs.style.height = H + 'px'; over_ = ''; }
    const l = lights(w, H, x), when = x.t == null ? '' : Art.flows ? x.t : Math.floor(x.t * 4), by = !!hold; l.main.tick(turn + ' ' + when, x.t != null && !!Art.flows || by, lit => Art.put(lit, w, H, x), by); l.foot?.tick(turn + ' ' + (x.t == null ? '' : Math.floor(x.t * 2)), by, lit => Art.foot(lit, w, H, x), by);
    if (l.last && l.main.frames) { l.last.node.remove(); l.last = null; }
    const mark = [turn, near && JSON.stringify(near), Art.mark(w, H, x)].join('|'); if (mark !== over_ || hold) { over_ = mark; const g = cvs.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, w, H); Art.over(g, w, H, x); }
    if (id === 'proof') { const q = chosen, l = x.r.film.lines, is = q > 0 && q < l.length - 1; if (open.hidden === is) open.hidden = !is; if (is) open.style.top = cvs.offsetTop + Art.top(q, w, x) + Art.tall(q, w, x) - Art.ROOM + 'px'; }
    if (x.t != null && id === 'tide') water(x);
  }
  let told = ''; const water = x => { const l = x.r.film.level, k = Math.floor(x.t), up = l[Math.min(l.length - 1, k + 1)] > l[k], hi = Math.max(...l), lo = Math.min(...l), is = l[k] > hi - (hi - lo) * .12 ? 'tide-high' : l[k] < lo + (hi - lo) * .12 ? 'tide-low' : up ? 'tide-coming' : 'tide-going'; if (is !== told) { told = is; line.setAttribute('aria-live', 'off'); say(msg(is)); } };
  const point = ev => { const r = cvs.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }, under = p => Art.at(p, cvs.clientWidth, cvs.clientHeight, look());
  const nowBar = () => { const n = now(), at = n.t == null ? 0 : n.t; return { bar: n.r.from + Math.floor(at / n.e.span), step: Math.floor(at % n.e.span) }; };
  const comes = q => { const { bar, step } = nowBar(), at = playing() ? bar + (step > 0 ? 1 : 0) : bar; if (run('heron', { bar: at, x: q.x, y: q.y })) say(msg('frogs-heron-came', { bar: at + 1 })); };
  const wave = () => { const { bar, step } = nowBar(), e = env(), next = playing() ? Math.ceil((step + 1) / e.beat) * e.beat : 0, at = { bar: bar + Math.floor(next / e.span), step: next % e.span }; if (run('surge', at)) say(msg('tide-sent', { bar: at.bar + 1 })); };
  const DOWN = {
    thing: (q, p) => { choose(q.i); const f = s[LIST[id]][q.i]; sound(f.note); const [x, y] = id === 'frogs' ? Art.place(f, cvs.clientWidth, cvs.clientHeight) : [Art.x(f.y, cvs.clientWidth), Art.y(f.x, cvs.clientHeight)]; return { move: a => { Object.assign(f, Art.back({ x: a.x + x - p.x, y: a.y + y - p.y }, cvs.clientWidth, cvs.clientHeight)); lp.push(s); }, up: () => tell(q.i) }; },
    perch: () => ({ move: a => { pulled = a; }, up: () => { const p = pulled, w = cvs.clientWidth, h = cvs.clientHeight; if (p && p.y < h - 110) comes(Art.back({ x: p.x - 24, y: p.y }, w, h)); } }),
    wave: () => ({ move: a => { pulled = { x: a.x, y: Math.min(a.y, cvs.clientHeight - 60) }; }, up: () => wave(), tap: () => wave() }),
    heron: q => ({ tap: () => run('heron', { bar: q.bar }) }), ground: (q) => ({ tap: () => { if (id === 'frogs') comes(q); else choose(null); } }),
    sea: () => ({ tap: () => wave() }),
    cast: (q, p) => { choose(q); const d0 = s.cast[q.c] ?? 0; sound(d0); let last = d0; return { move: a => { const d = clamp(d0 + Math.round((p.y - a.y) / 9), -21, 21); if (d === last) return; last = d; s.cast[q.c] = d; lp.push(s); sound(d); }, tap: () => {} }; },
    stitch: (q, p) => { let far = 0; return { move: a => { if (!far) choose(q); far = a.y - p.y; pulled = { far }; }, up: () => { if (far > 24) { const args = { stitch: q.c + 1, row: q.r + 1 }, open = s.ladders.find(l => l.c === q.c && q.r >= l.from && (l.to < 0 || q.r < l.to)); if (run('drop', args)) say(msg(open ? 'purl-picked' : 'purl-dropped', { stitch: q.c + 1, row: q.r + 1 })); } }, tap: () => { const same = chosen && chosen.kind === 'stitch' && chosen.r === q.r && chosen.c === q.c; choose(q); const at = cell(q); if (same) run('stitch', at); stitchSay(q); } }; },
    line: q => ({ tap: () => { choose(chosen === q.k ? null : q.k); if (chosen != null) lineSay(q.k); } }),
    axiom: q => { const e = env(), l = s.axiom, i = q.i >= 0 ? l.findIndex(n => n.s === look().r.film.lines[0].notes[q.i].s) : -1; if (look().r.film.lines[0].why !== 'axiom') return { tap: () => lineSay(0) }; if (i < 0) return { tap: () => { run('note', { step: q.s, value: q.d }); sound(q.d); } }; const n = l[i], d0 = n.d, s0 = n.s; sound(d0); return { move: a => { const x = Art.at(a, cvs.clientWidth, 0, look(), true), free = k => !l.some(m => m !== n && m.s === k); if (!x || x.kind !== 'axiom') return; const d = d0 + x.d - q.d, at = clamp(s0 + x.s - q.s, 0, e.span - 1); if (d !== n.d) sound(d); n.d = clamp(d, -7, 16); if (free(at)) n.s = at; lp.push(s); }, tap: () => { run('note', { step: s0, value: d0 }); } }; },
  };
  // (one hand, one step; Escape or a second finger, and none of it has been: ui/kit/hold.js)
  const over = () => { hold = null; pulled = null; s = lp.now(); paint(); }, move = ev => { const p = point(ev); if (!hold.far && Math.hypot(p.x - hold.p.x, p.y - hold.p.y) < 7) return; hold.far = true; P.dragging = true; hold.d.move?.(p); drawn = ''; }, end = () => { const k = hold; hold = null; s = lp.now(); if (k.far) k.d.up?.(); else k.d.tap?.(); over(); };
  cvs.addEventListener('pointerdown', ev => { if (ev.button || hold) return; const p = point(ev), q = under(p); if (!q || !root.S88Hold.start(ev, { move, end, cancel: over, waits: true })) return; near = null; hold = { id: ev.pointerId, p, q, d: null, far: false }; hold.d = DOWN[q.kind](q, p); cvs.setPointerCapture(ev.pointerId); if (q.kind !== 'line' && q.kind !== 'ground') ev.preventDefault(); });
  // (what a pointer would take is lit: a finger has no such moment)
  const nears = q => { if (JSON.stringify(q) !== JSON.stringify(near)) near = q; }; cvs.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse' || hold) return; const q = under(point(ev)); nears(q && ['thing', 'perch', 'wave', 'cast', 'stitch', 'axiom'].includes(q.kind) && !(q.kind === 'axiom' && q.i < 0) ? q : null); }); cvs.addEventListener('pointerleave', () => nears(null));
  // (a finger that scrolls the page goes past what is not a thing)
  cvs.addEventListener('touchstart', ev => { const f = ev.touches[0], q = f && under(point(f)); if (q && !['line', 'ground', 'sea', 'heron'].includes(q.kind)) ev.preventDefault(); }, { passive: false });
  cvs.addEventListener('keydown', ev => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key], go = ev.key === 'Enter' || ev.key === ' ', gone = ev.key === 'Delete' || ev.key === 'Backspace'; if (!d && !go && !gone) return; ev.preventDefault(); ev.stopPropagation(); const k = ev.shiftKey ? 10 : 3;
    if (LIST[id]) { const l = s[LIST[id]]; if (chosen == null || !l[chosen]) { if (l.length) choose(0); return; } const f = l[chosen], T = THING[id]; if (gone) { take(); return; } if (go) { choose((chosen + 1) % l.length); return; } run('place', id === 'frogs' ? { [T]: chosen + 1, x: clamp(f.x + d[0] * k, 0, 100), y: clamp(f.y - d[1] * k, 0, 100) } : { [T]: chosen + 1, x: clamp(f.x + d[1] * k, 0, 100), y: clamp(f.y + d[0] * k, 0, 100) }); tell(chosen); }
    else if (id === 'purl') { const q = chosen || { kind: 'cast', c: 0 }; if (go) { if (q.kind === 'stitch') { run('stitch', cell(q)); stitchSay(q); } return; } if (gone) { if (q.kind === 'cast') run('note', { stitch: q.c + 1 }); else run('drop', { stitch: q.c + 1, row: q.r + 1 }); return; } const c = clamp(q.c + d[0], 0, s.cast.length - 1), r = q.kind === 'cast' ? (d[1] < 0 ? 0 : -1) : q.r - d[1]; if (q.kind === 'cast' && ev.shiftKey && d[1]) { run('note', { stitch: q.c + 1, value: (s.cast[q.c] ?? 0) + d[1] }); return; } choose(r < 0 ? { kind: 'cast', c } : { kind: 'stitch', c, r }); if (r >= 0) stitchSay({ c, r }); }
    else { const n = look().r.film.lines.length, i = chosen ?? 0; if (gone || go) { run('strike', { line: look().r.film.lines[i].line + 1 }); lineSay(i); return; } choose(clamp(i + (d[1] ? -d[1] : d[0]), 0, n - 1)); lineSay(chosen); }
  });

  // ---------------------------------------------------------------- what is in the hand
  const cell = q => { const row = s.chart[q.r % s.chart.length]; return { row: q.r % s.chart.length + 1, stitch: K.mod(q.c - s.lean * q.r, row.length) + 1 }; };
  const choose = q => { chosen = q; drawn = ''; paintHand(); };
  const stitchSay = q => { const kind = lab.kindAt(s, q.r, q.c), T = { k: 'purl-k-tip', p: 'purl-p-tip', s: 'purl-s-tip', o: 'purl-o-tip', t: 'purl-t-tip', c: 'purl-c-tip' }; say(msg('purl-row', { row: q.r + 1, stitch: q.c + 1, kind: root.S88L10n.fromKey(lab.NAMES[kind]), tip: msg(T[kind]) })); };
  const lineSay = k => { const l = look().r.film.lines, q = l[k]; if (!q) return; const W = Art.why, rest = l.filter(x => x.on.includes(q.line)).length; if (!q.on.length || q.why === 'shown') { say(W(q.why) + '. ' + (k ? '' : msg('proof-resting', { n: rest }))); return; } say((q.on.length > 1 ? msg('proof-follows-two', { line: k + 1, why: W(q.why), tip: Art.tip(q.why), on: q.on[0] - l[0].line + 1, and: q.on[1] - l[0].line + 1 }) : msg('proof-follows', { line: k + 1, why: W(q.why), tip: Art.tip(q.why), on: q.on[0] - l[0].line + 1 })) + ' ' + msg('proof-resting', { n: rest })); };
  const tell = i => { if (id === 'tide') { const n = look().r.film.hits.filter(q => q.i === i && q.t >= 0).length; say(n ? msg('tide-struck', { n: i + 1, count: n }) : msg('tide-dry', { n: i + 1 })); return; } const f = s.frogs[i]; if (!f) return; const l = s.frogs.map((q, j) => [j, Math.exp(-Math.hypot(q.x - f.x, q.y - f.y) / (s.reach * .6 + 4))]).filter(([j, w]) => j !== i && w > .3).sort((a, b) => b[1] - a[1]).map(([j]) => String(j + 1)); say(l.length ? msg('frogs-hears', { n: i + 1, list: root.S88L10n.list(l) }) : msg('frogs-hears-none', { n: i + 1 })); };
  const take = () => { if (run('take', { [THING[id]]: chosen + 1 })) choose(null); };
  const btn = (k, label, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), 'data-k': k, title: o.tip || null, 'aria-pressed': o.on == null ? null : String(!!o.on), disabled: !!o.off, onclick: go }, label);
  const keepFocus = (where, make) => { const f = root.document.activeElement, k = where.contains(f) && f.dataset.k; make(); if (k) where.querySelector(`[data-k="${root.CSS.escape(k)}"]`)?.focus({ preventScroll: true }); };
  function paintHand() { keepFocus(hand, () => {
    const out = [];
    if (LIST[id]) { const l = s[LIST[id]], f = l[chosen], name = q => (env().pads ? String(K.key(env(), q, s.low) + 1) : M.noteName(K.key(env(), q, s.low))), T = THING[id]; const by = d => () => { const note = clamp(f.note + d, 0, 21); run('place', { [T]: chosen + 1, note }); sound(note); };
      if (f) out.push(h('b', null, msg(NOTE[id], { n: chosen + 1, note: name(f.note) })), btn('less', msg('unruly-less'), by(-1), { off: f.note <= 0 }), btn('more', msg('unruly-more'), by(1), { off: f.note >= 21 }), btn('take', msg('unruly-remove'), take));
      out.push(btn('add', msg(id === 'frogs' ? 'frogs-do-add' : 'tide-do-add'), () => { const k = l.length, note = [7, 9, 11, 4, 14, 16, 2, 12, 0, 18][k % 10]; if (run('add', { x: 20 + (k * 37) % 61, y: 18 + (k * 53) % 67, note })) { choose(s[LIST[id]].length - 1); sound(note); tell(chosen); } })); const wild = id === 'frogs' ? s.herons.length : s.surges.length; if (wild) out.push(btn('calm', msg(id === 'frogs' ? 'frogs-do-calm' : 'tide-do-calm'), () => run('calm'))); }
    else if (id === 'purl') { const q = chosen; if (q && q.kind === 'stitch') { const now = lab.kindAt(s, q.r, q.c); out.push(h('div', { class: 'un-kinds', role: 'group', 'aria-label': msg('purl-do-stitch') }, [...lab.KINDS].map(k => btn('kind-' + k, root.S88L10n.fromKey(lab.NAMES[k]), () => { run('stitch', { ...cell(q), kind: k }); stitchSay(q); }, { on: k === now })))); } else if (q) out.push(btn('less', msg('unruly-less'), () => { const v = (s.cast[q.c] ?? 0) - 1; run('note', { stitch: q.c + 1, value: v }); sound(v); }), btn('more', msg('unruly-more'), () => { const v = (s.cast[q.c] ?? 0) + 1; run('note', { stitch: q.c + 1, value: v }); sound(v); }), btn('take', msg('unruly-remove'), () => run('note', { stitch: q.c + 1 })));
      out.push(btn('cast', msg('purl-do-cast'), () => run('cast', { t }), { tip: msg('purl-do-cast-tip') })); if (s.ladders.length) out.push(btn('mend', msg('purl-do-mend'), () => run('mend'), { tip: msg('purl-do-mend-tip') })); }
    else { const l = look().r.film.lines, q = l[chosen], in_ = []; if (q && chosen > 0 && chosen < l.length - 1) { const sel = (k, label, list, now, go) => h('label', { class: 'un-pick' }, h('select', { class: 'pl-pick', 'data-k': k, 'aria-label': label, title: label, onchange: ev => go(ev.target.value) }, list.map(([v, w]) => h('option', { value: v, selected: v === now }, w)))); in_.push(btn('strike', msg('proof-do-strike'), () => { run('strike', { line: q.line + 1 }); lineSay(chosen); }, { tip: msg('proof-do-strike-tip') }), sel('why', msg('proof-do-because'), lab.RULES.filter(r => !(r[4] && chosen < 2)).map(r => [r[0], root.S88L10n.fromKey(r[1])]), q.why, v => { run('because', { line: q.line + 1, why: v }); lineSay(chosen); }), sel('on', msg('proof-do-rest'), l.slice(0, chosen).map((_, i) => [String(i), msg('proof-from', { n: i + 1 })]), String(q.on[0] - l[0].line), v => { run('rest', { line: q.line + 1, on: l[0].line + +v + 1 }); lineSay(chosen); })); }
      keepFocus(open, () => open.replaceChildren(...in_)); out.push(btn('axiom', msg('proof-do-axiom'), () => run('axiom', { t }), { tip: msg('proof-do-axiom-tip') })); if (s.said.length) out.push(btn('clean', msg('proof-do-clean'), () => run('clean'), { tip: msg('proof-do-clean-tip') })); }
    hand.replaceChildren(...out);
  }); }
  const keep = () => { const n = now(), name = track()?.name || ''; if (C.exec(id + '.keep', { t, from: n.r.from + 1, ...(to ? { to } : {}) }) !== false) tellAll(msg('unruly-kept', { track: name })); else tellAll(C.whyNot(id + '.keep', { t })); };
  const pickList = (k, list, now, go, o = {}) => h('select', { class: 'pl-pick', 'data-k': k, 'aria-label': o.say, title: o.tip || null, onchange: ev => go(ev.target.value) }, rowsOf(list, now));
  /** options, those of a group together under its name: [value, words, group?] */
  const rowsOf = (/** @type {[string | number, string, string?][]} */ list, /** @type {string | number} */ now) => {
    /** @type {HTMLElement[]} */ const out = [], by = new Map();
    for (const [v, w, group] of list) {
      const one = h('option', { value: v, selected: String(v) === String(now) }, w);
      if (!group) { out.push(one); continue; }
      if (!by.has(group)) { by.set(group, h('optgroup', { label: group })); out.push(by.get(group)); }
      by.get(group).append(one);
    }
    return out;
  };
  // (Play goes round the scene that is open: a song starts every pattern again at each of its sections, and the machine would begin again with it)
  function paintTop() {
    const tracks = M.song.tracks.map((tr, i) => [i, tr.name]).filter(([i]) => U.track(i) >= 0), dst = U.moves(t), groups = new Map(M.DESTS.map(d => [d.id, d.group && root.S88Settings.nice(d.group)]));
    keepFocus(top, () => { top.replaceChildren(btn('play', playing() ? msg('unruly-stop') : msg('unruly-start'), go, { cls: 'un-go', on: playing() }), pickList('use', [...(s.preset ? [] : [['', '\u2026']]), ...lab.presets.map(p => [p.id, root.S88L10n.fromKey(p.say)])], s.preset || '', v => { if (v) { chosen = id === 'proof' ? 0 : null; run('use', { value: v }); } }, { say: msg('unruly-do-use') }), btn('roll', msg('unruly-do-roll'), () => run('roll'), { tip: msg('unruly-do-roll-tip') }), btn('keep', msg('unruly-do-keep'), keep, { tip: msg('unruly-do-keep-tip'), cls: 'un-keep' })); });
    keepFocus(rest_, () => { rest_.replaceChildren(
      h('label', { class: 'un-pick' }, h('span', null, msg('unruly-track', { track: '' }).trim()), pickList('track', tracks, t, v => { rest(); t = +v; half = 0; drawn = ''; paint(); again(); }, { say: msg('unruly-track-tip') })), h('label', { class: 'un-pick' }, h('span', null, msg('unruly-moves')), pickList('moves', [['', msg('unruly-moves-none')], ...dst.map(d => [d, C.about?.('lane.add', { dst: d })?.label || d, groups.get(d)])], to, v => { to = v; again(); }, { say: msg('unruly-moves'), tip: msg('unruly-moves-tip') })), btn('goes', msg('unruly-on'), () => { goes = !goes; half = 0; paintTop(); again(); }, { on: goes, tip: msg('unruly-on-tip') }), btn('back', '−' + s.bars, () => run('next', { by: -1 }), { off: s.from - s.bars < 0, tip: msg('unruly-bar', { n: Math.max(1, s.from - s.bars + 1) }) }), h('output', { class: 'un-from' }, msg('unruly-bar', { n: s.from + 1 })), btn('next', '+' + s.bars, () => run('next'), { tip: msg('unruly-do-next-tip') }));
  }); }
  const order = [...lab.own.map(q => q[0]), 'bars', 'low', 'loud', 'seed'];
  function paintSets() { keepFocus(sets, () => sets.replaceChildren(...order.map(k => { const x = lab.setting(s, k); return P.range({ id: k, label: x.short, tip: x.tip, value: s[k], min: x.lo, max: x.hi, step: 1, def: x.def, format: x.show, set: v => { hold = hold || { id: -1, d: {} }; s[k] = Math.round(v); lp.push(s); drawn = ''; }, done: () => { hold = null; s = lp.now(); paint(); } }); }))); }
  function paint() { if (!page && box.parentNode !== el) return; if (t >= 0 && !track()) t = U.track(); if (chosen != null && LIST[id] && !s[LIST[id]][chosen]) chosen = null; paintTop(); paintHand(); paintSets(); drawn = ''; }

  // ---------------------------------------------------------------- the frame
  const pace = root.S88True.pace(cvs); let ran = playing();
  const tick = ms => { if (!box.isConnected) { stop(); return; } frame = requestAnimationFrame(tick); if (root.document.hidden) return; if (ran !== playing()) { ran = playing(); paintTop(); drawn = ''; } listen(); if (hold || pace.due(ms, true)) { try { draw(); } catch (e) { stop(); throw e; } } };
  const song = why => { if (why === 'load') { heard = false; t = U.track(); paint(); } }; root.S88Doc.listeners.push(song); const see = new ResizeObserver(() => { drawn = ''; }); see.observe(cvs);
  page = { id, box, look, get track() { return t; }, off() { cancelAnimationFrame(frame); dark(lamps); clearTimeout(quiet); see.disconnect(); lp.stop(); const l = root.S88Doc.listeners, i = l.indexOf(song); if (i >= 0) l.splice(i, 1); rest(); U.listen(); M.flush?.(); P.closeMenu?.(); } };
  paint(); frame = requestAnimationFrame(tick);
}
root.addEventListener?.('pagehide', stop);
root.S88Unruly = { mount, stop, get page() { return page; } };
})(typeof window !== 'undefined' ? window : globalThis);
