// A LAB'S MACHINE UNDER A HAND IN A RACK (ui/os/core/rack-lab.js): what each lab's face needs of the rack, and is the same for all of
// them (ui/kit/classics/dronelab.js, fourthhand.js). The machine draws a copy of what the song says; what a hand does to the copy is
// one turn of the face, made of the lab's own acts, and one step. And the sheet with the settings its drawing has no place for.
// Defines window.S88RackLabFace { hold(track, face, hand, o), more(track, face, hand) }.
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
root.S88RackLabFace = { hold, more };
})(typeof window !== 'undefined' ? window : globalThis);
