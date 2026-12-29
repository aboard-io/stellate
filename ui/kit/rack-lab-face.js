// A LAB'S MACHINE UNDER A HAND IN A RACK (ui/os/core/rack-lab.js): what each lab's face needs of the rack, and is the same for all of
// them (ui/kit/classics/dronelab.js, machinebuilder.js). The machine draws a copy of what the song says; what a hand does to the copy is
// one turn of the face, made of the lab's own acts, and one step. And the sheet with the settings its drawing has no place for.
// Defines window.S88RackLabFace { hold(track, face, hand, o), more(track, face, hand), list(el, track, face, hand, o) }.
(function (root) {
'use strict';
const M = () => root.S88, L = () => root.S88RackLabs, WH = () => root.S88Wholes, RS = () => root.S88RackStudio, msg = (id, o) => root.S88L10n.t(id, o);
/** the hold of FACE on TRACK. ID is the lab's; BUSY says whether a finger is on the drawing, TELL shows a sentence there */
function hold(track, face, hand, { id, busy = () => false, tell = () => {} }) {
  const Store = root.S88LabStore, lab = L()[id], said = root.S88True.units(() => ({ t: track }));
  const here = () => { const at = root.S88Hosts.at(M().song, track), e = at && (M().song.micro || [])[at.design]; return e && e.graph ? WH().at(e.graph, face.name) || face : face; };
  // OWN is the copy that the hand changes; WAS, how it stood when the hand took hold. Both are the song's again when the turn is over
  let config = null, was = null, own = null, dirty = false, heard = null, at = null;
  return {
    st() { const x = here(), c = x.node.config; if (!own || !busy() && !RS().state.turn && (dirty || c !== config)) { was = lab.state(x); own = Store.clone(was); config = c; dirty = false; } return own; },
    /** what its unit says of itself, or null */
    now() { const f = said.said(face.name); if (f !== heard) { heard = f; at = f && lab.told(f); } return at; },
    /** the copy was changed: S, or the one that st() gave */
    push(s = own, held = busy()) { own = s; dirty = true; hand.turn(face.name, { acts: Store.acts(id, was, own) }, id, !!held); },
    done() { if (RS().state.turn) hand.done(); },
    /** a command of the lab's own @returns {boolean} */
    run(name, args, label) { if (RS().state.turn) hand.done(); const ok = root.S88C.exec('rack.inside', { name: face.name, run: id + '.' + name, args: args || {} }, { label: label || face.name }) !== false; if (!ok) tell(root.S88App.rackError || ''); return ok; },
    set(set, label) { RS().faceSet(face.name, set, label); },
    /** a command of the engine's to the unit itself, by its name: a finger on it */
    hand(name, ...more) { M().call(name, track, root.S88RackNet.slotName(face.name), ...more); },
    stop() { said.stop(); },
  };
}
/** the settings of FACE's that are not on its drawing, over the page: the lab's own list of them (its panel's `more`) */
let open = null;
function more(track, face, hand) {
  if (open) open.close(); const spec = root.S88Classics.defs[face.whole.unit]; if (!spec || !spec.more) return;
  const { h } = root.S88Plain, was = root.document.activeElement, title = face.name + ', ' + msg('rack-more').toLowerCase(), body = h('div', { class: 'rk-all-body' });
  const box = h('dialog', { class: 'pl rk-all', 'aria-label': title }, h('div', { class: 'rk-all-top' }, h('h2', null, face.name), h('button', { type: 'button', class: 'pl-b', 'data-k': 'done', onclick: () => box.close() }, msg('rack-studio-done'))), body);
  root.document.body.append(box); box.showModal(); const sheet = spec.more(body, track, face, hand); let frame = 0;
  const there = () => { const at = root.S88Hosts.at(M().song, track), e = at && (M().song.micro || [])[at.design]; return !!(e && e.graph && WH().at(e.graph, face.name)); };
  const run = t => { if (!there()) { box.close(); return; } sheet.see(t); frame = root.requestAnimationFrame(run); }; frame = root.requestAnimationFrame(run);
  for (const type of ['keydown', 'keyup', 'pointerdown', 'click', 'wheel']) box.addEventListener(type, ev => ev.stopPropagation());
  box.addEventListener('click', ev => { if (ev.target === box) box.close(); }); // (outside it)
  box.addEventListener('close', () => { if (open === box) open = null; root.cancelAnimationFrame(frame); sheet.stop(); box.remove(); const b = was && was.isConnected ? was : root.document.querySelector('[data-rk-act="settings"]'); if (b) b.focus({ preventScroll: true }); });
  open = box;
}
const nice = t => (root.S88MusicLabels ? root.S88MusicLabels.sentence(t) : t);
/** a panel's `more` from the lab's own settings (lab-store.js), each a control under its GROUPS(state): [{ id, title, keys, open, body(state, kit) }].
 * BODY is what else a group has, its lines and their making. A group is made when it is opened, and again when it is not as it was */
function list(el, track, face, hand, { id, groups }) {
  const P = root.S88Plain, { h } = P, Store = root.S88LabStore, rack = hold(track, face, hand, { id, busy: () => P.dragging, tell: t => { line.textContent = t; } }), opened = new Set(), line = h('p', { class: 'rk-set-say', role: 'status' }), box = h('div', { class: 'rk-set' });
  el.append(line, box); let seen = null, drawn = new Map(), first = true;
  const btn = (k, label, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, 'aria-pressed': o.on == null ? null : String(!!o.on), 'aria-label': o.say || null, title: o.say || null, onclick: go }, o.icon && P.icon(o.icon, 18), label && h('span', null, label));
  const pick = (k, label, value, options, go) => h('label', { class: 'rk-set-pick' }, h('span', null, label), h('select', { class: 'pl-pick', 'data-k': k, onchange: ev => { ev.stopPropagation(); if (go) go(ev.target.value); } }, options.map(o => (o.list ? h('optgroup', { label: o.name }, o.list.map(([v, t]) => h('option', { value: v, selected: v === value }, t))) : h('option', { value: o[0], selected: o[0] === value }, o[1])))));
  const put = (k, v) => hand.turn(face.name, { [k]: v }, k, !!P.dragging);
  /** the control of setting K, or null @param {string} [label] in place of its own name */
  const one = (s, k, label) => {
    const x = Store.get(id).setting(s, k); if (!x) return null; const v = Store.at(s, x.path), name = label || nice(x.name);
    if (x.names) return pick(k, name, String(v), x.names.map((n, i) => [String(x.values ? x.values[i] : n), nice(String(n))]), z => { put(k, x.values ? x.values.find(q => String(q) === z) : z); rack.done(); });
    if (x.int && x.lo === 0 && x.hi === 1) return btn(k, name, () => { put(k, v ? 0 : 1); rack.done(); }, { on: v });
    return root.S88Controls.control({ k, id: k, label: name, value: v, min: x.lo, max: x.hi, step: x.step, def: x.def, mid: x.lo === -x.hi, size: 'M', shape: 'dial', format: x.show, set: z => put(k, z), done: () => rack.done() });
  };
  const kit = { h, btn, pick, one, nice, rack };
  function paint(s) {
    const all = groups(s), was = root.document.activeElement?.dataset?.k, at = box.contains(root.document.activeElement); if (first) { all.forEach(g => g.open && opened.add(g.id)); first = false; }
    if (all.length !== box.children.length) { drawn = new Map(); box.replaceChildren(...all.map(g => { const d = h('details', { 'data-g': g.id, open: opened.has(g.id) }, h('summary', null, g.title), h('div', { class: 'rk-set-in' })); d.addEventListener('toggle', () => { if (d.open) opened.add(g.id); else opened.delete(g.id); seen = null; }); return d; })); }
    all.forEach((g, i) => {
      if (!opened.has(g.id)) return; const list = g.keys || [], now = JSON.stringify([list.map(k => { const x = Store.get(id).setting(s, k); return x && Store.at(s, x.path); }), g.is]); if (drawn.get(g.id) === now) return; drawn.set(g.id, now);
      const c = list.map(k => one(s, k)).filter(Boolean); box.children[i].lastChild.replaceChildren(...[g.body && g.body(s, kit), c.length && h('div', { class: 'rk-set-row' }, c)].filter(Boolean));
    });
    if (at && was && !box.contains(root.document.activeElement)) box.querySelector(`[data-k="${root.CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  return { see() { if (P.dragging || RS().state.turn) return; const s = rack.st(); if (s === seen) return; seen = s; paint(s); }, stop() { rack.done(); rack.stop(); } };
}
root.S88RackLabFace = { hold, more, list };
})(typeof window !== 'undefined' ? window : globalThis);
