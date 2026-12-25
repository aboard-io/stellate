// The lamps of SYS > RACK, lit by what the patch is doing in the note that sounds on its track (ui/kit/rack-signals.js works
// it out; ui/kit/rack-faces.js says which lamps a panel has). One loop, only while a note sounds and the rack is on screen, at most
// 30 pictures a second, on the sound's own clock: no voice sounding, no lamp (ui/kit/true-lamps.js).
//
//   L.html(list)                    the lamps of one place on a panel
//   L.watch(host, {graph, modules, track})   after each draw of the rack in HOST
//                                   TELL(notes) hears which notes the engine holds on the track, whoever plays them
//   L.key(note | 0)                 a key of the page's own keyboard, so that a lamp does not wait for the engine to say so
//   L.stop()                        all off
// A lamp that cannot be known (a random voltage, the size of a sound) is drawn off, with a line across it, and says so.
// With reduced motion a lamp comes on once and stays on until the note has ended. Its state is in its name, and in its shape.
(function (root) {
'use strict';
const doc = root.document; if (!doc) return;
const F = () => root.S88RackFaces, X = () => root.S88RackSignals, T = () => root.S88True, M = () => root.S88;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const FLASH = 0.09; // (a pulse of a few milliseconds is seen for this long)

const word = l => (l.stage ? 'Stage ' + l.stage : l.of + (l.part ? ' ' + l.part : '')) + ' lamp';
const say = (l, lit) => word(l) + (l.set == null && l.blind ? ', not known here' : lit ? ', lit' : ', off');
const tip = l => (l.blind ? word(l) + ': it would follow a random voltage or a sound, which cannot be read here, so it stays off' : word(l));
const html = list => (!list || !list.length ? '' : `<span class="rkf-lamps">${list.map(l => `<i class="rkf-lamp pt-lamp is-${l.kind}${l.set ? ' is-lit' : ''}${l.blind ? ' is-blind' : ''}" role="img" data-rkf="${esc(l.id)}" style="${root.S88Parts.lamp(l.col)};--v:${l.set ? 1 : 0}" aria-label="${esc(say(l, l.set))}" title="${esc(tip(l))}"></i>`).join('')}</span>`);

/** MODULES' lamps in GRAPH, each with its id and whether it can be known at all */
function list(modules, graph) {
  const out = modules.flatMap(m => F().lamps(m).map(l => Object.assign(l, { module: m.name, id: m.name + '|' + l.of + (l.part ? '|' + l.part : '') })));
  const live = out.filter(l => l.at), read = live.length ? X().reader(graph, live.map(l => l.at), {}) : null, seen = read ? read.to(0.02, 1) : [];
  for (const l of out) l.blind = l.set == null && !l.at;
  live.forEach((l, i) => { l.blind = read.chance[i] || Number.isNaN(seen[i]); });
  return out;
}

const now = () => T().clock();
const pace = root.S88True.pace(() => on && on.host);
/** the voice that has the note: its lamps are out when that one has ended, whatever else still sounds */
const voices = root.S88True.voices(() => (on && note ? { t: on.track } : null));
let on = null, held = [], note = 0, t0 = 0, off = 0, frame = 0, mine = 0;
function watch(host, { graph, modules, track, lamps, tell }) {
  if (on && on.track !== track) { note = 0; held = []; }
  const els = new Map([...host.querySelectorAll('[data-rkf]')].map(e => [e.dataset.rkf, e])), live = lamps.filter(l => l.at && !l.blind && els.has(l.id));
  on = { host, graph, track, live, tell, els: live.map(l => els.get(l.id)), read: null, state: live.map(l => ({ lit: els.get(l.id).classList.contains('is-lit'), v: -1, until: 0 })) }; // (a lamp may be lit already, when only the patch has changed)
  hear(); if (tell) tell(held); if (note) run();
}
let chained = false;
function hear() { if (chained || !M()) return; chained = true; const E = M(), was = E.onStatus;
  E.onStatus = st => { if (was) was(st); if (!on || !st || !st.heldNotes) return; const list = st.heldNotes[on.track] || [], fresh = list.filter(n => !held.includes(n)); if (on.tell && (fresh.length || list.length !== held.length)) on.tell(list); held = list.slice();
    if (mine) return; if (fresh.length) begin(fresh[fresh.length - 1]); else if (!list.length && note && !off) off = now(); }; }
function begin(n) { note = n; t0 = now(); off = 0; if (on) { on.read = null; on.state.forEach(s => { s.lit = false; s.v = -1; s.until = 0; }); run(); } }
function key(n) { if (n) { mine = n; begin(n); } else if (mine) { mine = 0; if (note && !off) off = now(); } }
function run() { if (!frame) frame = root.requestAnimationFrame(step); }
function dark() { if (!on) return; on.live.forEach((l, i) => show(l, on.els[i], on.state[i], 0)); }
function show(l, el, s, v) {
  const lit = v > 0.06, q = Math.round(v * 12) / 12; if (q === s.v && lit === s.lit) return;
  if (q !== s.v) { s.v = q; el.style.setProperty('--v', String(q)); }
  if (lit !== s.lit) { s.lit = lit; el.classList.toggle('is-lit', lit); el.setAttribute('aria-label', say(l, lit)); const col = el.closest('.rkf-col'); if (col) col.classList.toggle('is-now', lit); }
}
function step(ms) {
  frame = 0; if (!on || !note) return;
  if (!on.host.isConnected) { stop(); return; }
  const t = now(), sounds = voices.live() ? !!voices.of(note) : T().sounds(on.track);
  if (!T().runs()) { dark(); run(); return; }
  // over when its voice has ended (or, while that is not measured, when no voice of the track sounds any more); where the engine does not say, soon after the key
  if (off && t - off > (sounds ? 30 : sounds === false ? 0.05 : 0.4)) { note = 0; voices.stop(); dark(); return; }
  // (held, and nothing heard of it a moment after: the sound was stopped, or never came)
  if (!off && sounds === false && t - t0 > 0.3) { dark(); run(); return; }
  if (!pace.due(ms)) { run(); return; }
  if (on.live.length && on.host.offsetParent) {
    if (!on.read) on.read = X().reader(on.graph, on.live.map(l => l.at), { note });
    // (the key let go between two frames: up to it with the key down, then on)
    if (off && !on.read.gone) { on.read.to(off - t0, 1); on.read.gone = true; }
    const last = on.read.to(t - t0, off ? 0 : 1), top = on.read.top, still = T().still();
    on.live.forEach((l, i) => { const s = on.state[i], hi = top[i], level = l.kind === 'level' || l.kind === 'open'; if (Number.isNaN(last[i])) { show(l, on.els[i], s, 0); return; }
      let v = level ? Math.min(1, Math.abs(last[i])) : (l.kind === 'pulse' ? hi : last[i]) > 0.5 ? 1 : 0;
      if (l.kind === 'pulse' && v) s.until = t + FLASH; if (l.kind === 'pulse' && s.until > t) v = 1;
      if (still) v = Math.max(v, s.v); // (steady: on once, on until the note ends)
      show(l, on.els[i], s, v); });
  }
  run();
}
function stop() { note = 0; voices.stop(); held = []; mine = 0; off = 0; dark(); if (frame) root.cancelAnimationFrame(frame); frame = 0; }
root.S88RackLamps = { html, list, watch, key, stop, now: () => (on ? on.live.map((l, i) => ({ id: l.id, lit: on.state[i].lit })) : []) };
})(typeof window !== 'undefined' ? window : globalThis);
