// A KNOB TAUGHT TO FOLLOW A MIDI CONTROLLER, on the page (the commands: ui/os/app/midi-knobs.js). Press any knob, fader or slider
// with the other button (or hold Control) and choose Follow a controller, then move one on the controller. Or light Teach knobs
// (Sound, Keys, More) and go through them: touch one here, move one there. Defines window.S88MidiKnobs:
//   dress(g)      listens to the page and to the controllers      teaching, teach(on)      the lamp
(function () {
'use strict';
const msg = (window.S88L10n || require('./lib/l10n/index.js')).t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h } = P; let g = null, wait = null, going = false, shown = [];
const slider = e => e && e.closest && e.closest('[role=slider]');
/** where in the song a control's number is, '' where it is of the page or a drawing */
const placeOf = e => { const at = e.dataset.song || e.dataset.k || ''; return at && A.knobAt(at) ? at : ''; };
const nameOf = at => { const m = /^tracks\.(\d+)\./.exec(at), k = A.knobAt(at); return (m ? g.nice(M.song.tracks[m[1]].name) + ', ' : '') + (k ? k.name.toLowerCase() : 'a setting'); }, ccOf = at => (A.knobsLearned().find(x => x.at === at) || { cc: -1 }).cc;
const lit = () => { for (const e of shown) e.classList.remove('teaching'); shown = wait ? [...document.querySelectorAll('[role=slider]')].filter(e => (e.dataset.song || e.dataset.k) === wait) : []; for (const e of shown) e.classList.add('teaching'); };
const stop = () => { wait = null; lit(); };
async function ready() { if (C.when('midi.web') && !A.U.zones.midi) await C.exec('midi.web'); }
async function ask(at) { wait = at; lit(); await ready(); if (wait === at && (M.plugin || A.U.zones.midi)) g.say(msg('midi-knobs-will-follow',{knob:nameOf(at)})); }
function learned(cc) { const at = wait; stop(); if (!A.knobAt(at)) return; if (C.exec('midi.learn', { at, cc }) !== false) { g.say(msg('midi-knobs-follows',{knob:nameOf(at),index:cc})); g.paint(); } }
/** the newest place of each controller, once a frame: a knob sends far more than can be drawn */
const news = new Map(); let due = 0; const flush = () => { due = 0; for (const [cc, v] of news) A.midiKnob(cc, v); news.clear(); g.paint(); };
/** keys that are down in an instrument of several parts, each with its track @type {Map<number, number>} */ const down = new Map();
/** an instrument of several parts takes the key in each of them. One of a single part is the engine's to play, with its pedal and wheel */
M.keysUp = () => { for (const [id, t] of down) M.keyIn(t, id & 127, 0, true); down.clear(); };
function parts(ch, key, v) {
  const id = ch * 128 + key, was = down.get(id), t = g.U.t;
  if (was != null) { down.delete(id); M.keyIn(was, key, 0, true); if (!v) return true; }
  if (!v || A.keysByChannel() || A.zones().length || A.mpe.lower || A.mpe.upper || !M.song.tracks[t]) return false;
  const l = window.S88Hosts ? window.S88Hosts.keysOf(t, key, v) : [];
  if (!l.length || l.length === 1 && l[0][0] === t && l[0][1] === key) return false;
  down.set(id, t);
  M.keyIn(t, key, v, true);
  return true;
}
function heard(st, d1, d2) {
  const kind = st & 0xf0, s = M.song; if (!s) return false;
  M.keysPlay(g.U.t, A.keysByChannel());
  if (A.capture.midi(st,d1,d2,g.U.t)) { g.paint(); return true; }
  if (kind === 0xb0 && d1 < 120) { if (wait) { learned(d1); return true; } if (!A.knobsLearned().some(x => x.cc === d1)) return false; news.set(d1, d2); if (!due) due = requestAnimationFrame(flush); return true; }
  if (kind === 0x90 || kind === 0x80) return parts(st & 15, d1, kind === 0x90 ? d2 : 0);
  return false;
}
function dress(page) {
  g = page; M.onMidiIn = heard;
  // (what a control can do, and what moves it: ui/os/app/menus.js)
  addEventListener('contextmenu', e => {
    const k = slider(e.target);
    if (!k || e.target.closest('input')) return;
    const place = placeOf(k), typed = k.typed && !k.ariaDisabled, more = k.items?.() || [];
    if (!place && !typed && !k.back && !k.open && !more.length) return;
    e.preventDefault(); e.stopPropagation();
    const line = place && g.X.laneFor(place), has = { place, route: place && window.S88Movers.at(place, g.U), typed, back: !!k.back, lay: !!k.open, line, cc: place ? ccOf(place) : -1, more: more.map((_, i) => ({ part: 'own' + i, label: 'control-menu' })) };
    const src = r => { window.S88Menus.run(r); g.paint(); };
    window.S88MenuRows.open(k, 'control', has, { label: place ? nameOf(place) : k.getAttribute('aria-label'), parts: { typed: () => () => k.typed(), back: () => () => k.back(), lay: () => () => k.open(), ...Object.fromEntries(more.map((x, i) => ['own' + i, () => x])) },
      do: { line: () => line.go(), 'midi.learn': r => { window.S88Menus.run(r); g.say(msg('midi-knobs-follows-nothing', { knob: nameOf(place) })); g.paint(); }, ...Object.fromEntries(window.S88Movers.ALL.map(n => ['src' + n, src])) } });
  }, true);
  addEventListener('pointerdown', e => { if (!going || e.button) return; const k = slider(e.target), at = k && placeOf(k); if (at) ask(at); }, true);
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !wait && !going) return; e.preventDefault(); e.stopPropagation(); teach(false); g.say(msg('midi-knobs-no-longer-teaching-knobs')); g.paint(); }, true);
}
const teach = on => { going = on; stop(); if (on) ready().then(() => g.paint()); };
window.S88MidiKnobs = { dress, teach, ask, stop, get teaching() { return going; }, get waiting() { return wait; } };
})();
