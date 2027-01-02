// WHAT THE PARTS SHARED WITH OTHER PAGES ASK OF THE PAGE THEY ARE IN: to play, to say something, to draw again, to open an instrument.
// The plane's answers (ui/surface.js); a room gets them with the rest it borrows (ui/room.html). Defines window.S88SplHome.
// On a site of its own the page is kept offline too (sw.js), and says when a newer one is ready.
(function () {
'use strict';
const msg = window.S88L10n.t;
const C = window.S88C, page = () => window.S88Surface.page, g = () => page().g;
const does = {
  toggle_play: () => g().play(),
  open_instrument: a => { g().U.t = a.track; page().enter('room:face'); },
  /** a line of its own for a knob of the instrument, in Movement */
  add_auto_lane: a => { const p = a.host; if (p && C.exec('auto.add', { track: a.track, param: p.id, label: p.label, lo: p.lo, hi: p.hi, name: g().nice(window.S88.song.tracks[a.track].name) + ' ' + p.label })) { g().U.t = a.track; g().U.tab = 'lines'; g().U.shut = false; g().paint(); g().say(msg('app-has-a-line-in-movement', { name: p.label })); } },
};
window.S88SplHome = {
  act: a => (does[a.do] ? does[a.do](a) : window.S88Faults.warn('the page has no ' + a.do)),
  command: (id, args, how) => C.exec(id, args, how), toast: t => g().say(t), render: () => g().paint(),
  get barNow() { return g().playing() ? g().barNow() : 0; },
  ui: { get ready() { return window.S88Surface.whole; }, get active_track() { return g().U.t; }, get loop() { const u = g().U; if (!u.loop) return null; let at = 0; for (const [k, x] of window.S88.song.sections.entries()) { const n = (x.bars || 4) * (x.repeat || 1); if (k === u.k) return { start_bar: at, end_bar: at + n }; at += n; } return null; }, get vid_sel_scene() { return g().U.scene || 0; } },
};

/** a question over the page, answered with its button, Return or Escape: yes(answer) when it is agreed to */
function question(q, yes, line) {
  const { h } = window.S88Plain, was = document.activeElement, field = line && h('input', { class: 'pl-in', 'aria-label': q.title || msg('app-name'), value: q.value || '', maxlength: q.max || 64, autofocus: true });
  const box = h('dialog', { class: 'pl-ask', 'aria-label': q.title || msg('app-a-question') }, h('form', { method: 'dialog', onsubmit: ev => { ev.preventDefault(); const v = line ? field.value.trim() : true; if (line && !v) return; box.close(); void Promise.resolve(yes(line && q.upper ? v.toUpperCase() : v)).then(() => g().paint()); } },
    h('h2', null, g().nice(q.title || msg('app-are-you-sure'))), q.text && h('p', null, q.text), field, h('div', null, h('button', { type: 'button', class: 'pl-b', onclick: () => box.close() }, msg('app-cancel')), h('button', { class: 'pl-b pl-go', autofocus: !line }, g().nice(q.ok || (line ? msg('app-save') : msg('app-ok')))))));
  box.addEventListener('close', () => { box.remove(); if (was && was.isConnected) was.focus(); }); box.addEventListener('keydown', ev => ev.stopPropagation()); document.querySelector('.pl').append(box); box.showModal(); if (field) field.select();
}
let frame = 0;
/** where each place a command can name (ui/os/app/pages.js) is on this page: a tab of the editor @type {Record<string, string>} */
const TABS = { notes: 'notes', chords: 'chords', sound: 'sound', design: 'sound', table: 'sound', mod: 'sound', mix: 'mix', fx: 'effects', vid: 'video', video: 'video' };
// (what the commands ask of the page showing them: ui/os/host/host.js)
window.S88Host.use({
  pictures: () => /** @type {any} */ (window).S88Vision,
  picturePanel: (slot,focus) => /** @type {any} */ (window).S88PictureBay.open(slot,focus),
  // (what the opening itself has to say waits until there is a page to say it on)
  say: t => { const page = g(); if (page) page.say(t); else void window.S88Loading?.opened.then(() => g()?.say(t)); },
  frame: () => ++frame, confirm: (q, yes) => question(q || {}, yes), prompt: (q, answer) => question(q || {}, answer, true),
  download: (name, bytes, mime) => { const url = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' })), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true; },
  go: key => {
    if (/^#/.test(key)) { location.hash = key; return; }
    const k = String(key).toLowerCase(), nav = window.S88App.nav, tab = TABS[k];
    if (k === 'table') g().U.t = window.S88State.U.track; // (its cube is a track's: the one the command chose)
    if (tab) { g().U.tab = tab; g().U.shut = false; g().paint(); return; }
    if (k === 'arrange' || k === 'song') nav.song();
    if (k === 'studios' || k === 'files') { nav.song(); nav.library(k === 'files' ? 'songs' : k); }
  },
});

/** The site has a newer release than this page: said until it is put away, and again when something is wanted that this page can no longer
 * have. What plays goes on. The song is kept as it is now, and the reload opens it where it was */
let shown = /** @type {HTMLElement | null} */ (null), away = -1e9;
function newer() {
  document.title = msg('app-title-update-ready');
  dispatchEvent(new Event('s88newer'));
  if (shown?.isConnected || performance.now() - away < 3000) return;
  const { h } = window.S88Plain, words = msg('app-a-newer-one-is-ready');
  shown = h('div', { class: 'say alone newer', onclick: () => { shown?.remove(); away = performance.now(); } }, h('span', null, words),
    h('button', { type: 'button', class: 'pl-b', onclick: ev => { ev.stopPropagation(); location.reload(); } }, msg('app-reload')));
  document.body.append(shown); window.S88Keymaps?.announce(words);
}
if (window.S88Later) window.S88Later.onNewer = newer;

/** Ask for the offline copy once the page is up: it fetches everything, so the sounds go first. Not in the apps or a plug-in, which have their own files */
async function offline() {
  const workers = navigator.serviceWorker, build = document.documentElement.dataset.build, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (window.__S88_APP__ || window.top !== window || !workers || !(location.protocol === 'https:' || local)) return;
  if (build !== 'dev') {
    workers.addEventListener('message', e => { if (e.source !== workers.controller || !e.data || e.data.type !== 'stellate.build' || e.data.version === build) return; window.S88Later.newer(); });
    const ask = () => workers.controller && workers.controller.postMessage('stellate.build'); workers.addEventListener('controllerchange', ask); ask();
  }
  try { await window.S88.ready; if (window.S88Web && window.S88Web.banks) await window.S88Web.banks(); await workers.register('sw.js?editor=1', { updateViaCache: 'none' }); } catch { /* no offline copy here, as in a private window: nothing else is lost by it */ }
}
window.S88Offline = offline;
})();

// First visit and return visits both use the Surface and its normal addresses.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const key = 's88.surface.last.v1', surface = () => root.S88Surface;
let dialog, save;
function prepare(g) {
  let last;
  try { last = JSON.parse(localStorage.getItem(key)); } catch { /* storage is optional */ }
  const link = location.hash.slice(1), demo = new URLSearchParams(location.search).get('demo') === 'river';
  const first = !demo && !link && !last && !root.S88Daw.hasDraft && !root.__S88_APP__;
  const resume = last && !demo && (!link || last.address === link) &&
    (last.song === root.S88.song.id || (!root.S88Daw.hasDraft && last.empty));
  const address = link || (resume && last.address) || '';
  const u = g.U;
  if (resume) {
    if (Number.isInteger(last.t) && root.S88.song.tracks[last.t]) u.t = last.t;
    if (Number.isInteger(last.k) && root.S88.song.sections[last.k]) u.k = last.k;
    if (last.tab === 'mods') u.tab = 'sound';
    else if (['sound','notes','effects','chords','mix','video','lines'].includes(last.tab)) u.tab = last.tab;
    if (last.small === (innerWidth < 700)) u.shut = !!last.shut;
    if (address) history.replaceState(null, '', '#' + address);
  }
  save = () => {
    if (dialog?.open) return;
    const at = location.hash.slice(1);
    if (/^[sp]=/.test(at)) return; // A shared song is a one-time import.
    const finder = surface().finder, lesson = root.S88TutorialCard?.now;
    const value = { address: at, song: root.S88.song.id, empty: !root.S88Daw.hasDraft && !root.S88Doc.canUndo(), t:u.t, k:u.k, tab:u.tab, shut:u.shut,
      shell: /map/.test(surface().app.shell.name) ? 'map' : 'classic', small:innerWidth < 700, shelf:finder.shut ? null : finder.at,
      lesson:lesson?.phase === 'step' && !surface().room ? lesson.id : null };
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ }
  };
  return { address, map: !!resume && last.shell === 'map', ready() {
    if (first) show();
    else if (resume) {
      if (last.shelf != null && surface().finder.shut) g.find(last.shelf);
      if (last.lesson) g.browse.ready().then(() => { if (g.browse.get('tut:' + last.lesson)) g.enter('tut:' + last.lesson); }).catch(() => {});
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
  } catch { g.say(msg('start-example-did-not-open')); }
}
function show() {
  if (dialog?.open) return;
  const { h } = root.S88Plain, page = surface(), g = page.page.g;
  const count = root.S88Drawers.list('genres').length; // (by the list: what composes them waits until it is used)
  const go = id => {
    dialog.close(); dialog.remove(); dialog = null;
    if (id) {
      root.S88TutorialCard?.close();
      page.page.leave();
      root.S88C.exec('go.song', {});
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
    return h('section',{'aria-label':title},h('header',null,h('h2',null,title),button(msg('start-onward', { what: more }),'library/'+shelf)),
      h('div',{class:'start-list'},rows.map(choice)));
  }
  function choice(row) {
    if (typeof row === 'string') return h('h3',null,row); // (a folder of the Library, by its name)
    const [id,art,color,title,desc] = row;
    return h('button',{type:'button',class:'start-choice',onclick:()=>go(id)},
      h('span',{class:'start-art',style:{background:color},html:drawing(art)}),
      h('span',null,h('strong',null,title),h('small',null,desc)),h('i',{'aria-hidden':'true'},'›'));
  }
  function switchTo(selected) {
    dialog.dataset.side = selected;
    for (const b of dialog.querySelectorAll('.start-switch button')) {
      b.setAttribute('aria-pressed',String(b.dataset.path === selected));
    }
  }
  dialog = h('dialog',{class:'s88-start','aria-label':msg('start-learn-or-compose'),onkeydown:e=>e.stopPropagation(),
    oncancel:e=>{e.preventDefault();go();}},
    h('div',{class:'start-inner'},
      h('header',{class:'start-head'},h('b',{tabindex:'-1',autofocus:true},msg('app-title')),h('div',null,button(msg('start-open-the-example'),'example'),button(root.S88Daw.hasDraft || root.S88Doc.canUndo() ? msg('start-back-to', { name: g.nice(root.S88.song.name) }) : msg('start-open-the-editor')), root.S88Feedback.buttons())),
      h('nav',{class:'start-switch','aria-label':msg('start-choose-a-path')},[['Learn',msg('start-learn')],['Compose',msg('start-compose')]].map(([path,label]) =>
        h('button',{type:'button','data-path':path,onclick:()=>switchTo(path)},label,path==='Compose' && h('small',null,msg('start-count-genres', { count }))))),
      h('main',null,
        // (in the order of the Library's folders of Learn, ui/kit/shelf.js)
        group(msg('start-learn'),msg('start-all-lessons'),'learn',[
          msg('folder-start-here'),
          ['learn:first','keys','#97dbc3',msg('start-first'),msg('start-first-about')],
          ['tut:minuet','dance','#d4c4f6',msg('start-minuet'),msg('start-minuet-about')],
          ['tut:acid','drum','#f7ce5e',msg('start-acid'),msg('start-acid-about')],
          ['tut:return','form','#a7dcca',msg('start-return'),msg('start-return-about')],
          ['tut:drop','drop','#fb774e',msg('start-drop'),msg('start-drop-about')],
          ['tut:bigger','bars','#ffb36a',msg('start-bigger'),msg('start-bigger-about')],
          ['tut:mirror','film','#f4b6b0',msg('start-mirror'),msg('start-mirror-about')],
          msg('folder-read-and-play'),
          ['learn:notation','bars','#abcfee',msg('start-notation'),msg('start-notation-about')],
          ['learn:sight','keys','#a7dcca',msg('start-sight'),msg('start-sight-about')],
          ['learn:notebook','keys','#f8d791',msg('start-notebook'),msg('start-notebook-about')],
          ['learn:hanon','bars','#d4c4f6',msg('start-hanon'),msg('start-hanon-about')],
          msg('folder-music-theory'),
          ['learn:ear','ear','#abcfee',msg('start-ear'),msg('start-ear-about')],
          ['learn:theory','plus','#f7ce5e',msg('start-theory'),msg('start-theory-about')],
          ['learn:chords','orbit','#d4c4f6',msg('start-chords'),msg('start-chords-about')],
          ['course:counterpoint','bars','#abcfee',msg('start-counterpoint'),msg('start-counterpoint-about')]
        ]),
        group(msg('start-compose'),msg('start-open-a-song'),'songs',[
          ['lab:playground','orbit','#9be0d6',msg('pg-title'),msg('pg-about')],
          ['lab:genre-studio','ear','#ffcf62',msg('gs-title'),msg('gs-about')],
          ['room:compose','keys','#649fdc',msg('start-compose-in', { count }),msg('start-compose-in-about')],
          ['room:compose?world=1','orbit','#d4c4f6',msg('compose-world'),msg('start-world-about')],
          ['room:compose?idea=1','bars','#a7dcca',msg('start-compose-idea-1'),msg('start-compose-idea-1-about')],
          ['room:compose?genre=MINUET','orbit','#ffcf62',msg('start-compose-genre-minuet'),msg('start-compose-genre-minuet-about')],
          ['room:compose?genre=HOUSE','drum','#f4b6b0',msg('start-compose-genre-house'),msg('start-compose-genre-house-about')],
          ['room','reel','#d4c4f6',msg('start-tape-table'),msg('start-tape-table-about')],
          ['blank','plus','#c4d8ed',msg('start-blank'),msg('start-blank-about')]
        ])),
      h('footer',null,msg('start-come-back-here'))));
  const opened = dialog, { scores } = root.S88App;
  Promise.all([scores.builtIn(), scores.check()]).then(([own]) => {
    opened.querySelectorAll('section .start-list')[1]?.children[0].after(choice(['room:scores','bars','#a7dcca',msg('rooms-scores'),msg('scores-count', { count: scores.count(own.length) })]));
  }).catch(() => { /* the list of scores did not come: the library has the door to them too */ });
  switchTo('Learn');
  document.body.append(dialog); dialog.showModal();
  // (a link followed, or a step back, while this page is open: it makes way for the place)
  addEventListener('hashchange', () => { if (!dialog?.open) return; dialog.close(); dialog.remove(); dialog = null; }, { once: true });
}
root.S88Start = {prepare,show,example,
  get open() { return !!dialog?.open; },
  hide() { dialog?.dispatchEvent(new Event('cancel', { cancelable: true })); }};
})(window);
