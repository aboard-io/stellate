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
const LIST = {
  remix: { name: 'Remix', files: ['room-remix.js'] },
  decks: { name: 'Decks', files: ['room-decks.js'] },
  video: { name: 'Video', files: ['room-video.js'] },
  export: { name: 'Export', files: ['room-export.js'] },
  score: { name: 'Score', files: ['room-score.js'] },
  neuron: { name: 'NEURON', files: ['room-neuron.js'] },
  face: { name: 'Instrument', files: ['room-face.js'] },
  recording: { name: 'Recording', files: ['room-recording.js'] },
  harmony: { name: 'Chords', files: ['room-harmony.js'] },
  compose: { name: 'Compose', files: ['room-compose.js'] },
  tuning: { name: 'Tuning', files: ['room-tuning.js'] },
  io: { name: 'I/O Patchbay', files: ['room-io.js'] },
  script: { name: 'Script', files: ['room-script.js'], for: ['spl:'] },
  learn: { name: 'Learn', files: ['room-learn.js'], for: ['course:', 'learn:', 'tut:', 'tutorial:'] },
};
const loaded = new Map(), made = {};
const load = f => loaded.get(f) || (loaded.set(f, new Promise((ok, no) => { const css = /\.css$/.test(f), e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = f; } else { e.src = f; e.async = false; } e.onload = ok; e.onerror = () => { loaded.delete(f); no(new Error(f + ' did not load')); }; (css ? document.head : document.body).append(e); })), loaded.get(f));
/** files loaded once, in order */
const need = (...files) => files.reduce((p, f) => p.then(() => load(f)), Promise.resolve());
/** the room an address means, or null */
const of = id => { const m = /^room:(\w+)/.exec(id || ''), key = m ? m[1] : Object.keys(LIST).find(k => (LIST[k].for || []).some(p => String(id).startsWith(p))); return key && LIST[key] ? { key, ...LIST[key] } : null; };
async function mount(id, el, g) { const r = of(id); if (!made[r.key]) await need(...r.files); if (!made[r.key]) throw new Error(r.name + ' is not here yet'); return (await made[r.key](el, g, id)) || {}; }
// the ways in from the drawer: a button in the tab a room belongs to
const doors = { chords: [['harmony', 'All the chords'], ['tuning', 'Tuning']], ...(root.S88.hosting ? { mix: [['io', 'I/O Patchbay']] } : {}) };
for (const [tab, l] of Object.entries(doors)) root.S88Daw.plug(tab, g => (g.enter ? [{ id: 'doors', name: 'Closer', sections: [{ body: () => root.S88Plain.h('div', { class: 'doors' }, l.map(([key, words]) => root.S88Plain.h('button', { type: 'button', class: 'pl-b', 'data-k': 'to-' + key, onclick: () => g.enter('room:' + key) }, words))) }] }] : []));
root.S88Rooms = { LIST, made, of, need, mount };
})(window);
