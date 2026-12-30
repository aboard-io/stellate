// A RACK AS THE INSTRUMENT OF A TRACK, as a plug-in is one (docs/RACKS.md, A rack as an instrument): its card in Devices has the panel
// itself, whole and under the hand, a bar with its presets over it and its eight main settings beside it. One press makes the panel as
// large as the page (ui/room-face.js), which has the same bar. The panel is drawn while it is in sight and lets go of all it holds when
// it is not. Defines window.S88DawRacks: a function of the page's helpers (g), which gives
//   card(t, own)   the card of track T for ui/daw-grid.js, OWN what every instrument's card has; null when no rack, drawn synth or machine plays it
//   bar(t)         the presets: the one before, which it is and all there are, the next, and Save
//   items(t, el)   what can be done with its preset, for a menu
//   open(t)        its panel, as large as the page
(function () {
'use strict';
const W = window, M = W.S88, A = W.S88App, C = W.S88C, P = W.S88Plain, msg = W.S88L10n.t, { h, icon, menu } = P, S = () => M.song;
const RP = W.S88RackPanels, PR = () => W.S88RackPresets, RS = () => W.S88RackStudio;
let known = false; // (the racks there are, once they have come)

W.S88DawRacks = g => {
const { act, paint } = g;
const ready = () => { if (!known) PR().ready().then(() => { if (!known) { known = true; paint(); } }); return known; };
/** the instrument of track T with a panel or presets of its own, or null */
const at = t => { const tr = S().tracks[t]; return tr && tr.mode !== 4 && W.S88Hosts?.at(S(), t) && ready() ? PR().of(S(), t) : null; };
const run = (id, args) => { const r = act(id, args); Promise.resolve(r).then(paint); return r; };
/** the name of a preset as the bar has it: a synth with one of its own is in its first state */
const nameOf = (q, x) => (!x.mine && x.name === q.title ? msg('rack-preset-as-made') : g.nice(x.name));

// ======================================================================= the presets
/** a name for one of your own that none has yet */
const free = name => { const taken = n => W.S88Hosts.kept(n); let n = name.slice(0, 22), k = 1; while (taken(n)) n = name.slice(0, 20).trim() + ' ' + ++k; return n; };
function saveAs(el, t) {
  const q = at(t);
  g.ask(el, msg('rack-preset-name'), free(q.mine ? q.name : q.title === q.name || !q.id ? msg('rack-preset-my', { name: g.nice(q.title) }) : g.nice(q.name)), name => run('instrument.saveAs', { name, t }), 24);
}
const save = (el, t) => (C.when('instrument.save', { t }) ? run('instrument.save', { t }) : saveAs(el, t));
function bring(t) {
  const file = h('input', { type: 'file', accept: '.spl,.txt,text/plain', onchange: async () => { const f = file.files[0]; if (f) run('instrument.import', { src: await f.text(), t }); } });
  file.click();
}
/** whether track T's synth can stand in a case, where modules are added */
const shut = t => at(t)?.kind === 'rack' && ((A.U.track = t), C.when('rack.open'));
/** what can be done with the preset that is on it; CASE: and with its case */
function items(t, el, box = true) {
  const q = at(t); if (!q) return [];
  return [{ label: msg('rack-preset-save-as') + '…', go: () => saveAs(el, t) },
    q.mine && { label: msg('rack-preset-rename') + '…', go: () => g.ask(el, msg('rack-preset-name'), q.name, to => run('instrument.rename', { name: q.name, to }), 24) },
    q.mine && { label: msg('rack-preset-delete'), bad: true, go: () => run('library.forget', { id: q.id }) },
    { label: msg('rack-preset-export'), go: () => run('instrument.export', { t }) }, { label: msg('rack-preset-import') + '…', go: () => bring(t) },
    ...(box && shut(t) ? ['-', { label: msg('rack-open'), go: () => openCase(t) }] : [])];
}
/** the synth stood in a case, and the case large: there is where modules are added */
function openCase(t) { A.U.track = t; if (act('rack.open') === false) return; open(t); }
function presetMenu(el, t) {
  const q = at(t), all = PR().list(q.of), row = x => ({ label: nameOf(q, x), on: x.id === q.id, go: () => run('instrument.load', { id: x.id, t }) }), mine = all.filter(x => x.mine);
  menu(el, [{ head: g.nice(q.title) }, ...all.filter(x => !x.mine).map(row), mine.length && '-', mine.length && { head: msg('rack-preset-yours') }, ...mine.map(row), '-', ...items(t, el, false)], { label: msg('rack-preset-list') });
}
const button = (k, name, go, more) => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': k, onclick: go, ...more }, name);
function bar(t) {
  const q = at(t); if (!q) return null; const all = PR().list(q.of), its = all.find(x => x.id === q.id), name = its ? nameOf(q, its) : q.name === q.title ? msg('rack-preset-as-made') : g.nice(q.name);
  const step = (by, sign) => { const id = 'instrument.step', args = { by, t }, can = C.when(id, args), words = C.labelOf(id, args); return button('preset' + (by < 0 ? '.before' : '.next'), icon(sign, 16), () => run(id, args), { disabled: !can, 'aria-label': words, title: can ? words : C.whyNot(id, args) }); };
  return h('div', { class: 'rp-bar', role: 'group', style: { '--c': g.color(t) }, 'aria-label': msg('rack-preset-list') }, step(-1, 'back1'),
    h('button', { type: 'button', class: 'pl-b rp-name', 'data-k': 'preset', 'aria-haspopup': 'menu', title: q.changed ? msg('rack-preset-changed', { name }) : msg('rack-preset-choose'), 'aria-label': msg(q.changed ? 'rack-preset-is-changed' : 'rack-preset-is', { name }), onclick: e => presetMenu(e.currentTarget, t) }, q.changed && h('i', { class: 'rp-dot' }), h('span', null, name), icon('down', 13)),
    step(1, 'fwd'),
    button('preset.save', q.mine ? msg('app-save') : msg('rack-preset-save-as') + '…', e => save(e.currentTarget, t), { class: 'pl-b' + (q.changed ? '' : ' pl-q'), title: q.mine ? msg('rack-preset-save-tip') : msg('rack-preset-save-as-tip'), disabled: q.mine && !q.changed }));
}

// ======================================================================= the panel
let one = null; // the panel that is up: { t, box, face, shown, failed }
/** another page of the window has the panels: a room with a rack in it */
const lent = () => { const el = RS()?.state?.el; return !!el && el !== one?.face && el.isConnected && el.getClientRects().length > 0; };
function down(p) { if (!p) return; p.shown = false; if (W.S88Later?.waits?.('rack-studio.js')) return; if (RS()?.state?.el === p.face) { RS().stopAll(); RS().state.el = null; } if (p.up) RS().leave(p.face); p.up = false; p.face.replaceChildren(); }
async function up(p) {
  if (!p.shown || p.failed) return;
  try { await RP.ready(); } catch { p.failed = true; p.face.replaceChildren(h('p', { class: 'none' }, msg('face-its-panel-did-not-load-its'))); return; }
  if (one !== p || !p.shown || !p.face.isConnected || lent()) return;
  p.up = true; RS().mountTrack(p.face, p.t, { card: true, changed: paint, say: g.say, fits: box => { if (RP.seen(p.t, box)) paint(); } });
}
function make(t, small) {
  const face = h('div', { class: 'rp-face' }), p = { t, small, face, shown: false, up: false };
  // (under a finger a whole panel is a picture: a press makes it large, where its knobs are)
  p.box = h('div', { class: 'rp-panel fc-panel' + (small ? ' small' : '') }, face, small && h('button', { type: 'button', class: 'rp-near', 'data-k': 'preset.near', onclick: () => open(t) }, h('b', null, icon('whole', 18), msg('rack-panel-tap'))));
  if (small) face.inert = true;
  // (the page is not laid out again under a hand that is on a knob)
  face.addEventListener('pointerdown', () => { P.dragging = true; const end = () => { removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); P.dragging = false; setTimeout(paint, 60); }; addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); }, true);
  face.addEventListener('focusin', e => { p.on = e.target; });
  face.addEventListener('focusout', () => queueMicrotask(() => { if (p.on?.isConnected && document.activeElement !== p.on) p.on = null; }));
  new IntersectionObserver((list, io) => { const now = list[list.length - 1].isIntersecting; if (one !== p) { io.disconnect(); down(p); return; } if (now && !p.shown) { p.shown = true; up(p); } else if (!now && p.shown) down(p); }).observe(p.box);
  return p;
}
/** the panel of track T, W wide and at most H high */
function panel(t, w, high, small) {
  if (!one || one.t !== t || one.small !== small) { const was = one; one = null; down(was); one = make(t, small); }
  const p = one; p.box.style.height = small ? Math.min(300, Math.round(w / RP.shape(t))) + 'px' : '';
  // (it is taken from the page and put back each time the page is laid out)
  requestAnimationFrame(() => { if (one !== p || !p.shown) return; if (p.on?.isConnected && document.activeElement === document.body) p.on.focus({ preventScroll: true }); up(p); });
  return p.box;
}
const open = t => { A.U.track = t; g.U.t = t; g.U.rackDetail = t; g.enter('room:face'); };

/** @param {number} t @param {any} own */
function card(t, own) {
  const q = at(t); if (!q || q.kind === 'studio') return null; const small = innerWidth <= 820, title = g.nice(q.title);
  const head = h('div', { class: 'rp-head' }, W.S88InstrumentName?.button(t, title, 'synth:RACK') || h('h3', null, icon('synth:RACK', 19), h('span', null, title)), bar(t));
  return { ...own, id: 'device' + t, name: title, title: head, cls: 'inst rp-card', most: 4, actsW: 150,
    acts: [!small && button('preset.big', icon('whole', 16), () => open(t), { title: msg('rack-panel-open'), 'aria-label': msg('rack-panel-open') }), ...(own.acts || [])].filter(Boolean),
    sections: [{ fits: true, w: room => { const n = Math.max(2, Math.min(9, Math.round(room * RP.shape(t) / 126))); return [n, n, n]; }, body: (w, high) => panel(t, w, high, small), list: RP.mains(g, t) }],
    more: () => RP.parts(g, t) };
}
return { card, bar, items, open, openCase, shut, at, title: t => { const q = at(t); return q ? g.nice(q.title) : ''; } };
};
})();
