// The timeline by keyboard, and what a screen reader hears of it. Tab stops once on the ruler, once on the sections, once
// on the clips; the arrows move inside each. The rows are drawn by SPL (ui-timeline.spl, ui-tl-top.spl); this gives what
// they draw its roles, names and keys after each render, so a row added there is reached without more code.
//   ruler     arrows one bar, with Shift four, Home and End; the playhead goes there. Enter loops the bar
//   sections  left and right; Enter loops the section; + and - make it a bar longer or shorter
//   clips     arrows, up and down over the tracks; Enter opens the notes
(function (root) {
'use strict';
const doc = root.document, K = root.S88Kit; if (!doc || !K) return;
const act = a => K.act(a), song = () => root.S88 && root.S88.song, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const at = { bar: 0, sec: 0, clip: '' };
const set = (el, k, v) => { v = String(v); if (el.getAttribute(k) !== v) el.setAttribute(k, v); };

function dress() {
  const wrap = doc.querySelector('.raw-home-timeline'); if (!wrap) return;
  const ruler = wrap.querySelector('.ruler-bars');
  if (ruler) {
    const n = ruler.children.length;
    set(ruler, 'role', 'slider'); set(ruler, 'tabindex', 0); set(ruler, 'aria-label', 'Playhead'); set(ruler, 'aria-valuemin', 1); set(ruler, 'aria-valuemax', n);
    const bar = clamp(Math.floor((root.S88SplHome && root.S88SplHome.barNow) || at.bar), 0, n - 1); set(ruler, 'aria-valuenow', bar + 1); set(ruler, 'aria-valuetext', 'Bar ' + (bar + 1));
  }
  const secs = [...wrap.querySelectorAll('.scene-block[data-sec]')], chosen = secs.find(s => s.classList.contains('selected'));
  if (secs.length) {
    const body = secs[0].parentElement; set(body, 'role', 'group'); set(body, 'aria-label', 'Sections');
    if (chosen && !body.contains(doc.activeElement)) at.sec = +chosen.dataset.sec;
    for (const s of secs) { const t = s.querySelector('.scene-title'), b = s.querySelector('.scene-bars-txt'); set(s, 'tabindex', +s.dataset.sec === at.sec ? 0 : -1); set(s, 'role', 'group'); set(s, 'aria-label', 'Section ' + (t ? t.textContent : '') + ', ' + (b ? b.textContent.replace('b', ' bars') : '')); }
  }
  const clips = [...wrap.querySelectorAll('.track-cell[data-sec]')]; if (!clips.length) return;
  if (!clips.some(c => key(c) === at.clip)) at.clip = key(clips[0]);
  const s = song();
  for (const c of clips) {
    set(c, 'tabindex', key(c) === at.clip ? 0 : -1); set(c, 'role', 'button');
    const lbl = c.querySelector('.clip-hdr-name,.clip-label'), tr = s && s.tracks[+c.dataset.track], sec = secs[+c.dataset.sec], st = sec && sec.querySelector('.scene-title');
    set(c, 'aria-label', ((tr && tr.name) || 'Track ' + (+c.dataset.track + 1)) + ', ' + (st ? st.textContent : 'section ' + (+c.dataset.sec + 1)) + ': ' + (lbl ? lbl.textContent : 'empty'));
  }
}
const key = c => c.dataset.sec + ':' + c.dataset.track;

doc.addEventListener('keydown', ev => {
  if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const t = ev.target; if (!t || !t.closest || !t.closest('.raw-home-timeline')) return;
  const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
  if (t.matches('.ruler-bars')) {
    const n = t.children.length, d = ev.shiftKey ? 4 : 1, now = clamp(Number(t.getAttribute('aria-valuenow')) - 1, 0, n - 1);
    if (ev.key === 'Enter') { stop(); act({ do: 'loop_bar', bar: now }); return; }
    const to = { ArrowRight: now + d, ArrowUp: now + d, ArrowLeft: now - d, ArrowDown: now - d, PageUp: now + 8, PageDown: now - 8, Home: 0, End: n - 1 }[ev.key]; if (to == null) return;
    stop(); at.bar = clamp(to, 0, n - 1); set(t, 'aria-valuenow', at.bar + 1); set(t, 'aria-valuetext', 'Bar ' + (at.bar + 1)); act({ do: 'locate_bar', bar: at.bar });
    t.children[at.bar].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } else if (t.matches('.scene-block')) {
    const i = +t.dataset.sec, list = [...t.parentElement.querySelectorAll('.scene-block[data-sec]')];
    if (ev.key === '+' || ev.key === '=' || ev.key === '-') { stop(); act({ do: 'resize_scene_delta', sec: i, delta: ev.key === '-' ? -1 : 1 }); return; }
    if (ev.key === 'Enter') { stop(); t.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); return; }
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[ev.key]; if (to == null) return;
    stop(); at.sec = clamp(to, 0, list.length - 1); go(t, list[at.sec]);
  } else if (t.matches('.track-cell')) {
    if (ev.key === 'Enter') { stop(); t.click(); return; }
    const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[ev.key]; if (!step) return;
    stop();
    const all = [...doc.querySelectorAll('.raw-home-timeline .track-cell[data-sec]')], rows = [...new Set(all.map(c => +c.dataset.track))], r = rows[clamp(rows.indexOf(+t.dataset.track) + step[1], 0, rows.length - 1)];
    const row = all.filter(c => +c.dataset.track === r), to = row[clamp(+t.dataset.sec + step[0], 0, row.length - 1)]; if (to) { at.clip = key(to); go(t, to); }
  }
});
function go(from, to) {
  if (!to || to === from) return;
  from.tabIndex = -1; to.tabIndex = 0; to.focus({ preventScroll: true });
  // (the track heads stick to the left edge: keep the place out from under them)
  const wrap = to.closest('.arrange-wrap'), head = wrap && wrap.querySelector('.lane-head'); if (!wrap) return;
  const w = wrap.getBoundingClientRect(), r = to.getBoundingClientRect(), left = w.left + (head ? head.offsetWidth : 0);
  if (r.left < left) wrap.scrollLeft += r.left - left - 4; else if (r.right > w.right) wrap.scrollLeft += Math.min(r.right - w.right + 4, r.left - left);
  if (r.top < w.top) wrap.scrollTop += r.top - w.top - 4; else if (r.bottom > w.bottom) wrap.scrollTop += r.bottom - w.bottom + 4;
}
let soon = false;
const later = () => { if (!soon) { soon = true; setTimeout(() => { soon = false; dress(); }, 120); } };
new MutationObserver(later).observe(doc.getElementById('app') || doc.body, { childList: true, subtree: true });
later();
})(typeof window !== 'undefined' ? window : globalThis);
