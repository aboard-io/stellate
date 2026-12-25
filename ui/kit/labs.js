// What the labs are built of (ui/drone-lab.js, ui/studio-labs.js): the kit's arrangements made from a script, a picker
// whose every choice is a picture, a small piano, a stepper, and a canvas the arrow keys can work.
// Each control is made once and told its value with .set(v): nothing is rebuilt under the hand or the focus.
// Defines window.S88LabKit.
(function (root) {
'use strict';
const doc = root.document;
const kit = () => root.S88Kit;
const h = (what, attrs, ...kids) => kit().h(what, attrs, ...kids);
/** a name typed in capitals, as a sentence */
const said = t => (typeof t === 'string' ? root.S88MusicLabels.sentence(t) : t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = n => NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);

function icon(name, size = 14) { const el = h('span.k-ico', { 'aria-hidden': 'true' }); root.S88Icons.draw(el, name, size); return el; }
/** a button: {icon, tone, main (the screen's one main action), title, name (its spoken name), pressed} */
function button(label, act, o = {}) {
  const b = h('button.p-btn' + (o.main ? '.lab-main' : '') + (o.tone ? '.t-' + o.tone : ''), { title: o.title, 'aria-label': o.name, onclick: act });
  b.set = (text, art, pressed) => {
    b.replaceChildren(...(art ? [icon(art, o.main ? 16 : 14)] : []), ...(text ? [h('span', null, said(text))] : []));
    if (pressed != null) { if (!o.main) b.setAttribute('aria-pressed', String(!!pressed)); b.classList.toggle('active', !!pressed); } // (the main one says what it does next)
  };
  b.set(label, o.icon, o.pressed);
  return b;
}
const bar = (...kids) => h('div.lab-bar', null, ...kids);
const group = (name, ...kids) => h('div.k-group', { role: 'group', 'aria-label': name }, h('span.k-group-lbl', { 'aria-hidden': 'true' }, said(name)), h('div.k-group-row', null, ...kids));
function more(name, kids, o = {}) {
  const d = h('details.k-more', { open: !!o.open }, h('summary.k-more-sum', null, name), h('div.k-more-body', null, ...kids));
  if (o.toggle) d.addEventListener('toggle', () => o.toggle(d.open));
  return d;
}

/** the radios of a group told which is chosen */
function choose(box, value) {
  let on = null;
  for (const b of box.querySelectorAll('[role=radio]')) { const is = b.dataset.v === String(value); b.setAttribute('aria-checked', String(is)); b.classList.toggle('active', is); if (is) on = b; }
  if (on) { for (const b of box.querySelectorAll('[role=radio]')) b.tabIndex = b === on ? 0 : -1; }
}
/** one of a few. opts: [value, label, icon, tip] */
function seg(name, opts, value, pick, tone) {
  const box = h('div.k-seg.k-rove' + (tone ? '.t-' + tone : ''), { role: 'radiogroup', 'aria-label': name });
  for (const [v, label, art, tip] of opts) box.append(h('button.k-seg-btn', { role: 'radio', 'data-v': v, title: tip, 'aria-label': tip && !label ? tip : null, onclick: () => { choose(box, v); pick(v); } }, art && icon(art), label && h('span', null, said(label))));
  box.set = v => choose(box, v); choose(box, value);
  return box;
}
/** one of several, each a picture. items: {id, name, icon, tip, paint(g, w, h, t)}; o.acts: they do something, none stays
 * chosen. .paint(t) draws the pictures again (t: seconds, for the ones that move) */
function picker(name, items, value, pick, o = {}) {
  const box = h('div.lab-pick.k-rove' + (o.cls ? '.' + o.cls : ''), { role: o.acts ? 'toolbar' : 'radiogroup', 'aria-label': name }), arts = [];
  for (const it of items) {
    const cvs = it.paint && h('canvas.lab-pick-art', { 'aria-hidden': 'true' });
    if (cvs) arts.push([cvs, it.paint]);
    box.append(h('button.lab-pick-btn', { role: o.acts ? null : 'radio', 'data-v': it.id, title: it.tip, onclick: () => { if (!o.acts) choose(box, it.id); pick(it.id); } }, cvs, h('span.lab-pick-name', null, it.icon && icon(it.icon), h('span', null, said(it.name)))));
  }
  box.set = v => choose(box, v); if (!o.acts) choose(box, value);
  box.paint = (t = 0) => { for (const [c, paint] of arts) { const f = fit(c); if (f) { f.g.clearRect(0, 0, f.w, f.h); paint(f.g, f.w, f.h, t); } } };
  root.requestAnimationFrame(() => box.paint());
  return box;
}
/** one octave of keys, one chosen (0..11) */
function piano(name, value, pick) {
  const box = h('div.lab-piano.k-rove', { role: 'radiogroup', 'aria-label': name });
  NOTES.forEach((n, i) => {
    const black = n.length > 1, at = black ? [1, 2, 4, 5, 6][[1, 3, 6, 8, 10].indexOf(i)] / 7 : [0, 1, 2, 3, 4, 5, 6][[0, 2, 4, 5, 7, 9, 11].indexOf(i)] / 7;
    box.append(h('button.lab-key' + (black ? '.black' : ''), { role: 'radio', 'data-v': i, style: { '--at': String(at) }, onclick: () => { choose(box, i); pick(i); } }, h('span', null, n)));
  });
  box.set = v => choose(box, v); choose(box, value);
  return box;
}
/** a count: minus, the number, plus; the arrow keys on the number */
function stepper(name, value, lo, hi, change) {
  let v = value, top = hi;
  const out = h('span.lab-step-n', { role: 'spinbutton', tabindex: 0, 'aria-label': name, 'aria-valuemin': lo });
  const go = d => { const n = clamp(v + d, lo, top); if (n !== v) { box.set(n); change(n); } };
  const less = h('button.p-btn', { 'aria-label': 'Fewer ' + name, tabindex: -1, onclick: () => go(-1) }, '−'), add = h('button.p-btn', { 'aria-label': 'More ' + name, tabindex: -1, onclick: () => go(1) }, '+');
  const box = h('div.lab-step', null, less, out, add);
  out.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, Home: lo - v, End: top - v }[e.key]; if (d == null) return; e.preventDefault(); e.stopPropagation(); go(d); });
  box.set = (n, most = top) => { v = n; top = most; out.textContent = String(n); out.setAttribute('aria-valuenow', n); out.setAttribute('aria-valuemax', top); less.disabled = n <= lo; add.disabled = n >= top; };
  box.set(value, hi);
  return box;
}

/** a canvas at its size on the page, in CSS pixels; null while it is not shown */
function fit(cvs) {
  const w = cvs.clientWidth, H = cvs.clientHeight, k = Math.min(2, root.devicePixelRatio || 1); if (!w || !H) return null;
  if (cvs.width !== Math.round(w * k) || cvs.height !== Math.round(H * k)) { cvs.width = Math.round(w * k); cvs.height = Math.round(H * k); }
  const g = cvs.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w, h: H };
}
let inks = null, inkAt = 0;
/** the theme's colours, for a canvas */
function ink() {
  if (inks && performance.now() - inkAt < 400) return inks;
  const s = root.getComputedStyle(doc.documentElement), c = n => s.getPropertyValue(n).trim(); inkAt = performance.now();
  return inks = { bg: c('--screen-bg'), grid: c('--screen-grid'), ink: c('--ink'), mut: c('--mut'), line: c('--line'), surf: c('--surf'), rec: c('--rec') };
}
/** the page's letters, for a canvas */
const face = () => root.getComputedStyle(doc.body).fontFamily;
/** a lab's picture, which a finger and the keyboard both work. o: {name, cls, press(x, y, e), drag(x, y, e), up(), key: act at
 * the cursor, cursor: false for none, grid: [columns, rows] the arrows step over}. .at is the cursor, 0..1, null when the
 * keyboard is not on it */
function stage(o) {
  const cvs = h('canvas.lab-stage' + (o.cls ? '.' + o.cls : ''), { tabindex: 0, role: 'application', 'aria-label': o.name });
  const cur = { x: 0.5, y: 0.5 }, [nx, ny] = o.grid || [24, 16]; let down = false;
  if (o.grid) { cur.x = (Math.floor(nx / 2) + 0.5) / nx; cur.y = (Math.floor(ny / 2) + 0.5) / ny; }
  const place = e => { const r = cvs.getBoundingClientRect(); return [clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1)]; };
  cvs.cursor = cur; cvs.dirty = true;
  Object.defineProperty(cvs, 'at', { get: () => (o.cursor !== false && cvs.matches(':focus-visible') ? cur : null) });
  cvs.addEventListener('pointerdown', e => { if (e.button) return; cvs.setPointerCapture(e.pointerId); down = true; const [x, y] = place(e); cur.x = x; cur.y = y; if (o.press) o.press(x, y, e); cvs.dirty = true; });
  cvs.addEventListener('pointermove', e => { if (!down || !o.drag) return; o.drag(...place(e), e); cvs.dirty = true; });
  const up = () => { if (down && o.up) o.up(); down = false; };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  for (const n of ['focus', 'blur']) cvs.addEventListener(n, () => { cvs.dirty = true; });
  cvs.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'), k = e.shiftKey ? 4 : 1;
    if (x || y) { cur.x = clamp(cur.x + x * k / nx, 0.5 / nx, 1 - 0.5 / nx); cur.y = clamp(cur.y + y * k / ny, 0.5 / ny, 1 - 0.5 / ny); if (o.move) o.move(cur.x, cur.y, e); }
    else if ((e.key === 'Enter' || e.key === ' ') && o.key) { if (!e.repeat) o.key(cur.x, cur.y, e); }
    else return;
    e.preventDefault(); e.stopPropagation(); cvs.dirty = true;
  });
  return cvs;
}
/** the keyboard's place on a canvas */
function cross(g, x, y, r = 9) { const c = ink(); for (const [col, w] of [[c.bg, 4], [c.ink, 1.5]]) { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(x - r, y - r, 2 * r, 2 * r); } }

root.S88LabKit = { h, clamp, NOTES, noteName, icon, button, bar, group, more, seg, picker, piano, stepper, fit, ink, face, stage, cross };
})(typeof window !== 'undefined' ? window : globalThis);
