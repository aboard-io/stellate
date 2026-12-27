// A KNOB TAUGHT TO FOLLOW A MIDI CONTROLLER, on the page (the commands: ui/os/app/midi-knobs.js). Press any knob, fader or slider
// with the other button (or hold Control) and choose Follow a controller, then move one on the controller. Or light Teach knobs
// (Perform, Keys, More) and go through them: touch one here, move one there. Defines window.S88MidiKnobs:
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
function heard(st, d1, d2) {
  const kind = st & 0xf0, s = M.song; if (!s) return false;
  if (A.capture.midi(st,d1,d2,g.U.t)) { g.paint(); return true; }
  if (kind === 0xb0 && d1 < 120) { if (wait) { learned(d1); return true; } if (!A.knobsLearned().some(x => x.cc === d1)) return false; news.set(d1, d2); if (!due) due = requestAnimationFrame(flush); return true; }
  // (a studio on the chosen track takes the key in every part of it)
  if (kind === 0x90 || kind === 0x80) {
    const t = g.U.t, H = window.S88Hosts;
    if (!s.tracks[t] || !H || H.at(s,t)?.kind !== 'studio') return false;
    M.keyIn(t,d1,kind === 0x90 ? d2 : 0,true);
    return true;
  }
  return false;
}
/** everything that can move the control at AT (ui/mod-table.js), each ticked where it does. Chosen, it starts to move it, or lets it go */
function movers(at) {
  const V = window.S88Movers, to = at && V.at(at, g.U), line = at && g.X.laneFor(at);
  const drawn = line && { label: msg('midi-knobs-its-line'), on: line.on, go: line.go };
  if (!to) return drawn ? ['-', { head: msg('midi-knobs-moved-by') }, drawn] : [];
  const mover = src => {
    const has = V.route(to, src);
    return { label: V.name(src), on: !!has, go: () => { if (has) V.off(to, has.k); else V.wire(to, src); g.paint(); } };
  };
  // (an LFO does not move its own speed or amount)
  const own = V.LFOS.findIndex((_, i) => to.id.startsWith('LFO ' + (i + 1)));
  return ['-', { head: msg('midi-knobs-moved-by') }, ...V.ALL.filter(src => own < 0 || V.lfo(src) !== own).map(mover), drawn];
}
function dress(page) {
  g = page; M.onMidiIn = heard;
  addEventListener('contextmenu', e => { const k = slider(e.target); if (!k || e.target.closest('input')) return; const at = placeOf(k), own = [k.typed && !k.ariaDisabled && { label: msg('midi-knobs-type-a-value'), note: k.dataset.now, go: () => k.typed() }, k.back && { label: msg('midi-knobs-put-it-back'), go: () => k.back() }, k.open && { label: msg('midi-knobs-lay-out-its-settings'), go: () => k.open() }, ...k.items?.() || []].filter(Boolean); if (!at && !own.length) return; e.preventDefault(); e.stopPropagation(); const cc = at ? ccOf(at) : -1;
    P.menu(k, [{ head: at ? nameOf(at) : k.getAttribute('aria-label') }, ...own, ...movers(at), at && own.length && '-', at && { label: cc < 0 ? msg('midi-knobs-follow-a-controller') : msg('midi-knobs-follow-another-controller'), note: 'MIDI', go: () => ask(at) }, cc >= 0 && { label: msg('midi-knobs-stop-following',{index:cc}), go: () => { C.exec('midi.learn', { at, cc: -1 }); g.say(msg('midi-knobs-follows-nothing',{knob:nameOf(at)})); g.paint(); } }], { label: msg('midi-knobs-midi') }); }, true);
  addEventListener('pointerdown', e => { if (!going || e.button) return; const k = slider(e.target), at = k && placeOf(k); if (at) ask(at); }, true);
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !wait && !going) return; e.preventDefault(); e.stopPropagation(); teach(false); g.say(msg('midi-knobs-no-longer-teaching-knobs')); g.paint(); }, true);
}
const teach = on => { going = on; stop(); if (on) ready().then(() => g.paint()); };
window.S88MidiKnobs = { dress, teach, get teaching() { return going; }, get waiting() { return wait; } };
})();
