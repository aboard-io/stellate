// THE STAGE, in the mixer (docs/BANDSTAND.md): its floor from above, everyone on it by their icon and colour, the listener in front, and
// at the side the room. Left and right on it is the strip's own pan, so a pan that is turned in the mixer moves the sound here, and
// the other way round; from front to back is its depth. Who is not on it waits underneath, and is dragged on. A place that is moved by
// something has its reach drawn round it, and a small disc that is where it is heard now. All of it is commands (ui/os/app/stage.js).
// Defines window.S88DawStage: a function of the page's helpers (g), which gives draw(small), the picture as an element.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, P = W.S88Plain, SI = W.S88SynthIcons, { h, icon, menu, range } = P;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song;
const { INK } = W.S88DawTracks;
Object.assign(P.ICONS, {
  stage: { lines: 'M4 5h16l-2.500 8h-11zM6 17a8 3 0 0 0 12 0M9.500 9h.01M14.500 9h.01' },
  cube3d: { lines: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5' },
  ear: { lines: 'M7 10a5 5 0 0 1 10 0c0 3.500-3.500 4-3.500 7a2.500 2.500 0 0 1-4.800 1M10 10.500a2 2 0 0 1 4 0c0 1.500-1.500 1.500-1.500 3' },
});
/** how far an arrow key goes, and with Shift */
const STEP = 5, FINE = 1;

W.S88DawStage = g => {
const { U, act, paint, TR } = g, St = A.stage;
const keyOf = a => a.g != null ? 'g' + a.g : 't' + a.t + (a.pad != null ? '.' + a.pad : '');
const nameOf = a => a.g != null ? g.busName('bus' + a.g) : a.pad != null ? g.padsOf(S().tracks[a.t])[a.pad] : g.nice(S().tracks[a.t].name);
const signOf = a => a.g != null ? 'mixer' : a.pad != null ? W.S88DrumIcons.of(S().tracks[a.t].kit[a.pad]) : SI.of(S().tracks[a.t]).id;
const hueOf = a => a.g != null ? g.busColor(a.g) : g.color(a.t), place = (a, k) => [...St.pathOf(a), k].join('.');
const chosen = a => a.g != null ? U.bus === 'bus' + a.g : !U.bus && U.t === a.t && (a.pad == null ? !apart(a.t) || !TR.kits.has(a.t) : TR.kits.has(a.t) && U.pad === a.pad);
const choose = a => { if (a.g != null) { U.bus = 'bus' + a.g; paint(); } else if (a.pad != null) { TR.kits.add(a.t); TR.chooseDrum(a.t, a.pad); } else TR.choose(a.t); };
const isMute = a => a.g != null ? S().buses[a.g].mute : S().tracks[a.t].mute || a.pad != null && A.padBit(S().tracks[a.t], 'padMute', a.pad);
/** a kit whose drums have places of their own */
const apart = t => S().tracks[t].mode === 3 && St.drums(S(), t).some(a => St.at(a));
/** where one stands, or would when the stage is turned on */
const whereIs = a => St.at(a) || !St.standing().length && a.pad == null && { x: (a.g != null ? S().buses[a.g] : S().tracks[a.t]).pan || 0, depth: St.FRONT } || null;
/** the kit's own place, which its drums' pans go from */
const homeOf = a => a.pad != null ? S().tracks[a.t].pan || 0 : 0;
const says = q => msg('stage-at', { name: '', pan: g.panText(q.x), depth: Math.round(q.depth) }).replace(/^\W+/, '');

/** a change by a hand. The stage is turned on by the first one, with everybody on it */
let nth = 0;
const once = () => 'stage' + (++nth) + '.' + Math.round(performance.now());
function put(a, to, merge) {
  if (!St.on()) act('stage.on', {}, merge);
  act('stage.place', { ...a, ...to }, merge);
}
/** a number of the song as the hand has it, by its place @param {string} at */
const numberAt = at => { const v = P.setting?.(at.split('.')); return typeof v === 'number' ? v : 0; };
/** a song that is edited while a hand has something: the places go with the pans of the strips, and those with the places */
W.S88Doc.listeners.push(() => {
  if (!view?.floor.isConnected || !P.dragging) return;
  for (const m of view.marks) {
    const q = whereIs(m.a);
    if (q && (q.x !== m.q.x || q.depth !== m.q.depth)) { m.set(q); view.follow(m); }
    for (const e of document.querySelectorAll(`.rg[data-song="${place(m.a, 'pan')}"]:not(.sg *)`)) {
      const pan = numberAt(place(m.a, 'pan'));
      if (e.sees && e.stands() !== pan) e.sees(pan, true);
    }
  }
});

// ======================================================================= the floor
/** the picture now: { floor, wings, marks: [{ a, el, x, y }] }. It is made again with the page */
let view = null;
const setAt = (el, q) => { el.style.setProperty('--x', (q.x / 200 + 0.5).toFixed(4)); el.style.setProperty('--y', (q.depth / 100).toFixed(4)); };
/** one on the floor: its tile and its name */
function mark(a, q) {
  const name = nameOf(a), el = h('div', { class: 'fs-grip sg-m' + (chosen(a) ? ' on' : '') + (isMute(a) ? ' off' : '') + (a.pad != null ? ' drum' : ''), role: 'slider', tabindex: 0, 'data-k': 'stage.' + keyOf(a), 'data-song': place(a, 'pan'), 'data-song-y': place(a, 'depth'),
    'aria-label': name, 'aria-roledescription': msg('stage-place'), 'aria-valuemin': -100, 'aria-valuemax': 100, title: name, style: { '--c': hueOf(a) } }, h('span', { class: 'tile' }, icon(signOf(a), 18)), h('b', null, name));
  const m = { a, el, q, w: 0, dx: 0, dy: 0 };
  m.set = to => { m.q = to; setAt(el, to); el.setAttribute('aria-valuenow', Math.round(to.x)); el.setAttribute('aria-valuetext', says(to)); };
  m.set(q);
  el.items = () => [{ label: msg('stage-leave'), off: !St.at(a), go: () => { act('stage.leave', a); paint(); } }];
  W.S88Hold.over(el, e => carry(e, m), () => choose(a));
  el.addEventListener('dblclick', () => { put(a, { x: 0 }, once()); paint(); });
  el.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act('stage.leave', a); return paint(); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return choose(a); }
    const by = e.shiftKey ? FINE : STEP, dx = (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'), dy = (e.key === 'ArrowUp') - (e.key === 'ArrowDown');
    if (!dx && !dy) return;
    e.preventDefault(); e.stopPropagation();
    put(a, { x: clamp(m.q.x + dx * by, -100, 100), depth: clamp(m.q.depth + dy * by, 0, 100) }, 'stagekeys.' + keyOf(a));
    paint();
  });
  return m;
}
/** a hand has one of them: it goes with the hand, and is heard going. Let go of under the floor, it is off the stage */
function carry(e, m, fromWings = false) {
  if (e.button) return;
  e.preventDefault(); e.stopPropagation();
  const { floor, wings } = view, r = floor.getBoundingClientRect(), merge = once(), z = r.width / floor.offsetWidth || 1;
  // (it stays under the finger where it was taken hold of)
  const t = m.el.getBoundingClientRect(), off = fromWings ? [0, 0] : [e.clientX - (r.left + r.width * (m.q.x / 200 + 0.5)), e.clientY - (r.bottom - r.height * m.q.depth / 100)];
  let gone = fromWings, moved = false;
  const out = q => { const b = wings.getBoundingClientRect(); return q.clientY > b.top && q.clientY < b.bottom && q.clientX > b.left && q.clientX < b.right; };
  m.el.focus?.({ preventScroll: true });
  const hold = W.S88Hold.start(e, {
    move(q) {
      if (!moved && Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 3 * z) return;
      moved = true; m.el.classList.add('held');
      gone = out(q) || fromWings && gone && q.clientY > r.bottom + 12;
      wings.classList.toggle('takes', gone && !fromWings); m.el.classList.toggle('gone', gone);
      const slow = q.shiftKey ? 0.2 : 1, at = q.shiftKey && !fromWings ? [e.clientX + (q.clientX - e.clientX) * slow, e.clientY + (q.clientY - e.clientY) * slow] : [q.clientX, q.clientY];
      let x = ((at[0] - off[0] - r.left) / r.width - 0.5) * 200; const depth = clamp((r.bottom - at[1] + off[1]) / r.height * 100, 0, 100);
      if (Math.abs(x) < 2.5 && !q.shiftKey) x = 0;
      if (gone) return;
      const to = { x: Math.round(clamp(x, -100, 100)), depth: Math.round(depth) };
      if (to.x === m.q.x && to.depth === m.q.depth && St.at(m.a)) return;
      m.set(to); put(m.a, to, merge); view.follow(m);
    },
    end() {
      wings.classList.remove('takes');
      if (!moved) return fromWings ? enter(m.a) : choose(m.a);
      if (gone && !fromWings) act('stage.leave', m.a, merge);
      paint();
    },
    cancel() { wings.classList.remove('takes'); paint(); }
  });
  if (!hold && t) paint();
}
/** onto the stage from the wings with one press: where its pan is, at the front */
const enter = a => { put(a, { depth: St.FRONT }, once()); paint(); };

/** two at one place stand side by side, each with a line to where it is */
function side() {
  const { floor, marks, lines } = view, w = floor.clientWidth, ht = floor.clientHeight, put = [];
  if (!w || !ht) return;
  const ways = [[0, 0]]; for (let row = 0; row < 4; ++row) for (let k = 0; k < 7; ++k) for (const s of [1, -1]) for (const v of row ? [row, -row] : [0]) if (row || k) ways.push([s * k * 0.52, v]);
  ways.sort((a, b) => Math.hypot(a[0], a[1] * 0.9) - Math.hypot(b[0], b[1] * 0.9));
  for (const m of [...marks].sort((a, b) => a.q.depth - b.q.depth)) {
    const bw = Math.max(m.el.offsetWidth, 34) + 2, bh = Math.min(m.el.offsetHeight, 48) + 1, x = (m.q.x / 200 + 0.5) * w, y = (1 - m.q.depth / 100) * ht;
    const free = ([a, b]) => { const u = x + a * bw, v = y + b * bh; return u > -20 && u < w + 20 && v > -16 && v < ht + 20 && !put.some(p => Math.abs(p.x - u) < (p.w + bw) / 2 && Math.abs(p.y - v) < (p.h + bh) / 2); };
    const [a, b] = ways.find(free) || [0, 0];
    m.dx = a * bw; m.dy = b * bh;
    m.el.style.setProperty('--dx', m.dx + 'px'); m.el.style.setProperty('--dy', m.dy + 'px');
    put.push({ x: x + m.dx, y: y + m.dy, w: bw, h: bh });
  }
  lines.replaceChildren(...marks.filter(m => m.dx || m.dy).map(m => lead(m, w, ht)));
}
function lead(m, w, ht) {
  const x = (m.q.x / 200 + 0.5) * w, y = (1 - m.q.depth / 100) * ht, e = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  e.innerHTML = `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${m.dx.toFixed(1)} ${m.dy.toFixed(1)}" stroke="${hueOf(m.a)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${hueOf(m.a)}"/>`;
  m.lead = e;
  return e;
}
/** one that a hand has stands where it is, whoever is there */
function follow(m) { m.dx = m.dy = 0; m.el.style.setProperty('--dx', '0px'); m.el.style.setProperty('--dy', '0px'); m.lead?.remove(); }

// ======================================================================= what moves by itself
/** the place of a thing in the song, as something moves it: { lo, hi, now(time) } in the picture's own shares, 0 to 1 */
function way(at, share, off = 0) {
  const line = () => { for (const [p, v] of g.X.played()) if (p === at) return v; return null; };
  const r = W.S88ModLive.moved(at), drawn = (S().automation || []).some(l => W.S88Automation.on(l) && W.S88Automation.goes(S(), l)?.path?.join('.') === at);
  if (!r && !drawn) return null;
  const read = () => numberAt(at), to = v => clamp(share(v + off), 0, 1);
  return {
    get far() { const [a, b] = (r ? r.far() : [read(), read()]).map(to); return [Math.min(a, b), Math.max(a, b)]; },
    now(time) { const v = line(), own = r ? time == null ? r.far()[1] : r.now(time) : null; return v == null && own == null ? null : to((v ?? read()) + (own == null ? 0 : own - read())); },
  };
}
/** what is moved among all that is drawn: a reach that stays, and a disc that goes */
function moving(floor, marks) {
  const list = marks.flatMap(m => {
    const x = way(place(m.a, 'pan'), v => v / 200 + 0.5, homeOf(m.a)), y = way(place(m.a, 'depth'), v => v / 100);
    if (!x && !y) return [];
    const far = h('s', { class: 'sg-far', 'aria-hidden': 'true', style: { '--c': hueOf(m.a) } }), now = W.S88Frames.alone(h('s', { class: 'sg-now', 'aria-hidden': 'true', style: { '--c': hueOf(m.a) } }));
    return [{ m, x, y, far, now }];
  });
  if (!list.length) return;
  floor.prepend(...list.map(q => q.far)); floor.append(...list.map(q => q.now));
  let w = 0, ht = 0;
  const size = () => { w = floor.clientWidth; ht = floor.clientHeight; };
  new W.ResizeObserver(size).observe(floor);
  W.S88ModLive.each(floor, time => {
    if (!w) size();
    for (const q of list) {
      const x = q.m.q.x / 200 + 0.5, y = q.m.q.depth / 100, [a, b] = q.x ? q.x.far : [x, x], [c, d] = q.y ? q.y.far : [y, y], key = [a, b, c, d].join();
      if (key !== q.key) { q.key = key; Object.assign(q.far.style, { left: a * 100 + '%', width: (b - a) * 100 + '%', bottom: c * 100 + '%', height: (d - c) * 100 + '%' }); }
      const nx = q.x?.now(time), ny = q.y?.now(time);
      q.now.hidden = nx == null && ny == null;
      q.now.style.transform = `translate(${((nx ?? x) * w).toFixed(1)}px, ${((1 - (ny ?? y)) * ht).toFixed(1)}px)`;
    }
  });
}

// ======================================================================= the room, at the side
const ROOM = { size: v => msg('stage-wide', { value: Math.round(4.2 * 10 ** (v / 100)) }), level: v => W.S88Units.db((v - 50) * 0.24, { sign: true, places: 1 }) };
/** @type {Record<string, string>} */
const STAGE_PRESET = { duo: 'stage-preset-duo', quartet: 'stage-preset-quartet', orchestra: 'stage-preset-orchestra', church: 'stage-preset-church', around: 'stage-preset-around', line: 'stage-preset-line' };
/** @type {Record<string, () => [string, string]>} */
const STAGE_LABELS = {
  size: () => [msg('stage-size'), msg('stage-size-tip')],
  walls: () => [msg('stage-walls'), msg('stage-walls-tip')],
  ear: () => [msg('stage-ear'), msg('stage-ear-tip')],
  mix: () => [msg('stage-mix'), msg('stage-mix-tip')],
  level: () => [msg('stage-level'), msg('stage-level-tip')],
  aspect: () => [msg('stage-aspect'), msg('stage-aspect-tip')],
};
/** @param {string} k */
function setting(k) {
  const words = STAGE_LABELS[k];
  if (!words) throw Error(k);
  const [label, about] = words();
  return range({ id: 'stage.' + k, song: 'stage.' + k, label, about, min: 0, max: 100, def: St.DEFAULTS[k], value: St.of()[k], color: INK, disabled: !S().stage,
    format: ROOM[k] || (v => W.S88Units.percent(v)), set: (v, drag) => { act('stage.' + k, { value: Math.round(v) }, drag); if (view) room(view.box); }, done: paint });
}
/** the floor's boards are a metre each, and the walls as thick as they give back */
function room(box) { const q = St.of(); box.style.setProperty('--boards', (4.2 * 10 ** (q.size / 100)).toFixed(2)); box.style.setProperty('--wall', (2 + q.walls / 12).toFixed(1) + 'px'); box.style.setProperty('--ear', (q.ear / 100).toFixed(3)); }
const pick = (k, label, list, about) => h('button', { type: 'button', class: 'pl-b pl-q sg-pick', 'data-k': 'stage.' + k, 'aria-haspopup': 'menu', title: about, onclick: e => menu(e.currentTarget, list(), { label: about }) }, h('span', null, label), icon('down', 11));
function sideways(all, cube = false) {
  const q = St.of(), on = St.on(), gs = S().buses || [], mine = all.find(chosen), at = mine && St.at(mine), home = mine ? homeOf(mine) : 0;
  const row = (k, label, v, lo, format) => { const e = range({ id: 'stage.' + keyOf(mine) + '.' + k, song: place(mine, k), label, about: k === 'pan' ? msg('stage-pan') : msg('stage-depth-tip', { name: nameOf(mine) }), min: lo, max: 100, def: k === 'pan' ? 0 : St.FRONT, mid: k === 'pan', value: v, color: hueOf(mine), format, ofSong: v => v + (k === 'pan' ? home : 0),
    set: (n, drag) => { const to = k === 'pan' ? { x: Math.round(n) } : { depth: Math.round(n) }; put(mine, to, drag); const m = view?.marks.find(m => keyOf(m.a) === keyOf(mine)); if (m) { m.set(St.at(mine)); follow(m); } }, done: paint }); e.setAttribute('aria-label', nameOf(mine) + ', ' + label); return e; };
  return h('div', { class: 'sg-side', 'data-scroll': 'stageside' },
    h('div', { class: 'sg-top' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'stage.on', 'aria-pressed': String(on), title: msg('stage-on-tip'), 'aria-label': msg('stage-on'), onclick: () => { act('stage.on'); paint(); } }, on ? msg('mixer-on') : msg('mixer-off')),
      pick('preset', msg('stage-places'), () => Object.keys(St.PRESETS).map(id => ({ label: msg(STAGE_PRESET[id] || 'stage-preset-duo'), go: () => { act('stage.preset', { id }); paint(); } })), msg('stage-preset-tip'))),
    gs.length > 0 && pick('bus', q.bus ? g.busName('bus' + (q.bus - 1)) : msg('stage-whole'), () => [msg('stage-whole'), ...gs.map((_, k) => g.busName('bus' + k))].map((label, value) => ({ label, on: q.bus === value, go: () => { act('stage.bus', { value }); paint(); } })), msg('stage-bus-tip')),
    St.KEYS.map(setting),
    at && !cube && [h('h4', { style: { '--c': hueOf(mine) } }, icon(signOf(mine), 15), h('span', null, nameOf(mine))), row('pan', msg('mixer-place'), at.x, -100, g.panText), row('depth', msg('stage-depth'), at.depth, 0, v => String(Math.round(v)))]);
}

// ======================================================================= the whole
function draw(small) {
  const all = St.strips(), kits = all.filter(a => a.t != null && S().tracks[a.t].mode === 3), drums = kits.flatMap(a => apart(a.t) || !U.bus && U.t === a.t ? St.drums(S(), a.t) : []);
  const each = [...all, ...drums], here = each.filter(whereIs), away = each.filter(a => !whereIs(a));
  if (U.stageMode === 'cube' && W.S88SpaceCube) {
    W.S88Rooms?.need('kit/space-cube.css').catch(error => W.S88Host.say(error.message));
    view = null;
    return W.S88SpaceCube.mountStage({
      small, each, song: S, act, paint, St, keyOf, nameOf, signOf, hueOf, chosen, choose, isMute, put, once, side: sideways(each, true),
      clock: () => ({ playing: !!W.S88App?.playing?.(), bpm: S()?.bpm || 120, pos16: M.heardSteps?.() ?? M.transport.posSteps ?? 0 }),
      meter: a => { const st = M.status; if (!st) return 0; return a.g != null ? Number(st.mix?.busPeak?.[a.g] ?? 0) : Number(st.meters?.[a.t ?? 0] ?? 0); },
    });
  }
  const marks = here.map(a => mark(a, whereIs(a)));
  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); lines.setAttribute('aria-hidden', 'true');
  const floor = h('div', { class: 'sg-floor', role: 'group', 'aria-label': msg('stage-floor') }, marks.map(m => m.el)); floor.prepend(lines);
  const wings = h('div', { class: 'sg-wings', title: msg('stage-wings-tip') }, h('small', null, msg('stage-wings')), away.map(a => {
    const el = h('button', { type: 'button', class: 'pl-b', 'data-k': 'stage.wing.' + keyOf(a), style: { '--c': hueOf(a) }, title: msg('stage-wings-tip'), onclick: e => { if (!e.detail) enter(a); } }, h('span', { class: 'tile' }, icon(signOf(a), 15)), nameOf(a));
    W.S88Hold.over(el, e => { const m = mark(a, { x: 0, depth: 0 }); m.el.classList.add('gone'); floor.append(m.el); carry(e, m, true); }, () => enter(a));
    return el;
  }));
  const ear = h('div', { class: 'sg-ear' }, h('i', { 'aria-hidden': 'true' }, icon('ear', 20)), h('small', null, msg('stage-ear')));
  const box = h('div', { class: 'sg-box' }, h('div', { class: 'sg-house' }, floor), h('div', { class: 'sg-front' }, ear));
  view = { box, floor, wings, marks, lines, follow }; const mine = view;
  room(box);
  W.S88Hold.over(ear, e => {
    if (e.button || !S().stage) return;
    e.preventDefault(); e.stopPropagation();
    const from = St.of().ear, long = Math.max(40, ear.parentElement.clientHeight - 30), merge = once();
    W.S88Hold.start(e, { move: q => { act('stage.ear', { value: Math.round(clamp(from + (q.clientY - e.clientY) / long * 100, 0, 100)) }, merge); room(box); }, end: paint, cancel: paint });
  });
  new W.ResizeObserver(() => { if (view === mine) side(); }).observe(floor);
  moving(floor, marks);
  return h('div', { class: 'sg' + (small ? ' small' : '') + (St.on() ? '' : ' off') }, h('div', { class: 'sg-main' }, box, wings), sideways(each, false));
}
return { draw };
};
})();
