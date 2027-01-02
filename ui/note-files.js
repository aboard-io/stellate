// OPENING NOTES FROM ANOTHER PROGRAM: a MIDI or MusicXML file picked or dropped on the page (ui/daw-files.js) is a new song at once, as any
// song opened, and a card says what came in, what each part plays, and what was left out. From the card its parts go into the song that was
// open instead. The reading is the command song.import (ui/os/app/note-files.js). Defines window.S88NoteFiles:
//   is(file)       whether it is one, by its name or its kind
//   open(g, file)  open it, and show the card
(function () {
'use strict';
const msg = (window.S88L10n || require('./lib/l10n/index.js')).t;
const M = window.S88, A = window.S88App, C = window.S88C, { h } = window.S88Plain;
const is = f => A.noteFile.names.test(f.name || '') || /^audio\/(x-)?midi?$|musicxml/.test(f.type || '');
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
/** the page at the start of the song it now has, with no room over it */
function show(g) { g.leave?.(); Object.assign(g.U, { t: 0, k: 0, sel: [], live: null, pad: 0 }); C.front({ section: 0 }); C.exec('transport.locate', { bar: 0 }); g.paint(); }
async function open(g, file) {
  try {
    if (file.size > 3e7) throw new Error(msg('note-files-too-big', { file: file.name })); g.say(msg('note-files-reading',{file:file.name}));
    const old = { name: g.nice(M.song.name), full: M.song.tracks.length >= 16 }, data = b64(new Uint8Array(await file.arrayBuffer())), bring = async add => { if (g.playing()) g.play(); const r = await C.exec('song.import', { data, name: file.name, ...(add ? { add: true } : {}) }); if (!r || !r.parts) throw new Error(msg('note-files-cannot-read', { file: file.name })); show(g); return r; };
    const r = await bring(false); await window.S88Rooms.need('note-files.css'); card(g, file, r, old, bring);
  } catch (e) { g.say(String(e && e.message || e)); }
}
function card(g, file, r, old, bring) {
  const d = h('dialog', { class: 'pl nf-card', 'aria-label': msg('note-files-what-came-in') }), bye = () => { d.close(); d.remove(); };
  const fill = (r, added) => d.replaceChildren(h('h2', null, added ? msg('note-files-added-to',{song:old.name}) : g.nice(M.song.name)), h('p', null, msg('note-files-counts', { sounds: r.parts.length, notes: r.notes, bars: r.bars }), h('span', null, added ? msg('note-files-undo-takes-them-out-again') : msg('note-files-undo-brings-back',{song:old.name}))),
    h('ul', { class: 'nf-parts', tabindex: 0, 'aria-label': msg('note-files-sounds') }, r.parts.map(p => h('li', null, h('b', null, p.name), h('span', null, p.sound), h('i', null, msg('count-notes', { count: p.notes }))))),
    r.left.length ? h('section', { class: 'nf-left' }, h('h3', null, msg('note-files-not-quite-the-same')), h('ul', null, r.left.map(x => h('li', null, x)))) : '',
    h('div', { class: 'nf-go' }, added ? '' : h('button', { type: 'button', class: 'pl-b', 'data-k': 'nfadd', disabled: old.full, title: old.full ? msg('note-files-full',{song:old.name,count:16}) : msg('note-files-its-own-song-stays-with-these'), onclick: add }, msg('note-files-add-instead',{song:old.name})), h('button', { type: 'button', class: 'pl-b on', 'data-k': 'nfok', onclick: bye }, msg('app-done'))));
  // (the song that was open is brought back first, so that adding is one step of its own)
  async function add() { for (const b of d.querySelectorAll('button')) b.disabled = true; C.exec('edit.undo'); try { fill(await bring(true), true); d.querySelector('[data-k=nfok]').focus(); } catch (e) { bye(); g.paint(); g.say(msg('note-files-not-added',{reason:String(e.message || e)})); } }
  d.addEventListener('cancel', e => { e.preventDefault(); bye(); }); d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { if (e.target === d) bye(); });
  fill(r, false); document.body.append(d); d.showModal(); d.querySelector('[data-k=nfok]').focus();
}
window.S88NoteFiles = { is, open };
})();
