// The lock as a page shows it: which lines a pitch is drawn to and how strongly, and the same for time. One component, for the
// sheet of the Handwriting room and for the note editor (ui/os/app/lock.js has the choices, ui/os/doc/lock.js what they do).
//   S88LockPick.menu(at, { song, t, set, on })       the choices, in groups, under a button
//   S88LockPick.row({ song, track, set })            { el, show }: Lock, Pull, Grid and Snap in one row
// set(args, gesture) runs track.lock with them.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const GRID = () => [[4, '1/4'], [2, '1/8'], [4 / 3, '1/8 T'], [1, '1/16'], [2 / 3, '1/16 T'], [.5, '1/32']];
const said = o => { const s = o.song(), t = o.track(), k = root.S88Lock.of(s.tracks[t]); return root.S88App.lock.nameOf(s, k); };
/** the choices: the song's own first, then a list for each kind and part of the world, which opens in its place */
function menu(at, o, open) {
  const { S88Plain: P, S88App: A, S88Lock: L } = root, s = o.song(), k = L.of(s.tracks[o.track()]), groups = A.lock.choices(s), { h } = P;
  const has = groups.find(g => g.list.some(q => q.to === k.to))?.id, now = open ?? null;
  const item = q => ({ label: q.label, note: q.note, on: q.to === k.to, go: () => o.set({ to: q.to }) });
  if (now) {
    const g = groups.find(x => x.id === now);
    const box = P.menu(at, [{ label: '‹ ' + msg('lock-title'), go: () => menu(at, o) }, { head: g.name }, ...g.list.map(item)], { label: g.name });
    [...box.querySelectorAll('[role=menuitemradio]')].forEach((b, i) => { b.title = g.list[i].about || ''; });
    return box;
  }
  const [own, ...rest] = groups, box = P.menu(at, [...own.list.map(item), '-', ...rest.map(g => ({ label: g.name, note: (g.id === has ? k.name + ' ' : '') + '›', go: () => menu(at, o, g.id) })), { label: msg('lock-type') + '…', note: k.to === 'typed' ? k.name : '', go: () => typing(at, o) }], { label: msg('lock-title') });
  [...box.querySelectorAll('[role=menuitemradio]')].forEach((b, i) => { b.title = own.list[i].about || ''; b.classList.add('lock-own'); b.append(h('em', null, own.list[i].about || '')); });
  // (the scales and tunings of the world come after the page: the list has them as soon as they do)
  if (!root.S88World.all('scale').length) A.worldReady().then(() => { if (box.isConnected && root.S88World.all('scale').length) menu(at, o); });
  return box;
}
/** lines typed as a tuning, for this track's notes only */
function typing(at, o) {
  const { S88Plain: P, S88Lock: L, S88C: C } = root, k = L.of(o.song().tracks[o.track()]), now = k.steps?.length ? { name: k.name || 'OWN', scale: k.steps.slice(1).concat(k.period || 1200), root: 60 } : null;
  P.menu(at, [root.S88TuningUi.line({ where: 'lock', now, put: text => o.write ? o.write(text) : C.exec('tuning.write', { text, where: 'lock' }, { at: { track: o.track() } }), done: () => { P.closeMenu?.(); if (o.shown) o.shown(); } })], { label: msg('lock-type') });
  requestAnimationFrame(() => root.document.querySelector('.tu-type')?.focus());
}
function button(o) {
  const { S88Plain: P } = root, { h } = P, b = h('button', { type: 'button', class: 'pl-b lock-b', 'data-k': 'lock', 'aria-haspopup': 'menu', title: msg('lock-set-tip'), onclick: () => menu(b, o) }, h('small', null, msg('lock-title')), h('span'), P.icon('down', 12));
  b.show = () => { const n = said(o); b.children[1].textContent = n; b.setAttribute('aria-label', msg('lock-title') + ', ' + n); };
  b.show();
  return b;
}
function row(o) {
  const { S88Plain: P, S88Lock: L } = root, { h } = P, b = button(o);
  const range = (id, key, label, about) => P.range({ id, label, about, min: 0, max: 100, def: key === 'pull' ? 100 : 0, format: v => v + '%', set: (v, g) => o.set({ [key]: v }, key + g) });
  const pull = range('lock-pull', 'pull', msg('lock-pull'), msg('lock-pull-about')), time = range('lock-time', 'time', msg('lock-snap'), msg('lock-time-about'));
  const grid = h('select', { class: 'pl-pick', 'data-k': 'lock-grid', 'aria-label': msg('lock-grid'), title: msg('lock-grid'), onchange: () => o.set({ grid: GRID()[grid.value][0] }) }, GRID().map(([, n], i) => h('option', { value: i }, n)));
  const el = h('div', { class: 'lock-row' }, b, pull, grid, time);
  const show = () => {
    const tr = o.song().tracks[o.track()], k = L.of(tr), drum = tr.mode === 3;
    b.show(); b.hidden = pull.hidden = drum; pull.classList.toggle('off', k.to === 'free'); pull.sees(k.pull); time.sees(k.time);
    grid.value = GRID().reduce((a, [v], i) => (Math.abs(v - k.grid) < Math.abs(GRID()[a][0] - k.grid) ? i : a), 0);
  };
  return { el, show };
}
/** for the note editor's bar (ui/daw-notes.js): the track's lock. Drums have none */
root.S88NoteLock = ctx => ctx.drum ? null : button({ song: () => root.S88.song, track: () => ctx.t, set: a => { ctx.run('track.lock', { ...a, t: ctx.t }); ctx.redraw(); } });
root.S88LockPick = { menu, button, row };
})(window);
