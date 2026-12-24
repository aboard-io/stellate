// @ts-check
// THE PAGE OF THE SYSTEM'S MAP (atlas.html): the bar (where, find, what the colors say, zoom) and what a file is when it is locked.
// The map itself is ui/lib/atlas/. Every number of the look is docs/ZUI-DESIGN.md's. MIT
(function () {
'use strict';
const W = /** @type {any} */ (window), $ = (/** @type {string} */ q) => /** @type {HTMLElement} */ (document.querySelector(q)), bar = $('#bar'), phone = matchMedia('(max-width: 820px)');
/** @param {string} tag @param {Record<string, any>} [at] @param {...any} kids */
const h = (tag, at, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at || {})) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v != null && v !== false) e.setAttribute(k, v); e.append(...kids.flat().filter(q => q != null && q !== false)); return e; };
const pic = (/** @type {string} */ d) => { const s = document.createElement('span'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return /** @type {Node} */ (s.firstChild); };
const UP = 'M12 19V5M5 12l7-7 7 7', CLOSE = 'M6 6l12 12M18 6L6 18', FIND = 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4', PLUS = 'M12 5v14M5 12h14', LESS = 'M5 12h14';
const LAYERS = /** @type {const} */ ([['', 'Color by product'], ['age', 'Age: new to old'], ['churn', 'Churn: few to many changes'], ['tests', 'Named by a test']]);
const ROW = 21, source = W.S88AtlasSourceHttp.create({ base: new URLSearchParams(location.search).get('from') || 'atlas/' });

/** a file, as text to read: only the lines in sight are elements, so a file of any length opens at once. Its place is kept for next time */
const places = new Map();
function viewer(/** @type {any} */ n, /** @type {HTMLElement} */ box, /** @type {any} */ map) {
  const el = h('div', { class: 'cv', tabindex: 0, role: 'region', 'aria-label': n.name }), lines = h('div', { class: 'lines' }), kept = places.get(n.id); el.append(lines); box.append(el); let gone = false, asked = false, set = false;
  /** @type {Map<number, HTMLElement>} */ const here = new Map();
  const paint = () => {
    asked = false; if (gone) return; const a = Math.max(0, Math.floor(el.scrollTop / ROW) - 10), b = Math.ceil((el.scrollTop + el.clientHeight) / ROW) + 10, t = map.space.text(n.id, a, b);
    if (t.total < 0 && !t.failed) { setTimeout(later, 30); return; }
    if (t.type === 'image') { el.replaceChildren(h('img', { src: t.url, alt: n.name })); return; }
    if (t.failed && !t.lines.length) { el.replaceChildren(h('div', { class: 'pad' }, 'Could not load ' + n.name + '. Close, and open it again to retry.')); return; }
    if (t.type !== 'text') { el.replaceChildren(h('div', { class: 'pad' }, n.name + (n.note ? ', ' + n.note : '') + ' has nothing to read.', t.url ? h('p', {}, h('a', { href: t.url, download: n.name }, 'Open the file')) : null)); return; }
    lines.style.height = t.total * ROW + 'px'; if (!set) { set = true; el.scrollTop = kept || 0; if (el.scrollTop) { later(); return; } }
    for (const [i, e] of here) if (i < a || i > b) { e.remove(); here.delete(i); }
    for (let i = a; i <= Math.min(b, t.total - 1); ++i) { const s = t.lines[i]; if (s == null) { setTimeout(later, 30); continue; } if (here.has(i)) continue; const e = h('div', { class: 'ln', 'data-n': i + 1, style: `top:${i * ROW}px` }); let p = 0; for (const q of t.spans.get(i) || []) { if (q[1] > p) e.append(s.slice(p, q[1])); e.append(h('span', { class: t.classes[q[3]] }, s.slice(q[1], q[2]))); p = q[2]; } e.append(s.slice(p) || (p ? '' : ' ')); lines.append(e); here.set(i, e); }
  };
  const later = () => { if (!asked) { asked = true; requestAnimationFrame(paint); } }; el.addEventListener('scroll', later, { passive: true }); const sized = new ResizeObserver(later); sized.observe(el); paint(); el.focus({ preventScroll: true });
  return { close() { gone = true; places.set(n.id, el.scrollTop); sized.disconnect(); } };
}

const map = W.map = W.S88Atlas.create($('#map'), { source, address: true, ground: '#f4f3ee', words: { map: 'Map of the system. Arrows move, Enter opens, Escape goes out' }, code: { keyword: '#7b2cbf', string: '#0b6b3a', comment: '#6e6d66', number: '#a33d00', name: '#1846c7' },
  traits: (/** @type {any} */ n) => n.more & 2 ? { width: 960, height: 680, scroll: 'both', zoom: 'none' } : null, mount: viewer, moved: () => paintBar() });

// ---- the bar: where you are is the way out of it too
let finding = false, key = '', live = false; /** @type {any[]} */ let hits = []; let pickAt = 0, asking = 0, layer = '';
const locked = () => map.lock.state === 'locked' || map.lock.state === 'pulling';
function trail() { const n = locked() ? map.scene.of(map.lock.id) || { id: map.lock.id, name: map.lock.id.split('/').pop() } : whereNow(), out = []; for (let q = n; q; q = q.up && map.scene.of(q.up)) out.unshift(q); return out.length ? out : [{ id: source.root, name: 'System' }]; }
/** the thing the window is about: the one at its middle, or what holds it when that is only a part of what is to be seen */
function whereNow() { let n = map.facing(); while (n && n.up && W.S88AtlasMath.cover(n, map.size) < 0.45) n = map.scene.of(n.up); return n; }
let lastTrail = /** @type {any[]} */ ([]);
function paintBar() {
  if (finding) return; const l = locked() && lastTrail.length && lastTrail[lastTrail.length - 1].id === map.lock.id ? lastTrail : trail(), k = l.map(q => q.id).join('|') + locked() + layer + live; if (k === key) return; key = k; lastTrail = l; const n = l[l.length - 1], inn = locked(), had = document.activeElement instanceof HTMLElement && bar.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  bar.className = 'ab'; bar.replaceChildren(...[h('button', { class: 'sq', 'data-k': 'up', type: 'button', 'aria-label': inn ? 'Close and return to the map' : 'Up', title: inn ? 'Close (Escape)' : 'Up (Escape)', onclick: () => inn ? map.act({ type: 'close' }) : map.out() }, pic(inn ? CLOSE : UP)),
    h('nav', { class: 'where', 'aria-label': 'Where' }, l.flatMap((q, i) => [i ? h('i', { 'aria-hidden': 'true' }, '/') : null, h('button', { type: 'button', 'data-k': 'w' + i, title: q.name, 'aria-current': i === l.length - 1 ? 'true' : null, onclick: () => { if (locked()) { map.act({ type: 'close' }); if (i < l.length - 1) { const w = setInterval(() => { if (map.lock.state === 'free') { clearInterval(w); map.go(q.id); } }, 30); } } else map.go(q.id); } }, q.name)])),
    n.size ? h('span', { class: 'fact' }, W.S88AtlasScene.count(n.size) + ' lines' + (n.note ? ', ' + n.note : '')): null,
    inn ? null : h('select', { class: 'wide', 'aria-label': 'What the colors say', onchange: (/** @type {any} */ e) => { layer = e.target.value; map.color(layer); } }, LAYERS.map(([v, t]) => { const o = h('option', { value: v }, t); if (v === layer) o.setAttribute('selected', ''); return o; })),
    h('button', { class: 'sq', 'data-k': 'find', type: 'button', 'aria-label': 'Find', title: 'Find (/)', onclick: () => find(true) }, pic(FIND)), inn ? null : zoomer(LESS, 'out', 1 / 1.6), inn ? null : zoomer(PLUS, 'in', 1.6)].filter(Boolean));
  if (had) { const e = bar.querySelector(`[data-k="${had}"]`); if (e instanceof HTMLElement) e.focus(); }
}
const zoomer = (/** @type {string} */ d, /** @type {string} */ way, /** @type {number} */ f) => h('button', { class: 'sq zoom ' + way, 'data-k': 'z' + way, type: 'button', 'aria-label': 'Zoom ' + way, onclick: () => { const s = map.size; map.fly(W.S88AtlasMath.zoomTo(map.view, map.view.z * f, s.w / 2, s.h / 2)); } }, pic(d));

// ---- find: what is found is lit where it is, and the rest goes pale
function find(/** @type {boolean} */ on) { finding = on; key = ''; hits = []; pickAt = 0; if (!on) { map.find(null); paintBar(); $('#map').focus(); return; } const inp = /** @type {HTMLInputElement} */ (h('input', { class: 'field', type: 'search', 'aria-label': 'Find', placeholder: 'A file, a function, a sound', autocomplete: 'off', spellcheck: 'false' })), list = h('ul', { class: 'hits', role: 'listbox' }), none = h('div', { class: 'none', role: 'status' });
  const show = () => { list.replaceChildren(...hits.slice(0, phone.matches ? 3 : 8).map((q, i) => h('li', {}, h('button', { type: 'button', role: 'option', 'aria-selected': String(i === pickAt), onclick: () => visit(q) }, q.name, h('small', {}, q.path.slice(1).map((/** @type {string} */ s) => s.split('/').pop()?.replace(/^\w:/, '')).join(' / ')))))); none.textContent = inp.value.trim() && !hits.length ? 'No matches in System' : ''; none.hidden = !none.textContent; };
  const visit = async (/** @type {any} */ q) => { find(false); map.find([q.id]); if (locked()) { map.act({ type: 'close' }); while (map.lock.state !== 'free') await new Promise(r => setTimeout(r, 30)); } await map.go(q.id, { share: 0.6 }); setTimeout(() => map.find(null), 1800); };
  inp.addEventListener('input', () => { const n = ++asking, t = inp.value.trim(); if (!t) { hits = []; map.find(null); show(); return; } setTimeout(async () => { if (n !== asking) return; const r = await source.search(t, 60).catch(() => []); if (n !== asking) return; hits = r; pickAt = 0; map.find(r.map((/** @type {any} */ q) => q.id)); show(); }, 90); });
  inp.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); find(false); } else if (e.key === 'Enter' && hits[pickAt]) { e.preventDefault(); visit(hits[pickAt]); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pickAt = Math.max(0, Math.min(hits.length - 1, pickAt + (e.key === 'ArrowDown' ? 1 : -1))); show(); } });
  bar.className = 'ab finding'; bar.replaceChildren(h('button', { class: 'sq', type: 'button', 'aria-label': 'Done', onclick: () => find(false) }, pic(CLOSE)), inp, list, none); show(); inp.focus(); }
addEventListener('keydown', e => { if (e.key === '/' && !finding && !/** @type {HTMLElement} */ (e.target).closest('input, select')) { e.preventDefault(); find(true); } });

// (the bar follows the eye: looked at a few times a second, not every frame)
setInterval(paintBar, 160); paintBar();
// a new person is told once that there is something inside
try { if (!localStorage.getItem('s88.atlas.seen')) { const t = h('div', { class: 'tip' }, matchMedia('(pointer: coarse)').matches ? 'Pinch or press + to see inside' : 'Scroll with a pinch, or press +, to see inside'); document.body.append(t); const z = () => map.ready && map.view.z; let z0 = 0; const w = setInterval(() => { if (!z0) z0 = z(); else if (z() > z0 * 1.3 || locked()) { clearInterval(w); t.remove(); localStorage.setItem('s88.atlas.seen', '1'); } }, 200); } } catch { /* no storage: no tip */ }
})();
