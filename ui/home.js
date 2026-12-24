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
