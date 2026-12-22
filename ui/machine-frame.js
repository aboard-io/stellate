// The machine's own rooms, loops, courses and tutorials inside the Studio: machine.html in a frame, with its engine and
// its lessons, under a bar that says what it is and brings the music made there into the song. It works on a song of its
// own, so nothing here changes yours until KEEP. Defines window.S88MachineFrame.
(function (root) {
'use strict';
const esc = (/** @type {unknown} */ s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => /** @type {Record<string,string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** what is framed: a room (?room=), a loop studio (?studio=), a course, a tutorial or a picture @type {{ el: HTMLIFrameElement, stage: Element } | null} */
let open = null;
const close = () => {
  if (!open) return; const f = open.el, w = /** @type {any} */ (f.contentWindow); open = null;
  try { if (w && w.S88State && w.S88State.U.room.id) w.S88C.exec('room.leave'); } catch (e) { /* (it is going away) */ }
  f.remove();
};
/** @param {Element} stage @param {{ kind: 'room' | 'studio' | 'course' | 'tutorial' | 'picture', id: string, title?: string, about?: string }} what
 *  @param {{ keep?: (song: any, name: string) => void, source?: () => void }} [host] */
const mount = (stage, what, host = {}) => {
  const src = 'machine.html?' + new URLSearchParams({ [what.kind]: what.id });
  if (open && open.stage === stage && stage.contains(open.el) && open.el.getAttribute('src') === src) return;
  close();
  stage.innerHTML = `<div class="mf-wrap"><div class="mf-bar"><span class="mf-about">${esc(what.about || '')}</span><span class="mf-say" role="status"></span>
    ${host.keep ? '<button type="button" class="p-btn t-green" data-mf="keep" title="Replace the open song with the music made here. Undo brings yours back">KEEP AS MY SONG</button>' : ''}
    ${host.source && !stage.closest('.sys-ws-wrap')?.querySelector('[data-sys-ws=spl]') ? '<button type="button" class="p-btn" data-mf="source" title="Its script">EDIT SPL</button>' : ''}</div></div>`;
  const wrap = /** @type {HTMLElement} */ (stage.firstElementChild), f = document.createElement('iframe'), say = /** @type {HTMLElement} */ (wrap.querySelector('.mf-say'));
  f.className = 'mf-frame'; f.title = String(what.title || what.id); f.allow = 'autoplay; microphone; midi; fullscreen'; f.src = src;
  f.addEventListener('load', () => f.focus());
  wrap.append(f); open = { el: f, stage };
  wrap.addEventListener('click', e => {
    const b = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-mf]')); if (!b) return;
    if (b.dataset.mf === 'source' && host.source) return host.source();
    const w = /** @type {any} */ (f.contentWindow), song = w && w.S88 && w.S88.song;
    if (!song || !song.tracks) { say.textContent = 'It is still starting'; return; }
    if (host.keep) host.keep(JSON.parse(JSON.stringify(song)), String(what.title || what.id));
  });
};
root.S88MachineFrame = { mount, close, get open() { return !!open; } };
})(window);
