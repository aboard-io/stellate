// THE MENUS, DRAWN. What is in each is S88Menus' to say (ui/os/app/menus.js); here its rows become those of S88Plain.menu, and do what
// they name. Defines window.S88MenuRows.
//   open(el, name, at, o)   the menu called NAME, under EL, for the thing AT
//   items(name, at, o)      its rows alone
//     o.do      what the page does in place of the bare command, by the row's k: it chooses the thing first, or says what was done
//     o.keys    the keys that do the same, by k, where they are not in the set of shortcuts
//     o.parts   what the page draws itself, by the part's name: () => elements and rows
//   ask(el, label, value, done, max)   a name, typed
// It also gives the page's side of the commands page.* (ui/os/app/page.js), in A.opens.
(function (W) {
'use strict';
const { S88Plain: P, S88Menus: Menus, S88App: A } = W, { h } = P, msg = W.S88L10n.t;
/** what the menu that is open hangs from @type {HTMLElement | null} */
let from = null;
/** @param {string} k @returns {HTMLElement | null} */
const named = k => document.querySelector(`[data-k="${CSS.escape(k)}"]`);
/** the keyboard goes back to what the menu hangs from, and what opens next hangs from it too */
const under = () => from && from.isConnected === false && from.dataset.k && named(from.dataset.k) || from || document.body;
/** @type {S88MenuRowsApi['ask']} */
const ask = (el, label, value, done, max = 16) => {
  const field = h('input', { class: 'pl-in', 'aria-label': label, value, maxlength: max });
  if (!(field instanceof HTMLInputElement)) return;
  const form = h('form', { style: { padding: '8px', display: 'flex', gap: '8px' }, onsubmit: (/** @type {Event} */ e) => { e.preventDefault(); const v = field.value.trim(); P.closeMenu(); if (v) done(v); } }, field, h('button', { class: 'pl-b' }, msg('app-save')));
  P.menu(el, [form], { label });
  field.select();
};
/** @param {(S88MenuRow | '-')[]} rows @param {S88MenuRowsOptions} o @returns {(PlainMenuItem | '-' | Node)[]} */
function draw(rows, o) {
  /** @type {(PlainMenuItem | '-' | Node)[]} */ const out = [];
  for (const r of rows) {
    if (r === '-') { out.push(r); continue; }
    const does = o.do?.[r.k];
    if (r.part) { const made = o.parts?.[r.part]?.(); if (Array.isArray(made)) out.push({ label: r.name, items: made }); else if (typeof made === 'function') out.push({ label: r.name, go: () => made() }); else if (made) out.push(made); continue; }
    if (r.rows) { const kids = r.rows; out.push({ label: r.name, k: r.k, on: r.on, off: r.off, bad: r.bad, items: async () => draw(await kids(), o) }); continue; }
    const act = (/** @type {unknown} */ value) => does ? does(r, value) : Menus.run(r, value);
    const go = () => r.ask ? ask(under(), msg(r.ask), r.value || '', act, r.max) : act(undefined);
    const keys = (o.keys?.[r.k] || (r.run && Reflect.get(W, 'S88Keymaps')?.keysOf(r.run))) || undefined;
    const last = out.at(-1);
    if (r.pair === 2 && last instanceof HTMLElement) { last.append(half(r, go)); continue; }
    if (r.pair) { out.push(h('div', { class: 'pl-two', role: 'group' }, half(r, go))); continue; }
    out.push({ label: r.name, k: r.k, on: r.on, check: r.check, off: r.off, bad: r.bad, keys, go });
  }
  return out;
}
/** two rows that undo each other, side by side @param {S88MenuRow} r @param {() => unknown} go */
const half = (r, go) => h('button', { type: 'button', class: 'pl-b', role: 'menuitem', 'data-k': r.k, disabled: !!r.off, onclick: () => { P.closeMenu(); go(); } }, r.name);
/** @type {S88MenuRowsApi['items']} */
const items = (name, at, o = {}) => draw(Menus.of(name, at), o);
/** @type {S88MenuRowsApi['open']} */
const open = (el, name, at, o = {}) => { from = el; return P.menu(el, items(name, at, o), { label: o.label || msg('control-menu'), ...o.closed && { closed: o.closed } }); };
W.S88MenuRows = { open, items, ask, under, gives: does => { A.opens = { ...A.opens, ...does }; } };
})(window);
