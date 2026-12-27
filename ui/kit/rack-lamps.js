// The lamps of a rack's panels, lit by the engine: how high each output is, in the newest note that sounds on the track, read
// inside the voice while the rack is on screen and at no other time (src/stellate88/RackLook.h). Which lamps a module has
// is ui/kit/rack-faces.js's, how bright each is ui/kit/rack-looks.js's. An engine that cannot say leaves what the page can work
// out for itself (ui/kit/rack-signals.js: the control side); a lamp that is neither is off, a line across it.
//
//   L.html(list)                    the lamps LIST, side by side
//   L.of(lamps, module)             one module's
//   L.list(modules, graph)          all of them
//   L.watch(host, {graph, modules, track, lamps, tell})   after each draw of the rack in HOST
//                                   TELL(notes) hears which notes the engine holds on the track, whoever plays them
//                                   Of LAMPS, one with HEAR is no lamp: a page's own reading of an output, HEAR(v) as it is, null when nothing sounds
//   L.key(note | 0)                 a key of the page's own keyboard, so that a lamp does not wait for the engine to say so
//   L.stop()                        all off
//   L.show(lamp, el, state, v, blind)   one of them as bright as V, for a page that keeps its own time; STATE {shown: 0, lit: ''}
// At most 30 pictures a second, on the sound's own clock, and only opacity is changed. With reduced motion a lamp comes on once
// and stays on until the note has ended. Its name and state are there for a screen reader, which is never told of a change.
(function (root) {
'use strict';
const doc = root.document; if (!doc) return;
const F = () => root.S88RackFaces, X = () => root.S88RackSignals, Q = () => root.S88RackLooks, T = () => root.S88True, M = () => root.S88;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), msg = (id, args) => (root.S88L10n ? root.S88L10n.t(id, args) : id);
const FLASH = 0.09, FADE = 0.07; // (a pulse of a few milliseconds is seen for this long, and then fades)

const word = l => l.word || (l.word = msg('rack-lamp-' + l.kind, { name: l.stage ? String(l.stage) : l.name || l.of }));
const say = (l, s) => msg(s === 'lit' ? 'rack-lamp-lit' : s === 'blind' ? 'rack-lamp-blind' : 'rack-lamp-off', { lamp: word(l) });
const TWO = l => (l.kind === 'volt' ? F().LAMP.minus : l.clip ? F().LAMP.clip : '');
const html = list => (!list || !list.length ? '' : `<span class="rkf-lamps">${list.map(l => { const two = TWO(l); return `<i class="rkf-lamp pt-lamp rkf-${l.kind}" role="img" data-rkf="${esc(l.id)}" style="${root.S88Parts.lamp(l.col)};--v:0" aria-label="${esc(say(l, 'off'))}">${two ? `<b style="${root.S88Parts.lamp(two)}${l.clip ? `;--l:${l.col}` : ''}"></b>` : ''}</i>`; }).join('')}</span>`);
const list = (modules, graph) => modules.flatMap(m => F().lamps(m, graph).map(l => Object.assign(l, { module: m.name, id: m.name + '|' + l.of })));
const of = (lamps, m) => (lamps || []).filter(l => l.module === m.name);

const now = () => T().clock();
const pace = root.S88True.pace(() => on && on.host);
/** the voice that has the note: its lamps are out when that one has ended, whatever else still sounds */
const voices = root.S88True.voices(() => (on && note && !told() ? { t: on.track } : null));
/** the engine's own readings, while the rack can be seen */
const rack = root.S88True.rack(() => (on && on.live.length && T().seen(on.host) ? { t: on.track } : null), f => {
  if (!on) return; if (!on.host.isConnected || !T().seen(on.host)) { rack.live(); return; }
  on.frame = f; if (f[1] > 0) run();
});
let on = null, held = [], note = 0, t0 = 0, off = 0, frame = 0, mine = 0, serial = 0, asked = 0;
/** the engine answers what was asked last */
const told = () => !!(on && on.plan && on.plan.asks.length && on.frame && on.frame[0] === on.serial && rack.live());

function watch(host, { graph, track, lamps, tell }) {
  if (on && on.track !== track) { note = 0; held = []; }
  const els = new Map([...host.querySelectorAll('[data-rkf]')].map(e => [e.dataset.rkf, e])), live = lamps.filter(l => l.hear || els.has(l.id)), was = on && on.track === track ? on : null;
  const old = new Map(was ? was.live.map((l, i) => [l.id, { ...was.state[i], el: was.els[i] }]) : []);
  // (a panel made again while it sounds goes on from where its lamps were)
  on = { host, graph, track, live, tell, els: live.map(l => els.get(l.id)), read: null, plan: null, made: null, frame: null, serial: -1, last: 0,
    state: live.map(l => ({ v: 0, shown: 0, lit: '', until: 0, ...(old.has(l.id) ? { v: old.get(l.id).v, until: old.get(l.id).until } : {}) })) };
  // (one that was not made again shows what it did)
  live.forEach((l, i) => { const w = old.get(l.id); if (w && w.el === on.els[i]) Object.assign(on.state[i], { shown: w.shown, lit: w.lit }); });
  live.forEach((l, i) => { if (on.state[i].v && !l.hear) show(l, on.els[i], on.state[i], on.state[i].v, false); });
  hear(); if (tell) tell(held); ask(); rack.live(); if (note) run();
}
/** the engine asked for these lamps' readings, once for each program it is given */
function ask() {
  const E = M(), at = E && E.song && root.S88Racks.rackAt(E.song, on.track), e = at && E.song.micro[at.design]; if (!e || !e.wave || !e.graph || typeof E.call !== 'function') return;
  if (on.made === e.wave) return; const t = root.performance.now(); if (t - asked < 90) return; asked = t; on.made = e.wave;
  try { on.plan = Q().plan(e, on.live); } catch (err) { on.plan = null; root.S88Faults.error('a rack\'s lamps', err); return; }
  on.serial = ++serial; const sent = E.call('rackLook', on.serial, on.track, at.op, on.plan.size, on.plan.asks); if (sent && sent.catch) sent.catch(() => {}); // (an older engine)
}
// A rack's room is a window of its own, and the engine's bridge is the page's: what listens there is taken off as the room goes. One
// that stayed kept the whole room with it, and asked a window that was gone (matchMedia is null there)
let hears = false;
function hear() {
  const E = M(); if (hears || !E || !E.statusTo) return;
  hears = true; E.statusTo.add(heard);
  root.addEventListener('pagehide', () => { E.statusTo.delete(heard); hears = false; stop(); });
}
function heard(st) {
  if (!on || !st.heldNotes) return;
  const list = st.heldNotes[on.track] || [], fresh = list.filter(n => !held.includes(n));
  if (on.tell && (fresh.length || list.length !== held.length)) on.tell(list);
  held = list.slice();
  if (mine) return;
  if (fresh.length) begin(fresh[fresh.length - 1]); else if (!list.length && note && !off) off = now();
}
function begin(n) { note = n; t0 = now(); off = 0; if (on) { on.read = null; if (T().still()) on.state.forEach(s => { s.v = 0; }); run(); } }
function key(n) { if (n) { mine = n; begin(n); } else if (mine) { mine = 0; if (note && !off) off = now(); } }
function run() { if (!frame) frame = root.requestAnimationFrame(step); }
function dark() { if (!on) return; on.live.forEach((l, i) => { on.state[i].v = 0; on.state[i].until = 0; if (l.hear) l.hear(null); else show(l, on.els[i], on.state[i], 0, false); }); }
/** how much of its own colour, and of its second: a voltage below nought, a mix past full scale */
const first = q => Math.max(0, Math.min(1, q)), second = q => Math.max(0, -q, q - 1);
function show(l, el, s, v, blind) {
  const q = Math.round(v * 32) / 32, lit = blind ? 'blind' : Math.abs(q) > 0.06 ? 'lit' : '';
  if (q !== s.shown) { const a = first(q), b = second(q), was = s.shown; s.shown = q; if (a !== first(was)) el.style.setProperty('--v', String(a)); if (b !== second(was) && el.firstChild) el.firstChild.style.setProperty('--v', String(b)); }
  if (lit !== s.lit) { s.lit = lit; el.classList.toggle('is-lit', lit === 'lit'); el.classList.toggle('is-blind', blind); el.setAttribute('aria-label', say(l, lit || 'off')); const col = l.kind === 'stage' && el.closest('.rkf-col'); if (col) col.classList.toggle('is-now', lit === 'lit'); }
}
const got = { lo: 0, hi: 0, last: 0 }, how = { f0: 261.6 };
function step(ms) {
  frame = 0; if (!on) return;
  if (!on.host.isConnected) { stop(); return; }
  ask(); const t = now(), said = told(), sings = said && on.frame[1] > 0;
  if (!T().runs()) { dark(); if (note) run(); return; }
  if (said) { if (!sings && (off || !note || t - t0 > 0.3)) { note = off ? 0 : note; dark(); if (note) run(); return; } }
  else {
    if (!note) { dark(); return; }
    const sounds = voices.live() ? !!voices.of(note) : T().sounds(on.track);
    // over when its voice has ended (or, while that is not measured, when no voice of the track sounds any more); where the engine does not say, soon after the key
    if (off && t - off > (sounds ? 30 : sounds === false ? 0.05 : 0.4)) { note = 0; voices.stop(); dark(); return; }
    // (held, and nothing heard of it a moment after: the sound was stopped, or never came)
    if (!off && sounds === false && t - t0 > 0.3) { dark(); run(); return; }
  }
  const secs = pace.due(ms); if (!secs || !on.host.offsetParent) { run(); return; }
  const still = T().still(), fall = Math.exp(-secs / FADE); { const n = note || held[held.length - 1] || 60; how.f0 = 440 * 2 ** (((root.S88TuningLine && root.S88?.song ? root.S88TuningLine.pitchOf(root.S88.song, null, n) ?? n : n) - 69) / 12); }
  const guess = said ? null : reckon(t);
  on.live.forEach((l, i) => {
    const s = on.state[i]; let v = 0, blind = false; if (l.hear) { l.hear(said && Q().engine(on.frame, on.plan.at[i], got) ? got.last : null); return; }
    if (l.kind === 'key') v = note && !off || said && held.length ? 1 : 0;
    else if (l.kind === 'set') v = l.set ? 1 : 0;
    else if (said) v = Q().engine(on.frame, on.plan.at[i], got) ? Q().light(l, got, how) : 0;
    else if (guess && !(blind = l.kind === 'level' || !guess(i))) v = Q().light(l, got, how);
    if (l.kind === 'pulse') { if (v) s.until = t + FLASH; else if (s.until > t) v = 1; }
    if (still) v = Math.abs(s.v) > Math.abs(v) ? s.v : v; // (steady: on once, on until the note ends)
    else if (l.kind !== 'volt' && Math.abs(v) < Math.abs(s.v) && l.kind !== 'stage') v = Math.max(Math.abs(v), Math.abs(s.v) * fall) * (v < 0 ? -1 : 1);
    s.v = v; show(l, on.els[i], s, v, blind && !!l.at.length);
  });
  run();
}
/** what the page can work out for itself, which is never how loud a sound is: GOT filled for lamp I, or false */
function reckon(t) {
  if (!note) return null;
  if (!on.read) { const at = []; on.from = on.live.map(l => l.at.map(p => at.push(p) - 1)); on.read = X().reader(on.graph, at, { note }); }
  // (the key let go between two frames: up to it with the key down, then on)
  if (off && !on.read.gone) { on.read.to(off - t0, 1); on.read.gone = true; }
  const last = on.read.to(t - t0, off ? 0 : 1); return i => Q().reckon(on.read, last, on.from[i], got);
}
function stop() { note = 0; voices.stop(); held = []; mine = 0; off = 0; dark(); if (frame) root.cancelAnimationFrame(frame); frame = 0; if (on && !on.host.isConnected) { rack.stop(); on = null; } }
root.S88RackLamps = { html, list, of, show, watch, key, stop, now: () => (on ? on.live.map((l, i) => ({ id: l.id, lit: on.state[i].lit === 'lit', v: on.state[i].v })) : []), measured: () => told() };
})(typeof window !== 'undefined' ? window : globalThis);
