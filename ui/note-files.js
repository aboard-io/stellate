// OPENING NOTES FROM ANOTHER PROGRAM: a MIDI or MusicXML file picked or dropped on the page (ui/daw-files.js) is a new song at once, as any
// song opened, and a card says what came in, what each part plays, and what was left out. From the card its parts go into the song that was
// open instead. The reading is the command song.import (ui/os/app/note-files.js). Defines window.S88NoteFiles:
//   is(file)       whether it is one, by its name or its kind
//   open(g, file)  open it, and show the card
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, { h } = window.S88Plain, many = (n, one, more = one + 's') => n + ' ' + (n === 1 ? one : more);
const is = f => A.noteFile.names.test(f.name || '') || /^audio\/(x-)?midi?$|musicxml/.test(f.type || '');
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
/** the page at the start of the song it now has */
function show(g) { Object.assign(g.U, { t: 0, k: 0, sel: [], live: null, pad: 0 }); A.U.arrange.at = 0; C.exec('transport.locate', { bar: 0 }); g.paint(); }
async function open(g, file) {
  try {
    if (file.size > 3e7) throw new Error(file.name + ' is too big to be notes'); g.say('Reading ' + file.name);
    const old = { name: g.nice(M.song.name), full: M.song.tracks.length >= 16 }, data = b64(new Uint8Array(await file.arrayBuffer())), bring = async add => { if (g.playing()) g.play(); const r = await C.exec('song.import', { data, name: file.name, ...(add ? { add: true } : {}) }); if (!r || !r.parts) throw new Error('Stellate can’t read ' + file.name); show(g); return r; };
    const r = await bring(false); await window.S88Rooms.need('note-files.css'); card(g, file, r, old, bring);
  } catch (e) { g.say(String(e && e.message || e)); }
}
function card(g, file, r, old, bring) {
  const d = h('dialog', { class: 'pl nf-card', 'aria-label': 'What came in' }), bye = () => { d.close(); d.remove(); };
  const fill = (r, added) => d.replaceChildren(h('h2', null, added ? 'Added to ' + old.name : g.nice(M.song.name)), h('p', null, `${many(r.parts.length, 'sound')}, ${many(r.notes, 'note')}, ${many(r.bars, 'bar')}. `, h('span', null, added ? 'Undo takes them out again' : 'Undo brings ' + old.name + ' back')),
    h('ul', { class: 'nf-parts', tabindex: 0, 'aria-label': 'Sounds' }, r.parts.map(p => h('li', null, h('b', null, p.name), h('span', null, p.sound), h('i', null, many(p.notes, 'note'))))),
    r.left.length ? h('section', { class: 'nf-left' }, h('h3', null, 'Not quite the same'), h('ul', null, r.left.map(x => h('li', null, x)))) : '',
    h('div', { class: 'nf-go' }, added ? '' : h('button', { type: 'button', class: 'pl-b', 'data-k': 'nfadd', disabled: old.full, title: old.full ? old.name + ' has 16 sounds, the most there can be' : 'Its own song stays, with these sounds beside it', onclick: add }, 'Add to ' + old.name + ' instead'), h('button', { type: 'button', class: 'pl-b on', 'data-k': 'nfok', onclick: bye }, 'Done')));
  // (the song that was open is brought back first, so that adding is one step of its own)
  async function add() { for (const b of d.querySelectorAll('button')) b.disabled = true; C.exec('edit.undo'); try { fill(await bring(true), true); d.querySelector('[data-k=nfok]').focus(); } catch (e) { bye(); g.paint(); g.say('Not added. ' + (e.message || e)); } }
  d.addEventListener('cancel', e => { e.preventDefault(); bye(); }); d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { if (e.target === d) bye(); });
  fill(r, false); document.body.append(d); d.showModal(); d.querySelector('[data-k=nfok]').focus();
}
window.S88NoteFiles = { is, open };
})();
