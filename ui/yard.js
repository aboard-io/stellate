// THE ROOM OF THE YARD (docs/YARD.md): one world to put things in, to throw them about in and to listen to. The picture is ui/yard-art.js, what
// happens is ui/os/core/yard-world.js, when is ui/os/core/yard-player.js. While it is still a hand sets where things begin; while it plays, what
// flies is pulled and thrown, and only what stands is set. Every act is a command (ui/os/app/yard.js). It draws only while something moves.
// Defines window.S88YardRoom { mount(element, host), stop(), page }.
(function (/** @type {any} */ root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let page = null;
function stop() { if (!page) return; const p = page; page = null; p.off(); root.S88YardPlayer.stop(); }

function mount(el, host) {
  if (page && el.contains(page.box)) return; stop();
  const { S88: M, S88App: A, S88C: C, S88Plain: P, S88LabStore: Store, S88Yard: Y, S88YardWorld: World, S88YardPlayer: Player, S88YardArt: Art } = root, { h } = P, lab = Store.get('yard'), calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  let s, chosen = null, hold = null, zoom = 1, mid = [Art.WIDE / 2, Art.HIGH / 2], ghost = null, frame = 0, dirty = true, drawnAt = 0, quiet = 0, V = null; const lit = new Map(), two = new Map(); let pinch = null;
  const lp = Store.page('yard', { moved: x => { s = x; if (!hold) paint(); wake(); } }); s = lp.now(); void host;
  const thing = (id = chosen) => s.things.find(t => t.id === id), tell = x => { line.textContent = x; line.classList.add('is-on'); clearTimeout(quiet); quiet = setTimeout(() => line.classList.remove('is-on'), 3200); };
  const run = (act, args = {}) => { const why = C.whyNot('yard.' + act, args), ok = lp.run(act, args); if (ok === false && why) tell(why); return ok !== false; };
  const noteName = note => { const { e, lock } = Player.env(), k = root.S88SeqKit.key(e, note, s.low); return e.pads ? String(k + 1) : M.noteName(lock(0, k).n); };

  // ---------------------------------------------------------------- the picture
  const cvs = h('canvas', { class: 'yd-pic', tabindex: 0, role: 'application', 'data-k': 'picture', 'aria-label': msg('yard-picture'), 'aria-description': msg('yard-help') }), line = h('p', { class: 'yd-line', role: 'status' });
  const top = h('div', { class: 'yd-top' }), things = h('div', { class: 'yd-things', role: 'toolbar', 'aria-label': msg('yard-palette') }), near = h('div', { class: 'yd-near' }), side = h('div', { class: 'yd-side' }), hand = h('div', { class: 'yd-sets', 'data-k': 'hand' }), world = h('div', { class: 'yd-sets' }), lfos = h('div', { class: 'yd-sets' });
  side.append(hand, h('h3', null, msg('yard-world')), world, h('h3', null, msg('yard-lfo')), lfos); const box = h('section', { class: 'pl yd', 'aria-label': msg('yard-title') }, top, h('div', { class: 'yd-stage' }, cvs, things, near, line), side); el.replaceChildren(box);
  /** where things are, before the physics has come: where they are set */
  const rough = () => s.things.map(t => { const x = t.x / 10, y = t.y / 10, long = (t.long || 0) / 10, a = (t.lean || t.tilt || 0) * Math.PI / 180, q = { key: String(t.id), id: t.id, kind: t.kind, t, x, y, a, at: [x, y], long, wide: (t.wide || 0) / 10, r: { ball: 0.28, swing: 0.34, planet: 0.3, fly: 0.14, flower: 0.42, stone: 0.5 }[t.kind] || 0.3, v: [0, 0], since: 99 }; if (t.kind === 'swing') { q.x = x + long * Math.sin(a); q.y = y - long * Math.cos(a); } if (t.kind === 'planet') q.y = y + q.wide; return q; });
  const poses = () => Player.poses() || rough(), glow = q => { const at = q.kind === 'loose' ? null : lit.get(q.id), a = calm.matches ? 0 : q.kind === 'loose' ? 1 - q.since / 0.5 : at == null ? 0 : 1 - (performance.now() - at) / 420; return clamp(a, 0, 1); };
  function draw() {
    const w = cvs.clientWidth, H = cvs.clientHeight; if (!w || !H) return; const z = Math.min(2, root.devicePixelRatio || 1); if (cvs.width !== Math.round(w * z) || cvs.height !== Math.round(H * z)) { cvs.width = Math.round(w * z); cvs.height = Math.round(H * z); }
    const g = cvs.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); V = Art.view(w, H, zoom, mid); mid = V.at; Art.draw(g, w, H, V, { poses: poses(), chosen, lit: glow, ghost, calm: calm.matches, still: !Player.on, name: t => (t.note == null ? '' : noteName(t.note)) });
  }
  // (a frame is asked for while something moves or glows, or once when something has changed. With less motion asked for, it looks four times a second)
  const moves = () => Player.on || !!hold || !!pinch || [...lit.values()].some(at => performance.now() - at < 440);
  const tick = ms => { frame = 0; if (!box.isConnected) { stop(); return; } if (root.document.hidden) return; if (dirty || hold || !calm.matches || ms - drawnAt > 250) { dirty = false; drawnAt = ms; try { draw(); } catch (e) { stop(); throw e; } } if (moves()) frame = requestAnimationFrame(tick); };
  const wake = () => { dirty = true; if (!frame) frame = requestAnimationFrame(tick); }, seen = () => { if (!root.document.hidden) wake(); };
  const heard = q => { if (calm.matches) return; lit.set(q.id, performance.now()); wake(); }, changed = () => { paintTop(); if (Player.say) tell(Player.say); wake(); }; Player.heard.add(heard); Player.changed.add(changed); root.document.addEventListener('visibilitychange', seen);

  // ---------------------------------------------------------------- the hand
  const point = ev => { const r = cvs.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }, metres = p => V.back(...p), dm = m => Math.round(m * 10);
  const choose = id => { if (chosen === id) return; chosen = id; paintHand(); wake(); };
  const put = (t, x, y) => { t.x = clamp(dm(x), 0, 160); t.y = clamp(dm(y), 0, 100); lp.push(s); };
  /** what a hand that has come down on Q does, as it moves (at, in metres) and as it lets go */
  const taken = (q, grip, from) => {
    const t = thing(q.id), off = [q.x - from[0], q.y - from[1]], tap = () => { if (t && t.note != null) void Player.strum(t.id); }; if (!t) return { tap() {} };
    if (grip === 'pivot' || grip === 'middle') { const o = [q.at[0] - from[0], q.at[1] - from[1]]; return { move: m => put(t, m[0] + o[0], m[1] + o[1]), tap }; }
    if (grip === 'rim') return { move: m => { t.wide = clamp(dm(Math.hypot(m[0] - q.at[0], m[1] - q.at[1])), 5, 48); lp.push(s); }, tap };
    if (grip === 'begin' || grip === 'end') { const other = Art.grips(q).find(g => g.what !== grip); return { move: m => { let dx = grip === 'end' ? m[0] - other.x : other.x - m[0], dy = grip === 'end' ? m[1] - other.y : other.y - m[1]; if (Math.hypot(dx, dy) < 0.5) return; if (dx < 0 || dx === 0 && dy < 0) { dx = -dx; dy = -dy; } t.long = clamp(dm(Math.hypot(dx, dy)), 5, 90); t.tilt = clamp(Math.round(Math.atan2(dy, dx) * 180 / Math.PI), -90, 90); put(t, (m[0] + other.x) / 2, (m[1] + other.y) / 2); }, tap }; }
    if (q.kind === 'planet') { const o = [q.at[0] - from[0], q.at[1] - from[1]]; return { move: m => put(t, m[0] + o[0], m[1] + o[1]), tap }; }
    // what flies or sways is pulled while it plays, and flies on as it is let go
    if (Player.on && q.kind !== 'stone' && q.kind !== 'string') return { loose: true, move: m => Player.hold(q.key, m[0], m[1]), up: () => Player.drop(), off: () => Player.drop(), tap };
    if (q.kind === 'swing') return { move: m => { const dx = m[0] - q.at[0], dy = q.at[1] - m[1]; t.lean = clamp(Math.round(Math.atan2(dx, Math.max(0, dy)) * 180 / Math.PI), -90, 90); t.long = clamp(dm(Math.hypot(dx, dy)), 5, 90); lp.push(s); }, tap };
    if (q.kind === 'ball') { let way = []; const mark = root.S88Doc.mark(); return { move: m => { const now = performance.now(); way = way.filter(w => now - w[0] < 90).concat([[now, ...m]]); put(t, m[0] + off[0], m[1] + off[1]); }, tap, up: () => { const a = way[0], b = way.at(-1), ms = b && performance.now() - b[0] < 80 ? b[0] - a[0] : 0; if (ms < 12) return; const k = 1000 / ms, vx = (b[1] - a[1]) * k, vy = (b[2] - a[2]) * k; if (Math.hypot(vx, vy) < 2.5) return; t.vx = clamp(dm(vx), -200, 200); t.vy = clamp(dm(vy), -200, 200); lp.push(s); root.S88Doc.gather(mark); /* (where it was let go and how fast: one throw) */ return () => C.exec('yard.start', {}); } }; }
    return { move: m => put(t, m[0] + off[0], m[1] + off[1]), tap };
  };
  /** a finger on the bare ground sounds what it runs over */
  const strums = p => { let last = p; return { move: (_, a) => { for (const q of poses()) if (q.t.note != null && q.kind !== 'loose' && Art.crosses(last, a, q, V)) void Player.strum(q.id); last = a; }, tap: () => choose(null) }; };
  const over = () => { hold?.d?.off?.(); hold = null; s = lp.now(); cvs.classList.remove('is-held'); paint(); wake(); };
  cvs.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'touch') { if (ev.isPrimary) two.clear(); two.set(ev.pointerId, point(ev)); } if (two.size === 2) { const [a, b] = [...two.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; pinch = { far: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom, on: metres(m) }; return; }
    if (ev.button || hold || !V || two.size > 1) return; const p = point(ev), l = poses(), hit = Art.at(...p, V, l, chosen); if (!root.S88Hold.start(ev, { move, end, cancel: over })) return; ev.preventDefault(); cvs.focus({ preventScroll: true }); cvs.setPointerCapture(ev.pointerId); cvs.classList.add('is-held');
    hold = { p, far: false, d: hit ? taken(hit.q, hit.grip, metres(p)) : strums(p) }; if (hit && hit.q.kind !== 'loose') choose(hit.q.id); wake();
  });
  const move = ev => { const p = point(ev); if (!hold || !hold.far && Math.hypot(p[0] - hold.p[0], p[1] - hold.p[1]) < 5) return; hold.far = true; hold.d.move?.(metres(p), p); wake(); };
  const end = () => { const k = hold; if (!k) return; const then = k.far ? k.d.up?.() : k.d.tap?.(); k.d = null; over(); if (typeof then === 'function') then(); };
  const look = (k, on, p) => { zoom = clamp(k, 1, 6); const w = cvs.clientWidth, H = cvs.clientHeight, a = Art.view(w, H, zoom, on); mid = zoom <= 1 ? [Art.WIDE / 2, Art.HIGH / 2] : [on[0] - (p[0] - w / 2) / a.k, on[1] + (p[1] - H / 2) / a.k]; wake(); paintNear(); };
  cvs.addEventListener('pointermove', ev => { if (two.has(ev.pointerId)) two.set(ev.pointerId, point(ev)); if (pinch && two.size === 2) { const [a, b] = [...two.values()]; look(pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.far, pinch.on, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); return; } if (!hold && V && ev.pointerType !== 'touch') cvs.classList.toggle('is-over', !!Art.at(...point(ev), V, poses(), chosen)); });
  for (const n of ['pointerup', 'pointercancel']) cvs.addEventListener(n, ev => { two.delete(ev.pointerId); if (two.size < 2) pinch = null; });
  cvs.addEventListener('wheel', ev => { if (!V) return; ev.preventDefault(); const p = point(ev); if (ev.shiftKey || !ev.ctrlKey && Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { mid = [mid[0] + (ev.deltaX || ev.deltaY) / V.k, mid[1]]; wake(); return; } look(zoom * Math.exp(-ev.deltaY * (ev.deltaMode ? 33 : 1) * (ev.ctrlKey ? 0.01 : 0.002)), metres(p), p); }, { passive: false });
  cvs.addEventListener('keydown', ev => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key], t = thing(), stopIt = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (d) { stopIt(); if (!t) { if (s.things.length) choose(s.things[0].id); return; } const k = ev.shiftKey ? 10 : 2; run('place', { id: t.id, x: clamp(t.x + d[0] * k, 0, 160), y: clamp(t.y + d[1] * k, 0, 100) }); }
    else if (ev.key === 'Enter') { stopIt(); if (!s.things.length) return; const i = s.things.findIndex(q => q.id === chosen), n = s.things[(i + (ev.shiftKey ? -1 : 1) + s.things.length) % s.things.length]; choose(n.id); if (n.note != null) void Player.strum(n.id); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && t) { stopIt(); take(); } else if (ev.key === 'Escape' && t) { stopIt(); choose(null); } else if (ev.key === ' ') { stopIt(); go(); }
  });

  // ---------------------------------------------------------------- the palette
  const NEW = { ball: { y: 80 }, swing: { y: 92 }, planet: { y: 55, chord: 3 }, fly: { y: 45 }, flower: { y: 26 }, stone: { y: 12 }, string: { y: 30 } };
  const add = (kind, x, y) => { const o = { ...NEW[kind], x, y: y ?? NEW[kind].y }; if (kind === 'swing' && y != null) o.long = clamp(y - 8, 5, 60); if (run('add', { kind, ...o })) { choose(s.things.at(-1).id); const t = thing(); if (t?.note != null && !Player.on) void Player.strum(t.id); } };
  /** a free place across for one more */
  const room = () => { let best = 80, far = -1; for (let x = 16; x <= 144; x += 8) { const d = Math.min(200, ...s.things.map(t => Math.abs(t.x - x))) - Math.abs(x - 80) / 40; if (d > far) { far = d; best = x; } } return best; };
  /** @type {Record<string, string>} */
  const YARD_KIND = { ball: 'yard-k-ball', swing: 'yard-k-swing', planet: 'yard-k-planet', fly: 'yard-k-fly', flower: 'yard-k-flower', stone: 'yard-k-stone', string: 'yard-k-string' };
  const kindName = (/** @type {string} */ kind) => { const yk = Object.hasOwn(YARD_KIND, kind) ? YARD_KIND[kind] : ''; return yk ? msg(yk) : kind; };
  for (const kind of Object.keys(Y.KINDS)) {
    const b = h('button', { type: 'button', class: 'pl-b', 'data-k': 'add-' + kind, title: kindName(kind), 'aria-label': msg('yard-do-add') + ': ' + kindName(kind), onclick: ev => { if (ev.detail === 0) add(kind, room()); } }, Art.icon(kind)); things.append(b);
    b.addEventListener('pointerdown', ev => {
      if (ev.button) return; const from = [ev.clientX, ev.clientY]; let out = false, at = null; const done = () => { ghost = null; hold = null; wake(); };
      if (!root.S88Hold.start(ev, { cancel: done, move: q => { out = out || Math.hypot(q.clientX - from[0], q.clientY - from[1]) > 8; if (!out || !V) return; const r = cvs.getBoundingClientRect(), under = q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom, box2 = things.getBoundingClientRect(), on = q.clientX > box2.left && q.clientX < box2.right && q.clientY > box2.top && q.clientY < box2.bottom; at = under && !on ? V.back(q.clientX - r.left, q.clientY - r.top) : null; const o = Y.usual, long = o(kind, 'long') / 10; hold = { d: {} }; ghost = at && { kind, x: at[0], y: at[1], a: 0, at: kind === 'swing' ? [at[0], at[1]] : [at[0], at[1]], long, wide: 2.5, r: { ball: 0.28, swing: 0.34, planet: 0.3, fly: 0.14, flower: 0.42, stone: 0.5 }[kind] || 0.3, t: { note: 0, steps: 16, hits: 4 } }; if (ghost && kind === 'swing') ghost.y -= Math.min(long, Math.max(0.5, at[1] - 0.8)); if (ghost && kind === 'planet') ghost.y += 2.5; wake(); },
        end: () => { const p = at; done(); if (!out) add(kind, room()); else if (p) add(kind, clamp(dm(p[0]), 0, 160), clamp(dm(p[1]), 0, 100)); } })) return; ev.preventDefault(); try { b.setPointerCapture(ev.pointerId); } catch { /* (it is up already) */ }
    });
  }
  const btn = (k, label, press, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), 'data-k': k, title: o.tip || null, 'aria-label': o.say || null, 'aria-pressed': o.on == null ? null : String(!!o.on), disabled: !!o.off, onclick: press }, label);
  const pickList = (k, list, now, press, o = {}) => h('select', { class: 'pl-pick', 'data-k': k, 'aria-label': o.say, title: o.tip || null, onchange: ev => press(ev.target.value) }, list.map(([v, w]) => h('option', { value: v, selected: String(v) === String(now) }, w)));
  const keepFocus = (where, make) => { const f = root.document.activeElement, k = where.contains(f) && f.dataset.k; make(); if (k) where.querySelector(`[data-k="${root.CSS.escape(k)}"]`)?.focus({ preventScroll: true }); };
  // (painted anew once the control is done with its key or its press, which gives it the keyboard back)
  let soon = 0; const after = () => { clearTimeout(soon); soon = setTimeout(() => { if (page?.box === box && !hold) paint(); }, 0); };
  const bar = k => { const x = lab.setting(s, k); return P.range({ id: k, label: x.short, tip: x.tip, about: x.tip, value: Store.at(s, x.path), min: x.lo, max: x.hi, step: x.step, def: x.def, mid: x.lo < 0 && x.hi > 0 ? 0 : undefined, format: x.show, set: v => { if (P.dragging) hold = hold || { d: {} }; const y = lab.setting(s, k); if (!y) return; Store.at(s, y.path.slice(0, -1))[y.path.at(-1)] = v; lp.push(s); if (!P.dragging) after(); wake(); }, done: () => { hold = null; s = lp.now(); after(); wake(); } }); };
  const chooses = k => { const x = lab.setting(s, k), now = Store.at(s, x.path); return h('label', { class: 'yd-pair' }, h('span', null, x.short), pickList(k, x.names.map((n, i) => [i, n]), x.values.indexOf(now), v => run('choose', { control: k, value: x.names[+v] }), { say: x.short, tip: x.tip })); };
  const flips = (k, cls = '') => { const x = lab.setting(s, k); return btn(k, x.short, () => run('set', { control: k, value: s[k] ? 0 : 1 }), { on: s[k], tip: x.tip, cls }); };

  // ---------------------------------------------------------------- what stands beside it
  const go = () => C.exec(Player.on || Player.busy ? 'yard.stop' : 'yard.start', {});
  const take = () => { const id = chosen; if (run('take', { id })) choose(null); };
  const keep = () => { const t = A.yard.target(), why = C.whyNot('yard.keep', {}); if (why) { tell(why); return; } Promise.resolve(C.exec('yard.keep', {})).then(ok => { if (ok !== false) tell(msg('yard-kept', { track: M.song.tracks[t]?.name || '' })); }); };
  function paintTop() { keepFocus(top, () => { const on = Player.on || Player.busy; top.replaceChildren(btn('go', msg(on ? 'yard-do-stop' : 'yard-do-start'), go, { cls: 'yd-go', on, tip: msg(on ? 'yard-do-stop-tip' : 'yard-do-start-tip') }), pickList('use', [...(s.preset ? [] : [['', '\u2026']]), ...Y.presets.map(p => [p.id, root.S88L10n.fromKey(p.say)])], s.preset || '', v => { if (v) { chosen = null; run('use', { value: v }); } }, { say: msg('yard-do-use'), tip: msg('yard-do-use-tip') }), btn('keep', msg('yard-do-keep'), keep, { tip: msg('yard-do-keep-tip') }), h('span', { class: 'yd-gap' }), flips('follow', 'yd-follow'), ...(s.follow ? [] : [bar('tempo')])); }); }
  function paintNear() { keepFocus(near, () => near.replaceChildren(...(zoom > 1.01 ? [btn('all', '\u2922', () => { zoom = 1; wake(); paintNear(); }, { say: msg('yard-whole'), tip: msg('yard-whole') }), btn('far', '\u2212', () => look(zoom / 1.5, mid, [cvs.clientWidth / 2, cvs.clientHeight / 2]), { say: msg('yard-far'), tip: msg('yard-far') })] : []), btn('near', '+', () => { const t = thing(), q = t && poses().find(x => x.id === t.id); look(zoom * 1.5, q ? [q.x, q.y] : mid, [cvs.clientWidth / 2, cvs.clientHeight / 2]); }, { say: msg('yard-nearer'), tip: msg('yard-nearer'), off: zoom >= 6 }))); }
  function paintHand() { keepFocus(hand, () => {
    const t = thing(); if (!t) { hand.replaceChildren(); return; } const name = kindName(t.kind) + ' ' + t.id, fields = Y.KINDS[t.kind].filter(f => f !== 'x' && f !== 'y');
    hand.replaceChildren(h('div', { class: 'yd-hand' }, h('b', null, t.note == null ? name : msg('yard-hold', { name, note: noteName(t.note) })), btn('copy', msg('yard-copy'), () => { const { id, ...o } = t; void id; if (run('add', { ...o, x: clamp(t.x + (t.x > 130 ? -12 : 12), 0, 160) })) choose(s.things.at(-1).id); }), btn('take', msg('yard-do-take'), take, { tip: msg('yard-do-take-tip') })), ...fields.map(f => bar(t.id + '.' + f)));
  }); hand.hidden = !thing(); }
  const lockAt = ev => { const t = Player.track(), song = () => (t < 0 ? Player.env(-1).song : M.song); root.S88LockPick.menu(ev.currentTarget, { song, track: () => Math.max(0, t), t: Math.max(0, t), set: a => { if (t < 0) C.exec('yard.lock', a); else C.exec('track.lock', { ...a, t }); paintWorld(); } }); };
  function paintWorld() { keepFocus(world, () => {
    const t = Player.track(), x = lab.setting(s, 'track'), tracks = M.song.tracks.map((tr, i) => [i, tr.name]).filter(([i]) => { const m = M.song.tracks[i].mode; return m !== 2 && m !== 4; }), lock = t < 0 ? A.lock.nameOf(M.song, root.S88Lock.of(Player.env(-1).song.tracks[0])) : M.song.tracks[t].mode === 3 ? '' : A.lock.nameOf(M.song, A.lock.of(t));
    world.replaceChildren(h('label', { class: 'yd-pair' }, h('span', null, x.short), pickList('track', [[-1, msg('yard-own')], ...tracks], s.track, v => run('set', { control: 'track', value: +v }), { say: x.short, tip: x.tip })), ...(s.track < 0 ? [chooses('voice')] : [flips('stand')]), ...(lock ? [h('div', { class: 'yd-pair' }, h('span', null, msg('yard-do-lock')), btn('lock', lock, lockAt, { tip: msg('yard-do-lock-tip') }))] : []), chooses('ground'), chooses('tight'), ...['gravity', 'bounce', 'air', 'wind', 'len', 'low', 'loud', 'most', 'near', 'bars', 'seed'].map(bar));
  }); }
  const target = k => { const [id, f] = k.split('.'), t = f && thing(+id); return (t ? kindName(t.kind) + ' ' + id + ' ' : '') + (lab.setting(s, k)?.short || k); };
  function paintLfos() { keepFocus(lfos, () => {
    const free = Y.swayed(s).filter(k => !k.includes('.') || +k.split('.')[0] === chosen);
    /* (three of them have a rate each: to who hears the page, each says which it is) */ const named = (l, i, name) => msg('yard-lfo-part', { n: i + 1, target: target(l.to), name }), part = (l, i, f) => { const k = 'l' + (i + 1) + '.' + f, e = bar(k); e.setAttribute('aria-label', named(l, i, lab.setting(s, k).short)); return e; };
    lfos.replaceChildren(...s.lfos.map((l, i) => { const x = lab.setting(s, 'l' + (i + 1) + '.shape'); return h('div', { class: 'yd-lfo' }, h('b', { class: 'wide' }, target(l.to)), btn('still' + i, '×', () => run('still', { to: l.to }), { say: msg('yard-do-still') + ': ' + target(l.to), tip: msg('yard-do-still-tip') }), h('div', { class: 'wide' }, pickList('shape' + i, x.values.map((v, j) => [x.names[j], x.names[j][0] + x.names[j].slice(1).toLowerCase()]), M.LFO_SHAPES[l.shape], v => run('choose', { control: 'l' + (i + 1) + '.shape', value: v }), { say: named(l, i, x.short) })), h('span'), part(l, i, 'rate'), part(l, i, 'depth')); }),
      ...(s.lfos.length < Y.LFOS ? [pickList('sway', [['', msg('yard-do-sway') + '…'], ...free.filter(k => !s.lfos.some(l => l.to === k)).map(k => [k, target(k)])], '', v => { if (v) run('sway', { to: v }); }, { say: msg('yard-do-sway'), tip: msg('yard-do-sway-tip') })] : []));
  }); }
  function paint() { if (!page && box.parentNode !== el) return; if (chosen != null && !thing()) chosen = null; paintTop(); paintNear(); paintHand(); paintWorld(); paintLfos(); }

  const song = why => { if (why === 'load') { chosen = null; s = lp.now(); paint(); } wake(); }; root.S88Doc.listeners.push(song); const see = new ResizeObserver(wake); see.observe(cvs);
  page = { box, get chosen() { return chosen; }, get view() { return V; }, poses, choose, off() { cancelAnimationFrame(frame); frame = -1; clearTimeout(quiet); clearTimeout(soon); see.disconnect(); lp.stop(); Player.heard.delete(heard); Player.changed.delete(changed); root.document.removeEventListener('visibilitychange', seen); const l = root.S88Doc.listeners, i = l.indexOf(song); if (i >= 0) l.splice(i, 1); P.closeMenu?.(); } };
  paint(); wake(); World.ready().then(() => { if (page?.box === box) wake(); }, () => tell(msg('yard-no-world')));
}
root.addEventListener?.('pagehide', stop);
root.S88YardRoom = { mount, stop, get page() { return page; } };
})(typeof window !== 'undefined' ? window : globalThis);
