// THE ROOM (docs/TABLE.md), at #room, and at #room/NAME with one to begin with: whatever this song has put there stands on its floor. A thing is held in two places:
// by the foot it is moved, above that it is played, up and down for its first dial and across for its second. A string is drawn
// from a thing's socket to another thing. Everything done here is a command (ui/os/app/tabletop.js), so a script, a key and the
// plain view do the same. What it looks like is ui/table/stand.js and each thing's own look.js, drawn by ui/tape-room.js.
// Defines window.S88Table: mount(element, host), stop().
(function (root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let page = null, drags = 0;
function stop() { if (!page) return; const p = page; page = null; p.off(); }

// Reserve what stands on the picture first: the view buttons, what is thrown (and a name's width beside it), the slider. Keep each 44 px square as close as possible
// to its point on the picture, even when two sockets line up.
function targets(width, height, views, tray, pin) {
  const used = [[views, 0], [tray, 90], [pin, 90]].filter(([e]) => e && e.offsetWidth).map(([e, more]) => [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth + more, e.offsetTop + e.offsetHeight]);
  return (x, y, name = 0) => { // (name: how long a name beside it is, px. It stands towards the middle)
    const left = a => a - (a > width / 2 ? name : 0) - 22, right = a => a + (a > width / 2 ? 0 : name) + 22;
    const free = (a, b) => used.every(([l, t, r, d]) =>
      right(a) <= l || b + 22 <= t || left(a) >= r || b - 22 >= d);
    let best = null, distance = Infinity;
    const tryAt = (a, b) => {
      a = Math.round(clamp(a, 22, width - 22));
      b = Math.round(clamp(b, 22, height - 22));
      const gap = (a - x) ** 2 + (b - y) ** 2;
      if (gap < distance && free(a, b)) { best = [a, b]; distance = gap; }
    };
    tryAt(x, y);
    if (!best) for (const [l, t, r, d] of used) {
      tryAt(l - 22, y); tryAt(r + 22, y); tryAt(l - 22 - name, y); tryAt(r + 22 + name, y);
      tryAt(x, t - 22); tryAt(x, d + 22);
    }
    if (!best) for (let a = 22; a <= width - 22; a += 44)
      for (let b = 22; b <= height - 22; b += 44) tryAt(a, b);
    if (!best) return null;
    const [a, b] = best;
    used.push([left(a), b - 22, right(a), b + 22]);
    return best;
  };
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88C: C, S88App: A, S88Plain: P, S88Tabletop: T } = root, { h, icon } = P;
  const say = text => { line.textContent = text; clearTimeout(said); said = setTimeout(() => { line.textContent = ''; }, 5000); }; let said = 0;
  let begun = '', begunIn = null; // (the room it was begun with, and in which song)
  const run = (id, args = {}, merge) => {
    if (id === 'room.use' && args.preset) { begun = args.preset; begunIn = M.song.id; }
    if (!C.when(id, args)) { const why = C.whyNot(id, args); if (why) say(why); return false; }
    if (M.start) M.start(); const r = C.exec(id, args, merge ? { merge } : {}); soon(); return r;
  };
  const track = () => A.tabletopTrack(), table = () => A.tabletop(), here = () => (track() < 0 ? host?.selectedTrack?.() ?? C.ctx().t : track());

  // ------------------------------------------------------------------ what is on the page
  const canvas = h('canvas', { class: 'tt-room', tabindex: 0, role: 'application', 'aria-label': msg('tabletop-room') });
  const marks = h('div', { class: 'tt-marks tb-marks', 'aria-hidden': 'true' }), long = h('div', { class: 'tt-long', hidden: true, 'aria-hidden': 'true' }), line = h('p', { class: 'tt-say tb-say', role: 'status' });
  const ask = h('div', { class: 'tt-ask tb-ask' }), top = h('div', { class: 'tt-bar' }), keys = h('div', { class: 'tb-keys', role: 'group', 'aria-label': msg('tabletop-keys') }), panel = h('div', { class: 'tt-panel tb-panel' });
  const glass = (label, d, go, k) => h('button', { type: 'button', title: label, 'aria-label': label, 'data-k': k, onclick: go, html: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>` });
  const views = h('div', { class: 'tt-view', role: 'group', 'aria-label': msg('tabletop-view') },
    glass(msg('tabletop-closer'), 'M12 5v14M5 12h14', () => room.zoom(room.state.w / 2, room.state.h / 2, 1.8), 'closer'), glass(msg('tabletop-farther'), 'M5 12h14', () => room.zoom(room.state.w / 2, room.state.h / 2, 1 / 1.8), 'farther'),
    glass(msg('tabletop-everything'), 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', () => whole(), 'all'), glass(msg('tabletop-back'), 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2', () => back(), 'back'));
  // what the chosen thing is held by, over the picture: which way it looks, and its sockets
  // what a second finger works while the first plays (a grip with `edge`: the clavinet's mute): when it is off the picture it stands at its edge
  let pinned = null, pull = null;
  const pinTo = (y, id) => { const b = pin.getBoundingClientRect(); run('room.set', { slot: pinned.slot, key: pinned.dial, value: Math.round(clamp((b.bottom - 22 - y) / Math.max(1, b.height - 57), 0, 1) * 1000) / 10 }, id); };
  const pin = h('div', { class: 'tb-pin', role: 'slider', tabindex: '0', hidden: true, 'aria-orientation': 'vertical', 'aria-valuemin': '0', 'aria-valuemax': '100',
    onpointerdown: ev => { if (pull || ev.button) return; ev.preventDefault(); pin.setPointerCapture(ev.pointerId); pull = { by: ev.pointerId, id: 'pi' + (++drags) }; pinTo(ev.clientY, pull.id); }, onpointermove: ev => { if (pull?.by === ev.pointerId) pinTo(ev.clientY, pull.id); },
    onpointerup: ev => { if (pull?.by === ev.pointerId) pull = null; }, onpointercancel: ev => { if (pull?.by === ev.pointerId) pull = null; },
    onkeydown: ev => { const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[ev.key]; if (!by) return; ev.preventDefault(); ev.stopPropagation(); run('room.set', { slot: pinned.slot, key: pinned.dial, value: clamp(T.value(T.at(table(), pinned.slot), pinned.dial) + by, 0, 100) }); } }, h('span'), h('i'));
  const pins = s => {
    const w = room.state.w, H = room.state.h; let to = null;
    if (s) for (const t of s.things) { const g = stand.look(t.kind)?.grips && stand.grips(t.slot).find(q => q.edge); if (g && (g.xy[0] < 12 || g.xy[1] < 12 || g.xy[0] > w - 12 || g.xy[1] > H - 12) && stand.touch(t.slot, w / 2, H * 0.6)) { to = { slot: t.slot, dial: g.dial }; break; } }
    if (pull && pinned) to = pinned; pin.hidden = !to; pinned = to; if (!to) return; const t = T.at(s, to.slot); if (!t) { pinned = pull = null; pin.hidden = true; return; }
    const d = T.dial(T.kind(t.kind), to.dial), v = T.value(t, to.dial), said = T.shown(d, v); if (pin.dataset.at === d.name + said) return; pin.dataset.at = d.name + said; pin.style.setProperty('--at', v / 100); pin.setAttribute('aria-label', d.name); pin.setAttribute('aria-valuenow', Math.round(v)); pin.setAttribute('aria-valuetext', said); pin.firstChild.textContent = d.name;
  };
  const handles = h('div', { class: 'tb-hands' }), stage = h('div', { class: 'tt-stage tb-stage' }, canvas, marks, handles, views, pin, long, ask, line);
  const box = h('div', { class: 'pl tt tb' }, P.defs(), top, stage, keys, panel); let tray = null;
  el.replaceChildren(box);
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)'), room = root.S88TapeRoom.make(canvas), stand = room && root.S88TableStand.make(room, T, t => crew.units(t));
  const tape = room && root.S88TapeRoom.feed(room, root), taped = () => A.tabletopTape(table()); let barked = false, parts = /** @type {any} */ (null); // (parts: the tape's heads, posts and logs, ui/table/tape.js)
  let sel = '', plain = !room, live = true, frameAsked = 0, wants = 0, was = null, keeps = false, stamp = '', trail = [], shown = '';
  views.hidden = !room;

  // ------------------------------------------------------------------ what is chosen: '' the table, g3 a thing, m0 a microphone, s2 a string
  const slot = () => (sel[0] === 'g' ? +sel.slice(1) : -1), chosen = () => { const s = table(); return s && sel[0] === 'g' ? T.at(s, slot()) : null; };
  const name = t => T.called(table(), t);
  const called = id => { const s = table(); if (!s) return ''; if (parts.mine(id)) return parts.called(id); const k = +id.slice(1); if (id[0] === 'g') { const t = T.at(s, k); return t ? name(t) : ''; } if (id[0] === 'm') return msg('tabletop-microphone', { index: k + 1 }); const q = s.strings[k]; return q ? msg(q[5] ? 'tabletop-belt-between' : 'tabletop-string-between', { from: name(T.at(s, q[0])), to: name(T.at(s, q[2])) }) : ''; };
  const all = () => { const s = table(); return s ? ['', ...s.things.map(t => 'g' + t.slot), ...parts.ids(), ...s.strings.map((_, i) => 's' + i), 'm0', 'm1'] : ['']; };
  const choose = (id, quiet, merge) => {
    if (id === sel) return; sel = id; if (room) { room.select(id[0] === 's' ? '' : parts.at(id)); stand.string(id[0] === 's' ? +id.slice(1) : -1); }
    const t = chosen(), s = table(); if (t && s.chosen !== t.slot && T.playable(t.kind) && !['videosynth','monitor','scope'].includes(t.kind) && !A.standBy(t.slot).length && !T.plain(t.kind) && T.kind(t.kind).dials.length) run('room.choose', { slot: t.slot }, merge);
    if (!quiet && id) say(called(id)); paint();
  };

  // ------------------------------------------------------------------ the view, and the way back
  const kept = () => { trail.push({ ...room.state.view }); if (trail.length > 20) trail.shift(); };
  // near a thing (page.json's `near`), and nearer still where grips are crowded: each step in is kept, and a press outside, or the title, goes one step back
  let nearTo = -1, inner = [], nearAt = '', nearD = 0, opens = false;
  const sized = () => canvas.clientWidth + 'x' + canvas.clientHeight, onlyOne = () => { const l = (table()?.things || []).filter(t => !T.plain(t.kind)); return l.length === 1 && T.kind(l[0].kind).near ? l[0].slot : -1; };
  const nearer = (slot, slowly) => { if (!room || !stand.hasNear(slot)) return false; if (nearTo !== slot) { inner = [null]; nearTo = slot; } else inner.length = 1; nearAt = sized(); stand.goNear(slot, slowly); nearD = room.state.goal.d; soon(); return true; };
  const deeper = () => { if (nearTo >= 0) inner.push(room.state.goal || { ...room.state.view }); else kept(); };
  const outer = () => { const v = inner.pop(); if (v) { room.state.follow = false; room.state.quick = true; room.state.goal = v; return; } if (nearTo < 0) return; nearTo = -1; inner = []; room.all(true); soon(); };
  const whole = () => { kept(); nearTo = -1; inner = []; room.all(true); soon(); }, goTo = id => { if (!room || !id || id[0] === 's') return; if (id[0] === 'g' && stand.hasNear(+id.slice(1))) { kept(); nearer(+id.slice(1)); return; } kept(); if (parts.mine(id)) { room.go([parts.at(id)]); return; } const t = taped(); room.go(t && id === 'g' + t.slot ? [id, ...t.tape.things.map((_, i) => 't' + i), ...t.tape.heads.map((_, i) => 'h' + i)] : [id]); };
  const back = () => { if (nearTo >= 0) { outer(); return; } const v = trail.pop(); if (v) { room.state.follow = false; room.state.quick = false; room.state.goal = v; } else room.all(true); };

  // ------------------------------------------------------------------ the controls
  const btn = (label, ic, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), title: o.tip, 'aria-label': o.name, 'aria-pressed': o.on == null ? null : String(!!o.on), 'aria-haspopup': o.menu ? 'menu' : null, disabled: o.off, 'data-k': o.k, onclick: ev => go(ev.currentTarget) }, ic && icon(ic, 18), label && h('span', null, label));
  const set = (title, ...kids) => h('section', { class: 'tt-set', role: 'group', 'aria-label': title }, h('h4', null, title), h('div', null, kids.filter(Boolean)));
  /** a dial of a thing, 0 to 100, read out in its own unit */
  const dial = (t, d) => {
    const now = T.value(t, d.id), to = (value, drag) => { run('room.set', { slot: t.slot, key: d.id, value }, 'tb' + drag); keep(t.slot, d.id, value); };
    if (d.curve === 'switch') return btn(d.name, null, () => run('room.set', { slot: t.slot, key: d.id, value: now > 0 ? 0 : 100 }), { on: now > 0, tip: d.hint, k: d.id });
    if (d.id === 'SHOWS') { const l = filmsHere(t), at = Math.round(T.meant(d, now)), pick = value => run('room.set', { slot: t.slot, key: d.id, value: T.asked(d, value) }); return l.length < 2 ? null : h('div', { class: 'tt-lab' }, h('span', null, d.name), btn((l.find(q => q.value === at) || l[0]).label, 'down', e => P.menu(e, l.map(q => ({ label: q.label, on: q.value === at, go: () => pick(q.value) })), { label: d.name }), { menu: true, k: 'shows' })); }
    if (d.marks) return h('div', { class: 'tt-lab', title: d.hint }, h('span', null, d.name), P.choice(d.name, d.marks, d.marks.reduce((a, b) => (Math.abs(b[0] - now) < Math.abs(a[0] - now) ? b : a))[0], value => run('room.set', { slot: t.slot, key: d.id, value })));
    return root.S88Controls.control({ k: d.id, id: 'tb' + t.slot + d.id, label: d.name, value: now, min: 0, max: 100, def: d.rest, step: 0.5, about: d.hint, size: d.id === T.kind(t.kind).main ? 'L' : 'M', format: v => T.shown(d, v), set: to, done: () => { kept_moves(); soon(); } });
  };
  /** what a television can show: the song's own picture, and each camera there is */
  const filmsHere = () => [{ value: 0, label: msg('screen-the-song') }, ...(root.S88RoomFilm?.list() || []).map(q => ({ value: +q.ref.split(':')[1] + 1, label: q.name }))];
  /** the moves of a dial while the song plays, for the song to make again */
  let moves = null;
  const place16 = () => { const n = M.status?.tabletop; return n && A.playing() ? n.pos : null; };
  const keep = (slot, key, value) => { const p = keeps ? place16() : null; if (p == null) return; if (!moves || moves.slot !== slot || moves.key !== key) moves = { slot, key, list: [] }; const l = moves.list; if (l.length && p <= l[l.length - 2]) { if (p < l[l.length - 2] - 1) moves.list = [p, value]; return; } l.push(p, value); };
  const kept_moves = () => { const m = moves; moves = null; if (m && m.list.length >= 4) { run('room.gesture', m); say(msg('tabletop-kept')); } };

  /** what can be added, in kinds: each is a list of its own. A kind with nothing in it is not said */
  const KINDS = ['instruments', 'singers', 'synths', 'machines', 'tape', 'film', 'rooms'];
  const addTo = {
    instruments: at => crew.kinds(at), // (each with a player, who has a track; and the same without one)
    synths: () => crew.synths(), // (the song's own, each as itself)
    machines: () => { const l = MACHINES.filter(id => C.when('room.bring', { preset: id })).map(id => ({ label: T.START.find(p => p.id === id).name, go: () => { run('room.bring', { preset: id }); if (room) whole(); } })); return l.length ? [{ head: msg('tabletop-machines') }, ...l, { head: msg('room-one-by-one') }] : []; },
    rooms: () => crew.rooms(),
    tape: () => parts.shelf(), // (what stands by the tape, once there is one)
  };
  const kindMenu = (at, k) => {
    const first = (addTo[k]?.(at) || []).filter(Boolean), things = T.THINGS.filter(q => (q.shelf || 'machines') === k && C.when('room.add', { kind: q.id })).map(q => ({ label: q.title, go: () => add(q.id) }));
    return first.length || things.length ? { label: msg('room-kind-' + k), sub: true, go: () => root.setTimeout(() => P.menu(at, [...first, ...things], { label: msg('room-kind-' + k) })) } : null;
  };
  const addMenu = at => P.menu(at, KINDS.map(k => kindMenu(at, k)).filter(Boolean), { label: msg('tabletop-add') });
  const MACHINES = T.START.filter(p => p.machine).map(p => p.id);
  const add = kind => { const v = room ? room.state.view : { x: 0, y: 0 }; if (run('room.add', kind === 'robot' && table()?.things.some(t => t.kind === 'piano') ? { kind } : { kind, x: v.x, y: v.y }) === false) return; const t = table().things.at(-1); if (room) { room.state.follow = true; nearTo = -1; inner = []; opens = onlyOne() >= 0; } choose('g' + t.slot); };
  /** a tape just laid is what is chosen: how long it is comes next */
  const laid = () => { const q = table()?.things.find(x => x.kind === 'tape'); if (q) choose('g' + q.slot, true); };
  /** the rooms to begin with, in the folders that the library has them in (ui/kit/shelf.js) */
  const startsHere = host?.roomStarts?.().map(e => ({ id: e.table, name: e.name, folder: e.src.folder, path: e.src.path })) || T.START;
  const FOLDERS = [['first', 'begin-here'], ['bands', 'bands-in-a-room'], ['clockwork', 'clockwork'], ['tape', 'tape-loops'], ['film', 'film-and-glass'], ['synths', 'synth-rooms'], ['quiet', 'quiet-rooms'], ['disasters', 'disasters'], ['how', 'how-it-works']]
    .map(([id, word]) => ({ id, name: msg('folder-' + word), list: startsHere.filter(p => p.folder === id) })).filter(f => f.list.length);
  const starts = at => P.menu(at, FOLDERS.map(f => ({ label: f.name, sub: true, go: () => root.setTimeout(() => P.menu(at, f.list.map(p => ({ label: p.name, on: p.id === begun, go: () => begin_(p.id) })), { label: f.name })) })), { label: msg('tabletop-start') });
  let folder = 'first'; // (the one that is open in an empty room)
  // ---- pegs: a wheel's as a row of steps, each as wide as a thumb; and the program's drummers
  const wheels = s => s.things.filter(t => T.kind(t.kind).pins), pegAt = (t, i) => t.pins.filter(q => Math.floor(q[0] + 0.5) % T.steps(t) === i).sort((a, b) => b[1] - a[1])[0];
  const who = t => h('button', { type: 'button', class: 'tb-who', 'aria-pressed': String(sel === 'g' + t.slot), 'data-k': 'w' + t.slot, onclick: () => choose(sel === 'g' + t.slot ? '' : 'g' + t.slot) }, name(t));
  /** a peg's height in words: how high, or the note it plucks */ const noted = (t, high) => { const n = T.noteAt(t, high, M.song); return n == null ? null : M.noteName(n); };
  const pegRow = (t, bare_) => {
    const n = T.steps(t), mine = sel === 'g' + t.slot, row = h('div', { class: 'tb-pegs' + (mine ? ' one' : ''), role: 'group', 'aria-label': name(t), style: `--n:${n}` }, Array.from({ length: n }, (_, i) => {
      const q = pegAt(t, i), e = h('button', { type: 'button', tabindex: i ? -1 : 0, class: (i % 4 ? '' : 'beat') + (q ? ' on' : ''), 'data-k': 'p' + t.slot + '.' + i, 'aria-pressed': String(!!q), 'aria-label': q ? msg('tabletop-peg', { step: i + 1, high: noted(t, q[1]) || Math.round(q[1]) }) : msg('tabletop-hole', { step: i + 1 }) }, h('i', { style: q ? `--h:${q[1]}%;--o:${Math.round(((q[0] - i + n / 2) % n + n) % n * 100 - n * 50)}%` : null }), noted(t, 50) ? h('em', null, q ? noted(t, q[1]) : '') : null); let from = null, still = false; // (still: a finger here may be going past, and scrolls the page. The pegs of the wheel that is chosen are pulled)
      e.addEventListener('pointerdown', ev => { if (ev.button) return; still = ev.pointerType === 'touch' && !(mine && q); e.setPointerCapture(ev.pointerId); from = { y: ev.clientY, x: ev.clientX, high: q ? q[1] : 78, id: 'tb' + (++drags) }; });
      e.addEventListener('pointermove', ev => { if (!from) return; if (still) { if (Math.hypot(ev.clientX - from.x, ev.clientY - from.y) > 9) from = null; return; } const d = from.y - ev.clientY; if (!from.moved) { if (Math.abs(ev.clientX - from.x) > 9 && Math.abs(d) < 9) { from = null; return; } if (Math.abs(d) < 7) return; from.moved = true; P.dragging = true; } const high = clamp(Math.round(from.high + d * 0.8), 5, 100); run('room.pin', { slot: t.slot, step: q ? q[0] : i, high }, from.id); e.classList.add('on'); e.firstChild.style.setProperty('--h', high + '%'); e.dataset.says = noted(t, high) || high; if (e.children[1]) e.children[1].textContent = noted(t, high); });
      const up = ev => { if (!from) return; const f = from; from = null; delete e.dataset.says; if (f.moved) { P.dragging = false; paint(); } else if (ev.type === 'pointerup') { e.dataset.did = '1'; toggle(t.slot, i, q); } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
      e.addEventListener('keydown', ev => {
        const across = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], up = { ArrowUp: 1, ArrowDown: -1 }[ev.key]; if (!across && !up || ev.metaKey || ev.ctrlKey || ev.altKey) return; ev.preventDefault(); ev.stopPropagation(); let to = i;
        if (up) { const high = clamp(Math.round((q ? q[1] : 60) + up * (ev.shiftKey ? 20 : 5)), 5, 100); run('room.pin', { slot: t.slot, step: q ? q[0] : i, high }, 'peg' + t.slot + '.' + i); say(noted(t, high) || msg('tabletop-strikes-with', { high })); }
        else if (ev.shiftKey && q) { const at_ = ((q[0] + across / 4) % n + n) % n; if (run('room.slide', { slot: t.slot, step: q[0], to: at_ }) === false) return; to = Math.floor(at_ + 0.5) % n; say(msg('tabletop-peg-at', { step: Math.round((at_ + 1) * 100) / 100 })); }
        else to = (i + across + n) % n;
        if (up || ev.shiftKey) paint(); const next = [...box.querySelectorAll(`[data-k="p${t.slot}.${to}"]`)].at(-1); if (next) next.focus();
      });
      e.addEventListener('click', () => { if (e.dataset.did) { delete e.dataset.did; return; } toggle(t.slot, i, q); }); // (a key, or a screen reader)
      return e;
    }));
    return h('div', { class: 'tb-row' + (T.dial(T.kind(t.kind), 'HAMMER') && !(T.value(t, 'HAMMER') > 0) ? ' up' : '') }, bare_ ? null : who(t), row);
  };
  const toggle = (slot, i, q, high, merge) => { const t = T.at(table(), slot); if (q && (high == null || noted(t, q[1]) === noted(t, high))) run('room.unpin', { slot, step: q[0] }, merge); else run('room.pin', { slot, step: q ? q[0] : i, high: high ?? (noted(t, 50) ? t.pins.reduce((b, p) => (Math.abs(p[0] - i) < Math.abs(b[0] - i) ? p : b), [99, 50])[1] : i % 4 ? 66 : 84) }, merge); };
  /** what a cam's rod moves, in words */ const rod = (s, t) => { const q = T.leans(s, t), o = q && T.at(s, q.slot); return !q ? null : ' ' + (o ? msg('tabletop-leans', { dial: q.knob ? crew.knob(q.slot, q.key) : T.dial(T.kind(o.kind), q.key).name, thing: name(o) }) : msg('tabletop-leans-nothing')); };
  const pegSet = (s, only) => { const all_ = wheels(s), narrow = plain || box.clientWidth < 640, l = plain && !only ? [] : narrow && only ? [only] : all_; if (!all_.length) return null; const beats = (plain && only ? [] : only ? [only] : all_).some(t => T.dial(T.kind(t.kind), 'STRIKES')); const e = set(msg('tabletop-pegs-title'), h('div', { class: 'tb-tools' }, !beats ? null : btn(msg('tabletop-patterns'), 'down', patterns, { menu: true, k: 'patterns', tip: msg('tabletop-pattern-tip') }), !beats ? null : btn(msg('tabletop-learn'), 'down', learn, { menu: true, k: 'learn', tip: msg('tabletop-learn-tip'), off: !drums().length }), !beats ? null : btn(msg('tabletop-print-all'), null, () => run('room.printAll'), { k: 'printAll', tip: msg('tabletop-print-all-tip') }), only ? btn(msg('tabletop-clear'), 'bin', () => run('room.pins', { slot: only.slot, list: [] }), { k: 'clear', off: !only.pins.length }) : null), narrow && only && !plain ? h('div', { class: 'tb-chips' }, all_.map(who)) : null, ...l.map(t => pegRow(t, narrow && only))); e.classList.add('tb-drums'); return e; };
  const drums = () => M.song.tracks.map((x, t) => ({ x, t })).filter(({ t }) => C.when('room.learn', { track: t }));
  const learn = at => P.menu(at, drums().map(({ x, t }) => ({ label: x.name, go: () => run('room.learn', { track: t }) })), { label: msg('tabletop-learn') });
  const FIRST = ['HOUSE', 'BOOM BAP', 'FUNK', 'NEW ORLEANS', 'DISCO', 'AMENBREAK', 'UK GARAGE', 'REGGAETON', 'SAMBA', 'AFROBEAT', 'SON CUBANO', 'TRAP', 'ELECTRO', 'ROCK', 'SLOW BLUES'];
  const peg = g => ({ label: worded(g.name), go: () => { if (run('room.pattern', { name: g.name }) !== false) { say(worded(g.name)); if (room && room.state.follow) room.all(true); } } }), worded = n => n.charAt(0) + n.slice(1).toLowerCase();
  const patterns = at => {
    const all = A.tabletopBeats(), by = new Map(), shelves = root.S88GenrePicks?.SHELVES || [];
    for (const g of all) { const k = shelves.find(q => q[1].split(',').includes(g.tradition))?.[0] || msg('tabletop-other'); by.set(k, [...(by.get(k) || []), g]); }
    P.menu(at, [...FIRST.map(n => all.find(g => g.name === n)).filter(Boolean).map(peg), '-', ...[...by].map(([k, l]) => ({ label: k, sub: true, go: () => root.setTimeout(() => P.menu(at, l.map(peg), { label: k })) }))], { label: msg('tabletop-patterns') });
  };
  /** led there; and the string is what is chosen, for how much of it and from where comes next */
  const tie = args => { const n = table().strings.length, r = run('room.tie', args); if (table().strings.length > n) choose('s' + n, true); return r; };
  /** the strings of a thing, and what else could be tied */
  const strings = (s, t) => {
    const k = T.kind(t.kind), list = s.strings.map((q, i) => ({ q, i })).filter(({ q }) => q[0] === t.slot || q[2] === t.slot);
    const menu = (label, belt, e) => at => P.menu(at, T.fits(s, t.slot, belt).map(([to, end]) => { const o = T.at(s, to), kk = T.kind(o.kind); return { label: name(o) + (!belt && kk.ins.length > 1 ? ', ' + kk.ins[end] : ''), go: () => tie({ from: t.slot, fromEnd: e, to, toEnd: end, belt }) }; }), { label });
    return [...list.map(({ q, i }) => h('button', { type: 'button', class: 'pl-b tb-string', 'data-k': 's' + i, onclick: () => choose('s' + i) }, h('i', { class: q[5] ? 'belt' : '' }), h('span', null, called('s' + i)))),
      ...k.outs.map((o, e) => (T.fits(s, t.slot, false).length ? btn(k.outs.length > 1 ? msg('tabletop-lead-from', { end: o }) : msg('tabletop-lead'), 'plus', menu(msg('tabletop-lead'), false, e), { menu: true, k: 'lead' + e }) : null)),
      k.belt && T.fits(s, t.slot, true).length ? btn(msg('tabletop-belt'), 'plus', menu(msg('tabletop-belt'), true, 0), { menu: true, k: 'belt' }) : null];
  };
  const byDrag = (label, value, min, max, format, go, more = {}) => root.S88Controls.control({ k: more.id || label, id: 'tb' + (more.id || label), label, value, min, max, def: more.def ?? min, step: more.step || 1, size: 'M', format, about: more.about, set: (v, drag) => go(v, 'tb' + drag), done: soon });
  const cm = v => msg('tabletop-cm', { value: Math.round(v) });
  /** what a part is made of, chosen from its few materials. one: the one of them that was pressed */
  const word = of => msg('tabletop-of-' + of), madeMenu = (at, t, q, one) => {
    const rows = n => q.of.map(of => ({ label: word(of), on: T.material(t, q.part, n) === of, go: () => run('room.make', { slot: t.slot, part: q.part, of, ...(n == null ? {} : { one: n }) }) }));
    P.menu(at, one == null ? [{ head: q.name }, ...rows()] : [{ head: M.noteName((stand.look(t.kind).parts()[0].key || 0) + one) }, ...rows(one), '-', { head: msg('tabletop-made-all') }, ...rows()], { label: q.name });
  };
  let barAt = null; // (the last one of several that was pressed: { slot, part, one })
  const partAt = xy => {
    if (!stand) return null;
    for (const t of table()?.things || []) for (const g of stand.remade(t.slot)) {
      const q = T.kind(t.kind).made?.find(x => x.part === g.part); if (!q) continue;
      if (g.key != null) { const k = stand.touch(t.slot, xy[0], xy[1]); if (k?.is === 'key') return { t, q, one: k.key - g.key }; } else if (Math.hypot(g.xy[0] - xy[0], g.xy[1] - xy[1]) < g.r) return { t, q };
    }
    return null;
  };
  const madeSet = t => (T.kind(t.kind).made ? set(msg('tabletop-made-of'), ...T.kind(t.kind).made.map(q => btn(msg('tabletop-made-part', { part: q.name, of: word(T.material(t, q.part)) }), 'down', at => madeMenu(at, t, q, barAt?.slot === t.slot ? barAt.one : null), { menu: true, k: 'made' + q.part }))) : null);
  const crew = root.S88TablePlayers.make({ btn, set, byDrag, run, say, choose });
  /** all there is to one thing */
  const thingSets = (s, t) => {
    const k = T.kind(t.kind), dials = id => k.dials.find(d => d.id === id), groups = k.groups.length ? k.groups : [['', k.dials.map(d => d.id)]], lone = t.kind === 'tape'; // (the tape's own controls come before what is done with any thing)
    const acts = h('div', null, crew.at(t), crew.panel(t), crew.turns(t), crew.hears(t),
      t.kind==='scope' ? btn(k.title,'pVid',()=>run('scope.open',{scope:t.slot}),{k:'scope-panel'}) :
      ['videosynth','monitor'].includes(t.kind)
        ? btn(root.S88VideoScore.words.open, 'pVid', async () => { await root.S88RoomParts.need('videoPanel'); if (live && T.at(table(), t.slot)) root.S88VideoPanel.open(t.slot, run); }, { k: 'video-panel' })
        : null,
      k.presets.length ? btn(msg('tabletop-presets'), 'down', at => P.menu(at,
        k.presets.map(([name, , label]) => ({
          label, go: () => t.kind==='scope' ? run('scope.preset',{scope:t.slot,name,frame:root.S88VideoPlay.now()}) : run('room.preset', { slot: t.slot, name }),
        })), { label: msg('tabletop-presets') }), { menu: true, k: 'presets' }) : null,
      btn(msg('tabletop-pour'), null,
        () => run('room.pour', { x: t.x, y: t.y, grams: 20 }),
        { tip: msg('tabletop-pour-tip'), k: 'pour' }),
      btn(msg('tabletop-take'), 'bin', () => { const id = t.slot; choose('', true); run('room.take', { slot: id }); }, { k: 'take' }));
    return [madeSet(t), k.lays && piano ? (k.takes ? grips : piano).set(t, { btn, set, byDrag }) : k.pins ? pegSet(s, t) : k.gear && k.gear.drives && !plain ? pegSet(s) : null, h('div', { class: 'tb-name' }, h('b', null, name(t)), h('p', null, k.about, rod(s, t)), lone ? null : acts), lone ? parts.sets('') : null,
    ...(t.kind === 'rack' ? crew.cabinet(t) : crew.rack(t.slot)),
    k.wears && !k.lays && piano ? piano.sets(t, { btn, set }) : null, k.breaks && !k.wears ? set(msg('tabletop-ruin'), btn(msg('tabletop-mend'), null, () => run('room.mend', { slot: t.slot }), { k: 'mend' }), btn(msg('tabletop-scars'), null, () => run('room.scars', { slot: t.slot }), { k: 'scars', tip: msg('tabletop-scars-tip') })) : null,
    ...groups.filter(g => t.kind !== 'rack' && g[1].length).map(([title, ids]) => set(title || k.title, ...ids.map(id => dial(t, dials(id))))),
    (l => l.some(Boolean) ? set(msg('tabletop-strings'), ...l) : null)(strings(s, t)), t.kind === 'screen' && T.meant(T.dial(k, 'HEAD'), T.value(t, 'HEAD')) > 0 ? set(msg('screen-clip-set'), btn(msg('screen-clip'), 'save', () => run('room.clip', { slot: t.slot }), { tip: msg('screen-clip-tip'), k: 'clip', off: !C.can('room.clip', { slot: t.slot }) })) : null, k.prints ? set(msg('tabletop-notes'), btn(msg('tabletop-print'), null, () => run('room.print', { slot: t.slot }), { tip: msg('tabletop-print-tip'), k: 'print' })) : null,
    lone ? set('', acts) : null,
    plain ? set(msg('tabletop-where'), byDrag(msg('tabletop-across'), t.x, -400, 400, cm, (x, g) => run('room.move', { slot: t.slot, x, y: t.y }, g), { def: 0 }), byDrag(msg('tabletop-toward'), t.y, -400, 400, cm, (y, g) => run('room.move', { slot: t.slot, x: t.x, y }, g), { def: 0 }), byDrag(msg('tabletop-faces'), t.turn, 0, 359, v => Math.round(v) + '°', (value, g) => run('room.turn', { slot: t.slot, value }, g))) : null,
    plain ? crew.speaker(t) : null,
    h('dl', { class: 'tb-five' }, ...['knocked', 'blown', 'wet', 'tied', 'alone'].map(w => [h('dt', null, msg('tabletop-when-' + w)), h('dd', null, k.when[w])]))].flat().filter(Boolean);
  };
  const stringSet = (s, i) => { const q = s.strings[i];
    /** its other end: what else could be led there */
    const from = at => P.menu(at, s.things.filter(t => t.slot !== q[0] && T.kind(t.kind).outs.length && T.fits(s, t.slot, false).some(e => e[0] === q[2] && e[1] === q[3])).map(t => ({ label: name(t), go: () => run('room.tie', { from: t.slot, to: q[2], toEnd: q[3], instead: i }) })), { label: msg('tabletop-lead-instead') });
    return set(called('s' + i), q[5] ? null : btn(name(T.at(s, q[0])), 'down', from, { menu: true, k: 'from', tip: msg('tabletop-lead-instead') }), q[5] ? null : byDrag(msg('tabletop-string'), q[4], 0, 100, v => root.S88Units.percent(v), (value, g) => run('room.string', { string: i, value }, g), { def: 100, about: msg('tabletop-string-tip') }), btn(msg('tabletop-untie'), 'close', () => { choose('', true); run('room.untie', { string: i }); }, { k: 'untie' })); };
  const micSet = (s, i) => { const m = s.mics[i], go = (what, v, g) => run('room.mic', { k: i, [what]: v }, g); return set(called('m' + i), byDrag(msg('tabletop-high'), m[2], 5, 220, cm, (v, g) => go('z', v, g), { def: 45 }), plain ? byDrag(msg('tabletop-across'), m[0], -400, 400, cm, (v, g) => go('x', v, g), { def: 0 }) : null, plain ? byDrag(msg('tabletop-toward'), m[1], -400, 400, cm, (v, g) => go('y', v, g), { def: 60 }) : null, h('p', { class: 'tt-note' }, msg('tabletop-mic-tip'))); };
  const tableSets = s => [crew.about(s), ...crew.rack(null),
    pegSet(s),
    set(msg('tabletop-title'), byDrag(msg('tabletop-level'), s.level, 0, 200, v => root.S88Units.percent(v), (value, g) => run('room.level', { value }, g), { def: 100, about: msg('tabletop-level-tip') }), byDrag(msg('tabletop-light'), s.light, 0, 100, v => root.S88Units.percent(v), (value, g) => run('room.light', { value }, g), { def: 80, about: msg('tabletop-light-tip') }),
      byDrag(msg('tabletop-nerves'), s.nerves || 0, 0, 100, v => root.S88Units.percent(v),
        (value, g) => run('room.nerves', { value }, g), { def: 0, about: msg('tabletop-nerves-tip') }),
      btn(msg('tabletop-cloth'), null, () => run('room.cloth'), { on: s.cloth, tip: msg('tabletop-cloth-tip'), k: 'cloth' }), h('span', { class: 'tb-cost', title: msg('tabletop-price-tip') }, msg('tabletop-price', { price: T.price(s) }))),
    set(msg('tabletop-from'), P.choice(msg('tabletop-from'), [['TRACK', msg('tabletop-from-track')], ['KEYS', msg('tabletop-from-keys')]], s.from, value => run('room.from', { value }))),
    set(msg('tabletop-bars'), P.choice(msg('tabletop-bars'), [1, 2, 4, 8, 16, 32, 64].map(n => [n, String(n)]), s.bars, value => run('room.bars', { value })), h('p', { class: 'tt-note' }, msg('tabletop-bars-tip'))),
    s.pour ? set(msg('tabletop-pour'), msg('tabletop-at', { x: s.pour[0], y: s.pour[1] }),
      btn(msg('tabletop-stop-pour'), null,
        () => run('room.pour', { x: 0, y: 0, grams: 0 }), { k: 'dry' })) : null,
    s.gestures && s.gestures.length ? set(msg('tabletop-kept-moves'), h('p', { class: 'tt-note' }, s.gestures.map(g => name(T.at(s, g[0])) + ', ' + T.dial(T.kind(T.at(s, g[0]).kind), g[1]).name).join('. ')), btn(msg('tabletop-forget'), 'bin', () => run('room.forget'), { k: 'forget' })) : null].filter(Boolean);

  function paint() {
    if (P.dragging) return; last = ''; const s = table(), focus = box.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.k : null, nth = focus ? [...box.querySelectorAll('[data-k]')].filter(x => x.dataset.k === focus).indexOf(document.activeElement) : 0; shown = '';
    if (s && !all().includes(sel)) { sel = ''; if (room) room.select(''); }
    box.classList.toggle('bare', !s); box.classList.toggle('plain', plain); stage.hidden = plain && !!s;
    if (nearTo >= 0 && !(s && T.at(s, nearTo))) { nearTo = -1; inner = []; if (room) room.all(true); }
    top.replaceChildren(...(s ? [nearTo >= 0 && !plain ? btn(name(T.at(s, nearTo)), 'back1', () => { inner = []; outer(); }, { k: 'title', cls: 'tb-title', tip: msg('tabletop-everything') }) : null, A.tabletopAstray().length ? btn(msg('tabletop-intime'), 'clock', () => run('room.inTime'), { tip: msg('tabletop-intime-tip'), k: 'inTime' }) : null, btn(msg('tabletop-add-short'), 'plus', addMenu, { menu: true, k: 'add', name: msg('tabletop-add') }), btn(msg('tabletop-start'), 'down', starts, { menu: true, k: 'start' }),       btn(msg('tabletop-keep'), null, () => { keeps = !keeps; paint(); }, { on: keeps, tip: msg('tabletop-gesture-tip'), k: 'keep' }), room ? btn(msg('tabletop-plain'), null, () => { plain = !plain; paint(); }, { on: plain, tip: msg('tabletop-plain-tip'), k: 'plain' }) : null].filter(Boolean) : []));
    ask.hidden = !!s; if (!s) { const t = here(), tr = M.song.tracks[t]; ask.replaceChildren(h('h3', null, msg('tabletop-title')), h('p', null, msg('tabletop-first')), h('div', { class: 'tb-start' }, FOLDERS.map(f => btn(f.name, null, () => { folder = f.id; paint(); }, { k: 'in-' + f.id, on: f.id === folder, cls: 'tb-folder' }))), h('div', { class: 'tb-start tb-those' }, FOLDERS.find(f => f.id === folder).list.map(p => btn(p.name, null, () => begin_(p.id), { k: p.id }))), tr ? h('p', { class: 'tb-on' }, msg('tabletop-on-track', { track: tr.name })) : ''); }
    keys.hidden = !s || s.things.every(t => (T.kind(t.kind).gear && !T.stands.PLAYED.includes(t.kind)) || T.plain(t.kind)); views.hidden = !room || !s; tray?.paint(s, plain); panel.hidden = !s;
    if (s) {
      const t = chosen(), i = +sel.slice(1);
      panel.replaceChildren(...(plain ? [...tableSets(s), ...s.things.map(x => h('section', { class: 'tb-one', 'aria-label': name(x) }, thingSets(s, x))), ...parts.ids().map(id => h('section', { class: 'tb-one', 'aria-label': parts.called(id) }, parts.sets(id, true))), ...s.strings.map((_, k) => stringSet(s, k)), micSet(s, 0), micSet(s, 1)] : t ? thingSets(s, t) : sel[0] === 's' ? [stringSet(s, i)] : sel[0] === 'm' ? [micSet(s, i)] : parts.mine(sel) ? parts.sets(sel) : tableSets(s)));
    }
    if (room) { const small = canvas.clientWidth < 600; room.pads(small ? 14 : 24, small ? 66 : 64, small ? 14 : 66, s ? (small ? 66 : 28) : small ? 190 : 170); room.table(bare(s)); stand.table(s || PREVIEW); room.select(sel[0] === 's' ? '' : parts.at(sel)); }
    paintHandles(); paintKeys(); was = M.song; stamp = key(); if (focus) { const l = [...box.querySelectorAll('[data-k]')].filter(x => x.dataset.k === focus), e = l[nth] || l[0]; if (e) e.focus({ preventScroll: true }); }
  }
  /** begin with a whole table, and look at it */
  const begin_ = preset => {
    if (startsHere.find(p => p.id === preset)?.path) return C.exec('room.use', { preset });
    run('room.use', { t: here(), preset });
    showStart(preset);
  };
  const showStart = preset => { sel = ''; laid(); if (room) { follow(); /* (what is seen from its best side is the new room, not the one before) */ room.state.shown = false; nearTo = -1; inner = []; room.all(true); opens = T.START.find(p => p.id === preset) || true; } paint(); };
  const PREVIEW = T.state(T.START[0]), bare = s => { const t = s && taped(); return t ? { ...t.tape, light: s.light } : { things: [], heads: [], way: [], light: s ? s.light : 80 }; };
  const key = () => JSON.stringify([track(), crew.snapshot(), M.song.tracks[track()]?.host?.state || 0, M.song.tracks.map(t => [t.name, t.stands, t.host?.id === 'stand' && t.host]), M.song.key, M.song.scale, taped() ? { ...M.song.tapeTable, tape: 0 } : 0, parts.stamp()]);
  const soon = () => { if (frameAsked) return; frameAsked = root.requestAnimationFrame(() => { frameAsked = 0; if (live) { if (P.dragging || grip) follow(); else paint(); } }); };
  /** while something is held only the picture follows; the controls are made again after */
  const follow = () => { const s = table(); if (room && s) { stand.table(s); room.table(bare(s)); } };

  // ------------------------------------------------------------------ eight notes of the song's scale, to hear it by
  const NAMES = M.NAMES || ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], down = new Map();
  const notes = () => { const scale = M.scaleSteps(M.song.scale) || [0, 2, 4, 5, 7, 9, 11], out = []; for (let i = 0; out.length < 8 && i < 40; ++i) { const n = 48 + (M.song.key | 0) % 12 + 12 * Math.floor(i / scale.length) + scale[i % scale.length]; out.push(n); } return out; };
  const press = (n, on, e, how = 104) => { const own = track(), t = own < 0 ? own : crew.hand(chosen()?.slot ?? (nearTo >= 0 ? nearTo : table()?.chosen), own); if (t < 0) return; if (on) { if (M.start) M.start(); M.liveNoteOn(t, n, how); down.set(n, t); } else if (down.has(n)) { M.liveNoteOff(down.get(n), n); down.delete(n); } if (e) e.classList.toggle('on', on); };
  function paintKeys() {
    if (!table()) return; const own = !plain && piano && piano.bar(); keys.classList.toggle('own', !!own); if (own) { if (own.parentElement !== keys) { keys.dataset.is = ''; keys.replaceChildren(own); } return; } const list = notes(), k = list.join(); if (keys.dataset.is === k) return; keys.dataset.is = k; const words = NAMES[0];
    void words; keys.replaceChildren(...list.map(n => { const e = h('button', { type: 'button', class: 'tb-key', 'data-k': 'n' + n, onpointerdown: ev => { ev.preventDefault(); e.setPointerCapture(ev.pointerId); press(n, true, e); }, onkeydown: ev => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) { ev.preventDefault(); ev.stopPropagation(); press(n, true, e); } }, onkeyup: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); press(n, false, e); } }, onblur: () => press(n, false, e) }, NAMES[n % 12]); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(x, () => press(n, false, e)); return e; }));
  }

  // ------------------------------------------------------------------ the chosen thing's handles: which way it looks, and the ends a string goes from
  const HAND = { turn: 'M20 11a8 8 0 1 0-2.300 6M20 4v7h-7', out: 'M12 12m-3.500 0a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0' };
  function paintHandles() {
    const s = table(), t = chosen(); if (!room || !s || plain) { handles.replaceChildren(); return; }
    const make = (what, label, i) => { const e = glass(label, HAND[what], ev => { if (what === 'turn' && !ev.detail) { const q = chosen(); run('room.turn', { slot: q.slot, value: (q.turn + 15) % 360 }, 'key:turn' + q.slot); } }, what + i); if (what === 'out') e.tabIndex = -1; /* (by the keys: "Lead to" in the panel) */ e.classList.add('tb-' + what); e.dataset.what = what; e.dataset.i = i; e.addEventListener('pointerdown', ev => grab(ev, what, i)); return e; };
    const outs = t ? T.kind(t.kind).outs : []; handles.replaceChildren(...(t ? [t.kind === 'tape' ? null : make('turn', msg('tabletop-turn-hold', { name: name(t) }), 0), ...outs.map((o, i) => make('out', msg('tabletop-lead-hold', { end: o }), i))].filter(Boolean) : []));
  }
  const at = ev => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  function grab(ev, what, i) {
    const t = chosen(); if (!t) return; ev.preventDefault(); ev.stopPropagation(); canvas.setPointerCapture(ev.pointerId); fingers.set(ev.pointerId, at(ev));
    if (what === 'turn') { const f = room.floor(...at(ev)); hand = { what: 'turn', slot: t.slot, id: 'tb' + (++drags), from: at(ev), a: f ? Math.atan2(f[1] - t.y, f[0] - t.x) : 0, turn: t.turn }; }
    else { hand = { what: 'string', slot: t.slot, end: i, from: at(ev), fits: new Set(T.fits(table(), t.slot, false).map(q => q[0])) }; stand.draft({ from: t.slot, end: i, to: [t.x, 4, t.y] }); box.classList.add('tying'); }
  }

  // ------------------------------------------------------------------ what the hand has hold of, and all it shoves (ui/table/hands.js)
  let grip = null, held = '', written = 0; const Hands = root.S88TableHands, solids = () => T.loop(M.song); let handsAsked = false; // (they are fetched when there is a room to have hold of: 4 MB)
  /** where they all are now, written down as one step of the song's undo */
  const write = () => { const p = grip.places(); if (p.things.length || p.mics.length) run('room.place', { ...p, held: !!(hand && hand.gripped) }, held); grip.song = M.song; written = performance.now(); };
  const drop = () => { if (!grip) return; const g = grip; grip = null; stand.grip(null); g.end(); };
  /** all of it at rest at once: for the next thing done, and for who asked for less movement */
  const settle = () => { if (!grip) return; if (M.song !== grip.song) { drop(); return; } grip.let_go(); for (let i = 0; i < 300 && grip.step(1 / 120); ++i); write(); drop(); soon(); };
  const hold = (id, name_) => { settle(); grip = Hands.make(T, table(), solids(), id); held = name_; if (grip) { grip.song = M.song; stand.grip(grip); } return !!grip; };
  const shove = dt => {
    if (!grip) return; if (M.song !== grip.song) { drop(); soon(); return; } // (the song was changed by somebody else: undo, a script)
    const more = grip.step(dt), free = !hand || !hand.gripped; if (!more && free) { write(); drop(); soon(); return; }
    if (more && performance.now() - written > 60) write();
  };
  /** a key's way of moving: the same shove, all at once */
  const step = (id, x, y, turn, name_) => {
    settle(); const p = Hands.ready() && Hands.push(T, table(), solids(), id, x, y, turn); if (p) return run('room.place', p, name_);
    return id[0] === 'm' ? run('room.mic', { k: +id.slice(1), x, y }, name_) : turn != null ? run('room.turn', { slot: +id.slice(1), value: turn }, name_) : run('room.move', { slot: +id.slice(1), x, y }, name_);
  };

  // ------------------------------------------------------------------ the hand
  const fingers = new Map(); let hand = null, tapped = 0;
  /** a value over the finger, never under it */
  const says = (xy, text) => { long.hidden = false; if (long.textContent !== text) long.textContent = text; const w = long.offsetWidth; long.style.transform = `translate(${clamp(xy[0] - w / 2, 8, Math.max(8, canvas.clientWidth - w - 8))}px, ${xy[1] > 110 ? xy[1] - 84 : xy[1] + 44}px)`; };
  /** the hole of a comb's disc nearest to a finger: { step, high, d (how far, on the screen) } */
  const cell = (o, xy) => { let best = { d: 1e9 }; for (let i = 0; i < o.n; ++i) for (const high of o.tracks) { const p = room.at(o.spot(i, high)), d = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (d < best.d) best = { d, step: i, high }; } return best; };
  /** the hole of a wheel nearest to a finger, when they stand far enough apart for it: what the hand then holds, and how far off it is */
  const holeOf = (x, xy, f, id, touch) => {
    const o = stand.holes(x.slot), pick = 'g' + x.slot; if (!o) return null;
    if (o.tracks.length) { // (a comb's pins stand at every step and under every tooth)
      const near = cell(o, xy), z = o.tracks.length > 1 ? Math.abs(room.at(o.spot(0, o.tracks[0]))[0] - room.at(o.spot(o.n / 2, o.tracks[0]))[0]) / o.n : 0;
      return near.d < Math.max(touch ? 16 : 9, z) && z > (touch ? 9 : 5) ? { d: near.d, hand: { what: 'pin', pick, slot: x.slot, step: near.step, high: near.high, q: pegAt(x, near.step), id, from: xy } } : null;
    }
    const l = o.at.map(p => room.at(p)), near = l.map((p, i) => [Math.hypot(p[0] - xy[0], p[1] - xy[1]), i]).sort((a, b) => a[0] - b[0]), j = near[0][1], next = l[(j + 1) % o.n], gap = Math.hypot(next[0] - l[j][0], next[1] - l[j][1]);
    if (!(gap > (touch ? 17 : 9) && near[0][0] < Math.max(touch ? 20 : 11, gap * 0.6))) return null;
    const q = pegAt(x, j), t = room.at(o.spot(j + 0.4)), w = Math.hypot(t[0] - l[j][0], t[1] - l[j][1]) || 1;
    return { d: near[0][0], hand: { what: 'peg', pick, slot: x.slot, step: j, q, id, from: xy, along: [(t[0] - l[j][0]) / w, (t[1] - l[j][1]) / w], a: f ? Math.atan2(f[1] - o.y, f[0] - o.x) : 0 } };
  };
  const worn = slot => { const n = M.status?.tabletop, more = T.more(n, slot); return more || (n?.things[slot] && !T.kind(T.at(table(), slot)?.kind)?.lays) ? { told: n.things[slot]?.slice(3) || [], more: more || [] } : T.asWorn(T.at(table(), slot)); };
  const hands_ = room && { run, say, keep: (...a) => keep(...a), worn, says, stand, room, table, choose: id => choose(id, true), press, kept: () => kept(), deeper, twice: slot => { if (nearTo !== slot && stand.hasNear(slot)) goTo('g' + slot); }, paint: soon, hush: () => { long.hidden = true; }, linger: () => { clearTimeout(lingers); lingers = setTimeout(() => { if (!hand) long.hidden = true; }, 1800); } }; let lingers = 0;
  const piano = room && root.S88TablePiano.make(hands_), grips = room && root.S88TableGrip.make(hands_), held_ = [root.S88RoomHand.make(hands_), piano, grips]; // (a hand at a piano, and at any other instrument)
  tray = room && root.S88TableThrow.make({ run, room, table, says, stage, chosen: () => chosen()?.slot, paint: soon, hush: () => { long.hidden = true; } }); if (tray) stage.append(tray.box);
  parts = root.S88TableTape.make({ run, btn, set, say, says, room, table, taped, choose: id => choose(id), sel: () => sel, paint: () => { kept_moves(); soon(); }, canvas, stage, hush: () => { long.hidden = true; } });
  const begin = ev => {
    { const p = partAt(at(ev)); if (p?.one != null) barAt = { slot: p.t.slot, one: p.one }; }
    if (!room || !table()) return; canvas.focus({ preventScroll: true }); if (tray.begin(ev, at(ev), canvas)) return; const xy = at(ev), touch = ev.pointerType === 'touch'; canvas.setPointerCapture(ev.pointerId); // A wrist or finger can be directly over a playable key.
    if (!grip && grips.aboveKeys(xy) && grips.begin(ev, xy, fingers.size > 0)) return;
    if (!grip && held_.some(q => q.begin(ev, xy, fingers.size > 0))) return; fingers.set(ev.pointerId, xy);
    if (fingers.size === 2) { if (hand?.part) parts.end(hand.part, ev, hand.id); if (hand && hand.moved) let_go(); hand = { what: 'pinch', was: [...fingers.values()] }; return; }
    if (ev.button === 2 || ev.altKey) { hand = { what: 'view', from: xy, yaw: room.state.view.yaw, pitch: room.state.view.pitch }; return; }
    // (near a thing, what is seen beside its waist is not it)
    const s = table(), past = nearTo >= 0 && !stand.sees(nearTo, ...xy), near_ = room.pick(xy[0], xy[1], touch ? 22 : 10), got = past && near_?.id === 'g' + nearTo ? null : near_, id = 'tb' + (++drags); hand = { what: 'pan', from: xy, last: xy, id };
    if (!got || (got.id[0] === 'g' && T.kind(T.at(s, +got.id.slice(1)).kind).gear)) {
      const f = room.floor(xy[0], xy[1]), best = wheels(s).map(x => holeOf(x, xy, f, id, touch)).filter(q => q && (!got || q.hand.pick === got.id || q.d < (touch ? 9 : 5))).sort((a, b) => a.d - b.d)[0]; // (a hole of another wheel than the one that is under the finger: only right on it)
      if (best) { hand = best.hand; ev.preventDefault(); return; }
    }
    const part = !got || parts.mine(got.id) || parts.mine(sel) ? stand.near(xy[0], xy[1], touch ? 22 : 12) >= 0 && !got ? null : parts.begin(xy, touch, got) : null; if (part) { hand = { what: 'part', from: xy, id, pick: part.pick, part }; ev.preventDefault(); return; }
    if (got) {
      const k = +got.id.slice(1), f = room.floor(xy[0], xy[1]), foot = room.at(got.id[0] === 'g' ? [T.at(s, k).x, 0, T.at(s, k).y] : [s.mics[k][0], 0, s.mics[k][1]]), up = room.middle(got.id), head = room.at([up[0], up[1] * 1.8, up[2]]), high = (foot[1] - xy[1]) / Math.max(20, foot[1] - head[1]);
      const x = got.id[0] === 'g' ? T.at(s, k) : { x: s.mics[k][0], y: s.mics[k][1] }, flat = f && got.id[0] === 'g' && T.kind(x.kind).gear && room.state.view.pitch > 0.6 && Math.hypot(f[0] - x.x, f[1] - x.y) > T.rim(x) * 0.6 && Math.hypot(f[0] - x.x, f[1] - x.y) < T.rim(x) + 1, hs = got.id[0] === 'g' ? T.kind(x.kind).handles : [];
      // (seen from above, a wheel's far rim is higher on the picture and no higher on the table: by its rim it is moved)
      hand = { what: !flat && !(got.id[0] === 'g' && (T.kind(x.kind).lays || T.kind(x.kind).strings)) && high > 0.34 && (hs.length || got.id[0] === 'm') ? 'play' : 'move', pick: got.id, k, id, from: xy, dx: f ? x.x - f[0] : 0, dy: f ? x.y - f[1] : 0, slot: x.slot, handles: hs, z: got.id[0] === 'm' ? s.mics[k][2] : 0, by: got.id[0] === 'm' ? head[2] / room.state.unit : 1 };
      ev.preventDefault(); return;
    }
    const i = stand.near(xy[0], xy[1], touch ? 22 : 12); if (i >= 0) hand = { what: 'level', pick: 's' + i, i, id, from: xy, value: s.strings[i][4] };
  };
  const move = ev => {
    if (!room || !table() || tray.move(ev)) return; const xy = at(ev), s = table(); if (held_.some(q => q.move(ev, xy))) return;
    if (!fingers.has(ev.pointerId)) { const got = room.pick(xy[0], xy[1], 10); room.hover(got && got.id !== parts.at(sel) ? got.id : ''); canvas.style.cursor = held_.some(q => q.over(xy)) ? 'pointer' : got || stand.near(xy[0], xy[1], 10) >= 0 ? 'grab' : ''; return; }
    fingers.set(ev.pointerId, xy); if (!hand) return; const far = hand.from ? Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) : 9;
    if (hand.what === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()], [c, d] = hand.was, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l0 = Math.max(12, Math.hypot(c[0] - d[0], c[1] - d[1])), l1 = Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), m = mid(a, b); let w = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(d[1] - c[1], d[0] - c[0]); w -= Math.round(w / 6.2832) * 6.2832; hand.was = [a, b]; room.pan(mid(c, d), m); room.pinch(m[0], m[1], l1 / l0, l0 > 60 ? w : 0); return; }
    if (hand.what === 'view') { room.turn(hand.yaw - (xy[0] - hand.from[0]) * 0.006, hand.pitch + (xy[1] - hand.from[1]) * 0.005); return; }
    if (!hand.moved && far < 5) return;
    if (!hand.moved) { hand.moved = true; if (hand.pick) choose(hand.pick, true, hand.id); if (hand.what === 'move' && drivesAll(hand.slot)) hand.what = 'shift'; if (hand.what !== 'pan') { P.dragging = true; room.held(true); } if (hand.what === 'move' || hand.what === 'turn') hand.gripped = hold(hand.pick || 'g' + hand.slot, hand.id); else settle(); canvas.style.cursor = hand.what === 'pan' ? 'move' : 'grabbing'; }
    if (hand.what === 'pan') { room.pan(hand.last, xy); hand.last = xy; return; }
    if (hand.what === 'part') { parts.move(hand.part, xy, ev, hand.id); return; }
    const f = room.floor(xy[0], xy[1]);
    if (hand.what === 'move') { if (!f) return; const x = f[0] + hand.dx, y = f[1] + hand.dy; if (hand.gripped) { if (grip) grip.to(x, y); const p = grip && grip.pose(hand.pick); says(xy, p && hand.pick[0] === 'g' ? msg('tabletop-at', { x: Math.round(p.x), y: Math.round(p.y) }) : called(hand.pick)); return; } if (hand.pick[0] === 'g') { run('room.move', { slot: hand.slot, x, y }, hand.id); const t = T.at(table(), hand.slot); says(xy, msg('tabletop-at', { x: Math.round(t.x), y: Math.round(t.y) })); } else { run('room.mic', { k: hand.k, x, y }, hand.id); says(xy, called(hand.pick)); } return; }
    if (hand.what === 'shift') { if (!f) return; run('room.shift', { slot: hand.slot, x: f[0] + hand.dx, y: f[1] + hand.dy }, hand.id); const t = T.at(table(), hand.slot); says(xy, msg('tabletop-at', { x: Math.round(t.x), y: Math.round(t.y) })); return; }
    if (hand.what === 'peg') { // (round the wheel it is earlier or later, up and down it is higher or lower)
      const o = stand.holes(hand.slot), dx = xy[0] - hand.from[0], dy = xy[1] - hand.from[1]; if (!o) return; if (!hand.way) { hand.way = hand.q && Math.abs(dx * hand.along[0] + dy * hand.along[1]) > Math.hypot(dx, dy) * 0.72 ? 'round' : 'high'; hand.at = hand.q ? hand.q[0] : hand.step; hand.high = hand.q ? hand.q[1] : 60; hand.a = f ? Math.atan2(f[1] - o.y, f[0] - o.x) : hand.a; hand.was = hand.at; }
      if (hand.way === 'high') { const high = clamp(Math.round(hand.high - dy * 0.9), 5, 100); run('room.pin', { slot: hand.slot, step: hand.at, high }, hand.id); says(xy, msg('tabletop-strikes-with', { high })); return; }
      if (!f) return; let d = Math.atan2(f[1] - o.y, f[0] - o.x) - hand.a; d -= Math.round(d / 6.28319) * 6.28319; let to = hand.at - o.sign * d * o.n / 6.28319; const near = Math.round(to); if (Math.abs(to - near) < 0.16 && !ev.shiftKey) to = near; to = Math.round((((to % o.n) + o.n) % o.n) * 100) / 100;
      if (C.when('room.slide', { slot: hand.slot, step: hand.was, to })) { run('room.slide', { slot: hand.slot, step: hand.was, to }, hand.id); hand.was = to; } says(xy, msg('tabletop-peg-at', { step: Math.round((hand.was + 1) * 100) / 100 })); return;
    }
    if (hand.what === 'pin') { // (it goes with the finger, from hole to hole)
      const o = stand.holes(hand.slot), c = o && cell(o, xy), t = T.at(s, hand.slot); if (!c) return; hand.now ??= hand.q ? hand.q[0] : null;
      if (hand.now == null) { if (!t.pins.some(q => Math.abs(q[0] - c.step) < 0.2)) { run('room.pin', { slot: hand.slot, step: c.step, high: c.high }, hand.id); hand.now = c.step; } }
      else if (Math.abs(hand.now - c.step) < 0.5) run('room.pin', { slot: hand.slot, step: hand.now, high: c.high }, hand.id);
      else if (C.when('room.slide', { slot: hand.slot, step: hand.now, to: c.step, high: c.high })) { run('room.slide', { slot: hand.slot, step: hand.now, to: c.step, high: c.high }, hand.id); hand.now = c.step; }
      says(xy, noted(t, c.high)); return;
    }
    if (hand.what === 'turn') { const t = T.at(s, hand.slot); if (f && t && hand.gripped) { const to = hand.turn + (Math.atan2(f[1] - t.y, f[0] - t.x) - hand.a) * 180 / Math.PI; if (grip) grip.turn(to); says(xy, ((Math.round(to) % 360) + 360) % 360 + '°'); } else if (f && t) { run('room.turn', { slot: t.slot, value: hand.turn + (Math.atan2(f[1] - t.y, f[0] - t.x) - hand.a) * 180 / Math.PI }, hand.id); says(xy, T.at(table(), hand.slot).turn + '°'); } return; }
    if (hand.what === 'level') { const value = clamp(hand.value + (hand.from[1] - xy[1]) * 0.6, 0, 100); run('room.string', { string: hand.i, value }, hand.id); says(xy, root.S88Units.percent(value)); return; }
    if (hand.what === 'string') { const got = room.pick(xy[0], xy[1], 30), k = !got ? -1 : got.id[0] === 'g' ? +got.id.slice(1) : got.id[0] === 'm' ? -1 : taped().slot, ok = hand.fits.has(k); hand.to = ok ? k : -1; const e = ok && stand.endAt(k, 'in', 0); stand.draft({ from: hand.slot, end: hand.end, to: e || (f ? [f[0], 3, f[1]] : [0, 3, 0]) }); says(xy, ok ? name(T.at(s, k)) : msg('tabletop-lead')); return; }
    // played: up and down its first dial, across its second, whichever way it was first pulled
    if (hand.pick[0] === 'm') { const z = clamp(hand.z + (hand.from[1] - xy[1]) * hand.by, 5, 220); run('room.mic', { k: hand.k, z }, hand.id); says(xy, cm(z)); return; }
    if (!hand.dial) { const dx = Math.abs(xy[0] - hand.from[0]), dy = Math.abs(xy[1] - hand.from[1]), way = dx > dy * 1.3 ? 'across' : 'up', q = hand.handles.find(x => x[1] === way) || hand.handles[0], t = T.at(s, hand.slot); hand.dial = T.dial(T.kind(t.kind), q[0]); hand.way = q[1]; hand.value = T.value(t, q[0]); hand.from = xy; }
    const by = (hand.way === 'across' ? xy[0] - hand.from[0] : hand.from[1] - xy[1]) * (ev.shiftKey ? 0.08 : 0.4), value = clamp(hand.value + by, 0, 100); run('room.set', { slot: hand.slot, key: hand.dial.id, value }, hand.id); keep(hand.slot, hand.dial.id, value); says(xy, hand.dial.name + ' ' + T.shown(hand.dial, value));
  };
  const let_go = () => { if (grip) grip.let_go(); if (calm.matches) settle(); P.dragging = false; long.hidden = true; room.held(false); kept_moves(); soon(); };
  const end = ev => {
    if (tray && tray.end(ev)) return; if (room && held_.some(q => q.end(ev))) return; fingers.delete(ev.pointerId); const g = hand; if (g && g.what === 'pinch' && fingers.size) return; hand = null; canvas.style.cursor = ''; if (!g) return; if (g.part) { parts.end(g.part, ev, g.id); if (!g.moved && g.part.held) return; }
    if (g.what === 'string') { stand.draft(null); box.classList.remove('tying'); if (g.to >= 0 && ev.type === 'pointerup') { if (tie({ from: g.slot, fromEnd: g.end, to: g.to, toEnd: 0 }) !== false) say(msg('tabletop-string-between', { from: name(T.at(table(), g.slot)), to: name(T.at(table(), g.to)) })); } let_go(); return; }
    if (g.moved) { if (g.what !== 'pan' && g.what !== 'view') let_go(); return; }
    if (ev.type !== 'pointerup' || g.what === 'pinch' || g.what === 'view' || g.what === 'turn') return;
    const t = performance.now(), twice = t - tapped < 330; tapped = twice ? 0 : t; if (twice) { if (g.pick && g.pick[0] !== 's') goTo(g.pick); else whole(); return; }
    if (nearTo >= 0 && g.pick !== 'g' + nearTo) { outer(); if (!g.pick) return; }
    if (g.what === 'pin') { tapped = 0; choose(g.pick, true, g.id); toggle(g.slot, g.step, g.q, g.high, g.id); return; }
    if (g.what === 'peg') { tapped = 0; choose(g.pick, true, g.id); toggle(g.slot, g.step, g.q, undefined, g.id); return; }
    choose(g.pick || '');
    if (chosen()?.kind === 'rack') {
      const hit = stand.touch(g.slot, ...g.from, 'face');
      const face = hit && panel.querySelectorAll('.tb-rack .tb-case')[hit.unit];
      if (face) {
        const controls = face.querySelector('details');
        if (controls) controls.open = true;
        face.scrollIntoView({ block: 'nearest' });
      }
    }
  };
  const drivesAll = slot => { const s = table(), t = slot == null ? null : T.at(s, slot); return !!t && !!T.kind(t.kind).gear?.drives && Object.values(T.trains(s)).filter(q => q.root === slot).length > 1; };
  // (what a comment is about: ui/feedback-names.js)
  canvas.feedbackAt = (x, y) => {
    const got = room && table() && room.pick(x, y, 10);
    return got ? called(parts.named(got.id)) : '';
  };
  canvas.addEventListener('pointerdown', begin); canvas.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, end);
  canvas.addEventListener('webglcontextrestored', () => { last = ''; });
  canvas.addEventListener('pointerleave', () => room && room.hover('')); canvas.addEventListener('contextmenu', ev => {
    ev.preventDefault(); if (ev.pointerType === 'touch') return; const p = partAt(at(ev)); if (!p) return; // (a finger that rests there strikes: it has the panel)
    choose('g' + p.t.slot); const x = ev.clientX, y = ev.clientY; madeMenu({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0 }) }, p.t, p.q, p.one);
  });
  canvas.addEventListener('wheel', ev => { if (!room || !table()) return; ev.preventDefault(); const xy = at(ev), by = ev.deltaY * (ev.deltaMode === 1 ? 30 : ev.deltaMode === 2 ? 400 : 1); room.zoom(xy[0], xy[1], Math.exp(-clamp(by * (ev.ctrlKey ? 0.012 : 0.0028), -0.9, 0.9))); }, { passive: false });
  canvas.addEventListener('keydown', ev => {
    const s = table(); if (!s || !room || ev.metaKey || ev.ctrlKey || ev.altKey) return; const l = all(), t = chosen(), big = ev.shiftKey ? 10 : 2, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; let did = true; if (parts.key(ev)) { ev.preventDefault(); ev.stopPropagation(); return; }
    const nudge = by => { const k = T.kind(t.kind); if (!k.main) return; run('room.set', { slot: t.slot, key: k.main, value: clamp(T.value(t, k.main) + by, 0, 100) }, 'key' + sel); say(T.dial(k, k.main).name + ' ' + T.shown(T.dial(k, k.main), T.value(chosen(), k.main))); };
    if (ev.key === '0' || ev.key === 'Home') whole(); else if (ev.key === 'Escape' && sel) choose(''); else if (ev.key === 'b') back();
    else if (ev.key === '+' || ev.key === '=' || ev.key === '-') room.zoom(room.state.w / 2, room.state.h / 2, ev.key === '-' ? 1 / 1.4 : 1.4);
    else if (ev.key === ',' || ev.key === '.') choose(l[(l.indexOf(sel) + (ev.key === '.' ? 1 : -1) + l.length) % l.length]);
    else if (ev.key === 'Enter') goTo(sel); else if (d && t) step(sel, t.x + d[0] * big, t.y + d[1] * big, null, 'key' + sel);
    else if (d && sel[0] === 'm') { const k = +sel[1]; step(sel, s.mics[k][0] + d[0] * big, s.mics[k][1] + d[1] * big, null, 'key' + sel); }
    else if (d && sel[0] === 's') { const i = +sel.slice(1); run('room.string', { string: i, value: clamp(s.strings[i][4] + (d[0] - d[1]) * big, 0, 100) }, 'key' + sel); }
    else if (d) { if (ev.shiftKey) { const v = room.state.view; room.turn(v.yaw + d[0] * 0.12, v.pitch - d[1] * 0.08); } else room.step(d[0], -d[1]); }
    else if ((ev.key === '[' || ev.key === ']') && t) step(sel, t.x, t.y, t.turn + (ev.key === ']' ? 15 : -15), 'key' + sel);
    else if ((ev.key === 'PageUp' || ev.key === 'PageDown') && t) nudge(ev.key === 'PageUp' ? big : -big);
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { if (t) { choose('', true); run('room.take', { slot: t.slot }); } else if (sel[0] === 's') { const i = +sel.slice(1); choose('', true); run('room.untie', { string: i }); } else did = false; }
    else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  });

  // ------------------------------------------------------------------ each frame
  const pool = new Map();
  /** names for what is far off, and at the edge for what sounds out of sight */
  const mark = (s, place) => {
    const W = canvas.clientWidth, H = canvas.clientHeight, seen = new Set(), put = (id, x, y, cls, text) => { let e = pool.get(id); if (!e) { e = cls.includes('edge') ? h('button', { type: 'button', tabindex: -1, onclick: () => goTo(id.slice(1)) }, h('i'), h('span')) : h('div', {}, h('i'), h('span')); pool.set(id, e); marks.append(e); } seen.add(id); if (e.className !== cls) e.className = cls; if (e.lastChild.textContent !== text) e.lastChild.textContent = text; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
    if (s) { for (const m of room.marks()) { const n = called(m.id); if (n && m.id[0] === 'g') put('f' + m.id, m.x, m.y, (m.id === sel ? 'on' : '') + (m.x > W - 110 ? ' left' : ''), n + (m.all.length > 1 ? ' + ' + (m.all.length - 1) : '')); }
      if (!piano.close()) for (const t of s.things) { // (nor when one sits at the keys: what sounds is there)
        if (t.slot === nearTo || stand.loud(t.slot) < 0.02) continue; // (one is looking at it)
        let [x, y, w] = room.at([t.x, 12, t.y]);
        if (w > 0.5 && x > -10 && y > -10 && x < W + 10 && y < H + 10) continue;
        if (w <= 0.5) { x = W - x; y = H + 40; }
        const cx = W / 2, cy = H / 2;
        const k = Math.min((cx - 26) / Math.max(1, Math.abs(x - cx)),
          (cy - 26) / Math.max(1, Math.abs(y - cy)), 1);
        const spot = place(cx + (x - cx) * k, cy + (y - cy) * k, 78);
        if (spot) put('eg' + t.slot, ...spot, 'edge' + (spot[0] > W / 2 ? ' left' : ''), name(t));
      }
    }
    for (const [id, e] of pool) if (!seen.has(id)) { e.remove(); pool.delete(id); }
  };
  const holdHandles = place => {
    const t = chosen();
    if (!t) return;
    const k = T.kind(t.kind), a = t.turn * Math.PI / 180;
    const r = k.gear ? T.arm(t) + (k.gear.rim.length ? 18 : 0) : Math.max(T.sizeOf(t)[0], T.sizeOf(t)[1]) * 0.56 + 1;
    for (const e of handles.children) {
      let p;
      if (e.dataset.what === 'turn') {
        const depth = room.at([t.x, 0, t.y])[2] || 1;
        const o = r + Math.max(8, 52 * depth / room.state.unit * 0.8);
        p = room.at([t.x + Math.cos(a) * o, 0, t.y + Math.sin(a) * o]);
      } else p = room.at(stand.endAt(t.slot, 'out', +e.dataset.i));
      const [x, y, depth] = p;
      const visible = depth > 0.5 && r * room.state.unit / depth >= 34
        && x >= 0 && x <= canvas.clientWidth && y >= 0 && y <= canvas.clientHeight
        && !(hand && hand.moved && hand.what !== 'string');
      const spot = visible && place(x, y);
      e.hidden = !spot;
      if (spot) e.style.transform = `translate(${spot[0] - 22}px, ${spot[1] - 22}px)`;
    }
  };
  /** the step each wheel is at, on its row */
  const lightSteps = s => { if (s) for (const t of wheels(s)) { const row = panel.querySelector(`[data-k="p${t.slot}.0"]`)?.parentElement; if (!row) continue; const i = Math.floor(stand.step(t.slot) + 1e-3) % row.children.length; if (row.lit === i) continue; row.children[row.lit]?.classList.remove('at'); row.children[i]?.classList.add('at'); row.lit = i; } };
  let t0 = 0, turned = '';
  // nothing is drawn while nothing moves: neither what the engine says, nor the view, the hand, the song nor the size of it.
  // For two seconds after the last of them it goes on, for what glides to its place
  let last = '', heard = null, told = null, stirred = 0, arrived = 0;
  /** whether there is a tape here, and it turns */
  const turns = () => { const n = A.tapeNow(); return !!taped() && (n?.state === 'REC' || (n?.state === 'PLAY' && Math.abs(n.speed || 0) > 1e-3)); };
  const stirs = (n, ms) => {
    const v = room.state.view, g = room.state.goal, w = canvas.clientWidth + ' ' + canvas.clientHeight + ' ' + root.devicePixelRatio;
    const is = [v.x, v.y, v.d, v.yaw, v.pitch, g ? 1 : 0, sel, room.state.over, w, stamp, calm.matches].join(); let moves = is !== last || !!grip || tray.busy() || !!hand || stand.waits || A.playing() || turns(); last = is;
    if (n !== heard) { const now = n && JSON.stringify([Object.values(n.things || {}).map(l => l.map(q => Math.round(q * 200))), n.loose, n.bodies]); if (now !== told) moves = true; told = now; heard = n; }
    if (stand && room.state.guests?.optics?.some(o => o.kind === 'monitor')) {
      const v = root.S88VideoPlay.revision;
      if (arrived !== v) { arrived = v; moves = true; }
    }
    if (moves) stirred = ms; return ms - stirred < 2000;
  };
  /** what the engine says of the tape, where the tape stands: a marble's own place is moved with it */
  const tapeNow = ms => {
    const q = taped(); if (!q) { room.now(null); return; } if (!barked) { barked = true; tape.barks(); } const n = tape.now(), moves = n.moves && n.moves.slice();
    if (moves) q.tape.things.forEach((x, i) => { if (x.kind === 'MARBLE' && 4 * i + 1 < moves.length) { moves[4 * i] += q.x; moves[4 * i + 1] += q.y; } });
    room.state.bpm = M.song.bpm; room.now({ ...n, moves }); tape.map(ms, n); if (n.state !== turned) { turned = n.state; soon(); }
  };
  let ruin = '', looked = 0;
  /** what breaks on a piano is told in its panel as it goes */
  const breaks = ms => { if (!piano || ms - looked < 400 || P.dragging) return; looked = ms; const t = chosen(), now = t && T.kind(t.kind).wears ? piano.ruin(t) : ''; if (now !== ruin) { ruin = now; if (t && !plain) piano.retell(t, panel); } };
  let inView = false;
  const watching = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) last = '';
    else if (room?.state.guests?.optics?.some(o=>o.kind==='monitor') && !root.S88VideoPanel?.shown() && !root.S88BenchPanel?.shown()) root.S88VideoPlay.release();
  });
  watching.observe(canvas);
  const frame = ms => {
    if (!live) return; if (!box.isConnected) { stop(); return; } wants = root.requestAnimationFrame(frame); if (document.hidden) return;
    if (M.song !== was) { was = M.song; stirred = ms; if (key() !== stamp) { if (P.dragging || grip) follow(); else paint(); } } if (!room || !inView || stage.hidden || root.S88VideoPanel?.shown() || root.S88BenchPanel?.shown()) return;
    const secs = ms / 1000, dt = clamp(secs - t0, 0, 0.1); t0 = secs; const s = table(), n = M.status?.tabletop;
    // A start may name the thing to look through. Otherwise come close only to a lone instrument.
    if (opens && s) {
      const slot = opens.nearSlot ?? onlyOne();
      if (slot < 0) opens = false;
      else if (room.state.shown) { opens = false; nearer(slot, true); }
    } else if (nearTo >= 0 && inner.length === 1 && nearAt !== sized()) nearer(nearTo, true);
    if (nearTo >= 0 && !room.state.goal && room.state.view.d > nearD * 2.6) { nearTo = -1; inner = []; soon(); } // (gone away from it by hand)
    if (s && !handsAsked && room.state.shown) { handsAsked = true; Hands.load(); }
    shove(dt); tapeNow(ms); breaks(ms); room.still(calm.matches); stand.now(s ? n : null, secs, dt, calm.matches); pins(s); parts.frame(ms);
    if (!stirs(n, ms)) return; room.draw(secs);
    lightSteps(s); if (piano) piano.follow();
    const place = targets(canvas.clientWidth, canvas.clientHeight, views, tray?.box, pin);
    holdHandles(place);
    mark(s, place);
  };
  page = { box, room, stand, choose, get sel() { return sel; }, off() { watching.disconnect(); root.S88VideoPanel?.close(); root.S88BenchPanel?.close(); live = false; root.cancelAnimationFrame(wants); root.cancelAnimationFrame(frameAsked); clearTimeout(said); clearTimeout(lingers); tray?.off(); if (room) held_.forEach(q => q.off()); for (const [n] of down) press(n, false); P.closeMenu(); P.dragging = false; parts.off(); if (room) { if(room.state.guests?.optics?.some(o=>o.kind==='monitor')) root.S88VideoPlay.release(); settle(); tape.end(); room.end(); } }, get grip() { return grip; } };
  opens = !!room && !!table(); paint(); wants = root.requestAnimationFrame(frame); void shown;
  // (an address says which table to begin with, #room/piano-prepared. A song that has the same things keeps its own; one
  // that has others, or more, gives way, or the address would show what it does not say. Undo brings that back)
  const kinds = q => q.things.map(t => t.kind).sort().join(), like = p => kinds(p) === kinds(table()) && (!p.tape || M.song.tapeTable?.name === p.tape); // (and the same tape: they stand alike, but for it)
  // (and two that have the same things are told apart by which was begun with, or by where they stand while none has been touched)
  const stood = q => JSON.stringify([q.things.map(t => [t.slot, t.kind, t.x, t.y, t.turn, t.set]), q.strings]), other_ = v => T.START.find(p => p.id !== v && like(p) && stood(T.state(p, solids())) === stood(table()));
  const pieceHere = id => begunIn === M.song.id && startsHere.some(p => p.id === id && p.path);
  root.S88Rooms?.stand({ view: () => (table() && (pieceHere(begun) ? begun : T.START.find(p => p.id === begun && like(p))?.id)) || '', go: v => {
    const piece = A.shelves?.get('room/' + v);
    if (piece?.src.path) {
      if (piece.opened !== M.song.id) return begin_(v);
      delete piece.opened;
      begun = v; begunIn = M.song.id; showStart(v); return;
    }
    const start = T.START.find(p => p.id === v), other = table();
    if (!start) return;
    const same = !!other && like(start) && (!begun || begun === v || begunIn !== M.song.id) && !other_(v);
    begun = v; begunIn = M.song.id;
    if (same) return;
    begin_(v);
    if (other) host?.toast?.(msg('files-is-open-undo-brings-the-last', { name: start.name }));
  } });
}
root.S88Table = { mount, stop, targets, get page() { return page; } };
})(window);
