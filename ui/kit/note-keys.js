// The note grid by keyboard. Tab reaches it; then a cursor stands on one step of one row. Arrows move it (Home, End: the
// pattern's ends; Page Up, Page Down: an octave), Enter puts a note there or takes it away, Shift with left or right changes
// the note's length, + and - its velocity (or what the lane shows), V takes the tool that sets it by hand, Alt with the arrows moves it. What the cursor stands on is spoken. The keys the
// editor always had (Delete, D, S, B, Cmd A C V D Z, Shift with up or down) are spl-ui.js's and are left to it.
(function (root) {
'use strict';
const doc = root.document;
/** @type {any} */ let S = null; /** @type {any} */ let ed = null;
let at = { step: 0, pitch: /** @type {number|null} */ (null), who: '' }, length = 0;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const grid = () => doc.getElementById('ne-grid');
const rows = () => [...doc.querySelectorAll('#ne-grid .ne-row')].map(r => Number(r.getAttribute('data-pitch')));
const nameOf = p => { const r = doc.querySelector('#ne-grid .ne-row[data-pitch="' + p + '"]'); return r ? r.getAttribute('aria-label') : String(p); };
const stepsOf = () => Number(grid().getAttribute('aria-colcount')) || 16;
function under() { const pat = ed.pattern(); return pat ? pat.notes.findIndex(n => (n.n | 0) === at.pitch && at.step >= Math.floor((n.s || 0)) && at.step < (n.s || 0) + Math.max(1, n.l || 1)) : -1; }

/** the cursor's place in a pattern just opened: its first note, else the middle row */
function home() {
  const e = S.ui.editor, who = e.track + ':' + e.pat, list = rows();
  if (at.who === who && list.includes(at.pitch)) return;
  const pat = ed.pattern(), first = pat && pat.notes.length ? pat.notes.reduce((a, b) => ((b.s || 0) < (a.s || 0) ? b : a)) : null;
  at = { who, step: first ? first.s | 0 : 0, pitch: first && list.includes(first.n | 0) ? first.n | 0 : list[list.length >> 1] };
}
function show(speak) {
  const g = grid(), el = doc.getElementById('ne-cursor'), body = g && g.closest('.ne-body'), list = rows(), r = list.indexOf(at.pitch);
  if (!g || !el || r < 0) return;
  at.step = clamp(at.step, 0, stepsOf() - 1);
  el.classList.add('on'); el.style.setProperty('--c', String(at.step)); el.style.setProperty('--r', String(r));
  const c = el.getBoundingClientRect(), b = body.getBoundingClientRect(), key = parseFloat(getComputedStyle(g).getPropertyValue('--ne-kw')) || 0, head = parseFloat(getComputedStyle(g).getPropertyValue('--ne-hh')) || 24;
  if (c.left < b.left + key) body.scrollLeft -= b.left + key - c.left; else if (c.right > b.left + body.clientWidth) body.scrollLeft += c.right - b.left - body.clientWidth;
  if (c.top < b.top + head) body.scrollTop -= b.top + head - c.top; else if (c.bottom > b.top + body.clientHeight) body.scrollTop += c.bottom - b.top - body.clientHeight;
  if (!speak) return;
  const i = under(), n = i >= 0 ? ed.pattern().notes[i] : null;
  root.S88Kit.announce((speak === true ? '' : speak + ' ') + nameOf(at.pitch) + ', step ' + (at.step + 1) + (n ? ', note, ' + (n.l || 1) + ((n.l || 1) === 1 ? ' step' : ' steps') + ', velocity ' + (n.v ?? 100) : ', empty'));
}
/** the note under the cursor is the one selected, unless several are */
function pick() {
  const e = S.ui.editor, i = under(), now = e.sel || [];
  if (now.length > 1 || (now.length === 1 ? now[0] : -1) === i) return;
  e.sel = i >= 0 ? [i] : []; S.render();
}
function toggle() {
  const e = S.ui.editor, i = under();
  if (i >= 0) { S.Doc.dispatch(S.E.removeNotes(S.song(), e.track, e.pat, [i]), { label: 'REMOVE NOTE' }); e.sel = []; S.render(); return 'Removed.'; }
  if (S.ensurePattern() < 0) return '';
  const pat = ed.pattern(), l = Math.min(length || (ed.drums() ? 1 : 2), Math.max(1, (pat.len || 16) - at.step));
  S.Doc.dispatch(S.E.addNotes(S.song(), e.track, e.pat, [{ s: at.step, n: at.pitch, l, v: 100 }]), { label: 'ADD NOTE' });
  e.sel = [ed.pattern().notes.length - 1]; at.who = e.track + ':' + e.pat;
  S.previewNote(e.track, at.pitch, 200); S.render(); return 'Added.';
}

function onKey(ev) {
  const g = ev.target;
  if (!S || !S.ui.editor || !g || g.id !== 'ne-grid' || ev.metaKey || ev.ctrlKey) return;
  // after the pointer, the arrows still move what is selected; reached by Tab, they move the cursor
  if (!g.matches(':focus-visible')) return;
  home();
  const list = rows(), r = list.indexOf(at.pitch), k = ev.key, side = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, down = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
  let say = /** @type {any} */ (true);
  if (ev.altKey && (side || down)) {
    pick();
    if (under() < 0 && !(S.ui.editor.sel || []).length) return done(ev);
    ed.act(side ? { do: 'ne_nudge', delta: side } : { do: 'ne_transpose', semi: ed.drums() ? down : -down });
    if (side) at.step = (at.step + side + stepsOf()) % stepsOf(); else at.pitch = list.includes(at.pitch + (ed.drums() ? down : -down)) ? at.pitch + (ed.drums() ? down : -down) : at.pitch;
  } else if (ev.shiftKey && side) {
    pick(); if (!(S.ui.editor.sel || []).length) return done(ev);
    ed.act({ do: 'ne_sel_set', field: 'l', delta: side });
    const n = ed.pattern().notes[S.ui.editor.sel[0]]; if (n) length = n.l || 1;
    at.step = n && S.ui.editor.sel.length === 1 ? n.s | 0 : at.step;
  } else if (ev.shiftKey && down) { return; // (an octave: the editor's own)
  } else if (k === '+' || k === '=' || k === '-' || k === '_') {
    pick(); const f = S.ui.editor.adj_mode || 'v'; ed.act({ do: 'ne_sel_set', field: f, delta: ({ v: 8, p: 5, o: 5, r: 1 }[f] || 8) * (k === '-' || k === '_' ? -1 : 1) });
  } else if (side) at.step = clamp(at.step + side, 0, stepsOf() - 1);
  else if (down) at.pitch = list[clamp(r + down, 0, list.length - 1)];
  else if (k === 'Home') at.step = 0;
  else if (k === 'End') at.step = stepsOf() - 1;
  else if (k === 'PageUp' || k === 'PageDown') at.pitch = list[clamp(r + (k === 'PageUp' ? -12 : 12), 0, list.length - 1)];
  else if (k === 'Enter') say = toggle();
  else return;
  done(ev);
  show(say); if (k !== 'Enter' && !ev.altKey && !ev.shiftKey) pick();
}
function done(ev) { ev.preventDefault(); ev.stopImmediatePropagation(); }

root.addEventListener('keydown', onKey, true);
root.addEventListener('keydown', ev => { // (V: the tool that sets a note's own value, and back to drawing)
  if (!S || !S.ui.editor || !/^v$/i.test(ev.key) || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest('input,textarea,select,[contenteditable]')) return;
  ev.preventDefault(); ev.stopImmediatePropagation(); ed.act({ do: 'ne_set_tool', tool: S.ui.editor.tool === 'value' ? 'draw' : 'value' });
}, true);
doc.addEventListener('focusin', ev => { if (S && S.ui.editor && ev.target.id === 'ne-grid' && ev.target.matches(':focus-visible')) { home(); show(true); } });
doc.addEventListener('focusout', ev => { if (ev.target.id === 'ne-grid') { const c = doc.getElementById('ne-cursor'); if (c) c.classList.remove('on'); } });

root.S88NoteKeys = { host: (s, editor) => { S = s; ed = editor; }, at: () => ({ ...at }) };
})(window);
