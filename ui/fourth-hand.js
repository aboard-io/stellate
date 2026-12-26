// THE FOURTH HAND's page (docs/FOURTH-HAND.md), at #lab:fourth-hand/in, or as a track's instrument. Its pictures are
// ui/fourth-hand-art.js. What is blue is moved by dragging it: the pins round and along a wheel, how high they stand, the comb,
// its mounting, the wheels on their arbors and their teeth, the flywheel, the balance's stud, the hammer's spring. Every change
// is a command (ui/os/app/lab-fourth.js), one drag one step of undo. The plain view has all of it as controls.
// While it runs, the picture is what the engine measured a moment ago, moved on evenly between two reports.
// In a rack (ui/kit/classics/fourthhand.js) each stands on a page of its own: HOST.rack is what it is set to and what is done to it,
// and the rack says when to draw. HOST.plain is its plain view alone, for the settings its drawing has no place for.
// Defines window.S88FourthHand { mount(element, host), stop(), make(): one more, page: what it shows now, for a test }.
(function (root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), SEEN = 25, BEHIND = 0.055;
function make() {
let page = null; const self = { mount, stop, get page() { return page; } };
function stop() { if (!page) return; const p = page; page = null; p.off(); root.S88Plain.closeMenu(); }

function mount(el, host = {}) {
  if (page && host.rack && page.move) { page.move(el, host); return; } if (page && el.contains(page.box)) return; stop();
  const { S88: M, S88C: K, S88Plain: P, S88Fourth: F, S88FourthPlayer: Player, S88FourthArt: Art, S88LabStore: Store } = root, { h } = P;
  const hosted = host.hosted || null; let rack = host.rack || null; const args = a => (hosted ? { ...a, t: hosted.t } : a), hold = rack ? { now: () => rack.st(), push: q => rack.push(q, !!dragging), stop() {} } : Store.page('fourth', { t: () => (hosted ? hosted.t : null), moved(s) { state = s; fresh(); } });
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  let hand = 0, chosen = null, plain = !!host.plain, dragging = null, frame = 0, raf = 0, said = 0, state = hold.now();

  // ---------------------------------------------------------------- doing things
  const say = text => { line.textContent = text; clearTimeout(said); said = setTimeout(tally, 5000); };
  const does = (id, a = {}) => {
    if (rack) { const ok = rack.run(id, a); state = hold.now(); fresh(); if (!ok) say(root.S88App.rackError || ''); return ok; }
    const v = args(a); if (!K.when('fourth.' + id, v)) { say(K.whyNot('fourth.' + id, v) || ''); return false; }
    const r = K.exec('fourth.' + id, v); if (r && r.catch) r.catch(e => say(String(e && e.message || e))); return r;
  };
  /** the page's copy was changed: the commands do the same */
  const push = () => { hold.push(state); fresh(); };
  const wheel = () => state.wheels[hand], pinOf = c => (c && state.wheels[c.q].pins.find(p => p.id === c.id)) || null;
  const choose = c => { chosen = c; if (c) hand = c.q; paintBar(); fresh(); };
  const put = (key, v) => { const x = F.SET[key], n = Store.kept(x, Math.round(v / x.step) * x.step); let o = state; for (const k of x.path.slice(0, -1)) o = o[k]; o[x.path.at(-1)] = +n.toFixed(4); push(); };
  const get = key => F.SET[key].path.reduce((o, k) => o[k], state), shown = key => F.SET[key].name + ': ' + F.SET[key].show(get(key));

  // ---------------------------------------------------------------- the page
  const btn = (label, ic, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), title: o.tip, 'aria-pressed': o.on == null ? null : String(!!o.on), 'aria-haspopup': o.menu ? 'menu' : null, disabled: o.off, 'data-k': o.k, onclick: ev => go(ev.currentTarget) }, ic && P.icon(ic, 18), h('span', null, label));
  const bar = h('div', { class: 'fh-bar' }), line = h('p', { class: 'fh-line', role: 'status' }), value = h('div', { class: 'fh-value', hidden: true, 'aria-hidden': 'true' });
  const top = h('canvas', { role: 'img', 'aria-label': msg('fourth-picture') }), flat = h('canvas', { role: 'application', tabindex: 0, 'aria-label': msg('fourth-strip'), 'aria-description': msg('fourth-strip-help') });
  const upper = h('div', { class: 'fh-paper' }, top), head = h('div', { class: 'fh-head' }), lower = h('div', { class: 'fh-paper' }, head, h('div', { style: { position: 'relative' } }, flat), line), list = h('div', { class: 'fh-plain', hidden: true });
  const strip = flat.parentNode, box = h('div', { class: 'pl fh' }, P.defs(), bar, h('div', { class: 'fh-both' }, upper, lower), list, value);
  el.replaceChildren(box);
  const flip = key => put(key, get(key) ? 0 : 1);
  const held_ = () => btn(msg('fourth-held'), null, () => flip('comb.held'), { on: state.comb.held, tip: msg('fourth-held-about'), k: 'held' }), direct_ = () => btn(msg('fourth-direct'), null, () => flip('drive.direct'), { on: state.drive.direct, tip: msg('fourth-direct-about'), k: 'direct' });
  /** a hand has let go */
  const letGo = () => { dragging = null; value.hidden = true; if (rack) rack.done(); fresh(); };
  /** px of the screen to one of the page's: it is drawn smaller in a rack */
  const scale = () => (box.offsetWidth && box.getBoundingClientRect().width / box.offsetWidth) || 1;
  function paintBar() {
    const going = !!(Player.run || Player.busy), was = document.activeElement?.dataset?.k;
    if (rack) { const has = F.START.some(q => q.id === state.preset); bar.replaceChildren(h('select', { class: 'pl-pick', 'data-k': 'use', 'aria-label': msg('fourth-do-use'), title: msg('fourth-do-use'), onchange: ev => { ev.stopPropagation(); if (ev.target.value) { chosen = null; rack.set({ use: ev.target.value }, msg('fourth-do-use')); } } }, !has && h('option', { value: '', selected: true }, ''), F.START.map(q => h('option', { value: q.id, selected: state.preset === q.id }, q.name))), held_(), direct_()); }
    else bar.replaceChildren(...[
      !hosted && btn(msg(going ? 'fourth-do-stop' : 'fourth-do-play'), null, () => does(going ? 'stop' : 'play'), { cls: 'fh-go', on: going, k: 'play' }),
      btn(msg('fourth-do-use'), 'down', at => P.menu(at, F.START.map(p => ({ label: p.name, on: state.preset === p.id, go: () => { chosen = null; does('use', { value: p.id }); } })), { label: msg('fourth-do-use') }), { menu: true, k: 'use' }),
      held_(), direct_(),
      btn(msg('fourth-to-song'), 'down', at => P.menu(at, [!hosted && { label: msg('fourth-do-keep'), go: () => { if (does('keep')) say(msg('fourth-kept')); } }, { label: msg('fourth-do-print'), go: () => does('print') }].filter(Boolean), { label: msg('fourth-to-song') }), { menu: true, k: 'song' }),
      btn(msg('fourth-plain'), null, () => { plain = !plain; paintBar(); fresh(); }, { on: plain, k: 'plain' })].filter(Boolean));
    head.replaceChildren(P.choice(msg('fourth-in-hand'), [[0, msg('fourth-left')], [1, msg('fourth-right')]], hand, q => { hand = q; chosen = null; paintBar(); fresh(); }),
      btn(msg('fourth-put-in'), 'plus', putIn, { k: 'pin' }), btn(msg('fourth-do-unpin'), 'bin', takeOut, { off: !pinOf(chosen), k: 'unpin' }), h('span', null, msg('fourth-strip-how')));
    if (was) box.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus();
  }
  function takeOut() { if (!pinOf(chosen)) return; const c = chosen; chosen = null; does('unpin', { wheel: c.q + 1, pin: c.id }); paintBar(); flat.focus({ preventScroll: true }); say(msg('fourth-taken-out')); }

  // ---------------------------------------------------------------- what the engine measured, and what is heard of it now
  const frames = new Map(), how = new Map(), lit = new Map(); let shownAt = null, last = null, lastTold = 0, reports = 0;
  const report = () => (rack ? rack.now() : hosted ? hosted.now() : Player.now()), key = (q, id) => q + ':' + id;
  /** the place that is heard now, in sixteenths, or null */
  function follow(now) {
    const n = report(); if (!n || !n.on) { if (last) { last = null; frames.clear(); shownAt = null; } return null; }
    if (n !== last) {
      if (last && Math.abs(n.pos - last.pos) > 4) { frames.clear(); shownAt = null; } last = n; lastTold = now; ++reports; const first = Math.round(n.from * SEEN);
      for (let i = 0; i * 4 + 3 < n.frames.length; ++i) frames.set(first + i, n.frames.slice(i * 4, i * 4 + 4)); for (const k of frames.keys()) if (k < first - 40) frames.delete(k);
      for (let i = 0; i + 6 < n.events.length; i += 7) { const [at, , big, q, i2, , kind] = n.events.slice(i, i + 7), p = state.wheels[q].pins[i2]; if (p && kind !== 5) pending.set(at.toFixed(3) + key(q, p.id), { at, q, id: p.id, kind, big }); }
    }
    const rate = bpm() / 15, to = n.pos + Math.min(0.12, (now - lastTold) / 1000) * rate - BEHIND * rate; shownAt = shownAt == null || Math.abs(to - shownAt) > 1 ? to : Math.max(shownAt, shownAt + (to - shownAt) * 0.5);
    for (const [k, e] of pending) if (e.at <= shownAt) { pending.delete(k); if (seen.has(k)) continue; seen.add(k); if (seen.size > 200) seen.delete(seen.values().next().value); how.set(key(e.q, e.id), [e.kind, e.big]); if (e.kind !== 3) lit.set(key(e.q, e.id), now); }
    return shownAt;
  }
  const pending = new Map(), seen = new Set(), bpm = () => (M.song && M.song.bpm) || 120;
  const between = at => { const x = at * SEEN, k = Math.floor(x), a = frames.get(k), b = frames.get(k + 1) || a; return a ? a.map((v, i) => v + (b[i] - v) * (x - k)) : [0, 0, 0, 0]; };
  const glow = (q, id, now) => { const t = lit.get(key(q, id)); return t == null ? 0 : clamp(1 - (now - t) / 220, 0, 1); };

  // ---------------------------------------------------------------- drawing
  let L = null, S = null; const pen = canvas => canvas.getContext('2d');
  function size() {
    const W = upper.clientWidth, d = Math.min(3, root.devicePixelRatio || 1); if (!W) return false; L = Art.section(W); const w = lower.clientWidth, beside = lower.offsetTop < upper.offsetTop + 40; S = Art.strip(w, beside ? L.H - head.offsetHeight - 34 : w > 700 ? 280 : 0);
    for (const [c, H] of [[top, L.H], [flat, S.H]]) { const w = Math.round(W * d), t = Math.round(H * d); if (c.width !== w || c.height !== t) { c.width = w; c.height = t; c.style.height = H + 'px'; } }
    return true;
  }
  let here = [0, 0], scene = null;
  function draw(now) {
    raf = 0; if (!page || page.box !== box) return; if (!box.isConnected) { stop(); return; } if (plain) { if (report() && !rack) again(); return; } if (!size()) { again(); return; }
    // (for less motion the machine stands still: the line on the strip, and what each pin did, still tell)
    const at = follow(now), moving = at != null && !calm.matches, f = moving ? between(at) : [0, 0, 0, 0], pos = moving ? at : 0, n = last, d = Math.min(3, root.devicePixelRatio || 1);
    // (a wheel whose pin or arbor is held stands still under the finger)
    here = [0, 1].map(q => (dragging && dragging.q === q ? dragging.here : pos + f[0]));
    scene = { here, pos, comb: f[2], hammer: f[3], wheel: f[0], shaft: f[1], ring: n ? n.ring : [], drum: n ? n.drum : 0, going: moving ? 1 : 0, time: now, hand, pin: chosen, lit: (q, id) => glow(q, id, now) };
    let g = pen(top); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, L.W, L.H); Art.drawSection(g, L, state, scene);
    g = pen(flat); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, S.W, S.H); Art.drawStrip(g, S, wheel(), { here: at == null ? null : at + f[0], how: id => how.get(key(hand, id)) || null, lit: id => glow(hand, id, now), pin: chosen && chosen.q === hand ? chosen.id : null, name: i => F.noteName(state.low + i) });
    place(); ++frame; if (n || dragging) again();
  }
  let due = true; const again = () => { if (rack) { due = true; return; } if (!raf) raf = requestAnimationFrame(draw); };

  // ---------------------------------------------------------------- what is held by a grip: a real slider over the picture, 44 px
  /** @type {any[]} */ const grips = [];
  const grip = (id, where, move, on = upper) => {
    const x = F.SET[id], e = h('div', { class: 'fh-grip', role: 'slider', tabindex: 0, 'data-k': id, 'aria-valuemin': x.lo, 'aria-valuemax': x.hi, title: x.name });
    e.addEventListener('pointerdown', ev => {
      if (ev.button) return; ev.preventDefault(); e.focus({ preventScroll: true }); e.setPointerCapture(ev.pointerId); const was = get(id), from = [ev.clientX, ev.clientY], z = scale(), q = /^wheel(\d)\.start/.exec(id); dragging = { q: q ? q[1] - 1 : -1, here: q ? here[q[1] - 1] : 0 };
      const go = m => { put(id, move(was, (m.clientX - from[0]) / z, (m.clientY - from[1]) / z, m)); tell(shown(id), m.clientX, m.clientY); }, up = () => { e.removeEventListener('pointermove', go); letGo(); };
      tell(shown(id), ev.clientX, ev.clientY); e.addEventListener('pointermove', go); e.addEventListener('pointerup', up, { once: true }); e.addEventListener('pointercancel', up, { once: true });
    });
    e.addEventListener('dblclick', () => put(id, x.def));
    e.addEventListener('keydown', ev => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key]; if (!by && ev.key !== 'Home' && ev.key !== 'End') return; ev.preventDefault(); put(id, ev.key === 'Home' ? x.lo : ev.key === 'End' ? x.hi : get(id) + by * Math.max(x.step, (x.hi - x.lo) / 100)); });
    on.append(e); grips.push({ id, e, where, x });
  };
  const curve = (was, by, lo, hi) => clamp(lo * (hi / lo) ** (Math.log(was / lo) / Math.log(hi / lo) + by), lo, hi);
  const round = (q, m) => { const [x, y] = spot(top, m); return Math.atan2(L.cy - y, L.way[q] * (x - L.x[q])) / (2 * Math.PI); };
  for (const q of [0, 1]) {
    let from = null; grip('wheel' + (q + 1) + '.start', () => [L.x[q], L.cy], (was, dx, dy, m) => { if (Math.hypot(dx, dy) < 6) { from = null; return was; } from ??= round(q, m); /* (at the middle there is no angle yet) */ return F.turned(was + round(q, m) - from); });
    grip('wheel' + (q + 1) + '.teeth', () => [L.x[q] - 20 + L.aside * q, L.teeth], (was, dx, dy) => was + (dx - dy) / 9);
  }
  grip('comb.gap', () => [L.mid, L.cy - (state.comb.gap + (scene ? scene.comb : 0)) * L.v], (was, _dx, dy) => was - dy / L.v / 2);
  grip('comb.stiff', () => [L.mid, L.mount + 4], (was, dx, dy) => curve(was, (dx - dy) / 150, 0.5, 20));
  grip('drive.fly', () => [L.x[0] + 14 + (L.small - 14) * (0.25 + 0.75 * state.drive.fly / 100), L.low], (was, dx, dy) => was + (dx - dy) * 1.4);
  const stud = () => { const a = Math.PI + state.drive.error / 190 * 1.3; return [L.x[1] + Math.sin(a) * (L.small + 5), L.low - Math.cos(a) * (L.small + 5)]; };
  grip('drive.error', stud, (was, dx, dy) => was - dx * 1.7 - dy * 0.8);
  grip('hammer.spring', () => [L.mid + L.drum * 0.78, L.skin - 18 - 47 + (150 - state.hammer.spring) * 0.12], (was, dx, dy) => was + dy * 1.6 + dx);
  const name = text => h('p', { class: 'fh-name', 'aria-hidden': 'true' }, text), names = { comb: name(msg('fourth-comb')), fly: name(), balance: name(), drum: name(msg('fourth-drum')), left: name(), right: name() }; upper.append(...Object.values(names));
  const dots = [['drive.fly', () => grips.find(g => g.id === 'drive.fly').where()], ['drive.error', stud], ['comb.stiff', () => [L.mid, L.mount]]].map(([id, where]) => { const e = h('i', { 'aria-hidden': 'true', style: { position: 'absolute', left: 0, top: 0, width: '16px', height: '16px', margin: '-8px 0 0 -8px', 'border-radius': id === 'comb.stiff' ? '3px' : '50%', background: Art.C.move, border: '2px solid #fff', 'box-sizing': 'border-box', 'pointer-events': 'none' } }); upper.append(e); return { e, where }; });
  const to = (e, [x, y]) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }, label = (e, x, y, text) => { if (text != null && e.textContent !== text) e.textContent = text; e.style.transform = `translate(calc(${x.toFixed(0)}px - 50%), ${y.toFixed(0)}px)`; };
  function place() {
    for (const g of grips) { to(g.e, g.where()); const v = String(+get(g.id).toFixed(3)); if (g.e.getAttribute('aria-valuenow') !== v) { g.e.setAttribute('aria-valuenow', v); g.e.setAttribute('aria-valuetext', g.x.show(get(g.id))); g.e.setAttribute('aria-label', g.x.name); } } for (const d of dots) to(d.e, d.where());
    const under = L.low + L.small + 11; label(names.fly, L.x[0], under, msg(state.drive.direct ? 'fourth-direct' : 'fourth-fly')); label(names.balance, L.x[1], under, state.drive.error >= 1 ? msg('fourth-swing', { swing: F.swing(state.drive.error).toFixed(0) }) : msg('fourth-even')); label(names.drum, L.mid, under); label(names.comb, L.mid, 2);
    for (const [q, e] of [[0, names.left], [1, names.right]]) label(e, L.x[q] + 12 + L.aside * q, L.teeth - 8, msg('fourth-teeth'));
  }
  const tell = (text, x, y) => {
    value.hidden = false; value.textContent = text; const w = value.offsetWidth; if (rack) { const b = spot(box, { clientX: x, clientY: y }); value.style.transform = `translate(${clamp(b[0] - w / 2, 6, box.offsetWidth - w - 6)}px, ${Math.max(6, b[1] - 74)}px)`; return; } // (what is drawn at a scale is its own window)
    value.style.position = 'fixed'; value.style.transform = `translate(${clamp(x - w / 2, 6, innerWidth - w - 6)}px, ${Math.max(6, y - 74)}px)`;
  };

  // ---------------------------------------------------------------- the pins, held in either picture
  const near = (list, x, y, far = 22) => { let best = null, d = far; for (const p of list) { const k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; best = p; } } return best; };
  const spot = (c, ev) => { const r = c.getBoundingClientRect(), z = scale(); return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z]; };
  const onWheels = (x, y, far = 20) => near([0, 1].flatMap(q => state.wheels[q].pins.map(p => { const a = Art.angle(L, state.wheels[q], p, here[q]), r = (p.drum ? L.R * 0.86 : L.R) + 6 + p.high * L.R * 0.16; return { q, id: p.id, x: L.x[q] + L.way[q] * Math.cos(a) * r, y: L.cy - Math.sin(a) * r }; })), x, y, far);
  const onStrip = (x, y, far = 16) => near(wheel().pins.map(p => ({ q: hand, id: p.id, x: S.x(Art.speaks(wheel(), p), wheel().teeth), y: S.y(p) })), x, y, far);
  /** a finger is wider than a mouse: 44 px across */
  const reach = ev => (ev.pointerType === 'mouse' ? undefined : 23 / Math.min(1, scale()));
  /** a sixteenth when it is near one, or a third of a beat */
  const snap = at => { for (const [n, by] of [[1, 0.24], [4 / 3, 0.08]]) { const k = Math.round(at / n) * n; if (Math.abs(at - k) < by) return k; } return at; };
  const about = p => (p.drum ? msg('fourth-drum') : F.noteName(state.low + p.tongue)) + ', ' + msg('fourth-mm', { value: p.high.toFixed(2) });
  const setAt = (w, p, at) => { p.turn = +F.turned(at / w.teeth + w.start).toFixed(7); };
  function held(canvas, ev, c, move) {
    ev.preventDefault(); canvas.setPointerCapture(ev.pointerId); choose({ q: c.q, id: c.id }); dragging = { q: c.q, here: here[c.q] }; const p0 = { ...pinOf(chosen) }, w = state.wheels[c.q], from = spot(canvas, ev), at0 = Art.speaks(w, p0); let gone = false;
    const show = m => tell(about(pinOf(chosen)), m.clientX, m.clientY), go = m => { const xy = spot(canvas, m); if (!gone && Math.hypot(xy[0] - from[0], xy[1] - from[1]) < 5) return; gone = true; const p = pinOf(chosen); if (!p) return; move(state.wheels[c.q], p, p0, at0, xy, from); how.delete(key(c.q, c.id)); push(); show(m); };
    const up = () => { canvas.removeEventListener('pointermove', go); letGo(); }; show(ev); canvas.addEventListener('pointermove', go); canvas.addEventListener('pointerup', up, { once: true }); canvas.addEventListener('pointercancel', up, { once: true });
  }
  top.addEventListener('pointerdown', ev => {
    if (ev.button || !L) return; const [x, y] = spot(top, ev), c = onWheels(x, y, reach(ev)); if (!c) { const q = [0, 1].find(k => Math.hypot(x - L.x[k], y - L.cy) < L.R); if (q != null && q !== hand) { hand = q; chosen = null; paintBar(); fresh(); } return; }
    const round_ = xy => Math.atan2(L.cy - xy[1], L.way[c.q] * (xy[0] - L.x[c.q])), far = xy => Math.hypot(xy[0] - L.x[c.q], xy[1] - L.cy);
    held(top, ev, c, (w, p, p0, _at0, xy, from) => { const still = dragging.here; setAt(w, p, snap(((Art.speaksAt(L, w, p0, still, Art.angle(L, w, p0, still) + round_(xy) - round_(from)) % w.teeth) + w.teeth) % w.teeth)); p.high = clamp(+(p0.high + (far(xy) - far(from)) / (L.R * 0.32) * 0.4).toFixed(3), ...F.HIGH); });
  });
  /** a pin more: a sixteenth after the one chosen and on its tongue, or in the middle at the start, where there is none yet */
  function putIn() {
    const w = wheel(), c = chosen && chosen.q === hand ? pinOf(chosen) : null, id = w.next, on = c && c.drum ? { drum: true } : { tongue: c ? c.tongue : 12 }, first = c ? Math.floor(Art.speaks(w, c)) + 1 : 0;
    const taken = at => w.pins.some(p => !!p.drum === !!on.drum && (p.drum || p.tongue === on.tongue) && Math.abs(Art.speaks(w, p) - at) < 0.5); let at = 0; for (let i = 0; i < w.teeth; ++i) { at = (first + i) % w.teeth; if (!taken(at)) break; }
    if (does('pin', { wheel: hand + 1, at, high: c ? c.high : 0.22, ...on }) !== false && state.wheels[hand].pins.some(p => p.id === id)) { choose({ q: hand, id }); say(about(pinOf(chosen)) + '. ' + msg('fourth-at') + ' ' + (at + 1)); }
  }
  let tapped = null;
  flat.addEventListener('pointerdown', ev => {
    if (ev.button || !S) return; const [x, y] = spot(flat, ev), c = onStrip(x, y, reach(ev)); flat.focus({ preventScroll: true }); if (!c) { tapped = [x, y]; return; }
    held(flat, ev, c, (w, p, _p0, at0, xy, from) => { setAt(w, p, snap(at0 + S.at(xy[0], w.teeth) - S.at(from[0], w.teeth))); const lane = S.lane(xy[1]); if (lane < 0) { delete p.tongue; p.drum = 1; } else { delete p.drum; p.tongue = lane; } });
  });
  flat.addEventListener('click', ev => {
    const [x, y] = spot(flat, ev), t = tapped; tapped = null; if (!t || Math.hypot(x - t[0], y - t[1]) > 8 || x < S.left) return; const w = wheel(), at = Math.min(w.teeth - 0.01, Math.max(0, snap(S.at(x, w.teeth)))) % w.teeth, lane = S.lane(y), id = w.next;
    if (does('pin', { wheel: hand + 1, at: at >= w.teeth - 0.02 ? 0 : at, high: 0.22, ...(lane < 0 ? { drum: true } : { tongue: lane }) }) !== false && state.wheels[hand].pins.some(p => p.id === id)) choose({ q: hand, id });
  });
  // (a finger on a pin moves it; anywhere else it moves the page)
  for (const [c, hit] of [[top, onWheels], [flat, onStrip]]) { c.style.touchAction = 'pan-y'; c.addEventListener('touchstart', ev => { const t = ev.touches[0]; if (L && t && hit(...spot(c, t), 23 / Math.min(1, scale()))) ev.preventDefault(); }, { passive: false }); }
  flat.addEventListener('keydown', ev => {
    const w = wheel(), all = w.pins.slice().sort((a, b) => Art.speaks(w, a) - Art.speaks(w, b) || (a.tongue ?? -1) - (b.tongue ?? -1)); const p = chosen && chosen.q === hand ? pinOf(chosen) : null, i = p ? all.findIndex(q => q.id === p.id) : -1;
    if (ev.key === 'Enter' || ev.key === 'Insert') { ev.preventDefault(); putIn(); return; } if (!all.length) return;
    if (ev.key === '[' || ev.key === ']') { ev.preventDefault(); const next = all[(i + (ev.key === ']' ? 1 : -1) + all.length) % all.length]; choose({ q: hand, id: next.id }); say(about(next)); return; }
    if (!p) return; const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
    if (by) { ev.preventDefault(); if (by[0]) setAt(w, p, Art.speaks(w, p) + by[0] * (ev.shiftKey ? 0.1 : 1)); else { const n = (p.drum ? -1 : p.tongue) + by[1]; if (n < 0) { delete p.tongue; p.drum = 1; } else { delete p.drum; p.tongue = Math.min(F.TONGUES - 1, n); } } }
    else if (ev.key === '+' || ev.key === '=' || ev.key === '-') { ev.preventDefault(); p.high = clamp(+(p.high + (ev.key === '-' ? -0.02 : 0.02)).toFixed(3), ...F.HIGH); }
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); takeOut(); return; } else if (ev.key === 'Escape') { choose(null); return; } else return; how.delete(key(hand, p.id)); push(); say(about(p));
  });
  // how high the chosen pin stands
  const tall = h('div', { class: 'fh-grip', role: 'slider', tabindex: 0, 'data-k': 'high', 'aria-label': msg('fourth-high'), 'aria-valuemin': F.HIGH[0], 'aria-valuemax': F.HIGH[1], hidden: true }); strip.append(tall);
  tall.addEventListener('pointerdown', ev => { const p = pinOf(chosen); if (ev.button || !p) return; ev.preventDefault(); tall.setPointerCapture(ev.pointerId); const was = p.high, y = ev.clientY, z = scale(), way = Art.tall(S, wheel(), p).below ? 1 : -1, c = chosen; dragging = { q: -1, here: 0 };
    const go = m => { const q = pinOf(c); if (!q) return; q.high = clamp(+(was + way * (m.clientY - y) / z / 60 * 0.4).toFixed(3), ...F.HIGH); how.delete(key(c.q, c.id)); push(); tell(about(q), m.clientX, m.clientY); }, up = () => { tall.removeEventListener('pointermove', go); letGo(); }; tell(about(p), ev.clientX, ev.clientY); tall.addEventListener('pointermove', go); tall.addEventListener('pointerup', up, { once: true }); tall.addEventListener('pointercancel', up, { once: true }); });
  tall.addEventListener('keydown', ev => { const by = { ArrowUp: 0.01, ArrowRight: 0.01, ArrowDown: -0.01, ArrowLeft: -0.01, PageUp: 0.05, PageDown: -0.05, Home: -1, End: 1 }[ev.key], p = pinOf(chosen); if (!by || !p) return; ev.preventDefault(); p.high = clamp(+(p.high + by).toFixed(3), ...F.HIGH); how.delete(key(chosen.q, p.id)); push(); });

  // ---------------------------------------------------------------- what will miss, asked of the engine when something changed
  let asked = 0, missing = null;
  const ask = () => { clearTimeout(asked); asked = setTimeout(() => { const s = state; if (!M.call || !root.S88App.fourthHappens) return; const n = Math.min(16, F.bars(s)) * 16; root.S88App.fourthHappens(s, 0, n).then(list => { if (s !== state || !page || page.box !== box) return; if (!report()) { how.clear(); for (const e of list) if (e.kind !== 5) how.set(key(e.wheel - 1, e.pin), [e.kind, e.how]); } missing = [list.filter(e => e.kind === 3).length, list.filter(e => e.kind < 4).length]; tally(); again(); }).catch(() => {}); }, 160); };
  function tally() { const t = !rack && Player.say || (!state.wheels.some(w => w.pins.length) ? msg('fourth-empty') : missing && missing[0] ? msg('fourth-misses', { count: missing[0], all: missing[1] }) : missing && state.comb.held ? msg('fourth-none-miss-held') : ''); if (line.textContent !== t) line.textContent = t; }

  // ---------------------------------------------------------------- the plain view: all of it as controls
  const dial = id => { const x = F.SET[id]; if (x.int && x.lo === 0 && x.hi === 1) return btn(x.name, null, () => flip(id), { on: get(id), k: 'p.' + id }); return root.S88Controls.control({ k: id, id: 'p.' + id, label: x.name, value: get(id), min: x.lo, max: x.hi, step: x.step, def: x.def, size: 'M', shape: 'dial', format: x.show, set: v => put(id, v) }); };
  const GROUPS = [['fourth-group-wheels', ['wheel1.teeth', 'wheel1.start', 'wheel2.teeth', 'wheel2.start']], ['fourth-comb', ['comb.held', 'comb.gap', 'comb.stiff', 'felt', 'low', 'board', 'level']], ['fourth-group-drive', ['drive.direct', 'drive.fly', 'drive.error']], ['fourth-drum', ['hammer.spring', 'hammer.skin', 'hammer.pad']]];
  let drawn = '';
  function paintPlain() {
    const shape = JSON.stringify(state); if (shape === drawn || P.dragging || list.contains(document.activeElement) && document.activeElement.matches('input')) return; drawn = shape; const was = document.activeElement?.dataset?.k;
    const field = (text, e) => h('label', null, text, e), num = (k, v, lo, hi, step, go) => h('input', { class: 'pl-in', type: 'number', 'data-k': k, value: v, min: lo, max: hi, step, onchange: ev => { const n = parseFloat(ev.target.value); ev.target.blur(); if (isFinite(n)) go(clamp(n, lo, hi)); drawn = ''; fresh(); } });
    list.replaceChildren(...GROUPS.map(([name, keys]) => h('section', { 'aria-label': msg(name) }, h('h3', null, msg(name)), h('div', { class: 'fh-dials' }, keys.map(dial)))),
      ...state.wheels.map((w, q) => h('section', { 'aria-label': msg(q ? 'fourth-pins-right' : 'fourth-pins-left') }, h('h3', null, msg(q ? 'fourth-pins-right' : 'fourth-pins-left')), h('ul', { class: 'fh-pins' }, w.pins.slice().sort((a, b) => Art.speaks(w, a) - Art.speaks(w, b)).map(p => { const k = q + '.' + p.id, a = { wheel: q + 1, pin: p.id }, miss = how.get(key(q, p.id))?.[0] === 3;
        return h('li', null, field(msg('fourth-at'), num('at' + k, +(Art.speaks(w, p) + 1).toFixed(2), 1, w.teeth + 0.99, 0.01, v => does('move', { ...a, at: v - 1 }))), field(msg('fourth-lifts'), h('select', { class: 'pl-pick', 'data-k': 'lane' + k, onchange: ev => { const v = +ev.target.value; does('move', { ...a, ...(v < 0 ? { drum: true } : { tongue: v }) }); } }, h('option', { value: -1, selected: !!p.drum }, msg('fourth-hammer')), Array.from({ length: F.TONGUES }, (_, i) => h('option', { value: i, selected: p.tongue === i }, F.noteName(state.low + i))))),
          field(msg('fourth-high-mm'), num('high' + k, p.high, ...F.HIGH, 0.01, v => does('move', { ...a, high: v }))), btn(msg('fourth-do-unpin'), 'bin', ev => { const l = [...ev.closest('ul').children], i = l.indexOf(ev.closest('li')), next = l[i + 1] || l[i - 1], k2 = next ? next.querySelector('[data-k^=out]').dataset.k : 'add' + q; does('unpin', a); paintPlain(); list.querySelector(`[data-k="${CSS.escape(k2)}"]`)?.focus(); }, { k: 'out' + k }), miss && h('p', { class: 'miss' }, msg('fourth-this-misses'))); })), btn(msg('fourth-do-pin'), 'plus', () => does('pin', { wheel: q + 1, at: 0, tongue: 12, high: 0.22 }), { k: 'add' + q }))));
    if (was) list.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- together
  let seenBar = '';
  /** something changed: draw it again */
  function fresh() {
    if (chosen && !pinOf(chosen)) chosen = null; const b = JSON.stringify([state.comb.held, state.drive.direct, state.preset, hand, !!chosen, plain, !!Player.run, !!Player.busy]); if (b !== seenBar) { seenBar = b; paintBar(); }
    upper.hidden = lower.hidden = plain; list.hidden = !plain; bar.hidden = !!host.plain; if (plain) { lower.hidden = true; paintPlain(); }
    const p = pinOf(chosen); tall.hidden = !p; if (p && S) { const at = Art.tall(S, wheel(), p); to(tall, [at.x, at.y]); tall.setAttribute('aria-valuenow', p.high); tall.setAttribute('aria-valuetext', msg('fourth-mm', { value: p.high.toFixed(2) })); }
    ask(); again();
  }
  if (!rack) Player.changed = () => { if (!Player.run) { shownAt = null; last = null; frames.clear(); pending.clear(); } tally(); fresh(); };
  const watch = new ResizeObserver(() => { if (size()) fresh(); }); watch.observe(upper); watch.observe(lower); const pulse = rack ? 0 : setInterval(() => { if (report()) again(); }, 200);
  page = { box, off() { watch.disconnect(); clearInterval(pulse); clearTimeout(asked); clearTimeout(said); cancelAnimationFrame(raf); hold.stop(); if (rack) return; Player.changed = null; if (!hosted) Player.stop(); },
    look: () => ({ L, S, here, scene, state, chosen, hand, reports, frame, missing, at: shownAt }),
    /** the rack is drawn again: the same page in its new place, with the finger's focus where it was */
    move: rack && ((to, next) => { rack = next.rack; const was = last_; to.append(box); state = hold.now(); if (was && document.activeElement === document.body) was.focus({ preventScroll: true }); fresh(); }),
    /** the rack's own time to draw: NOW in ms, and whether there is anything to */
    see: now => { const s = dragging ? state : hold.now(); if (s !== state) { state = s; fresh(); } if (!due && !report()) return; due = false; draw(now); } };
  /** @type {any} */ let last_ = null; if (rack) { box.addEventListener('focusin', ev => { last_ = ev.target; }); box.addEventListener('focusout', ev => { if (ev.relatedTarget) last_ = null; }); }
  paintBar(); size(); fresh();
}
return self;
}
const first = make(); /** @type {any} */ (first).make = make; root.S88FourthHand = first;
})(window);
