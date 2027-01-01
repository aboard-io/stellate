// WHAT CAN MOVE A SETTING, AND THE ONE WAY TO JOIN THE TWO. A sound has four LFOs, two envelopes and what a hand does as it plays;
// a route joins one of them to a setting, by an amount. The menu of a control (ui/midi-knobs.js), the effects' sheets
// (ui/kit/fx-face.js), the cards of the sound (ui/daw-moving.js) and the chips that are dragged (ui/mod-bar.js, ui/mod-drag.js) all
// go by this list and join by it. Draws nothing. Defines window.S88Movers.
//   LFOS, OTHERS, ALL       the sources, as places in M.MOD_SRCS
//   lfo(src)                which LFO a source is, 0 to 3, or -1
//   name(src)               what it is called
//   short(src)              the same in a list of plain text: an LFO by its sign and number
//   sound(to)               the patch that has the routes: a track's, or a drum's
//   at(place, page)         the setting there as a route names it, or null (A.destAt), whoever is chosen on the page
//   route(to, src)          the route that joins them now: { r, k }, or null
//   wire(to, src, o)        joins them. o: { amt, lfo, merge }.  amount(to, k, value, merge), off(to, k)
//   first(id)               how far a new route takes it
(function (W) {
'use strict';
const LFOS = [2, 3, 12, 13], ENVELOPES = [1, 9], PLAYED = [5, 6, 7, 15, 8, 30], OTHERS = [...ENVELOPES, ...PLAYED]; // (played: by a hand, by chance, and by the Fourth Hand's rod)
const M = () => W.S88, A = () => W.S88App, msg = W.S88L10n.t;
const lfo = src => LFOS.indexOf(src);
// A source can drive the route or scale it. A silent assignment stays editable.
const uses = (r, src) => !!(r?.src && r.amt && (r.src === src || r.via === src) && M().destId(r.dst) !== 'OFF');
const sound = to => { const tr = M().song?.tracks[to.t]; return tr && (to.pad >= 0 ? tr.kit?.[to.pad] : tr.patch); };
/** the commands of a route are for the chosen track unless they are told whose it is */
const run = (to, id, args, merge) => W.S88C.exec(id, args, { at: { track: to.t, pad: to.pad >= 0 ? to.pad : null }, ...(merge && { merge }) });
const NAMES = {
  'MOD ENV': 'moving-src-free-envelope', 'LFO 1': 'moving-src-wave-1', 'LFO 2': 'moving-src-wave-2', 'LFO 3': 'moving-src-wave-3', 'LFO 4': 'moving-src-wave-4',
  'GLOBAL LFO': 'moving-src-the-song-s-wave', VELOCITY: 'moving-src-how-hard', KEY: 'moving-src-which-key', 'MOD WHEEL': 'moving-src-mod-wheel',
  RANDOM: 'moving-src-chance', 'AMP ENV': 'moving-src-loudness-envelope', LANE: 'moving-src-a-step-lane', SINGER: 'moving-src-the-singer',
  'RELEASE VEL': 'moving-src-how-it-is-let-go', PRESSURE: 'moving-src-pressure', SLIDE: 'moving-src-finger-slide', BEND: 'moving-src-pitch-bend', ROD: 'moving-src-rod',
};
/** a source in plain words. src: its place in M.MOD_SRCS, or the name it has there */
function name(src) {
  const id = typeof src === 'number' ? String(M().MOD_SRCS[src]) : src, path = /^PATH (\d) (\w)$/.exec(id);
  if (path) return msg('moving-src-path', { index: +path[1], axis: path[2] });
  return NAMES[id] ? msg(NAMES[id]) : id === 'OFF' ? msg('moving-src-nothing') : id;
}
/** the same where there is only room for text, such as a list the browser draws: an LFO is a small wave and its number */
const short = src => lfo(src) >= 0 ? '\u223f ' + (lfo(src) + 1) : name(src);
/** a pitch is moved by a few cents at first, everything else by a quarter */
function first(id) {
  const u = A().modLo.unitOf({ dst: id });
  return u.unit === 'ct' ? u.unshow(10) : 25;
}
function route(to, src) {
  if (to.key) return null;
  const k = (sound(to)?.mod || []).findIndex(r => r && r.src === src && r.amt && M().destId(r.dst) === to.id);
  return k < 0 ? null : { k, r: sound(to).mod[k] };
}
/** what mod.wire is told, to join SRC to a setting. o: as wire has it */
const wiring = (to, src, o = {}) => ({ src: M().MOD_SRCS[src], dst: to.id, ...(to.key && { key: to.key }), amt: o.amt ?? first(to.id), ...(lfo(src) >= 0 && { lfo: o.lfo || {} }) });
W.S88Movers = {
  LFOS, ENVELOPES, PLAYED, OTHERS, wiring, ALL: [...LFOS, ...OTHERS], lfo, name, short, sound, route, first, uses,
  at: (place, page) => A().destAt(place, page.pad, page.t),
  wire: (to, src, o = {}) => run(to, 'mod.wire', wiring(to, src, o), o.merge),
  /** the length of the song that an LFO goes round in, by its number in the list. 0: at its own rate */
  sync: (to, k, value) => run(to, 'lfo.sync', { k, value }),
  amount: (to, k, value, merge) => run(to, 'mod.amt', { k, value }, merge),
  off: (to, k, merge) => run(to, 'mod.remove', { k }, merge),
};
})(typeof window !== 'undefined' ? window : globalThis);
