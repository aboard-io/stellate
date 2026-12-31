// AN LFO TAKEN UP AND PUT ON WHAT IT IS TO MOVE. Its chip (ui/mod-bar.js) goes with the hand, everything on the page that can take it is
// marked, what cannot is dimmed, and what is under the hand says its name. Let go of there, it moves it by a modest amount, and a small
// bubble has the amount: all of it is one step to undo. Put where it is already, it only opens the amount. A picture's handle that stands
// for two settings is asked for the one the hand is on the side of, and a wave cube for the way it lies over.
// While it is carried, a tab or a closed shape that it rests on opens, and what scrolls goes on at its edges.
// An LFO is of one sound. Over a control of another track the bubble says so, and offers that track's own.
// With the keys: Enter on a chip takes it up, Tab goes through what can take it, Enter puts it there, Escape lets go.
// Defines window.S88ModDrag: a function of the page's helpers (g), which gives
//   grab(chip, src, done)     the hand: a press on CHIP carries SRC as soon as it goes anywhere. A press that goes nowhere calls done()
//   pick(chip, src)           the keys
//   amount(to, src, at, mark) the bubble of a route that is there
(function () {
'use strict';
const W = window, M = W.S88, A = W.S88App, V = W.S88Movers, P = W.S88Plain, Doc = W.S88Doc, msg = W.S88L10n.t, { h, icon } = P;
const FAR = 6, NEAR = 26, HOLD = 54, OPENS = 550, EDGE = 40; // px, but for OPENS: ms
/** what is a control here: a slider of any kind that says where in the song it is */
const CONTROL = '[role=slider][data-k], [role=slider][data-song]', HANDLE = '.rg-shape i, .fs-grip, .fxp > u, .picture-handle';
const OPENER = '[role=tab][aria-selected=false], [aria-expanded=false]';
const placeOf = e => e.dataset.song || e.dataset.k || '';
const inside = (r, x, y, by = 0) => x >= r.left - by && x <= r.right + by && y >= r.top - by && y <= r.bottom + by;

W.S88ModDrag = g => {
/** what is carried: { src, t, pad, chip, tag, takers, on, keys, x, y } */
let held = null;
const nameOfTrack = t => g.nice(M.song.tracks[t].name);

// ======================================================================= what can take it
/** the control for a place in the song, whatever shows it: its own words are the name of the setting */
function nameOf(to, place, e) {
  const own = e.closest('.rg-strip')?.parts, part = own && Object.values(own).find(p => placeOf(p) === place);
  const q = part || (place === placeOf(e) && !e.dataset.songY ? e : document.querySelector(`.rg[data-k="${CSS.escape(place)}"], .rg[data-song="${CSS.escape(place)}"]`));
  return q?.getAttribute?.('aria-label') || g.nice(A.destLabel(to.id, to.t, true));
}
/** what a control stands for, each a setting that a route can go to: [{ to, name, way, own }]. way: x, y or z where it has several.
 *  own: it is of the sound that is carried */
function settings(e) {
  if (held.local) return held.local.settings(e);
  if (e.closest('.ff-lab:has(.lab-waves)') && !e.matches('.fs-grip')) return [];
  const { t, pad, src } = held, at = placeOf(e), mine = { t, pad: pad < 0 ? 0 : pad }, own = V.lfo(src);
  if (/\.cube$/.test(at)) return A.cubeDests(at).map(q => ({ to: q, way: q.axis.toLowerCase(), name: q.axis, own: q.t === t && q.pad === pad }));
  const [, of] = /^tracks\.(\d+)\./.exec(at) || [], theirs = of != null && +of !== t;
  const out = [];
  for (const [place, way] of [[at, e.dataset.songY ? 'x' : ''], [e.dataset.songY, 'y']]) {
    const to = place && (V.at(place, theirs ? { t: +of, pad: g.U.pad } : mine) || theirs && V.at(place, { t: +of, pad: 0 }));
    // (an LFO does not move itself)
    if (!to || own >= 0 && to.t === t && to.pad === pad && to.id.startsWith('LFO ' + (own + 1))) continue;
    out.push({ to, way: e.dataset.reverse && way ? (way==='x'?'y':'x') : way, name: nameOf(to, place, e), own: to.t === t && to.pad === pad });
  }
  return out;
}
/** every control in sight, marked by whether it can take what is carried */
function mark() {
  if (!held) return;
  const all = new Map();
  for (const e of document.querySelectorAll(CONTROL)) {
    if (e.closest('.mvbar, .pl-pop, .rg-in') || !e.getClientRects().length) continue;
    const list = settings(e), can = list.some(q => q.own) ? 'yes' : list.length ? 'other' : 'no';
    if (e.dataset.mv !== can) e.dataset.mv = can;
    all.set(e, list);
  }
  for (const e of document.querySelectorAll('[data-mv]')) if (!all.has(e)) delete e.dataset.mv;
  held.takers = all;
}

// ======================================================================= what the hand is over
/** the control at a point: what is there, or a handle that is near enough to have been meant */
function under(x, y) {
  const { takers, on } = held, middle = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const far = e => { const [a, b] = middle(e); return Math.hypot(x - a, y - b); };
  // (one with two ways keeps the hand while it goes to the side it means)
  if (on?.e.isConnected && on.list.length > 1 && on.e.matches(HANDLE) && far(on.e) < HOLD) return on.e;
  const hit = document.elementsFromPoint(x, y).filter(e => !e.closest('.mvtag, .mvways')), top = hit[0];
  const shape = top?.closest('.rg-strip, .fs, .fxp'), near = [...takers.keys()].filter(e => e.matches(HANDLE) && (shape ? shape.contains(e) : far(e) < NEAR));
  const best = near.sort((a, b) => far(a) - far(b))[0];
  if (best) return best;
  return hit.find(e => takers.has(e)) || top?.closest?.(CONTROL) || null;
}
/** which of the settings of a control the point means */
function meant(e, list, x, y) {
  if (list.length < 2) return list[0];
  const r = e.getBoundingClientRect();
  // (a cube, as it is drawn: Y goes down to the left, X to the right, Z up)
  if (!e.matches(HANDLE)) {
    const way = list.some(q => q.way === 'z') && y < r.top + r.height / 3 ? 'z' : x < r.left + r.width / 2 ? 'y' : 'x';
    return list.find(q => q.way === way) || list[0];
  }
  const dx = Math.abs(x - r.left - r.width / 2), dy = Math.abs(y - r.top - r.height / 2);
  return list.find(q => q.way === (dx >= dy ? 'x' : 'y')) || list[0];
}
/** the ways of what the hand is over, shown on it: the sides of a handle, or the parts of a cube */
function ways(e, list, one) {
  let box = held.ways;
  if (!e || list.length < 2) { box?.remove(); held.ways = null; return; }
  const key = placeOf(e), handle = e.matches(HANDLE), r = e.getBoundingClientRect();
  if (box?.dataset.of !== key) {
    box?.remove();
    held.ways = box = h('div', { class: 'mvways ' + (handle ? 'cross' : 'sides'), 'data-of': key, 'aria-hidden': 'true' }, [...list].sort((a, b) => 'zyx'.indexOf(a.way) - 'zyx'.indexOf(b.way)).map(q => h('span', { 'data-way': q.way }, h('b', null, q.name))));
    held.tag.before(box);
  }
  Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  for (const c of box.children) c.classList.toggle('on', c.dataset.way === one.way);
}
const amountText = (id, amt) => { const u = A.modLo.unitOf({ dst: id }); return u.fmt(u.show(amt)); };
/** what is said of the control that it is over */
function words(e, one) {
  if (!e) return '';
  if (!one) return msg('mod-cannot', { name: e.getAttribute('aria-label') || '' });
  if (!one.own) return msg('mod-of-another', { name: one.name, track: nameOfTrack(one.to.t) });
  if (held.local) return one.name;
  const has = V.route(one.to, held.src);
  return has ? msg('mod-already', { name: one.name, amount: amountText(one.to.id, has.r.amt) }) : one.name;
}
function look(x, y) {
  Object.assign(held, { x, y });
  const e = under(x, y), list = e && held.takers.get(e) || [], one = e && meant(e, list, x, y);
  if (held.on?.e !== e) { held.on?.e.classList.remove('mvover'); e?.classList.add('mvover'); }
  held.on = e ? { e, list, one } : null;
  ways(e, list, one);
  tell(words(e, one), !e || !!one?.own);
  const { tag } = held, w = tag.offsetWidth, high = tag.offsetHeight;
  // (above the hand, so that a finger does not hide it)
  tag.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x - w / 2))}px, ${y > high + 44 ? y - high - 30 : y + 34}px)`;
}
function tell(text, good = true) {
  const b = held.tag.querySelector('b');
  if (b.textContent !== text) b.replaceChildren(...[P.lfos(text)].flat());
  held.tag.classList.toggle('no', !good);
}

// ======================================================================= going on while it is held: what opens, and what scrolls
let rested = { e: null, since: 0 }, turning = 0;
function goOn(now) {
  turning = 0;
  if (!held || held.keys) return;
  turning = requestAnimationFrame(goOn);
  const { x, y } = held, top = document.elementFromPoint(x, y), opener = !held.local && !held.on?.one && top?.closest(OPENER) || null; // (not while it is over something that takes it)
  if (opener !== rested.e) { rested.e?.classList.remove('mvopens'); rested = { e: opener, since: now }; opener?.classList.add('mvopens'); }
  else if (opener && now - rested.since > OPENS) { opener.classList.remove('mvopens'); rested = { e: null, since: now }; opener.click(); requestAnimationFrame(again); }
  let moved = false, edge = false;
  for (let e = top; e && e !== document.body; e = e.parentElement) {
    const r = e.getBoundingClientRect(), css = getComputedStyle(e);
    for (const [way, size, inner, at, from, to] of [['scrollLeft', e.scrollWidth, e.clientWidth, x, r.left, r.right], ['scrollTop', e.scrollHeight, e.clientHeight, y, r.top, r.bottom]]) {
      if (size <= inner + 1 || !/auto|scroll/.test(way === 'scrollTop' ? css.overflowY : css.overflowX)) continue;
      const by = at < from + EDGE ? at - from - EDGE : at > to - EDGE ? at - to + EDGE : 0, was = e[way];
      edge ||= !!by;
      // (it was taken up at an edge: that is no wish to go on until it has been away from there)
      if (by && held.free) { e[way] += Math.max(-14, Math.min(14, by / 3)); moved ||= e[way] !== was; }
    }
    if (moved) break;
  }
  held.free ||= !edge;
  if (moved) again();
}
/** the page is another: what can take it, and what is under the hand now */
let due = 0;
const again = () => { if (!due) due = requestAnimationFrame(() => { due = 0; if (!held) return; mark(); if (!held.keys) look(held.x, held.y); }); };
const watch = new MutationObserver(list => {
  if (list.some(q => !q.target.closest?.('.mvtag, .mvways, .mvbar, .fs-ink, .fs-live') && [...q.addedNodes].some(e => e.nodeType === 1 && !e.matches('s, u, .mvtag, .mvways')))) again();
});

// ======================================================================= taking up and letting go
function lift(chip, src, keys = false, local = null) {
  letGo();
  const { t } = g.U, pad = M.song.tracks[t].mode === 3 ? g.U.pad : -1, name = local?.name ?? V.name(src);
  const tag = h('div', { class: 'mvtag', role: 'status', 'aria-live': keys ? 'polite' : 'off' }, h('i', { 'aria-hidden': 'true' }, chip.querySelector('svg')?.cloneNode(true)), h('span', null, P.lfos(name)), h('b'));
  held = { local, src, t, pad, chip, tag, keys, takers: new Map(), on: null, x: 0, y: 0 };
  tag.style.setProperty('--c', g.color(t));
  (document.querySelector('.pl') || document.body).append(tag);
  chip.classList.add('carried');
  document.documentElement.classList.add('mvcarry');
  document.documentElement.style.setProperty('--mv', g.color(t));
  mark();
  watch.observe(document.body, { childList: true, subtree: true });
  addEventListener('scroll', again, true);
  if (!keys && !turning) turning = requestAnimationFrame(goOn);
}
function letGo() {
  if (!held) return null;
  const was = held;
  held = null;
  watch.disconnect();
  removeEventListener('scroll', again, true);
  rested.e?.classList.remove('mvopens');
  rested = { e: null, since: 0 };
  was.on?.e.classList.remove('mvover');
  was.tag.remove(); was.ways?.remove();
  was.chip.classList.remove('carried');
  document.documentElement.classList.remove('mvcarry');
  for (const e of document.querySelectorAll('[data-mv]')) delete e.dataset.mv;
  removeEventListener('keydown', keys, true);
  removeEventListener('pointerdown', pressed, true);
  return was;
}
/** where a bubble stands: at what it was put on, though that is made again meanwhile */
const spot = (e, x, y) => { const r = e.getBoundingClientRect(), small = r.width < 90 && r.height < 90; return { whole: r, dataset: { k: e.dataset.k || '' }, isConnected: false, getBoundingClientRect: () => (small || x == null ? r : new DOMRect(x - 20, y - 8, 40, 16)) }; };

/** put on a setting: it moves it from now on, and its amount is asked for */
function put({ src, t, pad, local }, one, at) {
  if (local) return local.put(one.to);
  const { to } = one;
  if (!one.own) return offer({ src, t, pad }, one, at);
  if (V.route(to, src)) return amount(to, src, at);
  const from = Doc.mark();
  if (V.wire(to, src) === false) return g.say(msg('mod-full'));
  g.paint();
  if (!g.playing()) g.heard(to.t, to.pad >= 0 ? to.pad : g.homeNote(M.song.tracks[to.t]));
  amount(to, src, at, from, one.name);
}
/** how far a source moves a setting, in a small bubble. FROM: where the step began that this is part of */
function amount(to, src, at, from = Doc.mark(), name = g.nice(A.destLabel(to.id, to.t, true))) {
  const has = V.route(to, src), u = A.modLo.unitOf({ dst: to.id });
  if (!has) return;
  const now = () => V.route(to, src), what = msg('mod-moves', { source: V.name(src), name });
  const far = P.range({ id: 'mvamount', label: msg('mod-how-far'), about: what, min: u.min, max: u.max, step: u.unit === '%' ? 1 : u.step, value: u.show(has.r.amt), def: u.show(V.first(to.id)), mid: true, color: g.color(to.t), format: u.fmt,
    // (nought would take the route off, and the bubble with it)
    set: v => { const k = now()?.k ?? has.k, amt = Math.round(u.unshow(v) * 1000) / 1000; V.amount(to, k, amt || 0.1); if (!P.dragging) Doc.gather(from); },
    done: () => { Doc.gather(from); g.paint(); } });
  beside(at, h('div', { class: 'mvbubble', style: { '--c': g.color(to.t) } }, h('b', null, P.lfos(what)), far, V.lfo(src) >= 0 && time(to, V.lfo(src), from), h('div', { class: 'mvacts' },
    press(msg('mod-settings'), () => settingsOf(to.t, to.pad, src)),
    press(msg('fxface-take-it-off'), () => { const q = now(); if (q) V.off(to, q.k); g.paint(); }, 'bad'))), what);
  far.focus({ preventScroll: true });
}
/** how long the LFO takes to go round: a length of the song, or its own rate. It is part of the same step */
function time(to, i, from) {
  const l = V.sound(to)?.lfo?.[i] || {}, Shape = W.S88LfoShape;
  return h('select', { class: 'pl-pick', 'data-k': 'mvtime', 'aria-label': msg('moves-in-time'), onchange: e => { V.sync(to, i, e.target.selectedIndex); Doc.gather(from); g.paint(); } },
    M.LFO_DIVS.map((_, div) => h('option', { selected: div === (l.div || 0) }, Shape.speed(div ? { div } : { ...l, div: 0 }))));
}
const press = (label, go, cls = '') => h('button', { type: 'button', class: 'pl-b ' + cls, onclick: () => { P.closeMenu(); go(); } }, P.lfos(label));
/** a bubble beside a control where there is room, so that the control is seen while it is set, and under it where there is none */
function beside(at, what, label) {
  P.menu(at, [what], { label });
  const box = what.closest('.pl-pop'), r = at.getBoundingClientRect(), b = box.getBoundingClientRect(), e = at.whole || r;
  if (innerWidth <= 820 || e.right + b.width + 18 > innerWidth) return;
  box.style.left = e.right + 12 + 'px';
  box.style.top = Math.max(8, Math.min(innerHeight - b.height - 8, r.top + r.height / 2 - b.height / 2)) + 'px';
}
/** over a control of another track: whose the LFO is, and that track's own in its place */
function offer({ src, t, pad }, one, at) {
  const { to } = one, source = V.name(src), theirs = nameOfTrack(to.t), idle = !(V.sound(to).mod || []).some(r => V.uses(r, src));
  // (theirs moves nothing yet: it is to run as the one that was carried)
  const lfo = V.lfo(src) >= 0 && idle ? structuredClone(V.sound({ t, pad })?.lfo?.[V.lfo(src)] || {}) : {};
  const own = press(msg('mod-use-own', { source, track: theirs }), () => {
    const from = Doc.mark(), had = V.route(to, src);
    if (!had && V.wire(to, src, { lfo }) === false) return g.say(msg('mod-full'));
    g.paint();
    amount(to, src, at, from, one.name);
  });
  beside(at, h('div', { class: 'mvbubble' }, h('p', null, P.lfos(msg('mod-belongs', { source, track: nameOfTrack(t), other: theirs }))), own),
    msg('mod-of-another', { name: one.name, track: theirs }));
  own.focus({ preventScroll: true });
}
/** the settings of a source: it alone, in Mods. On the map it stands with the sound */
function settingsOf(t, pad, src) {
  if (pad >= 0) g.U.pad = pad;
  g.U.seek = W.S88Moving.show(t, pad, src);
  g.TR.openAt(g.onMap?.() ? 'sound' : 'mods', t);
}

// ======================================================================= the hand
function grab(chip, src, done, local = null) {
  W.S88Hold.over(chip, ev => {
    if (ev.button || chip.getAttribute('aria-disabled') === 'true') return;
    const x0 = ev.clientX, y0 = ev.clientY, finger = ev.pointerType === 'touch', pop = chip.closest('.pl-pop');
    let up = false;
    const rise = e => { up = true; lift(chip, src, false, local); if (pop) pop.style.visibility = 'hidden'; look(e.clientX, e.clientY); };
    // (a finger that rests on it has taken it up, before it goes anywhere)
    const timer = finger && !local ? W.setTimeout(() => rise(ev), 260) : 0;
    const end = () => { W.clearTimeout(timer); const was = letGo(); if (pop) { if (up) P.closeMenu(); else pop.style.visibility = ''; } return was; };
    W.S88Hold.start(ev, { waits: true, cancel: end,
      move(e) {
        if (!up && Math.hypot(e.clientX - x0, e.clientY - y0) < FAR) return;
        W.clearTimeout(timer);
        if (!up) rise(e); else look(e.clientX, e.clientY);
      },
      end(e) {
        const was = end();
        if (!up) return done();
        const on = was?.on;
        if (on?.one) put(was, on.one, spot(on.e, e.clientX, e.clientY));
        else if (on) g.say(msg('mod-cannot', { name: on.e.getAttribute('aria-label') || '' }));
      } });
  }, done);
}

// ======================================================================= the keys
/** what the keys go through: what can take it, and the tabs, in the order of the page */
const stops = () => [...document.querySelectorAll(held.local ? '[data-mv=yes]' : '[data-mv=yes], .dktabs [role=tab], .rg-name[aria-expanded=false]')].filter(e => e.getClientRects().length && !e.closest('.pl-pop'));
function pick(chip, src, local = null) {
  P.closeMenu();
  lift(chip, src, true, local);
  held.tag.classList.add('still');
  tell(msg('mod-picked-up', { source: local?.name ?? V.name(src) }));
  addEventListener('keydown', keys, true);
  addEventListener('pointerdown', pressed, true);
}
const pressed = () => { letGo(); };
function keys(e) {
  if (!held) return;
  const d = { Tab: e.shiftKey ? -1 : 1, ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], at = document.activeElement;
  if (!d && !['Enter', ' ', 'Escape'].includes(e.key)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key === 'Escape') { const { chip } = letGo(); g.say(msg('mod-let-go')); (chip.isConnected ? chip : document.querySelector('.mvbar button'))?.focus(); return; }
  if (d) {
    const all = stops(), i = all.indexOf(at), to = all[(i < 0 ? d > 0 ? 0 : all.length - 1 : i + d + all.length) % all.length];
    if (!to) return;
    held.on?.e.classList.remove('mvover');
    to.focus();
    to.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    to.classList.add('mvover');
    const list = held.takers.get(to) || [];
    held.on = { e: to, list };
    tell(list.length ? list.filter(q => q.own).map(q => words(to, q)).join(', ') : to.getAttribute('aria-label') || to.textContent);
    const r = to.getBoundingClientRect(), { tag } = held;
    tag.style.transform = `translate(${Math.max(6, Math.min(innerWidth - tag.offsetWidth - 6, r.left))}px, ${r.top > 60 ? r.top - tag.offsetHeight - 8 : r.bottom + 8}px)`;
    return;
  }
  const list = (held.takers.get(at) || []).filter(q => q.own);
  if (!list.length) {
    // (a tab, or a shape that is one line: it opens, and it is still held)
    if (at?.matches('[role=tab], [aria-expanded]')) { const k = at.dataset.k; at.click(); requestAnimationFrame(() => { again(); if (k) document.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus(); }); }
    return;
  }
  const was = letGo(), where = spot(at);
  if (was.local || list.length === 1) return put(was, list[0], where);
  P.menu(where, [{ head: msg('mod-which-way') }, ...list.map(q => ({ label: q.name, go: () => put(was, q, where) }))], { label: msg('mod-which-way') });
}
return { grab, pick, amount, settingsOf, get held() { return held; } };
};
})();
