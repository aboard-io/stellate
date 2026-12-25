// WHAT THE PARTS SHARED WITH OTHER PAGES ASK OF THE PAGE THEY ARE IN: to play, to say something, to draw again, to open an instrument.
// The plane's answers (ui/surface.js); a room gets them with the rest it borrows (ui/room.html). Defines window.S88SplHome.
// On a site of its own the page is kept offline too (sw.js), and says when a newer one is ready.
(function () {
'use strict';
const C = window.S88C, page = () => window.S88Surface.page, g = () => page().g;
const does = {
  toggle_play: () => g().play(),
  open_instrument: a => { g().U.t = a.track; page().enter('room:face'); },
  /** a line of its own for a knob of the instrument, in Movement */
  add_auto_lane: a => { const p = a.host; if (p && C.exec('auto.add', { track: a.track, param: p.id, label: p.label, lo: p.lo, hi: p.hi, name: g().nice(window.S88.song.tracks[a.track].name) + ' ' + p.label })) { g().U.t = a.track; g().U.tab = 'moves'; g().paint(); g().say(p.label + ' has a line in Movement'); } },
};
window.S88SplHome = {
  act: a => (does[a.do] ? does[a.do](a) : console.warn('The page has no', a.do)),
  command: (id, args, how) => C.exec(id, args, how), toast: t => g().say(t), render: () => g().paint(),
  get barNow() { return g().playing() ? g().barNow() : 0; },
  ui: { get ready() { return window.S88Surface.whole; }, get active_track() { return g().U.t; }, get loop() { const u = g().U; if (!u.loop) return null; let at = 0; for (const [k, x] of window.S88.song.sections.entries()) { const n = (x.bars || 4) * (x.repeat || 1); if (k === u.k) return { start_bar: at, end_bar: at + n }; at += n; } return null; }, get vid_sel_scene() { return g().U.scene || 0; } },
};

/** a question over the page, answered with its button, Return or Escape: yes(answer) when it is agreed to */
function question(q, yes, line) {
  const { h } = window.S88Plain, was = document.activeElement, field = line && h('input', { class: 'pl-in', 'aria-label': q.title || 'Name', value: q.value || '', maxlength: q.max || 64, autofocus: true });
  const box = h('dialog', { class: 'pl-ask', 'aria-label': q.title || 'A question' }, h('form', { method: 'dialog', onsubmit: ev => { ev.preventDefault(); const v = line ? field.value.trim() : true; if (line && !v) return; box.close(); yes(line && q.upper ? v.toUpperCase() : v); } },
    h('h2', null, g().nice(q.title || 'Are you sure?')), q.text && h('p', null, q.text), field, h('div', null, h('button', { type: 'button', class: 'pl-b', onclick: () => box.close() }, 'Cancel'), h('button', { class: 'pl-b pl-go', autofocus: !line }, g().nice(q.ok || (line ? 'Save' : 'OK'))))));
  box.addEventListener('close', () => { box.remove(); if (was && was.isConnected) was.focus(); }); box.addEventListener('keydown', ev => ev.stopPropagation()); document.querySelector('.pl').append(box); box.showModal(); if (field) field.select();
}
let frame = 0;
// (what the commands ask of the page showing them: ui/os/host/host.js)
window.S88Host.use({
  say: t => g().say(t), frame: () => ++frame, confirm: (q, yes) => question(q || {}, yes), prompt: (q, answer) => question(q || {}, answer, true),
  download: (name, bytes, mime) => { const url = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' })), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true; },
  go: key => { if (/^#/.test(key)) { location.hash = key; return; } const tab = { mix: 'effects', fx: 'mix', mod: 'moves', sound: 'sound', notes: 'notes', chords: 'chords', song: 'mix', video: 'video' }[String(key).toLowerCase()]; if (tab) { g().U.tab = tab; g().U.shut = false; g().paint(); } },
});

/** Ask for the offline copy once the page is up: it fetches everything, so the sounds go first. Not in the apps or a plug-in, which have their own files */
async function offline() {
  const workers = navigator.serviceWorker, build = document.documentElement.dataset.build, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (window.__JUCE__ || window.top !== window || !workers || !(location.protocol === 'https:' || local)) return;
  if (build !== 'dev') {
    workers.addEventListener('message', e => { if (e.source !== workers.controller || !e.data || e.data.type !== 'stellate.build' || e.data.version === build) return; document.title = 'Stellate · Update ready'; g().say('A newer Stellate is ready. Reload to use it'); });
    const ask = () => workers.controller && workers.controller.postMessage('stellate.build'); workers.addEventListener('controllerchange', ask); ask();
  }
  try { await window.S88.ready; if (window.S88Web && window.S88Web.banks) await window.S88Web.banks(); await workers.register('sw.js?editor=1', { updateViaCache: 'none' }); } catch (e) { console.info('No offline copy here (' + (e && e.message || e) + ')'); }
}
window.S88Offline = offline;
})();

// First visit and return visits both use the Surface and its normal addresses.
(function (root) {
'use strict';
const key = 's88.surface.last.v1', surface = () => root.S88Surface;
let dialog, save;
function prepare(g) {
  let last;
  try { last = JSON.parse(localStorage.getItem(key)); } catch { /* storage is optional */ }
  const link = location.hash.slice(1), demo = new URLSearchParams(location.search).get('demo') === 'river';
  const first = !demo && !link && !last && !root.S88Daw.hasDraft && !root.__JUCE__;
  const resume = last && !demo && (!link || last.address === link) &&
    (last.song === root.S88.song.id || (!root.S88Daw.hasDraft && last.empty));
  const address = link || (resume && last.address) || '';
  const u = g.U;
  if (resume) {
    if (Number.isInteger(last.t) && root.S88.song.tracks[last.t]) u.t = last.t;
    if (Number.isInteger(last.k) && root.S88.song.sections[last.k]) u.k = last.k;
    if (['sound','notes','effects','chords','mix','moves','video'].includes(last.tab)) u.tab = last.tab;
    if (last.small === (innerWidth < 700)) u.shut = !!last.shut;
    if (address) history.replaceState(null, '', '#' + address);
  }
  save = () => {
    if (dialog?.open) return;
    const at = surface().mapped && !location.hash.startsWith('#map') ? 'map' : location.hash.slice(1);
    if (/^[sp]=/.test(at)) return; // A shared song is a one-time import.
    const finder = surface().finder, lesson = root.S88TutorialCard?.now;
    const value = { address: at, song: root.S88.song.id, empty: !root.S88Daw.hasDraft && !root.S88Doc.canUndo(), t:u.t, k:u.k, tab:u.tab, shut:u.shut,
      small:innerWidth < 700, shelf:finder.shut ? null : finder.at,
      lesson:lesson?.phase === 'step' && !surface().room ? lesson.id : null };
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ }
  };
  return { address, ready() {
    if (first) show();
    else if (resume) {
      if (last.shelf != null && surface().finder.shut && !surface().mapped) g.find(last.shelf);
      if (last.lesson && g.browse.get('tut:' + last.lesson)) g.enter('tut:' + last.lesson);
    }
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  }};
}

// Small, silent diagrams of the choices, drawn at the size of the button.
function drawing(kind) {
  const times = (n, f) => Array.from({length:n}, (_,i) => f(i)).join('');
  const rect = (x,y,w,h,c='currentColor') => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+c+'"/>';
  const art = {
    drop: () => times(22,i => { const d = i<10 ? 8+i*2 : i<13 ? 2 : 35-(i%3)*8; return rect(5+i*6,42-d,4,d*2,i<13?'#ffe6ad':'#202120'); }),
    dance: () => times(3,i=>'<g transform="translate('+(32+i*36)+' '+(42+Math.cos(i*3)*7)+') rotate(-22)"><ellipse rx="17" ry="26" fill="none" stroke="currentColor" stroke-width="2"/><circle r="'+(i===0?11:6)+'" fill="currentColor"/></g>'),
    keys: () => times(9,i=>rect(7+i*14,13,12,58,'#fffae5')) + [0,1,3,4,5,7,8].map(i=>rect(16+i*14,12,8,35)).join(''),
    orbit: () => times(7,i=>'<ellipse cx="70" cy="42" rx="54" ry="18" transform="rotate('+(i*6-18)+' 70 42)" fill="none" stroke="currentColor" stroke-width="1.8"/>')+'<circle cx="70" cy="42" r="9" fill="#fff4cc"/>',
    bars: () => times(4,i=>rect(12+i*30,56-i*12,25,9)),
    ear: () => times(7,i=>'<circle cx="70" cy="42" r="'+(i*5+2)+'" stroke="currentColor" stroke-width="2" fill="none"/>'),
    form: () => times(3,i=>rect(15+i*38,18+(i%2)*13,33,48-(i%2)*26)),
    reel: () => times(2,i=>'<circle cx="'+(43+54*i)+'" cy="42" r="24" fill="none" stroke="currentColor" stroke-width="6"/>')+rect(43,63,54,6),
    film: () => rect(18,10,104,64)+times(6,i=>rect(23+16*i,15,8,6,'white')+rect(23+16*i,63,8,6,'white'))+'<path d="M61 27L86 42L61 57Z" fill="white"/>',
    plus: () => rect(43,39,54,6)+rect(67,15,6,54),
    drum: () => times(4,i=>times(3,j=>rect(24+i*24,9+j*23,19,19,(i+j)%3?'currentColor':'#fffcdf'))),
  };
  return '<svg viewBox="0 0 140 84" aria-hidden="true">'+art[kind]()+'</svg>';
}
async function example() {
  const g = surface().page.g;
  try {
    const response = await fetch('songs/river.json');
    if (!response.ok) throw Error();
    const song = await response.json();
    if (!g.openSong(song)) return;
    const voice = song.tracks.findIndex(t=>t.mode===4 && t.clips?.length);
    g.U.t = Math.max(0,voice); g.U.tab = 'sound'; g.paint();
    save();
  } catch { g.say('River could not be opened. Try again from the song menu.'); }
}
function show() {
  if (dialog?.open) return;
  const { h } = root.S88Plain, page = surface(), g = page.page.g;
  const count = g.browse.shelves.find(s=>s.id==='genres').families.reduce((n,f)=>n+f.items.length,0);
  const go = id => {
    dialog.close(); dialog.remove(); dialog = null;
    if (id) {
      root.S88TutorialCard?.close();
      page.page.leave();
      page.go(false, '');
      if (!page.finder.shut) page.finder.close();
      page.finder.put(null);
      if (id === 'example') return example();
      if (id === 'blank') { g.openSong(g.blankSong()); g.U.tab='notes'; g.U.shut=false; g.paint(); }
      else if (id.startsWith('library/')) g.find(id.slice(8));
      else g.enter(id);
    }
    save();
  };
  const button = (text, id) => h('button',{type:'button',onclick:()=>go(id)},text);
  function group(title,more,shelf,rows) {
    return h('section',{'aria-label':title},h('header',null,h('h2',null,title),button(more+' →','library/'+shelf)),
      h('div',{class:'start-list'},rows.map(([id,art,color,title,desc])=>
        h('button',{type:'button',class:'start-choice',onclick:()=>go(id)},
          h('span',{class:'start-art',style:{background:color},html:drawing(art)}),
          h('span',null,h('strong',null,title),h('small',null,desc)),h('i',{'aria-hidden':'true'},'›')))));
  }
  function switchTo(selected) {
    dialog.dataset.side = selected;
    for (const b of dialog.querySelectorAll('.start-switch button')) {
      b.setAttribute('aria-pressed',String(b.dataset.path === selected));
    }
  }
  dialog = h('dialog',{class:'s88-start','aria-label':'Learn or compose',onkeydown:e=>e.stopPropagation(),
    oncancel:e=>{e.preventDefault();go();}},
    h('div',{class:'start-inner'},
      h('header',{class:'start-head'},h('b',{tabindex:'-1',autofocus:true},'STELLATE ',h('em',null,'88')),h('div',null,button('Open a default song','example'),button(root.S88Daw.hasDraft || root.S88Doc.canUndo() ? 'Back to '+g.nice(root.S88.song.name)+' →' : 'Open editor →'))),
      h('nav',{class:'start-switch','aria-label':'Choose a path'},['Learn','Compose'].map(label =>
        h('button',{type:'button','data-path':label,onclick:()=>switchTo(label)},label,label==='Compose' && h('small',null,count+' genres')))),
      h('main',null,
        group('Learn','All lessons','learn',[
          ['learn:first','keys','#97dbc3','Write my first song','Choose a genre. Start with one note and write your own melody, chords and bass.'],
          ['learn:notation','bars','#abcfee','Read music','Learn the staff one note at a time. Take short quizzes on pitch, rhythm and chords.'],
          ['learn:sight','keys','#a7dcca','Piano sight-reading','Play a moving score on your MIDI keyboard, one hand at a time or together.'],
          ['learn:notebook','keys','#f8d791','Anna Magdalena Bach','Choose a dance, a chorale or a partita from the 1725 notebook.'],
          ['learn:hanon','bars','#d4c4f6','Hanon exercises','All 60 exercises. Practise one hand at a time, then put them together.'],
          ['learn:theory','plus','#f7ce5e','Build a chord','Start with two notes. Try thirds, triads, inversions and sevenths.'],
          ['learn:chords','orbit','#d4c4f6','How chords work','Hear what makes a chord feel like home.'],
          ['course:counterpoint','bars','#abcfee','Learn counterpoint','Give a second melody a voice of its own.'],
          ['tut:drop','drop','#fb774e','Make a big drop','Build a club beat, take away the bass and bring it back.'],
          ['tut:bigger','bars','#ffb36a','Make the drop much bigger','Part 2 · Add Dropify, a beat of silence and a chord that hits with the bass.'],
          ['tut:minuet','dance','#d4c4f6','Write a minuet','Count in three with harpsichord, strings and cello.'],
          ['tut:acid','drum','#f7ce5e','Make an acid house groove','Add a sliding bass line to a drum beat.'],
          ['tut:return','form','#a7dcca','Shape a song','Turn two notes into three sections.'],
          ['learn:ear','ear','#abcfee','Train your ear','Listen and see what you can recognize.'],
          ['tut:mirror','film','#f4b6b0','Make a music video','Give a song its first moving picture.']
        ]),
        group('Compose','Open a song','songs',[
          ['room:compose','keys','#649fdc','Compose in '+count+' genres','From house to a string quartet. Pick a style, shape the sound and hear your song.'],
          ['room:compose?idea=1','bars','#a7dcca','Start with a few notes','Draw a short idea and try different answers.'],
          ['room:compose?genre=MINUET','orbit','#ffcf62','Explore a minuet','Hear a version and change it before you keep it.'],
          ['room:compose?genre=HOUSE','drum','#f4b6b0','Start a house track','Shape the groove and hear the whole band.'],
          ['lab:tape-table','reel','#d4c4f6','Play with tape loops','Move the tape and listen to the sound change.'],
          ['blank','plus','#c4d8ed','Start from scratch','Open an empty song in the note editor.']
        ])),
      h('footer',null,'Come back here from the song menu. Your next visit opens where you left off.')));
  switchTo('Learn');
  document.body.append(dialog); dialog.showModal();
}
root.S88Start = {prepare,show,example};
})(window);
