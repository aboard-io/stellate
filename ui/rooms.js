// ROOMS DRAWN IN THE PAGE: an editor too big for the drawer takes the window, from where it was asked for, and Escape goes back out
// (ui/surface.js enter). A room is on the page's own song, with the page's helpers, in the page's look (ui/kit/plain.css, rooms.css).
// It is not in an iframe: those are the studios and labs (ui/room.html). LIST says which there are; a room's files load when it is
// first opened. The file fills in S88Rooms.made[KEY] = (el, g, id) => ({ paint, close, keys }):
//   el      an empty box, the size of the window under the bar. g: the page's helpers (ui/daw.js lend). id: the address it was opened by
//   paint   called after every change to the song, and when another sound or part is chosen
//   close   called as it goes, keys(event) before the page's own: true when it used the key
// An id is room:KEY, or anything beginning with a room's `for` (course:, spl:). Its address is #ID/in. Defines window.S88Rooms.
(function (root) {
'use strict';
const msg = window.S88L10n.t;

root.S88App.reference.open = () => root.S88Surface.page.enter('room:reference');
root.S88App.openModel = () => root.S88Surface.page.enter('room:model');
const LIST = {
  sampler: { name: 'Sampler', files: ['room-sampler.js'] },
  reference: {
    get name() { return msg('ref-title'); },
    files: ['room-reference.css', 'room-reference-audio.js', 'room-reference.js']
  },
  model: { get name() { return msg('mfr-title'); }, files: ['room-model.css', 'room-model-audio.js', 'room-model.js'] },
  remix: { get name() { return msg('rooms-remix'); }, files: ['room-remix.js'] },
  looplab: { get name() { return msg('looplab-title'); }, files: ['room-looplab.css', 'room-looplab.js'] },
  decks: { get name() { return msg('rooms-decks'); }, files: ['room-decks.js'] },
  video: { get name() { return msg('rooms-video'); }, files: ['room-video.js'] },
  export: { get name() { return msg('rooms-export'); }, files: ['room-export.js'] },
  score: { get name() { return msg('rooms-score'); }, files: ['room-score.css', 'room-score.js'] },
  // (the server's library: where a server has none, there is no such place)
  scores: { get name() { return msg('rooms-scores'); }, files: ['room-scores.js'], gone: () => !!root.S88App.scores?.missing() },
  neuron: { get name() { return msg('rooms-neuron'); }, files: ['room-neuron.js'] },
  face: { get name() { return msg('rooms-face'); }, files: ['room-face.js'] },
  recording: { get name() { return msg('rooms-recording'); }, files: ['room-recording.js'] },
  harmony: { get name() { return msg('rooms-harmony'); }, files: ['room-harmony-maps.js', 'room-harmony.js'] },
  compose: { get name() { return msg('rooms-compose'); }, files: ['room-compose.js'] },
  theory: { get name() { return msg('theory-title'); }, files: ['theory-ring.css', 'theory-ring.js', 'room-theory.js'] },
  tuning: { get name() { return msg('rooms-tuning'); }, files: ['room-tuning.js'] },
  io: { get name() { return msg('rooms-io'); }, files: ['room-io.js'] },
  script: { get name() { return msg('rooms-script'); }, files: ['room-script.js'], for: ['spl:'] },
  // (always one lesson, so it is no place of its own among the rooms)
  learn: { lessons: true, get name() { return msg('rooms-learn'); }, files: ['room-learn.js'], for: ['course:', 'learn:', 'tut:', 'tutorial:'] },
};
const loaded = new Map(), made = {};
const load = f => window.S88Later?.waits(f) ? window.S88Later.need(f) : loaded.get(f) || (loaded.set(f, new Promise((ok, no) => { const css = /\.css$/.test(f), e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = f; } else { if (/\.mjs$/.test(f)) e.type = 'module'; e.src = f; e.async = false; } e.onload = ok; e.onerror = () => { loaded.delete(f); no(new Error(window.S88L10n.t('browse-did-not-load', { name: f }))); }; (css ? document.head : document.body).append(e); })), loaded.get(f));
/** files loaded once, in order */
const need = (...files) => files.reduce((p, f) => p.then(() => load(f)), Promise.resolve(files.some(f => !window.S88Later?.waits(f) && !loaded.has(f)) && window.S88Later?.sure()));
/** the room an address means, or null */
const of = id => { const m = /^room:(\w+)/.exec(id || ''), key = m ? m[1] : Object.keys(LIST).find(k => (LIST[k].for || []).some(p => String(id).startsWith(p))); return key && LIST[key] ? { key, ...LIST[key] } : null; };
async function mount(id, el, g) { const r = of(id); if (!made[r.key]) await need(...r.files); if (!el.isConnected) return {}; /* (closed while its files came: it is not made, and takes nothing) */ if (!made[r.key]) throw new Error(msg('rooms-is-not-here-yet', { name: r.name })); return (await made[r.key](el, g, id)) || {}; }
// the ways in from the drawer: a button in the tab a room belongs to
const doors = {
  sound: [['sampler', () => 'Sampler'], ['model', () => msg('mfr-title')]],
  ...(root.S88.hosting ? { mix: [['io', () => msg('rooms-io')]] } : {})
};
for (const [tab, l] of Object.entries(doors)) root.S88Daw.plug(tab, g => (g.enter ? [{ id: 'doors', name: msg('rooms-closer'), sections: [{ fits: true, body: () => root.S88Plain.h('div', { class: 'doors' }, l.map(([key, words]) => root.S88Plain.h('button', { type: 'button', class: 'pl-b', 'data-k': 'to-' + key, onclick: () => g.enter('room:' + key) }, words()))) }] }] : []));
// ---- where one is in a room, for its address. A room that has places of its own stands up and says so, once it is there. This
// is the one way for all of them: those drawn in the page, and the studios, labs and racks, whose frame has this same object.
//   S88Rooms.stand({ view(), go(view), shows() })
//   view()    where it is, in a few letters: a step of a lesson, a preset, a record. '' says nothing
//   go(view)  goes there. It is called at once if the address had a view, and again if another address of the room is followed
//   shows()   the id of what it shows, where it can move on to a thing that has an address of its own (rack:eurorack-acid)
let standing = null, wanted = '';
const quiet = f => { try { return f() || ''; } catch (e) { window.S88Faults.warn('', e); return ''; } };
const at = {
  stand(q) { standing = q; const to = wanted; wanted = ''; if (to || q.bare) at.go(to); },
  /** a room is opened, with this view asked for; or it has gone */
  opened(view) { standing = null; wanted = view; },
  go(view) { if (!view && !standing?.bare) return; if (standing?.go) quiet(() => { standing.go(view); }); else wanted = view; },
  view: () => standing?.view ? quiet(standing.view) : '',
  shows: () => standing?.shows ? quiet(standing.shows) : '',
};
/** the name at the top of a room's own bar, but not where it is the name that the shell has already written over it */
let heading = '';
const same = (/** @type {string} */ a, /** @type {string} */ b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const title = (/** @type {string} */ words) => same(words, heading) ? '' : root.S88Plain.h('h2', null, words);
/** a bar whose tools stand two to a line on a phone (.rbar.pairs in ui/room.css): the one left over has the line */
const pairs = (/** @type {HTMLElement} */ bar) => {
  bar.querySelector('.instrument-name')?.classList.add('whole');
  const all = [...bar.children].filter(e => !e.matches('.sp, [hidden], input[type=file]')), halves = all.filter(e => !e.matches('.whole:not(.odd), h2'));
  for (const e of halves) e.classList.remove('whole', 'odd');
  if (halves.length % 2) halves[halves.length - 1].classList.add('whole', 'odd');
};
root.S88Rooms = { title, pairs, under: (/** @type {string} */ words) => { heading = words; }, LIST, made, of, need, mount, ...at };
})(window);
