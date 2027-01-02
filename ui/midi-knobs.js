// A KNOB TAUGHT TO FOLLOW A MIDI CONTROLLER, on the page (the commands: ui/os/app/midi-knobs.js). Press any knob, fader or slider
// with the other button (or hold Control) and choose Follow a controller, then move one on the controller. Or light Teach knobs
// (Sound, Keys, More) and go through them: touch one here, move one there. Defines window.S88MidiKnobs:
//   dress(g)      listens to the page and to the controllers      teaching, teach(on)      the lamp
(function () {
'use strict';
const msg = (window.S88L10n || require('./lib/l10n/index.js')).t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h } = P; let g = null, going = false, shown = [];
const slider = e => e && e.closest && e.closest('[role=slider]');
/** where in the song a control's number is, '' where it is of the page or a drawing */
const placeOf = e => { const at = e.dataset.song || e.dataset.k || ''; return at && A.knobAt(at) ? at : ''; };
const nameOf = at => { const m = /^tracks\.(\d+)\./.exec(at), k = A.knobAt(at); return (m ? g.nice(M.song.tracks[m[1]].name) + ', ' : '') + (k ? k.name.toLowerCase() : 'a setting'); }, ccOf = at => (A.knobsLearned().find(x => x.at === at) || { cc: -1 }).cc;
const waiting = () => A.teach.at, lit = () => { const wait = waiting(); for (const e of shown) e.classList.remove('teaching'); shown = wait ? [...document.querySelectorAll('[role=slider]')].filter(e => (e.dataset.song || e.dataset.k) === wait) : []; for (const e of shown) e.classList.add('teaching'); };
const stop = () => { if (waiting()) C.exec('midi.teach'); lit(); };
async function ready() { if (C.when('midi.web') && !A.U.zones.midi) await C.exec('midi.web'); }
async function ask(at) { C.exec('midi.teach', { at }); lit(); await ready(); if (waiting() === at && (M.plugin || A.U.zones.midi)) g.say(msg('midi-knobs-will-follow',{knob:nameOf(at)})); }
/** the knob that waited follows this controller now, or what follows one has moved (-1) @param {string | null} at @param {number} cc */
function learned(at, cc) { if (cc < 0) return g.paint(); lit(); if (at) { g.say(msg('midi-knobs-follows',{knob:nameOf(at),index:cc})); g.paint(); } }
/** whether the page's commands took it: if not, the engine plays it */
const heard = (st, d1, d2) => { A.teach.taken = false; if (M.song) C.exec('midi.in', { status: st, a: d1, b: d2, t: g.U.t }); return A.teach.taken; };
function dress(page) {
  g = page; M.onMidiIn = heard; A.teach.told = learned;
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
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !waiting() && !going) return; e.preventDefault(); e.stopPropagation(); teach(false); g.say(msg('midi-knobs-no-longer-teaching-knobs')); g.paint(); }, true);
}
const teach = on => { going = on; stop(); if (on) ready().then(() => g.paint()); };
window.S88MidiKnobs = { dress, teach, ask, stop, get teaching() { return going; }, get waiting() { return waiting(); } };
})();
