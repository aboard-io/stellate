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

// Every visit lands in the song: the first in an empty one, and a later one where it was left.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const key = 's88.surface.last.v1', surface = () => root.S88Surface;
function prepare(g) {
  let last;
  try { last = JSON.parse(localStorage.getItem(key)); } catch { /* storage is optional */ }
  const link = location.hash.slice(1), demo = new URLSearchParams(location.search).get('demo') === 'river';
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
  const save = () => {
    const at = location.hash.slice(1);
    if (/^[sp]=/.test(at)) return; // A shared song is a one-time import.
    const finder = surface().finder, lesson = root.S88TutorialCard?.now;
    const value = { address: at, song: root.S88.song.id, empty: !root.S88Daw.hasDraft && !root.S88Doc.canUndo(), t:u.t, k:u.k, tab:u.tab, shut:u.shut,
      shell: /map/.test(surface().app.shell.name) ? 'map' : 'classic', small:innerWidth < 700, shelf:finder.shut ? null : finder.at,
      lesson:lesson?.phase === 'step' && !surface().room ? lesson.id : null };
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ }
  };
  return { address, map: !!resume && last.shell === 'map', ready() {
    if (resume) {
      if (last.shelf != null && surface().finder.shut) g.find(last.shelf);
      if (last.lesson) g.browse.ready().then(() => { if (g.browse.get('tut:' + last.lesson)) g.enter('tut:' + last.lesson); }).catch(() => {});
    }
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  }};
}

root.S88Start = { prepare };
})(window);
